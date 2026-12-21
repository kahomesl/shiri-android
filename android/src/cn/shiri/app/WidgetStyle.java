package cn.shiri.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProviderInfo;
import android.content.Context;
import android.graphics.Color;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;

final class WidgetStyle {
    final String mode, scene, photo;
    final int lines, margin;
    final int base, accent, ink, digits, alpha;
    final float scale, spacing, curve, artWidth;
    private final JSONObject overrides;
    private static JSONObject palette;

    static String key(int id) { return "style:" + id; }

    static JSONObject raw(Context c, int id) {
        try {
            return new JSONObject(DayWidget.prefs(c).getString(key(id), "{}"));
        } catch (JSONException invalid) {
            return new JSONObject();
        }
    }

    static boolean valid(JSONObject style, boolean multi) {
        String mode = style.optString("mode", multi ? "split" : "cover");
        if (!mode.matches(multi ? "split|solid|gradient|image|rowCover|panel|clear" : "cover|full|solid|gradient")) return false;
        int lines = style.optInt("lines", 4);
        if (lines < 4 || lines > 6) return false;
        String scene = style.optString("scene", "first");
        if (!scene.matches("[a-zA-Z]{1,30}")) return false;
        if (scene.equals("photo") && !style.optString("photo").matches("[a-f0-9]{64}")) return false;
        for (String field : new String[]{"base","accent","ink","digits"}) {
            if (style.has(field) && !style.optString(field).matches("#[a-fA-F0-9]{6}")) return false;
        }
        int transparency = style.optInt("transparency", 0);
        int font = style.optInt("font", 100);
        if (multi && (style.optInt("margin") < 0 || style.optInt("margin") > 8
                || style.optInt("spacing") < 0 || style.optInt("spacing") > 200
                || style.optInt("curve") < 0 || style.optInt("curve") > 100
                || style.optInt("artWidth",100) < 60 || style.optInt("artWidth",100) > 100)) return false;
        return transparency >= 0 && transparency <= 100 && font >= 75 && font <= 140;
    }

    private static synchronized JSONArray colors(Context c, String name) {
        if (palette == null) {
            try (BufferedReader in = new BufferedReader(new InputStreamReader(c.getAssets().open("widgets/colors.json")))) {
                palette = new JSONObject(in.readLine());
            } catch (IOException | JSONException invalid) {
                palette = new JSONObject();
            }
        }
        JSONArray colors = palette.optJSONArray(name);
        if (colors != null && colors.length() == 4) return colors;
        return new JSONArray().put("#fbfcff").put("#2e85d7").put("#1b304a").put("#225dcc");
    }

    static WidgetStyle read(Context c, int id, boolean multi) {
        JSONObject style = raw(c, id);
        int lines = 4;
        if (multi && (!style.has("lines") || !style.has("mode"))) {
            AppWidgetProviderInfo info = AppWidgetManager.getInstance(c).getAppWidgetInfo(id);
            if (info != null && DayWidget.ListSmall.class.getName().equals(info.provider.getClassName())) {
                lines = 6;
                if (!style.has("mode") && !DayWidget.prefs(c).contains(String.valueOf(id))) {
                    try { style.put("mode", "rowCover"); } catch (JSONException ignored) {}
                }
            }
        }
        return new WidgetStyle(c, style, multi, "sea", lines);
    }

    WidgetStyle(Context c, JSONObject style, boolean multi, String eventScene, int defaultLines) {
        if (!valid(style, multi)) style = new JSONObject();
        overrides = style;
        mode = style.optString("mode", multi ? "split" : "cover");
        scene = style.optString("scene", "first");
        photo = style.optString("photo", "");
        lines = style.optInt("lines", defaultLines);
        boolean follow = mode.equals("cover") || mode.equals("full") || mode.equals("rowCover");
        JSONArray colors = colors(c, follow ? eventScene : mode);
        base = Color.parseColor(style.optString("base", colors.optString(0)));
        accent = Color.parseColor(style.optString("accent", colors.optString(1)));
        ink = foreground(Color.parseColor(style.optString("ink", colors.optString(2))));
        digits = foreground(Color.parseColor(style.optString("digits", colors.optString(3))));
        int fade = style.optInt("transparency", mode.equals("panel") ? 15 : 0);
        alpha = mode.equals("clear") ? 0 : Math.round(255 * (100 - fade) / 100f);
        margin = style.optInt("margin",0);
        spacing = style.optInt("spacing",100) / 100f;
        curve = style.optInt("curve",100) / 100f;
        artWidth = style.optInt("artWidth",100) / 100f;
        scale = style.optInt("font", 100) / 100f;
    }

    WidgetStyle forRow(Context c, String eventScene) {
        return new WidgetStyle(c, overrides, true, eventScene, lines);
    }

    // A custom color can work on a light row but disappear on a dark one.
    private int foreground(int requested) {
        if (!mode.equals("rowCover") && !mode.equals("panel")) return requested;
        return readableOn(base,requested);
    }

    int historyColor(String key, int requested) {
        if (overrides.has(key)) return requested;
        int background = !mode.equals("gradient") ? base : Color.rgb(
                (Color.red(base)+Color.red(accent))/2, (Color.green(base)+Color.green(accent))/2,
                (Color.blue(base)+Color.blue(accent))/2);
        return readableOn(background,requested);
    }

    private static int readableOn(int base, int requested) {
        float bg = Color.luminance(base) + .05f, fg = Color.luminance(requested) + .05f;
        if (Math.max(bg, fg) >= 4.5f * Math.min(bg, fg)) return requested;
        return bg > .229f ? Color.BLACK : Color.WHITE;
    }
}
