package cn.shiri.app;

import java.time.DateTimeException;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.StringJoiner;

// All occurrences derive from the original date. February must not change March's anchor.
final class DayEvent {
    final String id, title, widgetTitle, compactTitle, repeat, scene, photo, festivalSet;
    final LocalDate date;
    private final LocalDate anchor;
    final String[] lunarDates;
    final int[] leads;
    final LocalDate onceOn;
    final LocalTime time;
    final boolean pinned;

    DayEvent(String id, String title, LocalDate date, String repeat, String[] lunarDates,
             boolean pinned, int lead, LocalTime time, String scene, String photo, String festivalSet, String alias, String compactTitle,
             int[] extraLeads, LocalDate onceOn) {
        this(id,title,date,repeat,lunarDates,pinned,lead,time,scene,photo,festivalSet,alias,compactTitle,
                extraLeads,onceOn,0,false);
    }

    DayEvent(String id, String title, LocalDate date, String repeat, String[] lunarDates,
             boolean pinned, int lead, LocalTime time, String scene, String photo, String festivalSet, String alias, String compactTitle,
             int[] extraLeads, LocalDate onceOn, int cycleIndex, boolean manual) {
        this.widgetTitle = alias.trim().isEmpty() ? title : alias.trim();
        this.compactTitle = compactTitle;
        this.festivalSet = festivalSet;
        this.scene = scene;
        this.photo = photo;
        this.id = id;
        this.title = title;
        this.anchor = date;
        // A manual subscription has one outstanding due date until the user
        // confirms payment. Both reminders and widgets treat it as a single date.
        if (cycleIndex < 0) throw new DateTimeException("Invalid cycle");
        this.date = cycleIndex == 0 ? date : "week".equals(repeat) ? date.plusWeeks(cycleIndex)
                : date.plusMonths((long)cycleIndex * cycleMonths(repeat));
        if (this.date.getYear() > 2099) throw new DateTimeException("Unsupported date");
        this.repeat = manual ? "none" : repeat;
        this.lunarDates = lunarDates;
        this.pinned = pinned;
        this.leads = new int[lead < 0 ? 0 : extraLeads.length + 1];
        if (lead >= 0) {
            leads[0] = lead;
            System.arraycopy(extraLeads, 0, leads, 1, extraLeads.length);
        }
        this.onceOn = onceOn;
        this.time = time;
    }

    private static int cycleMonths(String repeat) {
        switch (repeat) {
            case "month": return 1;
            case "quarter": return 3;
            case "half": return 6;
            case "year": return 12;
            case "twoYears": return 24;
            case "threeYears": return 36;
            default: return 0;
        }
    }

    LocalDate next(LocalDate from) {
        if (!date.isBefore(from)) return date;
        LocalDate target;
        switch (repeat) {
            case "week":
                target = date.plusWeeks((ChronoUnit.DAYS.between(date, from) + 6) / 7);
                break;
            default:
                if ("year".equals(repeat) && lunarDates != null) {
                    String start = from.toString();
                    for (String d : lunarDates) {
                        if (d.compareTo(start) < 0) continue;
                        try {
                            return LocalDate.parse(d);
                        } catch (DateTimeParseException invalid) {
                            // Ignore a malformed occurrence without hiding other dates.
                        }
                    }
                    return null;
                }
                int step = cycleMonths(repeat);
                if (step == 0) return null;
                long months = ChronoUnit.MONTHS.between(YearMonth.from(anchor), YearMonth.from(from));
                long offset = months / step * step;
                target = anchor.plusMonths(offset);
                if (target.isBefore(from)) target = anchor.plusMonths(offset + step);
        }
        return target.getYear() > 2099 ? null : target;
    }

    final class Alert {
        final LocalDate target;
        final long at;
        final String token;

        Alert(LocalDate target, int lead, ZoneId zone) {
            this.target = target;
            at = target.minusDays(lead).atTime(time).atZone(zone).toInstant().toEpochMilli();
            // Keep 2.1.1 pending and delivered tokens valid across an in-place update.
            token = target + "/" + lead + "/" + time;
        }
    }

    // A reminder is eligible only if the previous refresh actually scheduled this occurrence.
    Alert due(String schedule, LocalDate today, long now, ZoneId zone) {
        Alert latest = null;
        for (String pending : schedule.split(",")) {
            Alert alert = recordedAlert(pending, today, zone);
            if (alert == null || alert.at > now || alert.at <= now - 86_400_000L) continue;
            if (latest == null || alert.at > latest.at ||
                    alert.at == latest.at && alert.target.isBefore(latest.target)) latest = alert;
        }
        return latest;
    }

    // A late delivery can stay visible until its delivery day's midnight, even
    // when the original alarm is now outside the 24-hour catch-up window.
    boolean matchesNotification(String token, CharSequence shownTitle, LocalDate shownDay,
                                LocalDate today, ZoneId zone) {
        return leads.length > 0 && today.equals(shownDay) && shownTitle != null
                && title.contentEquals(shownTitle) && recordedAlert(token, today, zone) != null;
    }

    private Alert recordedAlert(String pending, LocalDate today, ZoneId zone) {
        if (pending.length() < 10) return null;
        LocalDate target;
        try {
            target = LocalDate.parse(pending.substring(0, 10));
        } catch (DateTimeParseException invalid) {
            return null;
        }
        if (target.isBefore(today) || !target.equals(next(target))) return null;
        for (int i = 0; i < leads.length + (target.equals(onceOn) ? 1 : 0); i++) {
            Alert candidate = new Alert(target, i < leads.length ? leads[i] : 0, zone);
            if (candidate.token.equals(pending)) return candidate;
        }
        return null;
    }

    // Store all selected offsets so a phone powered off for an earlier reminder
    // can still deliver a later one. Only the first trigger needs an OS alarm.
    static final class Schedule {
        final StringJoiner tokens = new StringJoiner(",");
        long first = Long.MAX_VALUE;

        void add(Alert alert) {
            tokens.add(alert.token);
            first = Math.min(first, alert.at);
        }
    }

    Schedule upcoming(LocalDate today, long now, ZoneId zone, String delivered) {
        Schedule schedule = new Schedule();
        // Several offsets can point to the same instant. If the clock moves
        // backwards, don't replay a different offset for a delivered alert.
        Alert sent = recordedAlert(delivered, today, zone);
        if (onceOn != null && onceOn.equals(next(onceOn))) {
            Alert once = new Alert(onceOn, 0, zone);
            if (once.at > now && (sent == null || sent.at != once.at)) schedule.add(once);
        }
        for (int lead : leads) {
            LocalDate target = next(today.plusDays(lead));
            while (target != null) {
                Alert candidate = new Alert(target, lead, zone);
                if (candidate.at > now && (sent == null || sent.at != candidate.at)) {
                    schedule.add(candidate);
                    break;
                }
                target = next(target.plusDays(1));
            }
        }
        return schedule;
    }
}
