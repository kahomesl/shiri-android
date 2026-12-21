package cn.shiri.app;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.HashMap;
import javax.net.ssl.HttpsURLConnection;

/** User-initiated GitHub Releases checks. No credentials or event data are sent. */
final class Updates {
    static final int PERMISSION = 7; // MainActivity uses 1–6 for document pickers and notifications.
    private static final String REPO = "kahomesl/shiri-android";
    private static final String LATEST = "https://api.github.com/repos/" + REPO + "/releases/latest";
    private final MainActivity activity;
    private final Handler main = new Handler(Looper.getMainLooper());
    private int sequence, dialogId;
    private Runnable onAccept;
    private File pending;
    private volatile boolean closed;

    Updates(MainActivity a) { activity = a; }

    private String text(int id, Object... args) { return AppText.get(activity).text(id,args); }

    private void discard() {
        if (pending != null) pending.delete();
        pending = null;
    }

    void close() {
        closed = true;
        onAccept = null;
        dialogId = 0;
        discard();
    }

    // All dialog transitions run on the UI thread. Only the native side holds the action.
    private void show(String title, String message, String action, String cancel, Runnable next) {
        sequence = sequence == Integer.MAX_VALUE ? 1 : sequence + 1;
        dialogId = sequence;
        onAccept = next;
        HashMap<String,Object> fields = new HashMap<>();
        fields.put("id", dialogId);
        fields.put("title", title);
        fields.put("message", message);
        fields.put("action", action);
        fields.put("cancel", cancel);
        activity.updateDialog(new JSONObject(fields));
    }

    private void dismiss() {
        onAccept = null;
        dialogId = 0;
        activity.updateDialog(null);
    }

    void reply(int id, boolean accepted) {
        if (closed || id != dialogId || onAccept == null) return;
        Runnable next = onAccept;
        dismiss();
        if (accepted) next.run();
        else discard();
    }

    private void message(String text) {
        show(text(R.string.check_updates), text, text(R.string.understood), "", () -> {});
    }

    private void progress(String text) {
        show(text(R.string.check_updates), text, "", "", null);
    }

    private static byte[] small(InputStream in) throws IOException {
        try (InputStream source = in; ByteArrayOutputStream bytes = new ByteArrayOutputStream()) {
            byte[] block = new byte[1024];
            for (int n; (n = source.read(block)) != -1;) {
                if (bytes.size()+n > 256 * 1024) throw new IOException();
                bytes.write(block,0,n);
            }
            return bytes.toByteArray();
        }
    }

    // Follow only HTTPS redirects to GitHub's release file hosts.
    private static HttpsURLConnection connect(String address) throws IOException {
        URL url = new URL(address);
        for (int redirect = 0; redirect <= 4; redirect++) {
            String host = url.getHost();
            if (!"https".equals(url.getProtocol()) || url.getUserInfo()!=null ||
                    (url.getPort()!=-1 && url.getPort()!=443) ||
                    !(host.equals("api.github.com") || host.equals("github.com") ||
                      host.equals("release-assets.githubusercontent.com") ||
                      host.equals("objects.githubusercontent.com") ||
                      host.equals("github-releases.githubusercontent.com"))) throw new IOException();
            HttpsURLConnection link = (HttpsURLConnection)url.openConnection();
            link.setInstanceFollowRedirects(false);
            link.setConnectTimeout(10000);
            link.setReadTimeout(25000);
            link.setUseCaches(false);
            link.setRequestProperty("User-Agent","Shiri-Android");
            link.setRequestProperty("Accept-Encoding","identity");
            if (host.equals("api.github.com")) link.setRequestProperty("Accept","application/vnd.github+json");
            int status;
            try { status = link.getResponseCode(); }
            catch (IOException failed) { link.disconnect(); throw failed; }
            if (status==200) return link;
            String location = link.getHeaderField("Location");
            link.disconnect();
            if (!(status==301 || status==302 || status==303 || status==307 || status==308)
                    || location==null) throw new IOException();
            url = new URL(url,location);
        }
        throw new IOException();
    }

    private static boolean newer(String offered, String current) {
        String[] a = offered.split("\\."), b = current.split("\\.");
        for (int i=0; i<3; i++) {
            int delta = Integer.parseInt(a[i])-Integer.parseInt(b[i]);
            if (delta!=0) return delta>0;
        }
        return false;
    }

    void check() {
        if (closed || dialogId != 0 || pending != null) return;
        progress(text(R.string.checking));
        new Thread(() -> {
            try {
                HttpsURLConnection link = connect(LATEST);
                JSONObject info;
                try {
                    info = new JSONObject(new String(small(link.getInputStream()), StandardCharsets.UTF_8));
                } finally { link.disconnect(); }
                String tag = info.getString("tag_name");
                if (!tag.matches("v[0-9]{1,6}\\.[0-9]{1,6}\\.[0-9]{1,6}") ||
                        info.optBoolean("draft") || info.optBoolean("prerelease")) throw new IOException();
                String version = tag.substring(1);
                String assetName = "shiri-"+version+".apk";
                String address = "https://github.com/"+REPO+"/releases/download/"+tag+"/"+assetName;
                JSONArray assets = info.getJSONArray("assets");
                JSONObject apk = null;
                for (int i=0; i<assets.length(); i++) {
                    JSONObject item = assets.getJSONObject(i);
                    if (assetName.equals(item.optString("name")) && address.equals(item.optString("browser_download_url"))
                            && "uploaded".equals(item.optString("state"))) apk = item;
                }
                if (apk == null) throw new IOException();
                int size = apk.getInt("size");
                String digest = apk.getString("digest");
                if (size<1 || size>64*1024*1024 || !digest.matches("sha256:[a-f0-9]{64}")) throw new IOException();
                PackageInfo current = activity.getPackageManager().getPackageInfo(activity.getPackageName(),0);
                boolean available = newer(version,current.versionName);
                main.post(() -> {
                    if (closed) return;
                    if (!available) {
                        message(text(R.string.up_to_date, current.versionName));
                        return;
                    }
                    show(text(R.string.new_version, version), text(R.string.update_info, current.versionName),
                            text(R.string.download_update), text(R.string.cancel),
                            () -> download(address,version,size,digest.substring(7)));
                });
            } catch (Exception failed) {
                main.post(() -> {
                    if (closed) return;
                    message(text(R.string.check_failed));
                });
            }
        }).start();
    }

    private static Signature[] signers(PackageInfo info) {
        return Build.VERSION.SDK_INT >= 28 ? info.signingInfo.getApkContentsSigners() : info.signatures;
    }

    private void verify(File file, String version) throws Exception {
        PackageManager pm = activity.getPackageManager();
        int flags = Build.VERSION.SDK_INT >= 28 ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
        PackageInfo current = pm.getPackageInfo(activity.getPackageName(),flags);
        PackageInfo update = pm.getPackageArchiveInfo(file.getPath(),flags);
        if (update == null || !current.packageName.equals(update.packageName) ||
                update.versionCode <= current.versionCode || !version.equals(update.versionName) ||
                signers(current).length == 0 || !Arrays.equals(signers(current),signers(update))) throw new IOException();
    }

    private void download(String address, String version, int size, String hash) {
        progress(text(R.string.downloading));
        new Thread(() -> {
            File file = null;
            try {
                if (closed) return;
                file = File.createTempFile("shiri-", ".apk", activity.getCacheDir());
                MessageDigest digest = MessageDigest.getInstance("SHA-256");
                HttpsURLConnection link = connect(address);
                try {
                    if (link.getContentLengthLong() >= 0 && link.getContentLengthLong()!=size) throw new IOException();
                    try (InputStream in = link.getInputStream(); OutputStream out = new FileOutputStream(file)) {
                        byte[] data = new byte[32768];
                        int total = 0;
                        for (int n; (n = in.read(data))!=-1;) {
                            if (closed || (total+=n)>size) throw new IOException();
                            digest.update(data,0,n);
                            out.write(data,0,n);
                        }
                        if (total!=size) throw new IOException();
                    }
                } finally { link.disconnect(); }
                StringBuilder actual = new StringBuilder();
                for (byte b : digest.digest()) actual.append(Integer.toHexString((b&255)+256).substring(1));
                if (!hash.contentEquals(actual)) throw new IOException();
                verify(file,version);
                File apk = file;
                main.post(() -> {
                    if (closed) { apk.delete(); return; }
                    pending = apk;
                    if (activity.getPackageManager().canRequestPackageInstalls()) afterPermission();
                    else show(text(R.string.allow_title), text(R.string.allow_message),
                            text(R.string.go_settings), text(R.string.cancel), this::requestPermission);
                });
            } catch (Exception error) {
                if (file != null) file.delete();
                main.post(() -> {
                    if (closed) return;
                    message(text(R.string.verify_failed));
                });
            }
        }).start();
    }

    private void requestPermission() {
        try {
            activity.startActivityForResult(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:"+activity.getPackageName())),PERMISSION);
        } catch (RuntimeException failed) {
            discard();
            message(text(R.string.cannot_open));
        }
    }

    void afterPermission() {
        if (pending == null || closed) return;
        if (!activity.getPackageManager().canRequestPackageInstalls()) {
            discard();
            message(text(R.string.no_permission));
            return;
        }
        File apk = pending;
        pending = null;
        progress(text(R.string.opening_installer));
        new Thread(() -> {
            PackageInstaller installer = activity.getPackageManager().getPackageInstaller();
            int id = -1;
            boolean sent = false;
            try {
                PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
                params.setAppPackageName(activity.getPackageName());
                if (Build.VERSION.SDK_INT >= 31) params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_REQUIRED);
                id = installer.createSession(params);
                try (PackageInstaller.Session session = installer.openSession(id)) {
                    try (InputStream in = new FileInputStream(apk); OutputStream out = session.openWrite("base.apk",0,apk.length())) {
                        byte[] data = new byte[32768];
                        for (int n; (n = in.read(data))!=-1;) out.write(data,0,n);
                        session.fsync(out);
                    }
                    if (closed) throw new IOException();
                    Intent result = new Intent(activity,InstallResult.class);
                    int flags = Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0;
                    session.commit(PendingIntent.getBroadcast(activity,id,result,flags).getIntentSender());
                    sent = true;
                }
            } catch (Exception failed) {
                if (id >= 0 && !sent) {
                    try { installer.abandonSession(id); } catch (RuntimeException ignored) {}
                }
            } finally {
                apk.delete();
                boolean ok = sent;
                main.post(() -> {
                    if (closed) return;
                    if (ok) dismiss();
                    else message(text(R.string.install_failed));
                });
            }
        }).start();
    }

    public static final class InstallResult extends BroadcastReceiver {
        @Override public void onReceive(Context c, Intent result) {
            int status = result.getIntExtra(PackageInstaller.EXTRA_STATUS,PackageInstaller.STATUS_FAILURE);
            if (status == PackageInstaller.STATUS_SUCCESS) return;
            if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                Intent confirm = result.getParcelableExtra(Intent.EXTRA_INTENT);
                try {
                    if (confirm != null) {
                        c.startActivity(confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                        return;
                    }
                } catch (RuntimeException failed) { /* Device policy may block installation. */ }
            }
            Toast.makeText(c,AppText.get(c).text(status == PackageInstaller.STATUS_FAILURE_ABORTED
                    ? R.string.update_canceled : R.string.update_failed),Toast.LENGTH_LONG).show();
        }
    }
}
