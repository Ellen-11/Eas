package app.ese.chat;

import android.app.*;
import android.content.*;
import android.net.Uri;
import android.os.*;
import android.provider.MediaStore;
import android.speech.*;
import android.speech.tts.*;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;
import org.json.JSONObject;

public final class MainActivity extends Activity {
    static final String ORIGIN = "https://appassets.androidplatform.net";
    static final String URL = ORIGIN + "/ESE.html";
    static final String POLICY = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline' blob:; img-src data: blob: https:; font-src data: blob:; media-src data: blob: https://*.music.126.net https://*.qq.com https://*.qqmusic.com; connect-src https: blob: data:; base-uri 'none'; form-action 'none'";
    final ExecutorService worker = Executors.newSingleThreadExecutor();
    final ExecutorService network = Executors.newSingleThreadExecutor();
    final AtomicBoolean busy = new AtomicBoolean();
    static final String RECORD = android.Manifest.permission.RECORD_AUDIO;
    static final int MIC_PERMISSION = 4;
    PermissionRequest microphone;
    WebView web;
    WebMessagePort port;
    final McpTransport mcp = new McpTransport(this::send);
    Updates updates;
    Secrets secrets;
    MusicService music;
    ValueCallback<Uri[]> selection;
    TextToSpeech speech;
    String export;
    boolean ready, speechReady;
    final Handler handler = new Handler(Looper.getMainLooper());

    protected void onCreate(Bundle state) {
        super.onCreate(state);
        try {
            updates = new Updates(this);
        } catch (Exception e) { toast("更新服务不可用"); }
        secrets = new Secrets(this);
        web = new WebView(this);
        // Resize the WebView itself. WebView padding doesn't reliably resize the page.
        FrameLayout surface = new FrameLayout(this);
        surface.addView(web);
        if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);
        surface.setOnApplyWindowInsetsListener((v,i) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets bounds = i.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(bounds.left, bounds.top, bounds.right, bounds.bottom);
                // The keyboard and navigation bar overlap. Apply the union only once.
                return WindowInsets.CONSUMED;
            }
            v.setPadding(i.getSystemWindowInsetLeft(), i.getSystemWindowInsetTop(),
                i.getSystemWindowInsetRight(), i.getSystemWindowInsetBottom());
            return i.consumeSystemWindowInsets();
        });
        setContentView(surface);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        web.setWebViewClient(new WebViewClient() {
            public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest r) { return true; }
            public WebResourceResponse shouldInterceptRequest(WebView w, WebResourceRequest r) {
                if (!r.isForMainFrame()) return null;
                if (URL.equals(r.getUrl().toString())) try {
                    return new WebResourceResponse("text/html", "UTF-8", 200, "OK",
                        pageHeaders(), updates == null ? getAssets().open("ESE.html") : updates.content());
                } catch (Exception e) { toast("页面读取失败"); }
                return new WebResourceResponse("text/plain", "UTF-8", null);
            }
            public void onPageFinished(WebView w, String url) {
                if (!URL.equals(url) || port != null) return;
                WebMessagePort[] channel = web.createWebMessageChannel();
                port = channel[0];
                port.setWebMessageCallback(new WebMessagePort.WebMessageCallback() {
                    public void onMessage(WebMessagePort p, WebMessage msg) {
                        try { receive(new JSONObject(msg.getData())); }
                        catch (Exception e) { toast("操作失败，请重试"); }
                    }
                });
                web.postWebMessage(new WebMessage("ese", new WebMessagePort[]{channel[1]}), Uri.parse(ORIGIN));
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest request) {
                if (!trustedAudio(request) || microphone != null) {
                    request.deny();
                } else if (checkSelfPermission(RECORD) == android.content.pm.PackageManager.PERMISSION_GRANTED) {
                    request.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                } else {
                    microphone = request;
                    requestPermissions(new String[]{RECORD}, MIC_PERMISSION);
                }
            }
            @Override public void onPermissionRequestCanceled(PermissionRequest request) {
                if (microphone == request) microphone = null;
            }
            public boolean onShowFileChooser(WebView w, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (selection != null) selection.onReceiveValue(null);
                selection = callback;
                Intent picker = Intent.createChooser(params.createIntent(), null);
                if (Arrays.toString(params.getAcceptTypes()).contains("image")) {
                    Files.file(MainActivity.this, Files.PHOTO).delete();
                    Intent camera = new Intent(MediaStore.ACTION_IMAGE_CAPTURE)
                        .putExtra(MediaStore.EXTRA_OUTPUT, Files.PHOTO)
                        .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    camera.setClipData(ClipData.newRawUri("capture", Files.PHOTO));
                    picker.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[]{camera});
                }
                try { startActivityForResult(picker, 1); }
                catch (Exception e) { callback.onReceiveValue(null); selection = null; }
                return true;
            }
        });
        web.loadUrl(URL);
        if (updates != null && updates.trial) handler.postDelayed(() -> {
            if (!ready && !isDestroyed()) {
                try { updates.reject(); } catch (Exception ignored) {}
                recreate();
            }
        }, 30000);
    }
    boolean trustedAudio(PermissionRequest request) {
        Uri origin = request.getOrigin();
        return URL.equals(web.getUrl()) && "https".equals(origin.getScheme())
            && "appassets.androidplatform.net".equals(origin.getHost())
            && (origin.getPort() == -1 || origin.getPort() == 443)
            && Arrays.asList(request.getResources()).contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE);
    }
    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code != MIC_PERMISSION || microphone == null) return;
        PermissionRequest request = microphone;
        microphone = null;
        if (trustedAudio(request) && checkSelfPermission(RECORD) == android.content.pm.PackageManager.PERMISSION_GRANTED)
            request.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
        else request.deny();
    }
    Map<String,String> pageHeaders() {
        Map<String,String> headers = new HashMap<>();
        headers.put("Content-Security-Policy", POLICY);
        headers.put("Cache-Control","no-store");
        return headers;
    }
    void send(String value) {
        runOnUiThread(() -> { if (port != null) port.postMessage(new WebMessage(value)); });
    }
    void toast(String text) {
        runOnUiThread(() -> Toast.makeText(this, text, Toast.LENGTH_LONG).show());
    }
    void status(String label, JSONObject next, boolean install) {
        try {
            send("status:" + new JSONObject().put("current", updates.running)
                .put("label", label).put("next", next).put("install", install));
        } catch (Exception ignored) {}
    }
    void check(boolean manual) {
        if (getPackageName().endsWith(".musicpreview")) {
            status("音乐预览版不接收正式更新", null, false);
            return;
        }
        if (updates == null || !busy.compareAndSet(false, true)) return;
        network.execute(() -> {
            try { updates.check(manual); }
            catch (SecurityException e) { status("更新校验失败，已保留当前版本", null, false); }
            catch (Exception e) { status("更新失败，请稍后重试", null, false); }
            finally { busy.set(false); }
        });
    }
    void receive(JSONObject m) throws Exception {
        switch (m.getString("action")) {
            case "restore":
                worker.execute(() -> {
                    try { send("credentials:" + secrets.read()); }
                    catch (Exception e) { send("credentials:{}"); toast("无法读取已保存的密钥"); }
                });
                break;
            case "store":
                String value = m.getString("value");
                worker.execute(() -> {
                    try { secrets.write(value); } catch (Exception e) { toast("密钥未能保存"); }
                });
                break;
            case "music":
                if (music == null) music = new MusicService(this);
                music.submit(m.getString("value"));
                break;
            case "mcp": mcp.start(m); break;
            case "cancelMcp": mcp.cancel(m.getInt("id")); break;
            case "ready":
                send("mcp:ready");
                if (updates == null) {
                    send("status:" + new JSONObject().put("current", new JSONObject(Updates.read(getAssets().open("release.json"))))
                        .put("label", "更新服务不可用，请重新启动"));
                    return;
                }
                if (ready) return;
                updates.ready();
                ready = true;
                check(false);
                break;
            case "updates": if (ready) check(true); break;
            case "install": if (ready && !busy.get()) updates.install(true); break;
            case "save":
                export = m.getString("data");
                startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType("application/octet-stream")
                    .putExtra(Intent.EXTRA_TITLE, m.getString("name")), 2);
                break;
            case "openSearchResult":
                Uri link = Uri.parse(m.getString("url"));
                if (link.getHost() != null && link.getUserInfo() == null &&
                    ("https".equals(link.getScheme()) || "http".equals(link.getScheme()))) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, link).addCategory(Intent.CATEGORY_BROWSABLE)); }
                    catch (ActivityNotFoundException e) { toast("没有可用的浏览器"); }
                }
                break;
            case "listen":
                try { startActivityForResult(new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                    .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM), 3); }
                catch (Exception e) { send("voice:"); }
                break;
            case "speak":
                String text = m.getString("text"), id = m.getString("id");
                if (speech == null) {
                    speech = new TextToSpeech(this, result -> {
                        speechReady = result == TextToSpeech.SUCCESS;
                        speak(text, id);
                    });
                    speech.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                        public void onStart(String id) { send("start:" + id); }
                        public void onDone(String id) { send("end:" + id); }
                        public void onError(String id) { send("end:" + id); }
                    });
                } else speak(text, id);
                break;
            case "stop": if (speech != null) speech.stop();
        }
    }
    void speak(String text, String id) {
        if (!speechReady || speech.speak(text, TextToSpeech.QUEUE_FLUSH, null, id) == TextToSpeech.ERROR)
            send("end:" + id);
    }
    protected void onActivityResult(int request, int code, Intent data) {
        super.onActivityResult(request, code, data);
        if (request == 1 && selection != null) {
            Uri[] chosen = WebChromeClient.FileChooserParams.parseResult(code, data);
            if (code == RESULT_OK && chosen == null && Files.file(this, Files.PHOTO).length() > 0)
                chosen = new Uri[]{Files.PHOTO};
            selection.onReceiveValue(chosen);
            selection = null;
        } else if (request == 2) {
            String saved = export;
            export = null;
            if (code == RESULT_OK && data != null) worker.execute(() -> {
                try (OutputStream out = getContentResolver().openOutputStream(data.getData())) {
                    out.write(Base64.decode(saved, 0));
                } catch (Exception e) { toast("导出失败"); }
            });
        } else if (request == 3) {
            List<String> results = data == null ? null : data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
            send("voice:" + (code == RESULT_OK && results != null && !results.isEmpty() ? results.get(0) : ""));
        }
    }
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus && updates != null && updates.requestedPermission) {
            updates.requestedPermission = false;
            updates.install(false);
        }
    }
    public void onBackPressed() {
        web.evaluateJavascript("window.eseBack && window.eseBack()", result -> {
            if (!"true".equals(result)) moveTaskToBack(true);
        });
    }
    protected void onDestroy() {
        if (microphone != null) microphone.deny();
        microphone = null;
        handler.removeCallbacksAndMessages(null);
        if (port != null) port.close();
        port = null;
        if (speech != null) speech.shutdown();
        mcp.close();
        if (music != null) music.close();
        network.shutdownNow();
        worker.shutdown();
        web.destroy();
        super.onDestroy();
    }
}
