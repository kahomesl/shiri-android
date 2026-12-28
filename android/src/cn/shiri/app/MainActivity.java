package cn.shiri.app;

import android.Manifest;
import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.MimeTypeMap;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;
import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.concurrent.atomic.AtomicBoolean;
import javax.net.ssl.HttpsURLConnection;

public class MainActivity extends Activity {
    public static final class WidgetConfig extends MainActivity {}
    private int widgetId;

    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/index.html";
    private static final int IMPORT = 1, EXPORT = 2, IMAGE = 3, NOTIFICATIONS = 4, PHOTO = 5, FOLDER = 6;

    private FrameLayout root;
    private WebView web;
    private SharedPreferences prefs;
    private Covers covers;
    private volatile boolean ready;
    private final AtomicBoolean refreshingRates = new AtomicBoolean();
    private byte[] pendingFile;
    private String pendingImport;
    private Updates updates;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (this instanceof WidgetConfig) {
            widgetId = getIntent().getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, -1);
            setResult(RESULT_CANCELED, new Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId));
        }
        prefs = getSharedPreferences("days", MODE_PRIVATE);
        covers = new Covers(this);
        if (widgetId == 0) BackupJob.schedule(getApplicationContext());
        root = new FrameLayout(this);
        web = new WebView(this);
        root.addView(web);
        if (Build.VERSION.SDK_INT >= 30) {
            Window w = getWindow();
            w.setDecorFitsSystemWindows(false);
            w.setStatusBarColor(Color.TRANSPARENT);
            w.setNavigationBarColor(Color.TRANSPARENT);
            w.setNavigationBarContrastEnforced(false);
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                int types = WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()
                        | WindowInsets.Type.ime();
                Insets i = insets.getInsets(types);
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(root);
        setColors(systemDark());
        WebSettings settings = web.getSettings();
        settings.setBlockNetworkLoads(true);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccess(false);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        // Match small suffixes such as “160天前” to the actual widget size in previews.
        settings.setMinimumFontSize(1);
        settings.setMinimumLogicalFontSize(1);
        settings.setJavaScriptEnabled(true);
        web.setWebViewClient(new Assets());
        web.addJavascriptInterface(new Bridge(), "Native");
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::onBackPressed);
        }
        web.loadUrl(HOME);
    }

    private boolean systemDark() {
        return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
                == Configuration.UI_MODE_NIGHT_YES;
    }

    @Override public void onConfigurationChanged(Configuration config) {
        super.onConfigurationChanged(config);
        if (ready) web.evaluateJavascript("appearance()", null);
    }

    private void setColors(boolean dark) {
        int color = dark ? 0xff0b0e15 : 0xfff3f6fb;
        root.setBackgroundColor(color);
        web.setBackgroundColor(color);
        Window w = getWindow();
        if (Build.VERSION.SDK_INT >= 30) {
            int flags = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                    | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            w.getInsetsController().setSystemBarsAppearance(dark ? 0 : flags, flags);
        } else {
            w.setStatusBarColor(color);
            w.setNavigationBarColor(color);
            w.getDecorView().setSystemUiVisibility(dark ? 0 :
                    View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        }
    }

    // Only packaged resources can be loaded into the WebView that holds the native bridge.
    private final class Assets extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
            return true;
        }

        @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
            Uri uri = req.getUrl();
            String path = uri.getPath();
            if ("https".equals(uri.getScheme()) && HOST.equals(uri.getAuthority())
                    && path != null && path.startsWith("/") && !path.contains("..")
                    && (!req.isForMainFrame() || HOME.equals(uri.toString()))) {
                String ext = path.substring(path.lastIndexOf('.') + 1);
                String mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
                if ("js".equals(ext)) mime = "text/javascript";
                if ("svg".equals(ext)) mime = "image/svg+xml";
                if (mime != null) {
                    try {
                        if (path.matches("/covers/[0-9a-f]{64}\\.jpg")) {
                            return new WebResourceResponse("image/jpeg", null, covers.open(path.substring(8, 72)));
                        }
                        InputStream body = getAssets().open(path.substring(1));
                        return new WebResourceResponse(mime, "UTF-8", body);
                    } catch (IOException ignored) { /* Missing asset */ }
                }
            }
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null, null);
        }

        @Override public void onPageFinished(WebView view, String url) {
            if (!HOME.equals(url)) return;
            ready = true;
            deliverPending();
        }
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        deliverPending();
    }

    private void deliverPending() {
        if (!ready) return;
        if (widgetId != 0) return;
        String id = getIntent().getStringExtra("eventId");
        if (id != null) {
            getIntent().removeExtra("eventId");
            int index = LocalDate.now().toString().equals(getIntent().getStringExtra("historyDate"))
                    ? getIntent().getIntExtra("historyIndex",-1) : -1;
            web.evaluateJavascript("history".equals(id) ? "window.openHistoryToday(" + index + ")" :
                    "window.openEvent(" + JSONObject.quote(id) + ")", null);
        }
        if (pendingImport != null) {
            web.evaluateJavascript("window.onBackup(" + JSONObject.quote(pendingImport) + ")", null);
            pendingImport = null;
        }
    }

    @Override protected void onResume() {
        super.onResume();
        web.onResume();
        if (ready) web.evaluateJavascript("window.onResume && window.onResume()", null);
        if (widgetId == 0) new Thread(() -> DayReceiver.refresh(getApplicationContext())).start();
    }

    @Override protected void onPause() {
        web.onPause();
        super.onPause();
    }

    @Override public void onRequestPermissionsResult(int request, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(request, permissions, results);
        if (request == NOTIFICATIONS && ready) web.evaluateJavascript("onResume()", null);
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("window.onBack && window.onBack()", consumed -> {
            if (!"true".equals(consumed) && !isDestroyed()) {
                if (widgetId != 0 || !isTaskRoot() || !moveTaskToBack(false)) finish();
            }
        });
    }

    @Override protected void onDestroy() {
        if (updates != null) updates.close();
        // A document provider may still be streaming the archive on a worker.
        if (covers.hasPendingImport()) new Thread(covers::finishImport,"ImportCleanup").start();
        ready = false;
        root.removeView(web);
        web.destroy();
        super.onDestroy();
    }

    private boolean channelBlocked() {
        NotificationChannel channel = getSystemService(NotificationManager.class)
                .getNotificationChannel(DayReceiver.CHANNEL);
        return channel != null && channel.getImportance() == NotificationManager.IMPORTANCE_NONE;
    }

    private void openNotificationSettings(boolean channel) {
        Intent intent = new Intent(channel ? Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS
                : Settings.ACTION_APP_NOTIFICATION_SETTINGS);
        intent.putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
        if (channel) intent.putExtra(Settings.EXTRA_CHANNEL_ID, DayReceiver.CHANNEL);
        try {
            startActivity(intent);
        } catch (android.content.ActivityNotFoundException | SecurityException missing) {
            startActivity(new Intent(Settings.ACTION_SETTINGS));
        }
    }

    // Both endpoints return the same public CNY table. No personal data or URL comes from the bridge.
    private String downloadRates() {
        for (String address : new String[]{
                "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/cny.min.json",
                "https://latest.currency-api.pages.dev/v1/currencies/cny.min.json"}) {
            if (!ready) break;
            HttpsURLConnection link = null;
            try {
                link = (HttpsURLConnection) new URL(address).openConnection();
                link.setRequestMethod("GET");
                link.setInstanceFollowRedirects(false);
                link.setConnectTimeout(6000);
                link.setReadTimeout(6000);
                link.setUseCaches(false);
                if (link.getResponseCode() != 200) continue;
                try (InputStream in = link.getInputStream()) {
                    byte[] data = new byte[64 * 1024 + 1];
                    int size = 0, n;
                    while (size < data.length && (n = in.read(data, size, data.length - size)) != -1) size += n;
                    if (size == data.length) continue;
                    String raw = new String(data, 0, size, StandardCharsets.UTF_8);
                    if (new JSONObject(raw).optJSONObject("cny") != null) return raw;
                }
            } catch (IOException | org.json.JSONException | RuntimeException failed) {
                // Try the mirror without changing the last known good cache.
            } finally {
                if (link != null) link.disconnect();
            }
        }
        return "";
    }

    void updateDialog(JSONObject dialog) {
        if (ready && !isDestroyed() && !isFinishing())
            web.evaluateJavascript("window.updateDialog(" + dialog + ")", null);
    }

    private final class Bridge {
        @JavascriptInterface public boolean refreshRates() {
            if (!ready || widgetId != 0 || isFinishing() || !refreshingRates.compareAndSet(false, true)) return false;
            new Thread(() -> {
                String raw = downloadRates();
                runOnUiThread(() -> {
                    refreshingRates.set(false);
                    if (ready && !isDestroyed() && !isFinishing())
                        web.evaluateJavascript("window.onRates(" + JSONObject.quote(raw) + ")", null);
                });
            }, "ShiriRates").start();
            return true;
        }

        @JavascriptInterface public String cachedRates() {
            return getSharedPreferences("rates", MODE_PRIVATE).getString("table", "");
        }

        @JavascriptInterface public boolean cacheRates(String json) {
            if (json == null || json.length() > 4096 || json.trim().isEmpty()) return false;
            return getSharedPreferences("rates", MODE_PRIVATE).edit().putString("table", json).commit();
        }

        @JavascriptInterface public boolean openWebsite(String address) {
            if (address == null || address.length() > 2048) return false;
            try {
                java.net.URI webLink = new java.net.URI(address);
                if (!("https".equalsIgnoreCase(webLink.getScheme()) || "http".equalsIgnoreCase(webLink.getScheme()))
                        || webLink.getHost() == null || webLink.getUserInfo() != null) return false;
                startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(webLink.toASCIIString()))
                        .addCategory(Intent.CATEGORY_BROWSABLE));
                return true;
            } catch (java.net.URISyntaxException | RuntimeException invalid) { return false; }
        }

        @JavascriptInterface public String versionName() {
            try {
                return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
            } catch (PackageManager.NameNotFoundException unavailable) {
                return "";
            }
        }

        @JavascriptInterface public void checkUpdates() {
            if (widgetId != 0) return;
            runOnUiThread(() -> {
                if (!ready || isDestroyed() || isFinishing()) return;
                if (updates == null) updates = new Updates(MainActivity.this);
                updates.check();
            });
        }

        @JavascriptInterface public void replyUpdate(int id, boolean accepted) {
            runOnUiThread(() -> {
                if (updates != null && !isDestroyed() && !isFinishing()) updates.reply(id, accepted);
            });
        }

        @JavascriptInterface public int configuring() { return widgetId; }

        @JavascriptInterface public int huaweiMode() {
            return DayWidget.huaweiMode(getApplicationContext());
        }

        @JavascriptInterface public boolean setHuaweiMode(boolean enabled) {
            return widgetId == 0 && DayWidget.setHuaweiMode(getApplicationContext(),enabled);
        }

        @JavascriptInterface public String widgets() {
            return DayWidget.configs(getApplicationContext()).toString();
        }

        @JavascriptInterface public String listPreview(int id, String ids, String style) {
            return DayWidget.listPreview(getApplicationContext(),id,ids,style);
        }

        @JavascriptInterface public String historyText(int id, String style) {
            if (widgetId != 0 && widgetId != id) return "";
            return DayWidget.historyText(getApplicationContext(), id, style);
        }

        @JavascriptInterface public void cancelWidget() {
            if (widgetId != 0) runOnUiThread(MainActivity.this::finish);
        }

        @JavascriptInterface public boolean saveWidget(int id, String selected, String style) {
            if (widgetId != 0 && id != widgetId) return false;
            boolean saved = DayWidget.save(getApplicationContext(), id, selected, style);
            removeUnusedPhotos();
            if (!saved) return false;
            if (widgetId != 0) runOnUiThread(() -> {
                setResult(RESULT_OK, new Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id));
                finish();
            });
            return true;
        }

        @JavascriptInterface public String load() {
            return prefs.getString("data", "");
        }

        @JavascriptInterface public boolean animationsEnabled() {
            return android.animation.ValueAnimator.areAnimatorsEnabled();
        }

        // The app sends only display and history bookmark changes here.
        // No cover references, alarm dates or widget settings have changed.
        @JavascriptInterface public boolean saveDisplay(String json) {
            return json != null && json.getBytes(StandardCharsets.UTF_8).length <= Covers.MAX_JSON
                    && prefs.edit().putString("data",json).commit();
        }

        @JavascriptInterface public boolean save(String json) {
            if (!saveDisplay(json)) return false;
            covers.cleanup(json);
            DayReceiver.refresh(getApplicationContext());
            return true;
        }

        @JavascriptInterface public void appearance(boolean dark) {
            runOnUiThread(() -> setColors(dark));
        }

        @JavascriptInterface public boolean isDark() { return systemDark(); }

        @JavascriptInterface public boolean notificationsEnabled() {
            return getSystemService(NotificationManager.class).areNotificationsEnabled() && !channelBlocked();
        }

        @JavascriptInterface public String notificationStatus() {
            NotificationChannel channel = DayReceiver.ensureChannel(getApplicationContext());
            // A channel can allow badges even if the launcher hides them globally.
            java.util.Map<String,Object> status = new java.util.HashMap<>();
            status.put("allowed", getSystemService(NotificationManager.class).areNotificationsEnabled());
            status.put("importance", channel == null ? NotificationManager.IMPORTANCE_NONE : channel.getImportance());
            status.put("badges", channel != null && channel.canShowBadge());
            return new JSONObject(status).toString();
        }

        @JavascriptInterface public boolean testNotification() {
            if (!notificationsEnabled()) return false;
            try {
                DayReceiver.testNotification(getApplicationContext(), text(R.string.test_title), text(R.string.test_body));
                return true;
            } catch (SecurityException denied) {
                return false;
            }
        }

        @JavascriptInterface public void reminderSettings() {
            runOnUiThread(() -> openNotificationSettings(true));
        }

        @JavascriptInterface public void systemSettings() {
            runOnUiThread(() -> startActivity(new Intent(Settings.ACTION_SETTINGS)));
        }

        @JavascriptInterface public void requestNotifications() {
            runOnUiThread(() -> {
                String permission = Manifest.permission.POST_NOTIFICATIONS;
                if (Build.VERSION.SDK_INT >= 33
                        && checkSelfPermission(permission) != PackageManager.PERMISSION_GRANTED
                        && !prefs.getBoolean("requested", false)) {
                    prefs.edit().putBoolean("requested", true).apply();
                    requestPermissions(new String[]{permission}, NOTIFICATIONS);
                    return;
                }
                boolean channel = getSystemService(NotificationManager.class).areNotificationsEnabled()
                        && channelBlocked();
                openNotificationSettings(channel);
            });
        }

        @JavascriptInterface public void exportBackup(String json) {
            try {
                byte[] data = BackupJob.snapshot(getApplicationContext(), json);
                choose(EXPORT, data, BackupJob.packed(data));
            } catch (IOException | org.json.JSONException invalid) {
                toast(text(R.string.too_large));
            }
        }

        @JavascriptInterface public void importBackup() {
            choose(IMPORT, null);
        }

        @JavascriptInterface public void finishImport() { covers.finishImport(); }

        @JavascriptInterface public String backupStatus() {
            return BackupJob.status(getApplicationContext());
        }

        @JavascriptInterface public void chooseBackupFolder() {
            runOnUiThread(() -> {
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE)
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                                | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION | Intent.FLAG_GRANT_PREFIX_URI_PERMISSION);
                try { startActivityForResult(intent,FOLDER); }
                catch (android.content.ActivityNotFoundException missing) { toast(text(R.string.picker_missing)); }
            });
        }

        @JavascriptInterface public void backupNow() { runBackup(null); }

        @JavascriptInterface public void disableBackup() {
            BackupJob.disable(getApplicationContext());
            backupChanged();
        }

        @JavascriptInterface public void pickPhoto() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 33) {
                    try {
                        startActivityForResult(new Intent(MediaStore.ACTION_PICK_IMAGES)
                                .setType("image/*").putExtra(Intent.EXTRA_LOCAL_ONLY, true), PHOTO);
                        return;
                    } catch (android.content.ActivityNotFoundException ignored) { }
                }
                choose(PHOTO, null);
            });
        }

        @JavascriptInterface public String storePhoto(String jpeg) {
            try {
                return covers.put(Base64.decode(jpeg, Base64.DEFAULT));
            } catch (IOException | IllegalArgumentException error) {
                return "";
            }
        }

        @JavascriptInterface public void saveImage(String pngBase64) {
            try {
                choose(IMAGE, Base64.decode(pngBase64, Base64.DEFAULT));
            } catch (IllegalArgumentException invalid) {
                toast(text(R.string.image_error));
            }
        }
    }

    private void backupChanged() {
        runOnUiThread(() -> {
            if (!isDestroyed() && ready)
                web.evaluateJavascript("window.onBackupStatus && window.onBackupStatus()",null);
        });
    }

    private void runBackup(Uri tree) {
        BackupJob.manual(getApplicationContext(),tree,success -> {
            toast(text(success ? R.string.backup_saved : R.string.auto_backup_failed));
            backupChanged();
        });
        backupChanged();
    }

    private void choose(int request, byte[] bytes) { choose(request,bytes,false); }

    private void choose(int request, byte[] bytes, boolean packed) {
        runOnUiThread(() -> {
            boolean read = request == IMPORT || request == PHOTO;
            Intent intent = new Intent(read ? Intent.ACTION_OPEN_DOCUMENT : Intent.ACTION_CREATE_DOCUMENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            if (request == PHOTO || request == IMAGE) intent.putExtra(Intent.EXTRA_LOCAL_ONLY,true);
            intent.setType(request == PHOTO ? "image/*" : read ? "*/*" : request == IMAGE ? "image/png"
                    : packed ? "application/zip" : "application/json");
            if (!read) intent.putExtra(Intent.EXTRA_TITLE,
                    text(R.string.app_name) + "-" + LocalDate.now() + (request == IMAGE ? ".png" : packed ? ".zip" : ".json"));
            pendingFile = bytes;
            try {
                startActivityForResult(intent, request);
            } catch (android.content.ActivityNotFoundException missing) {
                pendingFile = null;
                toast(text(R.string.picker_missing));
            }
        });
    }

    @Override protected void onActivityResult(int request, int result, Intent intent) {
        super.onActivityResult(request, result, intent);
        if (request == Updates.PERMISSION && updates != null) {
            updates.afterPermission();
            return;
        }
        if (request != IMPORT && request != EXPORT && request != IMAGE && request != PHOTO && request != FOLDER) return;
        byte[] bytes = pendingFile;
        pendingFile = null;
        if (result != RESULT_OK || intent == null || intent.getData() == null) return;
        Uri uri = intent.getData();
        if (!"content".equals(uri.getScheme())) {
            toast(text(R.string.local_file));
            return;
        }
        if (request == FOLDER) {
            runBackup(uri);
            return;
        }
        new Thread(() -> {
            try {
                if (request == PHOTO) {
                    String jpeg = Covers.preview(getContentResolver(), uri);
                    runOnUiThread(() -> {
                        if (!isDestroyed() && ready) web.evaluateJavascript("window.onPhoto('" + jpeg + "')", null);
                    });
                } else if (request == IMPORT) readBackup(uri);
                else {
                    if (bytes == null) throw new IOException();
                    try (OutputStream out = getContentResolver().openOutputStream(uri, request == EXPORT ? "w" : "wt")) {
                        if (out == null) throw new IOException();
                        if (request == EXPORT) covers.writeBackup(bytes, out);
                        else out.write(bytes);
                    }
                    toast(request == IMAGE ? text(R.string.image_saved) : text(R.string.backup_saved));
                }
            } catch (IOException | RuntimeException failed) {
                if (request == IMPORT) covers.finishImport();
                toast(request == IMPORT ? text(R.string.bad_backup)
                        : request == PHOTO ? text(R.string.bad_photo) : text(R.string.save_failed));
            }
        }).start();
    }

    private void readBackup(Uri uri) throws IOException {
        String json;
        try (InputStream in = getContentResolver().openInputStream(uri)) {
            if (in == null) throw new IOException();
            json = covers.readBackup(in);
        }
        runOnUiThread(() -> {
            if (isDestroyed() || isFinishing()) {
                covers.finishImport();
                return;
            }
            pendingImport = json;
            deliverPending();
        });
    }

    private void removeUnusedPhotos() {
        covers.cleanup(prefs.getString("data", "{\"events\":[]}"));
    }

    private String text(int id) { return AppText.get(this).text(id); }

    private void toast(String text) {
        runOnUiThread(() -> {
            if (ready && !isDestroyed() && !isFinishing() && hasWindowFocus()) {
                web.evaluateJavascript("window.toast(" + JSONObject.quote(text) + ")", null);
            } else {
                Toast.makeText(getApplicationContext(), text, Toast.LENGTH_SHORT).show();
            }
        });
    }
}
