package cn.shiri.app;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PorterDuff;
import android.graphics.PorterDuffXfermode;
import android.graphics.RectF;
import android.graphics.Shader;
import android.text.SpannableString;
import android.text.Spanned;
import android.text.style.TextAppearanceSpan;
import android.util.LruCache;

import java.io.IOException;
import java.io.InputStream;

final class WidgetArt {
    // Reserve room for launchers with a larger outer mask. 48dp is a test
    // envelope, not a claim about any specific version of Samsung One UI.
    static int outerRadius(Context c, int w, int h) {
        float system = c.getResources().getDimension(R.dimen.widget_outline_radius)
                / c.getResources().getDisplayMetrics().density;
        return Math.min(Math.min(w,h) / 2, Math.max(48, (int)Math.ceil(system)));
    }

    // Hosts can inset the widget by another 8dp per edge after a package
    // update. FIT_XY then scales down the bitmap but not the launcher mask.
    static final int HOST_TRIM = 16;
    static float cardRadius(Context c, int w, int h) {
        int edge = Math.min(w,h);
        return Math.min(edge*.5f, outerRadius(c,w,h)*edge/(float)Math.max(1,edge-HOST_TRIM));
    }

    static int safeSide(int radius, int top) {
        int dy = Math.max(0, radius - top);
        int span = Math.max(0, (radius - 1) * (radius - 1) - dy * dy);
        return Math.max(3, (int)Math.ceil(radius - Math.sqrt(span)));
    }

    // RemoteViews cannot sample a launcher's wallpaper. Paint the curved reflections
    // once, in the existing background bitmap. The host still draws all text above it.
    // Coordinates here are dp, even when a strip was rasterized at a capped resolution.
    private static void glass(Canvas canvas, float w, float h, float radius, int alpha, float inset) {
        canvas.save();
        canvas.scale(canvas.getWidth()/w, canvas.getHeight()/h);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        float edge = Math.min(h * .185f, 12f);
        // Fade to zero before reaching either text baseline. The middle keeps the
        // calibrated contrast of the original palette, including custom row colors.
        p.setShader(new LinearGradient(0,0,0,edge,
                new int[]{0xc0ffffff,0x40ffffff,0x00ffffff},
                new float[]{0,.31f,1},Shader.TileMode.CLAMP));
        canvas.drawRect(0,0,w,edge,p);
        p.setShader(new LinearGradient(0,h-edge,0,h,
                new int[]{0x00204776,0x30204776,0x75ddfaff},
                new float[]{0,.73f,1},Shader.TileMode.CLAMP));
        canvas.drawRect(0,h-edge,w,h,p);

        // Clear the outside with antialiasing instead of clipPath's hard stair steps.
        Path corners = new Path();
        corners.addRoundRect(inset,inset,w-inset,h-inset,radius-inset,radius-inset,Path.Direction.CW);
        corners.setFillType(Path.FillType.INVERSE_WINDING);
        p.setShader(null);
        p.setXfermode(new PorterDuffXfermode(PorterDuff.Mode.CLEAR));
        canvas.drawPath(corners,p);
        p.setXfermode(null);
        float stroke = Math.min(.9f, h*.05f), rim = inset + stroke*.5f, r = Math.max(0, radius-rim);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(stroke);
        // Opposing highlights give the rim a curved rather than uniformly outlined edge.
        p.setShader(new LinearGradient(0,0,w,h,
                new int[]{0xe6ffffff,0x42ffffff,0x244776ae,0x54c5f2ff,0xe0ffffff},
                new float[]{0,.25f,.55f,.81f,1},Shader.TileMode.CLAMP));
        canvas.drawRoundRect(rim,rim,w-rim,h-rim,r,r,p);
        canvas.restore();
        if (alpha < 255) canvas.drawColor(alpha << 24,PorterDuff.Mode.DST_IN);
    }

    static void stripGlass(Canvas canvas, float w, float h, WidgetStyle style) {
        glass(canvas,w,h,Math.min(14,h*.48f)*style.curve,style.alpha,0);
    }

    static CharSequence legible(Context c, CharSequence text, int foreground, int alpha) {
        // A light or dark halo follows the user's text color when the wallpaper can
        // show through. Keep it attached to the text, not the fading bitmap.
        if (alpha >= 230 || text.length() == 0) return text;
        SpannableString label = new SpannableString(text);
        int effect = Color.luminance(foreground) > .18f ? R.style.WidgetDarkHalo : R.style.WidgetLightHalo;
        label.setSpan(new TextAppearanceSpan(c,effect),0,text.length(),Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        return label;
    }

    // Use private local files only. A photo may disappear between a save and a refresh.
    private static Bitmap decode(Context context, String scene, String key, int width) {
        boolean photo = scene.equals("photo");
        if (!photo && !scene.matches("[a-zA-Z]+")) return null;
        try (InputStream in = photo ? new Covers(context).open(key) :
                context.getAssets().open("widgets/art/" + scene + ".webp")) {
            BitmapFactory.Options options = new BitmapFactory.Options();
            options.inSampleSize = (photo ? 2 : 1) * (width <= 155 ? 4 : width <= 300 ? 2 : 1);
            return BitmapFactory.decodeStream(in, null, options);
        } catch (IOException missing) {
            return null;
        }
    }

    static Bitmap render(Context c, WidgetStyle style, DayEvent event, int w, int h, boolean mini) {
        return render(c, style, event == null ? null : event.scene, event == null ? "" : event.photo, w, h, mini);
    }

    // Rows request at most 280 × 0.48 pixels, always the quarter-size decode.
    // Keep only bundled thumbnails across previews. Photos never enter this cache.
    private static final LruCache<String, Bitmap> thumbnails = new LruCache<String, Bitmap>(512 * 1024) {
        @Override protected int sizeOf(String key, Bitmap bitmap) { return bitmap.getAllocationByteCount(); }
    };

    // Keep the native text columns over solid color. Only the gap between them
    // receives the picture, with a short fade into the row's palette on each side.
    static Bitmap rowCover(Context c, WidgetStyle style, DayEvent event, int dpWidth, float dpHeight, int pixelBudget) {
        int w = Math.min(280, dpWidth * 2), h = Math.max(1, Math.min(60, Math.round(dpHeight * 2)));
        if (w*h > pixelBudget) {
            double shrink = Math.sqrt(pixelBudget/(double)(w*h));
            w = Math.max(1,(int)(w*shrink));
            h = Math.max(1,(int)(h*shrink));
        }
        Bitmap result = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        if (style.alpha == 0) return result;
        Canvas canvas = new Canvas(result);
        boolean panel = style.mode.equals("panel");
        if (!panel) canvas.drawColor(style.base);
        boolean photo = event.scene.equals("photo");
        Bitmap image = photo ? null : thumbnails.get(event.scene);
        if (image == null) {
            image = decode(c, event.scene, event.photo, Math.round(w * .48f));
            if (image != null && !photo) thumbnails.put(event.scene,image);
        }
        if (image != null) {
            float picture = Math.max(.36f * style.artWidth, dpHeight * 1.72f / dpWidth);
            float width = w * picture, height = h * picture * dpWidth / dpHeight * image.getHeight() / image.getWidth();
            float left = w * .62f - width * (photo ? .5f : .74f);
            float top = (h - height) * .5f;
            Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
            canvas.save();
            float half = .096f * style.artWidth;
            canvas.clipRect((.62f-half) * w, 0, (.62f+half) * w, h);
            canvas.drawBitmap(image, null, new RectF(left, top, left + width, top + height), paint);
            if (photo) image.recycle();
            canvas.restore();
            int base = style.base, clear = base & 0xffffff;
            if (panel) {
                // Mask only the illustration. The shared glass remains continuous between rows.
                paint.setXfermode(new PorterDuffXfermode(PorterDuff.Mode.DST_IN));
                base = Color.TRANSPARENT;
                clear = Color.WHITE;
            }
            paint.setShader(new LinearGradient(0, 0, w, 0, new int[]{base, clear, clear, base},
                    new float[]{.62f-half, .62f-half*.57f, .62f+half*.57f, .62f+half}, Shader.TileMode.CLAMP));
            canvas.drawRect(0, 0, w, h, paint);
        }
        if (panel) {
            canvas.drawColor(style.alpha << 24,PorterDuff.Mode.DST_IN);
        } else stripGlass(canvas,dpWidth,dpHeight,style);
        return result;
    }

    static Bitmap listBackground(Context c, WidgetStyle style, DayEvent first, int w, int h) {
        if ("panel".equals(style.mode)) {
            Bitmap panel = canvasBitmap(c,w,h);
            Canvas g = new Canvas(panel);
            int pw = panel.getWidth(), ph = panel.getHeight();
            Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
            g.drawColor(style.base);
            paint.setShader(new LinearGradient(0,0,pw,ph,new int[]{0x44ffffff,0x08ffffff,0x1e79b6fe},
                    new float[]{0,.47f,1},Shader.TileMode.CLAMP));
            g.drawRect(0,0,pw,ph,paint);
            paint.setShader(null);
            paint.setColor(style.ink);
            paint.setAlpha(44);
            paint.setStrokeWidth(Math.max(1, .4f*ph/h));
            for (int i=1;i<style.lines;i++) {
                float y = ph*i/(float)style.lines;
                g.drawLine(pw*.065f,y,pw*.935f,y,paint);
            }
            glass(g,w,h,Math.min(12, Math.min(w,h)*.15f)*style.curve,style.alpha,0);
            return panel;
        }
        if ("first".equals(style.scene)) return render(c, style, first, w, h, false);
        return render(c, style, style.scene, style.photo, w, h, false);
    }

    static Bitmap canvasBitmap(Context c, int w, int h) {
        // Bound each RemoteViews bitmap even on very large displays.
        float density = Math.min(c.getResources().getDisplayMetrics().density,
                Math.min(680f / w, Math.min(480f / h, (float)Math.sqrt(200000.0 / w / h))));
        int width = Math.max(1, Math.round(w * density)), height = Math.max(1, Math.round(h * density));
        return Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
    }

    private static Bitmap render(Context c, WidgetStyle style, String scene, String key, int w, int h, boolean mini) {
        Bitmap result = canvasBitmap(c, w, h);
        int width = result.getWidth(), height = result.getHeight();
        if (style.alpha == 0) return result;
        Canvas canvas = new Canvas(result);
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
        // A shared list image already sits inside the safe viewport.
        boolean list = style.lines > 0;
        float radius = list ? Math.min(16,Math.min(w,h)*.35f)*style.curve : cardRadius(c,w,h);
        canvas.drawColor(style.base);
        if (style.mode.equals("gradient")) {
            paint.setShader(new LinearGradient(0, 0, width, height, style.base, style.accent, Shader.TileMode.CLAMP));
            canvas.drawRect(0, 0, width, height, paint);
        } else if (scene != null && (style.mode.equals("cover") || style.mode.equals("full") || style.mode.equals("image"))) {
            Bitmap image = decode(c, scene, key, width);
            if (image != null) {
                drawCover(canvas, paint, image, style, scene.equals("photo"), mini);
                image.recycle();
            }
        }
        glass(canvas,w,h,radius,style.alpha,list ? 0 : 1);
        return result;
    }

    private static void drawCover(Canvas canvas, Paint paint, Bitmap image, WidgetStyle style,
                                  boolean photo, boolean mini) {
        float w = canvas.getWidth(), h = canvas.getHeight();
        boolean fade = style.mode.equals("cover");
        float start = fade && !mini ? w * .30f : 0;
        float zoom = Math.max((w - start) / image.getWidth(), h / image.getHeight());
        float iw = zoom * image.getWidth(), ih = zoom * image.getHeight();
        float x = start + (w - start - iw) * (photo ? .5f : .85f), y = (h - ih) * .5f;
        canvas.save();
        canvas.clipRect(start, 0, w, h);
        canvas.drawBitmap(image, null, new RectF(x, y, x + iw, y + ih), paint);
        canvas.restore();

        int tint = style.base & 0xffffff;
        if (style.mode.equals("image")) {
            // Keep both columns legible, including the usually brighter right edge.
            paint.setShader(new LinearGradient(0, 0, w, 0, 0xab000000 | tint, 0x87000000 | tint, Shader.TileMode.CLAMP));
        } else if (mini) {
            int top = (fade ? 0x41000000 : 0x14000000) | tint;
            int bottom = (fade ? 0xf0000000 : 0xa0000000) | tint;
            paint.setShader(new LinearGradient(0, 0, 0, h, top, bottom, Shader.TileMode.CLAMP));
        } else {
            int left = fade ? style.base : (photo ? 0xbe000000 : 0x80000000) | tint;
            paint.setShader(new LinearGradient(w * (fade ? (w < h*1.4 ? .44f : .32f) : .1f), 0, w * (fade ? (w < h*1.4 ? .94f : .8f) : .86f), 0,
                    left, tint, Shader.TileMode.CLAMP));
        }
        canvas.drawRect(0, 0, w, h, paint);
    }
}
