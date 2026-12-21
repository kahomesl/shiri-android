package cn.shiri.app;

import android.content.ContentResolver;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Matrix;
import android.media.ExifInterface;
import android.net.Uri;
import android.util.Base64;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.*;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.WeakHashMap;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;

/** Private photos stay out of the preferences read by the alarm and widget services. */
final class Covers {
    static final int MAX_JSON = 5 * 1024 * 1024;
    private static final int MAX_JPEG = 2 * 1024 * 1024;
    private final File dir;
    private final Context context;
    // A second activity or a removed widget must not reclaim photos while the
    // user is deciding how to merge an import.
    private static final Map<Covers, Set<String>> pending = new WeakHashMap<>();

    Covers(Context context) {
        this.context = context.getApplicationContext();
        dir = new File(context.getFilesDir(), "covers");
    }

    // Subsample before allocating pixels, respect camera orientation and discard EXIF/GPS.
    static String preview(ContentResolver resolver, Uri uri) throws IOException {
        BitmapFactory.Options options = new BitmapFactory.Options();
        options.inJustDecodeBounds = true;
        try (InputStream in = resolver.openInputStream(uri)) {
            BitmapFactory.decodeStream(in, null, options);
        }
        int edge = Math.max(options.outWidth, options.outHeight);
        if (edge <= 0) throw new IOException();
        options.inJustDecodeBounds = false;
        options.inSampleSize = 1;
        while (edge / options.inSampleSize > 2400) options.inSampleSize *= 2;
        int orientation = 1;
        try (InputStream in = resolver.openInputStream(uri)) {
            if (in != null) orientation = new ExifInterface(in).getAttributeInt(ExifInterface.TAG_ORIENTATION, 1);
        } catch (IOException ignored) { /* A valid bitmap can have no readable EXIF. */ }
        Bitmap source;
        try (InputStream in = resolver.openInputStream(uri)) {
            source = BitmapFactory.decodeStream(in, null, options);
        }
        if (source == null) throw new IOException();
        Matrix transform = new Matrix();
        switch (orientation) {
            case 2: transform.setScale(-1, 1); break;
            case 3: transform.setRotate(180); break;
            case 4: transform.setScale(1, -1); break;
            case 5: transform.setRotate(90); transform.postScale(-1, 1); break;
            case 6: transform.setRotate(90); break;
            case 7: transform.setRotate(-90); transform.postScale(-1, 1); break;
            case 8: transform.setRotate(-90); break;
        }
        Bitmap rotated = Bitmap.createBitmap(source, 0, 0, source.getWidth(), source.getHeight(), transform, true);
        if (source != rotated) source.recycle();
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            if (!rotated.compress(Bitmap.CompressFormat.JPEG, 94, out)) throw new IOException();
            return Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
        } finally {
            rotated.recycle();
        }
    }

    private static File named(File dir, String key) throws IOException {
        if (!key.matches("[0-9a-f]{64}")) throw new IOException();
        return new File(dir, key + ".jpg");
    }

    InputStream open(String key) throws IOException {
        return new FileInputStream(named(dir, key));
    }

    static MessageDigest sha256() {
        try {
            return MessageDigest.getInstance("SHA-256");
        } catch (NoSuchAlgorithmException impossible) {
            throw new AssertionError(impossible);
        }
    }

    static String digest(byte[] bytes) {
        return hex(sha256().digest(bytes));
    }

    static String hex(byte[] bytes) {
        StringBuilder out = new StringBuilder();
        for (byte b : bytes) out.append(Integer.toHexString((b & 255) + 256).substring(1));
        return out.toString();
    }

    synchronized String put(byte[] jpeg) throws IOException {
        if (jpeg.length > MAX_JPEG) throw new IOException();
        BitmapFactory.Options bounds = new BitmapFactory.Options();
        bounds.inJustDecodeBounds = true;
        BitmapFactory.decodeByteArray(jpeg, 0, jpeg.length, bounds);
        if (!"image/jpeg".equals(bounds.outMimeType) || bounds.outWidth != 1440 || bounds.outHeight != 880)
            throw new IOException();
        String key = digest(jpeg);
        File file = named(dir, key);
        if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException();
        if (!file.exists()) {
            File tmp = File.createTempFile("crop", ".tmp", dir);
            try {
                try (OutputStream stream = new FileOutputStream(tmp)) { stream.write(jpeg); }
                if (!tmp.renameTo(file)) throw new IOException();
            } finally {
                tmp.delete();
            }
        }
        return key;
    }

    private static void collect(Set<String> keys, JSONObject item) throws IOException, JSONException {
        if (!"photo".equals(item.optString("scene"))) return;
        String key = item.getString("photo");
        if (!key.matches("[0-9a-f]{64}")) throw new IOException();
        keys.add(key);
    }

    static Set<String> photos(String json) throws IOException {
        Set<String> keys = new HashSet<>();
        try {
            JSONObject data = new JSONObject(json);
            JSONArray events = data.getJSONArray("events");
            for (int i = 0; i < events.length(); i++) collect(keys,events.getJSONObject(i));
            JSONArray templates = data.optJSONArray("widgetTemplates");
            for (int i = 0; templates != null && i < templates.length(); i++)
                collect(keys,templates.getJSONObject(i).getJSONObject("style"));
        } catch (JSONException invalid) {
            throw new IOException(invalid);
        }
        return keys;
    }

    boolean hasPendingImport() {
        synchronized (pending) { return pending.containsKey(this); }
    }

    void finishImport() {
        synchronized (pending) {
            if (pending.remove(this) == null) return;
        }
        cleanup(context.getSharedPreferences("days",0).getString("data","{\"events\":[]}"));
    }

    synchronized void cleanup(String json) {
        try {
            File[] files = dir.listFiles();
            if (files == null) return;
            Set<String> live = photos(json);
            synchronized (pending) {
                for (Set<String> incoming : pending.values()) live.addAll(incoming);
            }
            // Live widget backgrounds have their own lifetime outside the date list.
            for (String key : DayWidget.prefs(context).getAll().keySet()) {
                if (!key.startsWith("style:")) continue;
                try {
                    JSONObject style = new JSONObject(DayWidget.prefs(context).getString(key, "{}"));
                    if ("image".equals(style.optString("mode")) && "photo".equals(style.optString("scene")))
                        live.add(style.optString("photo"));
                } catch (JSONException invalid) { return; }
            }
            for (File file : files) {
                String name = file.getName();
                if (name.matches("[0-9a-f]{64}\\.jpg") && !live.contains(name.substring(0, 64)))
                    file.delete();
            }
        } catch (IOException ignored) { /* Keep files if the existing data cannot be read. */ }
    }

    // Plain JSON remains the format for backups without custom photos.
    synchronized void writeBackup(byte[] data, OutputStream out) throws IOException {
        Set<String> keys = photos(new String(data, StandardCharsets.UTF_8));
        if (keys.isEmpty()) { out.write(data); return; }
        try (ZipOutputStream zip = new ZipOutputStream(new BufferedOutputStream(out))) {
            zip.putNextEntry(new ZipEntry("events.json"));
            zip.write(data);
            zip.closeEntry();
            zip.setLevel(0);
            byte[] buffer = new byte[16384];
            for (String key : keys) {
                if (Thread.currentThread().isInterrupted()) throw new InterruptedIOException();
                zip.putNextEntry(new ZipEntry("covers/" + key + ".jpg"));
                MessageDigest checksum = sha256();
                try (InputStream in = open(key)) {
                    int n;
                    while ((n = in.read(buffer)) != -1) {
                        checksum.update(buffer,0,n);
                        zip.write(buffer,0,n);
                    }
                }
                // Never rotate away a valid backup in favor of a damaged local image.
                if (!hex(checksum.digest()).equals(key)) throw new IOException();
                zip.closeEntry();
            }
        }
    }

    private static byte[] readLimited(InputStream in, int limit) throws IOException {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        byte[] buffer = new byte[16384];
        int n;
        while ((n = in.read(buffer)) != -1) {
            if (bytes.size() + n > limit) throw new IOException();
            bytes.write(buffer, 0, n);
        }
        return bytes.toByteArray();
    }

    private static String readJson(InputStream in) throws IOException {
        return StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(readLimited(in, MAX_JSON))).toString();
    }

    synchronized String readBackup(InputStream input) throws IOException {
        BufferedInputStream in = new BufferedInputStream(input);
        in.mark(4);
        boolean packed = in.read() == 'P' && in.read() == 'K';
        in.reset();
        if (!packed) {
            String json = readJson(in);
            if (!photos(json).isEmpty()) throw new IOException();
            return json;
        }
        try (ZipInputStream zip = new ZipInputStream(in)) {
            ZipEntry first = zip.getNextEntry();
            if (first == null || !"events.json".equals(first.getName())) throw new IOException();
            String json = readJson(zip);
            Set<String> missing = photos(json);
            synchronized (pending) { pending.put(this, new HashSet<>(missing)); }
            ZipEntry entry;
            while ((entry = zip.getNextEntry()) != null) {
                String name = entry.getName();
                if (!name.matches("covers/[0-9a-f]{64}\\.jpg")) throw new IOException();
                String key = name.substring(7, 71);
                if (!missing.remove(key)) throw new IOException();
                byte[] jpeg = readLimited(zip, MAX_JPEG);
                if (!digest(jpeg).equals(key)) throw new IOException();
                put(jpeg);
            }
            if (!missing.isEmpty()) throw new IOException();
            return json;
        }
    }
}
