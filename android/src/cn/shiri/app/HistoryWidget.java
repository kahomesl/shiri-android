package cn.shiri.app;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.text.Layout;
import android.text.StaticLayout;
import android.text.TextPaint;
import android.text.TextUtils;
import android.util.Base64;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.time.LocalDate;

/** One local calendar day. Only the header and background stay fixed on the scrollable card. */
final class HistoryWidget {
    private static String cachedKey;
    private static JSONArray cachedRows;
    private static Bitmap book;

    static synchronized JSONArray entries(Context c, LocalDate day) {
        String language = AppText.get(c).language;
        String key = ("zh-CN".equals(language) ? "" : "-" + language) + "/" + day.toString().substring(5);
        if (key.equals(cachedKey)) return cachedRows;
        try (BufferedReader in = new BufferedReader(new InputStreamReader(c.getAssets().open("widgets/history"+key+".json")))) {
            cachedRows = new JSONArray(in.readLine());
            cachedKey = key;
            return cachedRows;
        } catch (IOException | JSONException invalid) {
            return new JSONArray();
        }
    }

    private static synchronized Bitmap illustration(Context c) {
        if (book == null) {
            try (InputStream in = c.getAssets().open("widgets/history-book.png")) {
                book = BitmapFactory.decodeStream(in);
            } catch (IOException ignored) { return null; }
        }
        return book;
    }

    static boolean valid(JSONObject style) {
        return style.optString("mode","gradient").matches("gradient|solid|image") && WidgetStyle.valid(style, true);
    }

    static WidgetStyle style(Context c, JSONObject raw) {
        if (!valid(raw)) raw = new JSONObject();
        try {
            if (!raw.has("mode")) raw.put("mode","gradient");
            if ("image".equals(raw.optString("mode")) && "first".equals(raw.optString("scene","first")))
                raw.put("scene","sea");
        } catch (JSONException impossible) { throw new AssertionError(impossible); }
        return new WidgetStyle(c, raw, true, "sea", 0);
    }

    static RemoteViews card(Context c, int id, boolean wide, int w, int h, LocalDate today) {
        WidgetStyle style = style(c, WidgetStyle.raw(c,id));
        Bitmap card = WidgetArt.listBackground(c,style,null,w,h);
        HistoryRows.Feed feed = wide ? new HistoryRows.Feed(c,today,style,w,h) : null;
        String description = new HistoryWidget(card,w,h,style).draw(c,feed,today,false);
        RemoteViews views = new RemoteViews(c.getPackageName(),wide ? R.layout.widget_history_wide : R.layout.widget_history);
        if (wide) feed.bind(c,views,id,w,h);
        int image = wide ? R.id.widget_art : android.R.id.background;
        views.setImageViewBitmap(image,card);
        views.setContentDescription(image,description);
        views.setOnClickPendingIntent(image,DayReceiver.open(c,"history"));
        return views;
    }

    static String preview(Context c, boolean wide, int w, int h, String json) {
        JSONObject raw;
        try { raw = new JSONObject(json); } catch (JSONException invalid) { return ""; }
        Bitmap layer = WidgetArt.canvasBitmap(c,w,h);
        WidgetStyle style = style(c,raw);
        LocalDate day = LocalDate.now();
        new HistoryWidget(layer,w,h,style).draw(c,wide ? new HistoryRows.Feed(c,day,style,w,h) : null,day,true);
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        layer.compress(Bitmap.CompressFormat.PNG,100,bytes);
        layer.recycle();
        return Base64.encodeToString(bytes.toByteArray(), Base64.NO_WRAP);
    }

    private final Canvas canvas;
    private final WidgetStyle style;
    private final float w,h,dp,tight;
    private final int ink,digits;
    private final TextPaint text = new TextPaint(Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG);

    private HistoryWidget(Bitmap target, int width, int height, WidgetStyle style) {
        canvas = new Canvas(target);
        this.style = style;
        ink = style.historyColor("ink",style.ink);
        digits = style.historyColor("digits",style.digits);
        tight = Math.max(0,(style.scale-1)/.4f);
        w = target.getWidth();
        h = target.getHeight();
        dp = Math.min(w/width,h/height);
        text.setFilterBitmap(true);
    }

    private String draw(Context c, HistoryRows.Feed feed, LocalDate day, boolean preview) {
        AppText strings = AppText.get(c);
        text.setTextLocale(strings.locale);
        String date = strings.date(day,false);
        String title = strings.text(R.string.history_title);
        JSONArray all = feed == null ? entries(c,day) : feed.rows;
        if (all.length() == 0) {
            label(title, w*.1f,h*.5f,16*dp, w*.8f,ink,true);
            return title;
        }
        if (feed != null) {
            timeline(c,title,date,feed,preview);
            return strings.text(R.string.history_list_desc,title,date,all.length());
        }
        JSONArray first = all.optJSONArray(0);
        feature(c,strings,date,first);
        return strings.text(R.string.history_single_desc,title,date,first.optInt(0),first.optString(1));
    }

    private void foreground(int color) {
        text.setColor(color);
        if (style.alpha < 230) text.setShadowLayer(dp,0,dp*.25f,
                Color.luminance(color) > .18f ? 0xdb081521 : 0xecffffff);
    }

    private void label(String s, float x, float center, float size, float max, int color, boolean bold) {
        foreground(color);
        text.setTypeface(bold ? Typeface.DEFAULT_BOLD : Typeface.DEFAULT);
        text.setTextSize(size);
        float width = text.measureText(s);
        if (width > max) text.setTextSize(size * max / width);
        canvas.drawText(s,x,center-(text.ascent()+text.descent())*.5f,text);
    }

    private void icon(Context c, float x, float top, float size) {
        Bitmap image = illustration(c);
        text.clearShadowLayer();
        if (image != null) canvas.drawBitmap(image,null,new RectF(x,top,x+size,top+size*.875f),text);
    }

    private StaticLayout wrap(String s, float width, float font, int lines) {
        foreground(ink);
        text.setTypeface(Typeface.DEFAULT);
        text.setTextSize(font);
        return StaticLayout.Builder.obtain(s,0,s.length(),text,Math.max(1,(int)width))
                .setBreakStrategy(Layout.BREAK_STRATEGY_BALANCED)
                .setMaxLines(lines).setEllipsize(TextUtils.TruncateAt.END)
                .setIncludePad(false).setLineSpacing(0,1.11f-.07f*tight).build();
    }

    private void paragraph(StaticLayout block, float x, float y) {
        canvas.save();
        canvas.translate(x,y);
        block.draw(canvas);
        canvas.restore();
    }

    private void feature(Context c, AppText strings, String date, JSONArray event) {
        float pad = Math.min(17*dp,Math.min(w,h)*.092f)-tight*dp;
        // Keep the illustration, first title and last line inside all four arcs.
        float radius = WidgetArt.cardRadius(c,Math.round(w/dp),Math.round(h/dp));
        pad = Math.max(pad, (radius*.293f+1)*dp);
        float inside = w-2*pad;
        float icon = Math.min(49*dp,Math.min(inside*.36f,h*.275f));
        float header = Math.min(42*dp,h*.236f);
        float year = Math.min(h*.165f,22*dp*style.scale);
        float gap = Math.min(8*dp,h*.04f)*(1-.34f*tight);
        float space = h-2*pad-header-year-2*gap;
        float font = Math.min(15*dp,Math.min(w/10.9f,h/11.4f))*style.scale;
        StaticLayout block;
        while (true) {
            block = wrap(event.optString(1),inside,font,Integer.MAX_VALUE);
            if (block.getHeight() <= space) break;
            if (font <= 8*dp) {
                int lines = block.getLineCount();
                while (lines > 1 && block.getLineBottom(lines-1) > space) lines--;
                block = wrap(event.optString(1),inside,font,lines);
                break;
            }
            font -= .25f*dp;
        }
        float extra = Math.max(0,space-block.getHeight());
        float top = pad+extra*.18f;
        float y = top+header+gap+extra*.36f;
        paragraph(block,pad,y+year+gap+extra*.16f);
        label(strings.text(R.string.history_short),pad,top+header*.24f,Math.min(header*.46f,14*dp*style.scale),inside-icon,ink,true);
        label(date,pad,top+header*.78f,Math.min(header*.39f,11.5f*dp*style.scale),inside-icon,ink,false);
        icon(c,w-pad-icon,top+(header-icon*.875f)/2,icon);
        String number = event.optString(0);
        label(number,pad,y+year*.5f,year,inside*.77f,digits,true);
        if (!strings.english) label("年",pad+text.measureText(number)+3*dp,y+year*.6f,year*.62f,inside*.2f,digits,true);
    }

    private void timeline(Context c, String title, String date, HistoryRows.Feed feed, boolean preview) {
        float pad = feed.pad*dp, top = feed.top*dp, header = feed.header*dp;
        float titleSize = Math.min(header*.7f,15.5f*dp*style.scale);
        float dateSize = Math.min(header*.60f,12.5f*dp*style.scale);
        text.setTypeface(Typeface.DEFAULT);
        text.setTextSize(dateSize);
        float dateX = w-pad-text.measureText(date);
        icon(c,pad,top+header*.0625f,header);
        label(title+" · "+feed.rows.length(),pad+header+6*dp,top+header/2,titleSize,dateX-pad-header-12*dp,ink,true);
        label(date,dateX,top+header/2,dateSize,w-pad-dateX,ink,false);
        if (!preview) return;
        float y = top+header, column = (w-2*pad)/5.3f;
        canvas.save();
        canvas.clipRect(pad,y,w-pad,h-top);
        for (int i=0;i<feed.rows.length() && y<h-top;i++) {
            JSONArray item = feed.rows.optJSONArray(feed.order[i]);
            StaticLayout block = wrap(item.optString(1),w-2*pad-column,feed.font*dp,Integer.MAX_VALUE);
            float height = Math.max(block.getHeight(),feed.year*dp*1.18f);
            float center = y+feed.gap*dp+height/2;
            paragraph(block,pad+column,center-block.getHeight()*.5f);
            label(item.optString(0),pad,center,feed.year*dp,column, digits,true);
            y+=height+2*feed.gap*dp;
        }
        canvas.restore();
    }
}
