package cn.shiri.app;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.UriPermission;
import android.database.Cursor;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.provider.OpenableColumns;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
import java.io.InterruptedIOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.security.DigestOutputStream;
import java.security.MessageDigest;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.Consumer;

/** A user-granted document tree. Permissions and retention records never leave this installation. */
public final class BackupJob extends JobService {
    private static final int JOB = 230;
    private static final int ACCESS = Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
    private static final String EMPTY = "{\"version\":1,\"language\":\"zh-CN\",\"festivalSet\":\"cn\","
            + "\"events\":[],\"theme\":\"auto\",\"holidays\":true,\"order\":\"near\"}";
    private static final AtomicBoolean busy = new AtomicBoolean();
    private Thread worker;

    private static SharedPreferences state(Context c) {
        return c.getSharedPreferences("auto_backup",MODE_PRIVATE);
    }

    // Preserve imported templates too. Android assigns new widget IDs on a new phone.
    static byte[] snapshot(Context c, String data) throws JSONException, IOException {
        if (data == null) data = c.getSharedPreferences("days",MODE_PRIVATE).getString("data",EMPTY);
        JSONObject root = new JSONObject(data);
        if (root.getInt("version") != 1 || root.optJSONArray("events") == null) throw new IOException();
        JSONArray templates = root.optJSONArray("widgetTemplates");
        if (templates == null) templates = new JSONArray();
        Set<String> seen = new HashSet<>();
        for (int i=0; i<templates.length(); i++) seen.add(templates.getJSONObject(i).toString());
        JSONArray widgets = DayWidget.configs(c);
        for (int i=0; i<widgets.length(); i++) {
            JSONObject w = widgets.getJSONObject(i);
            if (!w.optBoolean("configured")) continue;
            JSONObject style = w.getJSONObject("style");
            // Older widgets may still reference a discarded photo after switching modes.
            if (!"image".equals(style.optString("mode"))) {
                style.remove("scene");
                style.remove("photo");
            }
            JSONObject template = new JSONObject().put("kind",w.getString("kind"))
                    .put("picks",w.getJSONArray("picks")).put("style",style);
            if (seen.add(template.toString())) templates.put(template);
        }
        if (templates.length()>0) root.put("widgetTemplates",templates);
        byte[] bytes = root.toString().getBytes(StandardCharsets.UTF_8);
        if (bytes.length>Covers.MAX_JSON) throw new IOException();
        return bytes;
    }

    static boolean packed(byte[] data) throws IOException {
        return !Covers.photos(new String(data,StandardCharsets.UTF_8)).isEmpty();
    }

    static String status(Context c) {
        SharedPreferences p = state(c);
        String tree = p.getString("tree","");
        boolean lost = !tree.isEmpty() && !granted(c,tree);
        String label = p.getString("folder","");
        if (p.getBoolean("primary",false)) label = AppText.get(c).text(R.string.device_storage) + "/" + label;
        try {
            return new JSONObject().put("enabled",!tree.isEmpty()).put("permissionLost",lost)
                    .put("failed",lost || p.getBoolean("failed",false)).put("busy",busy.get())
                    .put("last",p.getLong("last",0)).put("file",p.getString("file",""))
                    .put("folder",label).toString();
        } catch (JSONException impossible) { throw new AssertionError(impossible); }
    }

    private static boolean granted(Context c, String tree) {
        try {
            for (UriPermission grant : c.getContentResolver().getPersistedUriPermissions()) {
                if (tree.equals(grant.getUri().toString()) && grant.isReadPermission() && grant.isWritePermission())
                    return true;
            }
        } catch (SecurityException unavailable) { return false; }
        return false;
    }

    static void schedule(Context c) {
        if (!state(c).contains("tree")) return;
        if (!ensureJob(c)) state(c).edit().putBoolean("failed",true).apply();
    }

    private static boolean ensureJob(Context c) {
        try {
            JobScheduler jobs = c.getSystemService(JobScheduler.class);
            if (jobs.getPendingJob(JOB) != null) return true;
            JobInfo job = new JobInfo.Builder(JOB,new ComponentName(c,BackupJob.class))
                    .setPersisted(true).setPeriodic(TimeUnit.DAYS.toMillis(1)).build();
            return jobs.schedule(job) == JobScheduler.RESULT_SUCCESS;
        } catch (RuntimeException unavailable) { return false; }
    }

    private static String name(ContentResolver resolver, Uri uri) throws IOException {
        try (Cursor cursor = resolver.query(uri,new String[]{OpenableColumns.DISPLAY_NAME},null,null,null)) {
            if (cursor == null || !cursor.moveToFirst() || cursor.isNull(0)) throw new IOException();
            return cursor.getString(0);
        }
    }

    private static void release(ContentResolver resolver, String uri) {
        if (uri.isEmpty()) return;
        try { resolver.releasePersistableUriPermission(Uri.parse(uri),ACCESS); }
        catch (SecurityException revoked) { /* Already unavailable. */ }
    }

    private static Uri folder(Uri tree) {
        return DocumentsContract.buildDocumentUriUsingTree(tree,DocumentsContract.getTreeDocumentId(tree));
    }

    private static void select(Context c, Uri tree) throws IOException {
        if (!DocumentsContract.isTreeUri(tree)) throw new IOException();
        SharedPreferences p = state(c);
        ContentResolver resolver = c.getContentResolver();
        String old = p.getString("tree","");
        String label = name(resolver,folder(tree));
        String id = DocumentsContract.getTreeDocumentId(tree);
        boolean primary = false;
        if ("com.android.externalstorage.documents".equals(tree.getAuthority()) && id.contains(":")) {
            primary = id.startsWith("primary:");
            label = primary ? id.substring(id.indexOf(':')+1) : id.replaceFirst(":","/");
        }
        resolver.takePersistableUriPermission(tree,ACCESS);
        if (!granted(c,tree.toString()) || !ensureJob(c)) {
            if (!old.equals(tree.toString())) release(resolver,tree.toString());
            throw new IOException();
        }
        SharedPreferences.Editor change = p.edit();
        if (!old.equals(tree.toString())) change.clear();
        if (!change.putString("tree",tree.toString()).putString("folder",label)
                .putBoolean("primary",primary).commit()) throw new IOException();
        if (!old.equals(tree.toString())) release(resolver,old);
    }

    static void disable(Context c) {
        if (!busy.compareAndSet(false,true)) return;
        try {
            SharedPreferences p = state(c);
            String old = p.getString("tree","");
            p.edit().clear().commit();
            c.getSystemService(JobScheduler.class).cancel(JOB);
            release(c.getContentResolver(),old);
        } finally { busy.set(false); }
    }

    private static String checksum(ContentResolver resolver, Uri uri) throws IOException {
        MessageDigest hash = Covers.sha256();
        try (InputStream in = resolver.openInputStream(uri)) {
            if (in == null) throw new IOException();
            byte[] buffer = new byte[32768];
            int n;
            while ((n=in.read(buffer))!=-1) {
                if (Thread.currentThread().isInterrupted()) throw new InterruptedIOException();
                hash.update(buffer,0,n);
            }
        }
        return Covers.hex(hash.digest());
    }

    // Never enumerate a folder or delete by prefix. Even for our recorded URIs,
    // keep any older file whose name or bytes may have changed outside Shiri.
    private static void retire(ContentResolver resolver, JSONObject old) {
        try {
            Uri uri = Uri.parse(old.getString("uri"));
            if (old.getString("file").equals(name(resolver,uri))
                    && old.getString("digest").equals(checksum(resolver,uri)))
                DocumentsContract.deleteDocument(resolver,uri);
        } catch (JSONException | IOException | RuntimeException missingOrChanged) { /* Retention is best effort. */ }
    }

    private static void write(Context c, boolean force) throws IOException, JSONException {
        SharedPreferences p = state(c);
        String folder = p.getString("tree","");
        if (folder.isEmpty()) throw new IOException();
        if (!granted(c,folder)) throw new IOException();
        ContentResolver resolver = c.getContentResolver();
        byte[] data = snapshot(c,null);
        String fingerprint = Covers.digest(data);
        JSONArray owned = new JSONArray(p.getString("owned","[]"));
        if (!force && fingerprint.equals(p.getString("fingerprint","")) && owned.length()>0) {
            JSONObject latest = owned.getJSONObject(owned.length()-1);
            try {
                if (latest.getString("file").equals(name(resolver,Uri.parse(latest.getString("uri"))))) return;
            } catch (IOException absent) { /* A deleted or moved backup can be recreated. */ }
        }
        boolean zip = packed(data);
        String stamp = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss",Locale.ROOT));
        String filename = "Shiri-" + stamp + "-" + UUID.randomUUID().toString().substring(0,8)
                + (zip ? ".zip" : ".json");
        if (Thread.currentThread().isInterrupted()) throw new InterruptedIOException();
        Uri doc = DocumentsContract.createDocument(resolver,folder(Uri.parse(folder)),
                zip ? "application/zip" : "application/json",filename);
        if (doc == null) throw new IOException();
        boolean verified = false;
        try {
            MessageDigest hash = Covers.sha256();
            try (OutputStream out = resolver.openOutputStream(doc,"w")) {
                if (out == null) throw new IOException();
                new Covers(c).writeBackup(data,new DigestOutputStream(out,hash));
            }
            String digest = Covers.hex(hash.digest());
            if (!digest.equals(checksum(resolver,doc))) throw new IOException();
            verified = true;
            String actual = name(resolver,doc);
            owned.put(new JSONObject().put("uri",doc.toString()).put("file",actual).put("digest",digest));
            JSONObject oldest = owned.length()>7 ? (JSONObject)owned.remove(0) : null;
            boolean saved = p.edit().putLong("last",System.currentTimeMillis()).putString("file",actual)
                    .putString("fingerprint",fingerprint).putString("owned",owned.toString()).commit();
            if (!saved) throw new IOException();
            if (oldest != null) retire(resolver,oldest);
        } finally {
            if (!verified) {
                try { DocumentsContract.deleteDocument(resolver,doc); }
                catch (IOException | RuntimeException missing) { /* Only the new partial file. */ }
            }
        }
    }

    private static boolean run(Context c, Uri tree, boolean force) {
        boolean success = false;
        try {
            if (tree != null) select(c,tree);
            write(c,force);
            success = true;
        } catch (IOException | JSONException | RuntimeException failed) {
            // No sensitive provider paths or event contents in diagnostics.
        } finally {
            state(c).edit().putBoolean("failed",!success).apply();
            busy.set(false);
        }
        return success;
    }

    static void manual(Context c, Uri tree, Consumer<Boolean> finished) {
        if (!busy.compareAndSet(false,true)) return;
        new Thread(() -> finished.accept(run(c,tree,true)),"ShiriBackup").start();
    }

    @Override public boolean onStartJob(JobParameters params) {
        if (!state(this).contains("tree") || !busy.compareAndSet(false,true)) return false;
        worker = new Thread(() -> {
            boolean success = run(getApplicationContext(),null,false);
            if (!Thread.currentThread().isInterrupted()) jobFinished(params,!success);
        },"ShiriDailyBackup");
        worker.start();
        return true;
    }

    @Override public boolean onStopJob(JobParameters params) {
        if (worker != null) worker.interrupt();
        return true;
    }
}
