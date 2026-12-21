package cn.shiri.app;

import android.content.Context;
import android.content.res.Configuration;
import android.content.res.Resources;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

/** Native controls, reminders and home-screen widgets use the language saved by the app. */
final class AppText {
    private static AppText current;
    final String language, festivalSet;
    final boolean english;
    final Locale locale;
    private final Resources resources;
    private final DateTimeFormatter shortDate, fullDate;

    static synchronized AppText get(Context c) {
        DayData data = DayData.get(c);
        if (current == null || !current.language.equals(data.language) || !current.festivalSet.equals(data.festivalSet))
            current = new AppText(c, data);
        return current;
    }

    private AppText(Context c, DayData data) {
        language = data.language;
        english = "en".equals(language);
        locale = english ? Locale.US : Locale.forLanguageTag(language);
        festivalSet = data.festivalSet;
        Configuration config = new Configuration();
        config.setLocale(locale);
        resources = c.createConfigurationContext(config).getResources();
        shortDate = DateTimeFormatter.ofPattern(english ? "MMM d" : "M月d日", locale);
        fullDate = DateTimeFormatter.ofPattern(english ? "MMM d, uuuu" : "uuuu.MM.dd", locale);
    }

    String text(int id, Object... args) {
        return args.length == 0 ? resources.getString(id) : resources.getString(id, args);
    }

    String date(LocalDate day, boolean withYear) {
        return (withYear ? fullDate : shortDate).format(day);
    }

    String relative(long days) {
        if (days == 0) return text(R.string.today);
        int number = (int) Math.abs(days);
        return resources.getQuantityString(days < 0 ? R.plurals.day_past : R.plurals.day_left, number, number);
    }

    String unit(long days) {
        if (days < 0) return text(R.string.past_short);
        return resources.getQuantityString(R.plurals.day_suffix, (int) days);
    }
}
