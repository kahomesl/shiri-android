package cn.shiri.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.text.SpannableString;
import android.text.Spanned;
import android.text.style.RelativeSizeSpan;
import android.util.LruCache;
import android.util.SizeF;
import java.util.LinkedHashMap;
import java.util.Map;
import android.util.Base64;
import android.widget.LinearLayout;
import org.json.JSONArray;
import org.json.JSONObject;
import org.json.JSONException;
import java.io.ByteArrayOutputStream;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import java.time.LocalDate;
import java.util.Collections;
import java.util.List;
import static cn.shiri.app.DayWidget.Entry;

public final class WidgetRows extends RemoteViewsService {
    // 36dp is a conservative test envelope, not a fixed Huawei system radius.
    static int[] sixInsets(Context c, int w, int h) {
        float system = c.getResources().getDimension(R.dimen.widget_outline_radius)
                / c.getResources().getDisplayMetrics().density;
        int radius = Math.min(Math.min(w,h)/2, Math.max(36,(int)Math.ceil(system)));
        int top = HuaweiLayout.sixTop(h);
        return new int[]{WidgetArt.safeSide(radius,top),top};
    }

    // The outer mask stays fixed. Additional user padding can only move content inwards.
    private static final class Grid {
        final int side, top, width, height;
        Grid(Context c, WidgetStyle style, int w, int h, boolean compact, boolean scrolling) {
            int y = Math.min(22, Math.round(h * .14f));
            int x = WidgetArt.safeSide(WidgetArt.outerRadius(c,w,h),y);
            if (compact && style.lines == 6) {
                int[] insets = sixInsets(c,w,h);
                x = insets[0];
                y = insets[1];
            }
            int extra = Math.min(style.margin, Math.max(0, Math.min((w-2*x-76)/2, (h-2*y-12*style.lines)/2)));
            top = y + extra + (scrolling ? WidgetArt.HOST_TRIM / 2 : 0);
            side = x + extra;
            width = Math.max(24,w-2*side);
            height = Math.max(12,h-2*top);
        }
    }

    // The editor draws detached Android rows with the same layout, font metrics, and
    // image processing as the home screen. No preview configuration is persisted.
    static String preview(Context c, int w, int h, String ids, String json, boolean compact) {
        if (w < 60 || h < 60 || w > 1000 || h > 1000 || ids == null || ids.length()>512
                || json == null || json.length()>512) return "";
        try {
            JSONObject raw = new JSONObject(json);
            if (!WidgetStyle.valid(raw,true)) return "";
            WidgetStyle style = new WidgetStyle(c, raw, true, "sea", 6);
            boolean scrolling = compact && style.lines == 6 && raw.optBoolean("scrolling");
            Grid grid = new Grid(c,style,w,h,compact,scrolling);
            JSONArray selected = new JSONArray(ids);
            if (selected.length() < 1 || selected.length() > style.lines) return "";
            DayWidget.Catalog catalog = new DayWidget.Catalog(c, DayReceiver.read(c), LocalDate.now());
            Strips strips = new Strips(c,style,grid.width,grid.height,scrolling);
            LinearLayout body = new LinearLayout(c);
            body.setOrientation(LinearLayout.VERTICAL);
            for (int i=0;i<style.lines;i++) {
                if (i < selected.length()) {
                    Entry e = catalog.byId.get(selected.getString(i));
                    if (e == null) return "";
                    RemoteViews rv = strips.row(c,e,i,true,true);
                    body.addView(rv.apply(c,body));
                } else body.addView(new View(c),new LinearLayout.LayoutParams(-1,0,1));
            }
            float d = c.getResources().getDisplayMetrics().density;
            int px = Math.round(grid.width*d), py = Math.round(grid.height*d);
            body.measure(View.MeasureSpec.makeMeasureSpec(px,View.MeasureSpec.EXACTLY),
                         View.MeasureSpec.makeMeasureSpec(py,View.MeasureSpec.EXACTLY));
            body.layout(0,0,px,py);
            body.getViewTreeObserver().dispatchOnPreDraw();
            Bitmap frame = WidgetArt.canvasBitmap(c,grid.width,grid.height);
            Canvas g = new Canvas(frame);
            if (style.mode.equals("panel"))
                g.drawBitmap(WidgetArt.listBackground(c,style,null,grid.width,grid.height),0,0,null);
            g.scale(frame.getWidth()/(float)px,frame.getHeight()/(float)py);
            body.draw(g);
            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            frame.compress(Bitmap.CompressFormat.PNG,100,bytes);
            frame.recycle();
            return Base64.encodeToString(bytes.toByteArray(),Base64.NO_WRAP);
        } catch (JSONException | RuntimeException unsupportedHost) {
            return "";
        }
    }

    static void update(Context c, AppWidgetManager manager, int id, List<Entry> rows, int w, int h, boolean compact) {
        WidgetStyle style = WidgetStyle.read(c, id, true);
        boolean fixed = !rows.isEmpty() && rows.size() <= style.lines;
        boolean stream = !fixed && (Build.VERSION.SDK_INT < 31 || rows.size() > 64);
        // Only scrollable rows need an explicit pixel height. If a host adds its
        // own padding, Android can choose the shorter layout at measurement time.
        if (!stream && !rows.isEmpty() && Build.VERSION.SDK_INT >= 31) {
            List<SizeF> sizes = manager.getAppWidgetOptions(id)
                    .getParcelableArrayList(AppWidgetManager.OPTION_APPWIDGET_SIZES);
            if (sizes == null || sizes.isEmpty() || sizes.size() > 4 || rows.size() > 16)
                sizes = Collections.singletonList(new SizeF(w,h));
            if (sizes.size() > 1 || !fixed) {
                Map<SizeF,RemoteViews> layouts = new LinkedHashMap<>();
                for (SizeF size : sizes) {
                    int sw = (int)size.getWidth(), sh = (int)size.getHeight();
                    if (sw < 60 || sh < 60) continue;
                    layouts.put(size,layout(c,id,rows,style,sw,sh,fixed,false,compact));
                    int trim = WidgetArt.HOST_TRIM;
                    if (!fixed && !(compact && style.lines == 6) && sw >= 90 && sh >= 90) {
                        SizeF small = new SizeF(sw-trim,sh-trim);
                        layouts.computeIfAbsent(small,k -> layout(c,id,rows,style,sw,sh-trim,false,false,compact));
                    }
                }
                if (layouts.size() > 1) {
                    manager.updateAppWidget(id,new RemoteViews(layouts));
                    return;
                }
            }
        }
        manager.updateAppWidget(id,layout(c,id,rows,style,w,h,fixed,stream,compact));
        // Android 15+ converts service adapters during update. A second refresh
        // here can race that conversion and reapply the previous collection.
        if (stream && Build.VERSION.SDK_INT < 35) manager.notifyAppWidgetViewDataChanged(id, R.id.widget_rows);
    }

    private static RemoteViews layout(Context c, int id, List<Entry> rows, WidgetStyle style,
                                      int w, int h, boolean fixed, boolean stream, boolean compact) {
        boolean scrolling = compact && style.lines == 6 && rows.size() > style.lines;
        RemoteViews list = new RemoteViews(c.getPackageName(), scrolling ? R.layout.widget_scroll : R.layout.widget_list);
        boolean image = "image".equals(style.mode) || "panel".equals(style.mode);
        // A scrolling row can meet the mask halfway through its height, so
        // protect the entire viewport rectangle, not just the rounded row tips.
        Grid grid = new Grid(c,style,w,h,compact,scrolling);
        float density = c.getResources().getDisplayMetrics().density;
        int x = Math.round(grid.side * density), y = Math.round(grid.top * density);
        // Leave the list/slots themselves full-size. Otherwise a launcher that
        // skips the transparent frame can apply its mask *inside* our padding.
        if (scrolling) {
            // Use the same integer pixel total as Strips, including fractional densities.
            list.setInt(R.id.widget_window,"setHeight",(int)(grid.height*density));
            y = 0;
        } else list.setViewPadding(R.id.widget_slots, x, y, x, y);
        list.setViewPadding(R.id.widget_rows, x, y, x, y);
        list.setViewPadding(R.id.widget_list_bg, x, y, x, y);
        w = grid.width;
        h = grid.height;
        // A single stationary cover sits behind the scrolling collection.
        if (image) {
            list.setImageViewBitmap(R.id.widget_list_bg,
                    WidgetArt.listBackground(c, style, rows.isEmpty() ? null : rows.get(0).event, w, h));
        } else if (rows.isEmpty()) list.setImageViewResource(R.id.widget_list_bg, R.drawable.widget_background);
        else list.setImageViewBitmap(R.id.widget_list_bg, null);
        list.setViewVisibility(R.id.widget_list_bg, image || rows.isEmpty() ? View.VISIBLE : View.GONE);
        if (!scrolling) {
            list.setTextColor(R.id.widget_empty, image ? style.ink : 0xff225bbf);
            list.setTextViewText(R.id.widget_empty,AppText.get(c).text(R.string.choose_day));
            list.setViewVisibility(R.id.widget_empty, rows.isEmpty() ? View.VISIBLE : View.GONE);
            list.setViewVisibility(R.id.widget_rows, rows.isEmpty() ? View.GONE : View.VISIBLE);
            list.setOnClickPendingIntent(R.id.widget_empty, DayWidget.configure(c, id));
            // Some launchers reapply their own padding during an upgrade. For a single page,
            // let the host split its actual content height instead of trusting the reported dp.
            list.setViewVisibility(R.id.widget_slots, fixed ? View.VISIBLE : View.GONE);
            list.removeAllViews(R.id.widget_slots);
        }
        if (fixed) {
            list.setViewVisibility(R.id.widget_rows, View.GONE);
            Strips strips = new Strips(c, style, w, h, false);
            for (int i = 0; i < style.lines; i++) {
                if (i < rows.size()) list.addView(R.id.widget_slots, strips.row(c, rows.get(i), i, true));
                else {
                    RemoteViews blank = new RemoteViews(c.getPackageName(), R.layout.widget_slot);
                    blank.setViewVisibility(R.id.widget_row, View.INVISIBLE);
                    list.addView(R.id.widget_slots, blank);
                }
            }
            return list;
        }
        Intent open = new Intent(c, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        // A collection must fill in the event ID on click. The target activity is explicit.
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 31) flags |= PendingIntent.FLAG_MUTABLE;
        list.setPendingIntentTemplate(R.id.widget_rows, PendingIntent.getActivity(c, id, open, flags));
        // Large collections use the paged adapter to stay within Binder's transaction budget.
        // Keep the combined artwork budget below 640 KB even for a long list.
        if (!stream) {
            RemoteViews.RemoteCollectionItems.Builder items = new RemoteViews.RemoteCollectionItems.Builder()
                    .setViewTypeCount(1);
            Strips strips = new Strips(c, style, w, h, scrolling);
            strips.coverPixels = Math.min(16800,160000/Math.max(1,rows.size()));
            for (int i = 0; i < rows.size(); i++) items.addItem(i, strips.row(c, rows.get(i), i, false));
            list.setRemoteAdapter(R.id.widget_rows, items.build());
        } else {
            Intent intent = new Intent(c, WidgetRows.class)
                    .setData(Uri.parse((scrolling ? "shiri://list/six/" : "shiri://list/dp/") + id + "/" + w + "/" + h))
                    .putExtra("id", id).putExtra("width", w).putExtra("heightDp", h).putExtra("bounded",scrolling);
            list.setRemoteAdapter(R.id.widget_rows, intent);
        }
        return list;
    }

    private static final class Strips {
        final WidgetStyle style;
        final AppText strings;
        final int width, gap, height, inset, titlePad, titleEnd, countEnd, remainder;
        final float font, maxFont;
        final float textWidth, titleWidth;
        final Paint measure = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG);
        final Bitmap background;
        final LruCache<String, Bitmap> covers;
        int coverPixels = 16800;

        Strips(Context c, WidgetStyle style, int w, int h, boolean bounded) {
            this.style = style;
            strings = AppText.get(c);
            boolean image = "image".equals(style.mode);
            float density = c.getResources().getDisplayMetrics().density;
            covers = style.mode.equals("rowCover") || style.mode.equals("panel") ? new LruCache<>(10) : null;
            width = image ? w - 16 : w;
            inset = image ? Math.round(8 * density) : 0;
            titlePad = image ? 0 : Math.round((covers != null ? 4.5f : 7) * density);
            titleEnd = Math.round((covers != null ? 1 : 3) * density);
            countEnd = covers == null ? 0 : Math.round(2 * density);
            textWidth = Math.max(width * .8f,width-WidgetArt.HOST_TRIM);
            titleWidth = textWidth * 1.85f / (covers == null ? 2.85f : 3.53f) - (titlePad + titleEnd) / density;
            measure.setTypeface(Typeface.DEFAULT_BOLD);
            measure.setTextLocale(strings.locale);
            measure.setTextSize(100);
            // Distribute whole-pixel rounding across the rows so no partial strip peeks through.
            boolean compact = style.lines > 4;
            float rowDp = (float) h / style.lines;
            int total = (int) (h * density);
            remainder = total % style.lines;
            gap = Math.round(density * Math.min(4f, rowDp * (compact ? .06f : .078f) * style.spacing));
            height = Math.max(1, total / style.lines - 2 * gap);
            float bodyDp = height / density;
            // With wide spacing a CJK fallback font can need a taller line than
            // Latin digits. Reserve the launcher trim and one pixel of rounding.
            maxFont = Math.max(3f,(bodyDp-(bounded ? 0 : WidgetArt.HOST_TRIM)/(float)style.lines-1/density)/1.46f);
            // A tall, narrow 2x2 must not get larger text just because its rows are taller.
            float normal = Math.min(16, Math.min(rowDp * .48f, w / 12.6f));
            font = Math.min(maxFont, normal * style.scale);
            if (image || covers != null || style.mode.equals("clear")) {
                background = null;
                return;
            }

            // Share one finished glass strip per non-photo collection.
            int bw = Math.min(320, w * 2), bh = Math.max(1, Math.min(96, Math.round(bodyDp * 2)));
            background = Bitmap.createBitmap(bw, bh, Bitmap.Config.ARGB_8888);
            Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
            paint.setColor(style.base);
            if ("gradient".equals(style.mode)) {
                paint.setShader(new LinearGradient(0, 0, bw, 0, style.base, style.accent, Shader.TileMode.CLAMP));
            } else if ("split".equals(style.mode)) {
                float edge = 1.85f / 2.85f;
                paint.setShader(new LinearGradient(0, 0, bw, 0,
                        new int[]{style.base, style.base, style.accent, style.accent},
                        new float[]{0, edge, edge, 1}, Shader.TileMode.CLAMP));
            }
            Canvas canvas = new Canvas(background);
            canvas.drawRect(0,0,bw,bh,paint);
            WidgetArt.stripGlass(canvas,w,bodyDp,style);
        }

        RemoteViews row(Context c, Entry entry, int index, boolean fixed) {
            return row(c,entry,index,fixed,false);
        }

        RemoteViews row(Context c, Entry entry, int index, boolean fixed, boolean preview) {
            RemoteViews row = new RemoteViews(c.getPackageName(), fixed ? R.layout.widget_slot : R.layout.widget_row);
            String number = entry.days == 0 ? strings.text(R.string.today) : String.valueOf(Math.abs(entry.days));
            String suffix = entry.days < 0 ? strings.unit(entry.days) : "";
            String count = number + suffix;
            float units = (measure.measureText(number) + measure.measureText(suffix) * (covers == null ? 1f : .78f)) * .0105f;
            int bottom = gap + (!fixed && index % style.lines < remainder ? 1 : 0);
            row.setViewPadding(R.id.widget_row, inset, gap, inset, bottom);
            row.setViewPadding(R.id.widget_title, titlePad, 0, titleEnd, 0);
            row.setViewPadding(R.id.widget_count, 0, 0, countEnd, 0);
            WidgetStyle colors = style;
            Bitmap art = background;
            row.setViewVisibility(R.id.widget_art_gap, covers == null ? View.GONE : View.VISIBLE);
            if (covers != null) {
                DayEvent e = entry.event;
                if (style.mode.equals("rowCover")) colors = style.forRow(c, e.scene);
                String key = e.scene + "/" + e.photo;
                art = covers.get(key);
                if (art == null) {
                    art = WidgetArt.rowCover(c, colors, e, width, height / c.getResources().getDisplayMetrics().density,coverPixels);
                    covers.put(key, art);
                }
            }
            row.setImageViewBitmap(R.id.widget_row_bg, art);
            if (fixed) {
                if (!preview) row.setOnClickPendingIntent(R.id.widget_row, DayReceiver.open(c, entry.event.id));
            } else if (Build.VERSION.SDK_INT >= 31) {
                row.setViewLayoutHeight(R.id.widget_strip, height, TypedValue.COMPLEX_UNIT_PX);
            } else {
                row.setInt(R.id.widget_title, "setHeight", height);
                row.setInt(R.id.widget_count, "setHeight", height);
            }
            int dp = TypedValue.COMPLEX_UNIT_DIP;
            row.setTextColor(R.id.widget_title, colors.ink);
            row.setTextColor(R.id.widget_count, colors.digits);
            String title = entry.event.widgetTitle;
            if (strings.english && !entry.event.compactTitle.isEmpty() &&
                    measure.measureText(title) * .0104f * Math.min(9, font) > titleWidth - 1)
                title = entry.event.compactTitle;
            float em = Math.max(1, measure.measureText(title) / 100f);
            float fit = (titleWidth - 1) / (em * 1.04f);
            float floor = Math.min(9, textWidth * .067f);
            row.setTextViewTextSize(R.id.widget_title, dp, Math.min(font, Math.max(floor, fit)));
            CharSequence label = count;
            if (covers != null && entry.days < 0) {
                SpannableString past = new SpannableString(count);
                past.setSpan(new RelativeSizeSpan(.78f), number.length(), count.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
                label = past;
            }
            float digitsWidth = (covers == null ? textWidth * .35f : textWidth / 3.53f) - 3;
            float digitSize = Math.min(maxFont, Math.min(font + style.scale, digitsWidth / units));
            row.setTextViewTextSize(R.id.widget_count, dp, digitSize);
            row.setTextViewText(R.id.widget_title, WidgetArt.legible(c,title,colors.ink,colors.alpha));
            row.setTextViewText(R.id.widget_count, WidgetArt.legible(c,label,colors.digits,colors.alpha));
            if (!fixed) row.setOnClickFillInIntent(R.id.widget_row, new Intent().putExtra("eventId", entry.event.id));
            row.setContentDescription(R.id.widget_row, entry.description(strings));
            return row;
        }
    }

    @Override public RemoteViewsFactory onGetViewFactory(Intent intent) {
        int id = intent.getIntExtra("id", 0);
        int width = intent.getIntExtra("width", 130);
        int height = intent.getIntExtra("heightDp", 130);
        boolean bounded = intent.getBooleanExtra("bounded",false);
        Context c = getApplicationContext();
        return new RemoteViewsFactory() {
            private List<Entry> rows = Collections.emptyList();
            private Strips strips;
            @Override public void onCreate() {}
            @Override public void onDataSetChanged() {
                List<Entry> selected = new DayWidget.Catalog(c, DayReceiver.read(c), LocalDate.now()).selected(c, id);
                strips = new Strips(c, WidgetStyle.read(c, id, true), width, height, bounded);
                rows = selected;
            }
            @Override public int getCount() { return rows.size(); }
            @Override public RemoteViews getViewAt(int i) {
                return i >= 0 && i < rows.size() ? strips.row(c, rows.get(i), i, false) : null;
            }
            @Override public RemoteViews getLoadingView() { return null; }
            @Override public int getViewTypeCount() { return 1; }
            @Override public long getItemId(int i) { return i; }
            @Override public boolean hasStableIds() { return false; }
            @Override public void onDestroy() { rows = Collections.emptyList(); strips = null; }
        };
    }
}
