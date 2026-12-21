package cn.shiri.app;

import android.content.Context;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import java.util.Collections;
import java.util.List;

/** One read-only projection of the saved document, shared by widgets and reminders.
 * Current dates, time zones, permissions and widget options are always resolved live. */
final class DayData {
    private static DayData latest;
    private final String source;
    final List<DayEvent> events;
    final String language, festivalSet;
    final boolean suggestHolidays;

    static synchronized DayData get(Context c) {
        String source = c.getSharedPreferences("days", 0).getString("data", "{}");
        if (latest == null || !latest.source.equals(source)) latest = new DayData(source);
        return latest;
    }

    private DayData(String source) {
        this.source = source;
        JSONObject data;
        try { data = new JSONObject(source); }
        catch (JSONException invalid) {
            events = Collections.emptyList();
            suggestHolidays = false;
            language = "zh-CN";
            festivalSet = "cn";
            return;
        }
        JSONArray rows = data.optJSONArray("events");
        events = Collections.unmodifiableList(DayReceiver.eventsFrom(rows));
        suggestHolidays = data.optBoolean("holidays", true) && (rows == null || rows.length() == 0);
        String lang = data.optString("language");
        language = "en".equals(lang) || "zh-TW".equals(lang) ? lang : "zh-CN";
        String group = data.optString("festivalSet");
        festivalSet = "en".equals(language) && group.matches("western|orthodox|islamic") ? group : "cn";
    }
}
