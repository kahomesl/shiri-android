package cn.shiri.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.appwidget.AppWidgetProviderInfo;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.os.Bundle;
import android.os.Build;
import android.util.SizeF;
import android.text.SpannableString;
import android.text.Spanned;
import android.text.style.RelativeSizeSpan;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class DayWidget extends AppWidgetProvider {
    // Keep the original component name so installed 2×1 cards survive upgrades.
    public static final class Mini extends DayWidget {}
    public static final class Square extends DayWidget {}
    public static final class Wide extends DayWidget {}
    public static final class ListSmall extends DayWidget {}
    public static final class ListWide extends DayWidget {}
    public static final class HistorySmall extends DayWidget {}
    public static final class HistoryWide extends DayWidget {}
    private static final Class<?>[] TYPES = {Mini.class, DayWidget.class, Square.class,
            Wide.class, ListSmall.class, ListWide.class, HistorySmall.class, HistoryWide.class};
    private static final int[] LABELS = {R.string.widget_mini,R.string.widget_day,R.string.widget_square,
            R.string.widget_wide,R.string.widget_list_small,R.string.widget_list_wide,
            R.string.widget_history_small,R.string.widget_history_wide};
    private static final int DP = TypedValue.COMPLEX_UNIT_DIP;

    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        DayReceiver.refresh(c);
    }

    @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle options) {
        DayReceiver.refresh(c);
    }

    @Override public void onDeleted(Context c, int[] ids) {
        SharedPreferences.Editor editor = prefs(c).edit();
        for (int id : ids) editor.remove(String.valueOf(id)).remove(WidgetStyle.key(id));
        editor.apply();
        new Covers(c).cleanup(c.getSharedPreferences("days", 0).getString("data", "{\"events\":[]}"));
    }

    @Override public void onDisabled(Context c) { DayReceiver.refresh(c); }

    @Override public void onRestored(Context c, int[] oldIds, int[] newIds) {
        SharedPreferences state = prefs(c);
        SharedPreferences.Editor editor = state.edit();
        for (int id : oldIds) editor.remove(String.valueOf(id)).remove(WidgetStyle.key(id));
        for (int i = 0; i < newIds.length; i++) {
            editor.putString(String.valueOf(newIds[i]), state.getString(String.valueOf(oldIds[i]), "[]"));
            editor.putString(WidgetStyle.key(newIds[i]), state.getString(WidgetStyle.key(oldIds[i]), null));
        }
        editor.apply();
    }

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("widgets", 0); }

    private static final int HUAWEI = HuaweiLayout.detect(Build.MANUFACTURER, Build.BRAND,
            Build.DISPLAY, Build.VERSION.INCREMENTAL);

    static int huaweiMode(Context c) {
        if (HUAWEI == HuaweiLayout.EXCLUDED) return HuaweiLayout.EXCLUDED;
        SharedPreferences p = prefs(c);
        if (!Build.FINGERPRINT.equals(p.getString("layoutBuild", ""))) return HUAWEI;
        return p.getBoolean("huaweiLayout", false) ? 1 : 0;
    }

    static boolean setHuaweiMode(Context c, boolean enabled) {
        if (HUAWEI == HuaweiLayout.EXCLUDED || !prefs(c).edit()
                .putString("layoutBuild", Build.FINGERPRINT).putBoolean("huaweiLayout",enabled).commit())
            return false;
        DayReceiver.refresh(c);
        return true;
    }

    private static boolean compactList(Context c, Class<?> type) {
        return type == ListSmall.class && huaweiMode(c) == 1;
    }

    private static Map<Integer, Class<?>> installed(Context c) {
        AppWidgetManager manager = AppWidgetManager.getInstance(c);
        Map<Integer, Class<?>> all = new LinkedHashMap<>();
        for (Class<?> type : TYPES) {
            for (int id : manager.getAppWidgetIds(new ComponentName(c, type))) all.put(id, type);
        }
        return all;
    }

    private static boolean multiple(Class<?> type) {
        return type == ListSmall.class || type == ListWide.class;
    }

    private static boolean history(Class<?> type) {
        return type == HistorySmall.class || type == HistoryWide.class;
    }

    // Previews are regenerated for each slider move. Query only the target ID.
    private static Class<?> provider(Context c, int id) {
        AppWidgetProviderInfo info = AppWidgetManager.getInstance(c).getAppWidgetInfo(id);
        if (info != null) {
            for (Class<?> type : TYPES)
                if (info.provider.equals(new ComponentName(c, type))) return type;
        }
        return null;
    }

    static String listPreview(Context c, int id, String ids, String style) {
        Class<?> type = provider(c,id);
        if (!multiple(type)) return "";
        int[] bounds = dimensions(c,id,type);
        return WidgetRows.preview(c,bounds[0],bounds[1],ids,style,compactList(c,type));
    }

    static String historyText(Context c, int id, String style) {
        if (style == null || style.length() > 512) return "";
        Class<?> type = provider(c,id);
        if (!history(type)) return "";
        int[] bounds = dimensions(c, id, type);
        return HistoryWidget.preview(c, type == HistoryWide.class, bounds[0], bounds[1], style);
    }

    private static JSONArray selection(Context c, int id) {
        try { return new JSONArray(prefs(c).getString(String.valueOf(id), "[]")); }
        catch (JSONException invalid) { return new JSONArray(); }
    }

    static JSONArray configs(Context c) {
        AppText strings = AppText.get(c);
        JSONArray result = new JSONArray();
        for (Map.Entry<Integer,Class<?>> item : installed(c).entrySet()) {
            int id = item.getKey();
            AppWidgetProviderInfo info = AppWidgetManager.getInstance(c).getAppWidgetInfo(id);
            if (info == null) continue;
            int[] bounds = dimensions(c, id, item.getValue());
            try {
                int label = LABELS[java.util.Arrays.asList(TYPES).indexOf(item.getValue())];
                JSONObject config = new JSONObject().put("id", id).put("title", strings.text(label))
                        .put("width", bounds[0]).put("height", bounds[1])
                        .put("outerRadius", WidgetArt.outerRadius(c,bounds[0],bounds[1]))
                        .put("style", WidgetStyle.raw(c, id)).put("kind", item.getValue().getSimpleName())
                        .put("configured", prefs(c).contains(String.valueOf(id)))
                        .put("multi", multiple(item.getValue())).put("picks", selection(c, id));
                if (compactList(c,item.getValue()))
                    config.put("sixInsets", new JSONArray(WidgetRows.sixInsets(c,bounds[0],bounds[1])));
                result.put(config);
            } catch (JSONException ignored) { /* All fields are local primitives. */ }
        }
        return result;
    }

    static boolean save(Context c, int id, String json, String style) {
        Class<?> type = provider(c,id);
        if (type == null || style == null || style.length() > 512) return false;
        try {
            JSONObject look = new JSONObject(style);
            if (history(type) ? !HistoryWidget.valid(look) : !WidgetStyle.valid(look, multiple(type))) return false;
            JSONArray picks = new JSONArray(json);
            if (history(type) && picks.length() != 0) return false;
            if (!multiple(type) && picks.length() > 1) return false;
            for (int i = 0; i < picks.length(); i++) {
                String picked = picks.getString(i);
                if (!picked.matches("[a-f0-9]{24}") &&
                        festivals(c).stream().noneMatch(day -> picked.equals(day.id))) return false;
            }
        } catch (JSONException invalid) { return false; }
        if (!prefs(c).edit().putString(String.valueOf(id), json).putString(WidgetStyle.key(id), style).commit()) return false;
        DayReceiver.refresh(c);
        return true;
    }

    static final class Entry {
        final DayEvent event;
        final LocalDate date;
        final long days;
        Entry(DayEvent e, LocalDate date, LocalDate today) {
            event = e;
            this.date = date;
            days = ChronoUnit.DAYS.between(today, date);
        }
        String description(AppText strings) {
            return strings.text(R.string.event_desc,event.title,strings.relative(days),strings.date(date,true));
        }
    }

    private static List<DayEvent> holidays;
    private static String holidayLanguage;
    private static synchronized List<DayEvent> festivals(Context c) {
        AppText strings = AppText.get(c);
        if (!strings.language.equals(holidayLanguage)) {
            try (BufferedReader in = new BufferedReader(new InputStreamReader(c.getAssets().open("festivals.json")))) {
                JSONArray all = new JSONArray(in.readLine());
                String name = strings.english ? "titleEn" : "zh-TW".equals(strings.language) ? "titleTw" : "title";
                for (int i = 0; i < all.length(); i++) {
                    JSONObject row = all.getJSONObject(i);
                    row.put("title",row.optString(name,row.getString("title")));
                }
                holidays = DayReceiver.eventsFrom(all);
                holidayLanguage = strings.language;
            } catch (IOException | JSONException e) { return new ArrayList<>(); }
        }
        return holidays;
    }

    static final class Catalog {
        final List<Entry> automatic = new ArrayList<>();
        final Map<String,Entry> byId = new LinkedHashMap<>();
        private boolean sorted;
        Catalog(Context c, List<DayEvent> events, LocalDate today) {
            for (DayEvent event : events) add(event, today, true);
            boolean fallback = automatic.isEmpty() && DayData.get(c).suggestHolidays;
            // Explicit widget picks survive calendar changes. Only automatic suggestions follow the new set.
            String calendar = AppText.get(c).festivalSet;
            for (DayEvent event : festivals(c)) add(event, today, fallback && calendar.equals(event.festivalSet));
        }
        private void add(DayEvent event, LocalDate today, boolean auto) {
            LocalDate date = event.repeat.equals("none") ? event.date : event.next(today);
            if (date == null) return;
            Entry entry = new Entry(event, date, today);
            byId.put(event.id, entry);
            if (auto) automatic.add(entry);
        }
        List<Entry> selected(Context c, int id) {
            JSONArray picks = selection(c, id);
            if (picks.length() == 0) {
                // Hand-picked lists and the editor preview use only the ID lookup.
                if (!sorted) {
                    automatic.sort(Comparator.comparing((Entry e) -> !e.event.pinned)
                            .thenComparing(e -> e.days < 0).thenComparingLong(e -> Math.abs(e.days)));
                    sorted = true;
                }
                return automatic;
            }
            List<Entry> entries = new ArrayList<>();
            for (int i = 0; i < picks.length(); i++) {
                Entry e = byId.get(picks.optString(i));
                if (e != null) entries.add(e);
            }
            return entries;
        }
    }

    // Use the same pair of launcher-supplied dimensions in the editor and on the home screen.
    private static int[] dimensions(Context c, int id, Class<?> type) {
        Bundle size = AppWidgetManager.getInstance(c).getAppWidgetOptions(id);
        int w = size.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH);
        int h = size.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT);
        if (huaweiMode(c) == 1) {
            w = HuaweiLayout.dimension(w,size.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH),0);
            h = HuaweiLayout.dimension(h,size.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT),0);
        }
        if ((multiple(type) || history(type)) && Build.VERSION.SDK_INT >= 31) {
            ArrayList<SizeF> sizes = size.getParcelableArrayList(AppWidgetManager.OPTION_APPWIDGET_SIZES);
            if (sizes != null) {
                SizeF portrait = null;
                for (SizeF s : sizes) {
                    if (s.getWidth() < 60 || s.getHeight() < 60) continue;
                    if (portrait == null || s.getWidth() < portrait.getWidth()
                            || s.getWidth() == portrait.getWidth() && s.getHeight() > portrait.getHeight()) portrait = s;
                }
                if (portrait != null) {
                    w = (int) portrait.getWidth();
                    h = (int) portrait.getHeight();
                }
            }
        }
        if (w <= 0) w = type == Mini.class ? 56 : type == Wide.class || type == ListWide.class || type == HistoryWide.class ? 280 : 130;
        if (h <= 0) h = type == Mini.class || type == DayWidget.class ? 56 : 130;
        return new int[]{w,h};
    }

    private static LocalDate lastRenderedDay;
    static boolean render(Context c, List<DayEvent> events, LocalDate today) {
        Map<Integer,Class<?>> widgets = installed(c);
        if (widgets.isEmpty()) return false;
        Catalog catalog = null;
        AppWidgetManager manager = AppWidgetManager.getInstance(c);
        for (Map.Entry<Integer,Class<?>> item : widgets.entrySet()) {
            int id = item.getKey();
            Class<?> type = item.getValue();
            int[] bounds = dimensions(c, id, type);
            int w = bounds[0], h = bounds[1];
            if (history(type)) {
                boolean wide = type == HistoryWide.class;
                RemoteViews card = HistoryWidget.card(c,id,wide,w,h,today);
                if (wide && !today.equals(lastRenderedDay)) card.setScrollPosition(R.id.history_feed,0);
                manager.updateAppWidget(id,card);
                if (wide && Build.VERSION.SDK_INT < 31)
                    manager.notifyAppWidgetViewDataChanged(id,R.id.history_feed);
                continue;
            }
            if (catalog == null) catalog = new Catalog(c, events, today);
            List<Entry> selected = catalog.selected(c, id);
            if (multiple(type)) {
                WidgetRows.update(c, manager, id, selected, w, h, compactList(c,type));
            } else {
                manager.updateAppWidget(id, card(c, id, type, selected.isEmpty() ? null : selected.get(0), w, h));
            }
        }
        lastRenderedDay = today;
        return true;
    }

    static PendingIntent configure(Context c, int id) {
        Intent intent = new Intent(c, MainActivity.WidgetConfig.class).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id);
        return PendingIntent.getActivity(c, id, intent, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private static RemoteViews card(Context c, int id, Class<?> type, Entry e, int w, int h) {
        boolean mini = type == Mini.class || w < 98;
        boolean big = !mini && h >= 88 && (type != DayWidget.class || w >= 212);
        boolean wide = big && (type == Wide.class || w >= 212);
        DayEvent event = e == null ? null : e.event;
        WidgetStyle style = new WidgetStyle(c, WidgetStyle.raw(c, id), false, event == null ? "sea" : event.scene, 0);
        // Android 11's widget host rejects TextView.setGravity via RemoteViews.
        RemoteViews view = new RemoteViews(c.getPackageName(), mini ? R.layout.widget_card_mini : R.layout.widget_card);
        view.setImageViewBitmap(R.id.widget_art, WidgetArt.render(c, style, event, w, h, mini));
        view.setTextColor(R.id.widget_title, style.ink);
        view.setTextColor(R.id.widget_count, style.digits);
        view.setTextColor(R.id.widget_date, style.ink);
        AppText strings = AppText.get(c);
        String title = e == null ? strings.text(R.string.app_name) : e.event.widgetTitle;
        long days = e == null ? 0 : e.days;
        String number = e == null ? strings.text(R.string.choose)
                : days == 0 ? strings.text(R.string.today) : String.valueOf(Math.abs(days));
        String suffix = days == 0 || mini && days > 0 ? "" : (strings.english && days < 0 ? "" : " ") + strings.unit(days);
        SpannableString count = new SpannableString(number + suffix);
        if (!suffix.isEmpty()) count.setSpan(new RelativeSizeSpan(0.48f), number.length(), count.length(),
                Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        view.setTextViewText(R.id.widget_title, WidgetArt.legible(c,title,style.ink,style.alpha));
        view.setTextViewText(R.id.widget_count, WidgetArt.legible(c,count,style.digits,style.alpha));
        float density = c.getResources().getDisplayMetrics().density;
        float pad = mini ? Math.min(8,w*.13f) : big ? Math.min(wide ? 21 : 16, h * .13f) : Math.min(15,w*.10f);
        int side = Math.round(pad * density);
        view.setViewPadding(R.id.widget_body, side, 0, side, big ? side : 0);
        float titleSize = mini ? Math.min(13, Math.max(10, h/5f)) : big ? Math.min(wide ? 20 : 17, h/7f) : 13;
        float size = big ? Math.min(wide ? 42 : 36, h * .265f) : Math.min(mini ? 27 : 22, h * .45f);
        float dateSize = big ? Math.min(wide ? 13 : 12, h * .095f) : 0;
        Paint measure = new Paint(Paint.ANTI_ALIAS_FLAG);
        measure.setTextLocale(strings.locale);
        measure.setTypeface(Typeface.DEFAULT_BOLD);
        measure.setTextSize(100);
        float units = (measure.measureText(number) + measure.measureText(suffix)*.48f) * .0105f;
        float space = Math.max(20, w - 2*pad - WidgetArt.HOST_TRIM);
        // At large sizes keep the title, number and date within the available line box.
        float scale = Math.min(style.scale, (h - (big ? pad : 0) - Math.min(h*.2f,WidgetArt.HOST_TRIM)) / ((titleSize + size + dateSize)*1.29f));
        float fitTitle = space / Math.max(1,measure.measureText(title)*.0105f);
        view.setTextViewTextSize(R.id.widget_title, DP, Math.min(titleSize * scale,Math.max(mini ? 8 : 10,fitTitle)));
        view.setTextViewTextSize(R.id.widget_count, DP, Math.min(size * scale, (big && !wide && style.mode.equals("cover") ? w*.64f : space)/units));
        view.setViewVisibility(R.id.widget_date, big ? View.VISIBLE : View.GONE);
        if (big) {
            String date = e == null ? "" : strings.date(e.date,true);
            view.setTextViewText(R.id.widget_date, WidgetArt.legible(c,date,style.ink,style.alpha));
            measure.setTypeface(Typeface.DEFAULT);
            view.setTextViewTextSize(R.id.widget_date, DP, Math.min(dateSize * scale,
                    space / Math.max(1,measure.measureText(date)*.0105f)));
        }
        view.setOnClickPendingIntent(android.R.id.background, e == null ? configure(c, id) : DayReceiver.open(c, e.event.id));
        view.setContentDescription(android.R.id.background, e == null ? strings.text(R.string.choose_day) : e.description(strings));
        return view;
    }
}
