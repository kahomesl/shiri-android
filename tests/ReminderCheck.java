package cn.shiri.app;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;

// Run with -ea. Uses the same scheduler as the APK without a device clock or Android stubs.
public final class ReminderCheck {
    static final ZoneId ZONE = ZoneId.of("Asia/Shanghai");
    static final LocalDate TARGET = LocalDate.of(2026, 12, 24);

    static long at(LocalDate day) {
        return day.atTime(9, 0).atZone(ZONE).toInstant().toEpochMilli();
    }

    static DayEvent event(String repeat, LocalDate once, int lead, int... extra) {
        return new DayEvent("example", "Renewal", TARGET, repeat, null, false, lead,
                LocalTime.of(9, 0), "sea", "", "cn", "", "", extra, once);
    }

    public static void main(String[] args) {
        DayEvent legacy = event("year", null, 7);
        String old = "2026-12-24/7/09:00";
        LocalDate seven = TARGET.minusDays(7);
        long first = at(seven);
        assert legacy.upcoming(seven, first-1, ZONE, "").tokens.toString().equals(old);
        assert legacy.due(old, seven, first-1, ZONE) == null;
        assert legacy.due(old, seven, first, ZONE).token.equals(old);
        assert legacy.due(old, seven.plusDays(1), first+86_400_000L, ZONE) == null;
        assert legacy.upcoming(seven, first-1, ZONE, old).first == at(seven.plusYears(1));
        assert legacy.due("not-a-date/7/09:00", seven, first, ZONE) == null;

        DayEvent multi = event("none", null, 0, 1, 2, 3, 7, 14, 30);
        LocalDate start = TARGET.minusDays(31);
        DayEvent.Schedule all = multi.upcoming(start, at(start), ZONE, "");
        DayEvent.Schedule plan = all;
        for (int lead : new int[]{30, 14, 7, 3, 2, 1, 0}) {
            LocalDate day = TARGET.minusDays(lead);
            long now = at(day);
            assert plan.first == now;
            DayEvent.Alert alert = multi.due(plan.tokens.toString(), day, now, ZONE);
            assert alert.token.equals(TARGET + "/" + lead + "/09:00");
            // Recover today's alert even if the device was off for earlier ones.
            assert multi.due(all.tokens.toString(), day, now+60_000L, ZONE).token.equals(alert.token);
            plan = multi.upcoming(day, now, ZONE, alert.token);
            assert multi.due(plan.tokens.toString(), day, now, ZONE) == null;
        }
        assert plan.first == Long.MAX_VALUE;
        assert event("none", null, 0).due(old, seven, first, ZONE) == null;

        DayEvent once = event("year", TARGET, 7);
        LocalDate late = TARGET.minusDays(3);
        assert legacy.upcoming(late, at(late), ZONE, "").first == at(seven.plusYears(1));
        DayEvent.Schedule rescue = once.upcoming(late, at(late), ZONE, "");
        assert rescue.first == at(TARGET);
        DayEvent.Alert extra = once.due(rescue.tokens.toString(), TARGET, at(TARGET), ZONE);
        assert extra.target.equals(TARGET);
        assert once.upcoming(TARGET, at(TARGET), ZONE, extra.token).first == at(seven.plusYears(1));

        // Weekly reminders at the same instant should show the closest occurrence only.
        DayEvent weekly = event("week", null, 0, 7, 14);
        DayEvent.Schedule overlap = weekly.upcoming(late, at(late), ZONE, "");
        assert weekly.due(overlap.tokens.toString(), TARGET, at(TARGET), ZONE).target.equals(TARGET);
        assert weekly.upcoming(TARGET, at(TARGET), ZONE, "").first == at(TARGET.plusWeeks(1));
        assert weekly.upcoming(TARGET, at(TARGET)-1, ZONE, TARGET + "/0/09:00").first == at(TARGET.plusWeeks(1));
    }
}
