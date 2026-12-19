package cn.shiri.app;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;

// All occurrences derive from the original date. February must not change March's anchor.
final class DayEvent {
    final String id, title, compactTitle, repeat, scene, photo, festivalSet;
    final LocalDate date;
    final String[] lunarDates;
    final int lead;
    final LocalTime time;
    final boolean pinned;

    DayEvent(String id, String title, LocalDate date, String repeat, String[] lunarDates,
             boolean pinned, int lead, LocalTime time, String scene, String photo, String festivalSet, String compactTitle) {
        this.compactTitle = compactTitle;
        this.festivalSet = festivalSet;
        this.scene = scene;
        this.photo = photo;
        this.id = id;
        this.title = title;
        this.date = date;
        this.repeat = repeat;
        this.lunarDates = lunarDates;
        this.pinned = pinned;
        this.lead = lead;
        this.time = time;
    }

    LocalDate next(LocalDate from) {
        if (!date.isBefore(from)) return date;
        LocalDate target;
        switch (repeat) {
            case "week":
                target = date.plusWeeks((ChronoUnit.DAYS.between(date, from) + 6) / 7);
                break;
            case "month":
                long months = ChronoUnit.MONTHS.between(YearMonth.from(date), YearMonth.from(from));
                target = date.plusMonths(months);
                if (target.isBefore(from)) target = date.plusMonths(months + 1);
                break;
            case "year":
                if (lunarDates != null) {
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
                target = date.withYear(from.getYear());
                if (target.isBefore(from)) target = date.withYear(from.getYear() + 1);
                break;
            default:
                return null;
        }
        return target.getYear() > 2099 ? null : target;
    }

    long trigger(LocalDate target, ZoneId zone) {
        return target.minusDays(lead).atTime(time).atZone(zone).toInstant().toEpochMilli();
    }

    String token(LocalDate target) {
        return target + "/" + lead + "/" + time;
    }

    // A reminder is eligible only if the previous refresh actually scheduled this occurrence.
    LocalDate due(String pending, LocalDate today, long now, ZoneId zone) {
        if (pending.length() < 10) return null;
        LocalDate target = LocalDate.parse(pending.substring(0, 10));
        if (target.isBefore(today) || !token(target).equals(pending) || !target.equals(next(target))) {
            return null;
        }
        long at = trigger(target, zone);
        return at <= now && at > now - 86_400_000L ? target : null;
    }

    LocalDate upcoming(LocalDate today, long now, ZoneId zone, String delivered) {
        LocalDate target = next(today.plusDays(lead));
        while (target != null && (trigger(target, zone) <= now || token(target).equals(delivered))) {
            target = next(target.plusDays(1));
        }
        return target;
    }
}
