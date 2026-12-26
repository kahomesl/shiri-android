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

    static DayEvent monthly(LocalDate date, int hour, int index) {
        return new DayEvent("example", "Renewal", date, "month", null, false, 7,
                LocalTime.of(hour, 0), "sea", "", "cn", "", "", new int[0], null, index, true);
    }

    static void checkVisibleReminders() {
        LocalDate sentDay = TARGET.minusDays(7);
        String token = TARGET + "/7/09:00";
        DayEvent manual = monthly(TARGET, 9, 0);
        assert manual.matchesNotification(token, new StringBuilder("Renewal"), sentDay, sentDay, ZONE);
        assert !manual.matchesNotification(token, "Old title", sentDay, sentDay, ZONE);
        assert !manual.matchesNotification("", "Renewal", sentDay, sentDay, ZONE);
        assert !monthly(TARGET.plusDays(1), 9, 0).matchesNotification(token, "Renewal", sentDay, sentDay, ZONE);
        assert !monthly(TARGET, 10, 0).matchesNotification(token, "Renewal", sentDay, sentDay, ZONE);
        assert !event("none", null, -1).matchesNotification(token, "Renewal", sentDay, sentDay, ZONE);
        assert !event("none", null, 0, 3).matchesNotification(token, "Renewal", sentDay, sentDay, ZONE);
        assert event("none", null, 0, 7).matchesNotification(token, "Renewal", sentDay, sentDay, ZONE);

        // Paying early advances the same subscription ID and invalidates its old notification.
        DayEvent paid = monthly(TARGET, 9, 1);
        assert !paid.matchesNotification(token, "Renewal", sentDay, sentDay, ZONE);
        assert paid.upcoming(sentDay, at(sentDay), ZONE, token).first == at(TARGET.plusMonths(1).minusDays(7));
        assert manual.upcoming(TARGET.plusDays(1), at(TARGET.plusDays(1)), ZONE, token).first == Long.MAX_VALUE;
        assert !manual.matchesNotification(token, "Renewal", TARGET.plusDays(1), TARGET.plusDays(1), ZONE);

        // The actual posting date governs expiry. A catch-up delivered on the next day
        // stays until its own midnight, and clock rollback must not repeat the alarm.
        LocalDate late = sentDay.plusDays(1);
        assert manual.due(token, late, at(late)-1, ZONE) != null;
        assert manual.due(token, late, at(late), ZONE) == null;
        assert manual.matchesNotification(token, "Renewal", late, late, ZONE);
        assert !manual.matchesNotification(token, "Renewal", sentDay, late, ZONE);
        assert manual.upcoming(sentDay, at(sentDay)-1, ZONE, token).first == Long.MAX_VALUE;
        String once = TARGET + "/0/09:00";
        assert event("year", TARGET, 7).matchesNotification(once, "Renewal", TARGET, TARGET, ZONE);
        assert !event("year", null, 7).matchesNotification(once, "Renewal", TARGET, TARGET, ZONE);
    }

    public static void main(String[] args) {
        checkVisibleReminders();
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
