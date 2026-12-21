package cn.shiri.app;

import android.Manifest;
import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.app.AlertDialog;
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
import android.text.InputFilter;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.JsPromptResult;
import android.webkit.JsResult;
import android.webkit.MimeTypeMap;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.EditText;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;
import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;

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
    private boolean ready;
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
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onJsConfirm(WebView view, String url, String message, JsResult result) {
                new AlertDialog.Builder(MainActivity.this).setMessage(message)
                        .setPositiveButton(text(R.string.ok), (dialog, which) -> result.confirm())
                        .setNegativeButton(text(R.string.cancel), (dialog, which) -> result.cancel())
                        .setOnCancelListener(dialog -> result.cancel()).show();
                return true;
            }

            @Override public boolean onJsPrompt(WebView view, String url, String message,
                                                String value, JsPromptResult result) {
                EditText input = new EditText(MainActivity.this);
                input.setSingleLine(true);
                input.setFilters(new InputFilter[] {new InputFilter.LengthFilter(12)});
                input.setText(value);
                int margin = Math.round(22 * getResources().getDisplayMetrics().density);
                AlertDialog dialog = new AlertDialog.Builder(MainActivity.this).setTitle(message)
                        .setPositiveButton(text(R.string.add), (d, which) -> result.confirm(input.getText().toString()))
                        .setNegativeButton(text(R.string.cancel), (d, which) -> result.cancel())
                        .setOnCancelListener(d -> result.cancel()).create();
                dialog.setView(input, margin, 0, margin, 0);
                dialog.show();
                return true;
            }
        });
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

    private final class Bridge {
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
                if (isDestroyed() || isFinishing()) return;
                if (updates == null) updates = new Updates(MainActivity.this);
                updates.check();
            });
        }

        @JavascriptInterface public int configuring() { return widgetId; }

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
                Intent settings = new Intent(channel ? Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS
                        : Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                settings.putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
                if (channel) settings.putExtra(Settings.EXTRA_CHANNEL_ID, DayReceiver.CHANNEL);
                startActivity(settings);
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
        runOnUiThread(() -> Toast.makeText(getApplicationContext(), text, Toast.LENGTH_SHORT).show());
    }
}
