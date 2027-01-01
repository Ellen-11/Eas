package app.ese.chat.standalone;

import android.net.Uri;
import android.util.Base64;
import android.webkit.*;
import java.io.*;
import java.net.URL;
import java.util.*;
import java.util.concurrent.*;
import javax.net.ssl.HttpsURLConnection;
import org.json.*;

/** One local, isolated JS realm for the CoCo providers. The chat page never receives
 * the private port used to read credentials, handle cookies or issue HTTPS requests. */
final class MusicService {
    private static final String ORIGIN = "https://music.ese.invalid";
    private static final String PAGE = ORIGIN + "/music.html";
    private static final Set<String> HOSTS = new HashSet<>(Arrays.asList(
        "music.163.com", "interface.music.163.com", "xui.ptlogin2.qq.com",
        "ptlogin2.qq.com", "ssl.ptlogin2.qq.com", "graph.qq.com", "y.qq.com",
        "u.y.qq.com", "u6.y.qq.com", "c.y.qq.com", "c6.y.qq.com"));
    private final MainActivity app;
    private final Secrets storage;
    private final WebView engine;
    private final ExecutorService io = Executors.newFixedThreadPool(4);
    private final Queue<String> pending = new ArrayDeque<>();
    private WebMessagePort port;
    private boolean ready, closed;

    MusicService(MainActivity app) {
        this.app = app;
        storage = new Secrets(app, "ese.music.v1");
        engine = new WebView(app);
        WebSettings settings = engine.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setJavaScriptEnabled(true);
        engine.setWebViewClient(new WebViewClient() {
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) { return true; }
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest request) {
                if (request.isForMainFrame() && PAGE.equals(request.getUrl().toString())) try {
                    Map<String,String> headers = new HashMap<>();
                    headers.put("Content-Security-Policy", "default-src 'none'; script-src 'unsafe-inline'; base-uri 'none'");
                    headers.put("Cache-Control", "no-store");
                    return new WebResourceResponse("text/html", "UTF-8", 200, "OK", headers, app.getAssets().open("music.html"));
                } catch (IOException ignored) {}
                return new WebResourceResponse("text/plain", "UTF-8", null);
            }
            public void onPageFinished(WebView view, String url) {
                if (closed || port != null || !PAGE.equals(url)) return;
                WebMessagePort[] channel = view.createWebMessageChannel();
                port = channel[0];
                port.setWebMessageCallback(new WebMessagePort.WebMessageCallback() {
                    public void onMessage(WebMessagePort p, WebMessage msg) {
                        if (closed) return;
                        try { receive(new JSONObject(msg.getData())); }
                        catch (JSONException e) { app.toast("音乐服务响应异常"); }
                    }
                });
                view.postWebMessage(new WebMessage("music", new WebMessagePort[]{channel[1]}), Uri.parse(ORIGIN));
            }
        });
        engine.loadUrl(PAGE);
    }

    void submit(String command) throws JSONException {
        if (command.length() > 2048 || pending.size() >= 32) throw new JSONException("invalid music command");
        String payload = new JSONObject().put("command", command).toString();
        if (ready) post(payload);
        else pending.add(payload);
    }
    private void post(String json) {
        if (!closed) port.postMessage(new WebMessage(json));
    }
    private void receive(JSONObject m) throws JSONException {
        String op = m.getString("op");
        if ("ready".equals(op)) {
            ready = true;
            while (!pending.isEmpty()) post(pending.remove());
            return;
        }
        if ("result".equals(op)) {
            app.send("music:" + m);
            return;
        }
        int id = m.getInt("id");
        io.execute(() -> {
            JSONObject reply = new JSONObject();
            try {
                reply.put("id", id);
                switch (op) {
                    case "read": reply.put("body", storage.read()); break;
                    case "write": storage.write(m.getString("body")); break;
                    case "http": fetch(m, reply); break;
                    default: throw new IOException();
                }
            } catch (Exception e) {
                try { reply.put("error", "音乐服务请求失败"); } catch (JSONException ignored) {}
            }
            String json = reply.toString();
            app.runOnUiThread(() -> post(json));
        });
    }

    // Redirects are handled by CoCo's QQ login flow, with a fresh host check on every hop.
    private static void fetch(JSONObject m, JSONObject reply) throws Exception {
        URL url = new URL(m.getString("url"));
        if (!"https".equals(url.getProtocol()) || url.getUserInfo()!=null ||
            (url.getPort()!=-1 && url.getPort()!=443) || !HOSTS.contains(url.getHost())) throw new SecurityException();
        HttpsURLConnection c = (HttpsURLConnection)url.openConnection();
        try {
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(8000);
            c.setReadTimeout(12000);
            c.setUseCaches(false);
            JSONObject headers = m.getJSONObject("headers");
            Iterator<String> keys = headers.keys();
            while (keys.hasNext()) {
                String key = keys.next();
                String value = headers.getString(key);
                if (!key.matches("(?i)User-Agent|Cookie|Referer|Origin|Accept|Accept-Language|Content-Type")
                    || value.contains("\r") || value.contains("\n")) throw new SecurityException();
                if (!value.isEmpty()) c.setRequestProperty(key, value);
            }
            if ("POST".equals(m.getString("method"))) {
                byte[] body = m.getString("body").getBytes("UTF-8");
                c.setDoOutput(true);
                c.setFixedLengthStreamingMode(body.length);
                try (OutputStream out = c.getOutputStream()) { out.write(body); }
            }
            int status = c.getResponseCode();
            JSONArray cookies = new JSONArray();
            for (Map.Entry<String,List<String>> h : c.getHeaderFields().entrySet())
                if ("Set-Cookie".equalsIgnoreCase(h.getKey()))
                    for (String value : h.getValue()) cookies.put(value);
            reply.put("status", status).put("cookies", cookies).put("location", c.getHeaderField("Location"));
            ByteArrayOutputStream buffer = new ByteArrayOutputStream();
            if (status >= 200 && status < 300) try (InputStream input = c.getInputStream()) {
                byte[] chunk = new byte[16384];
                for (int n; (n = input.read(chunk)) != -1;) {
                    if (buffer.size() + n > 8 * 1024 * 1024) throw new IOException();
                    buffer.write(chunk, 0, n);
                }
            }
            reply.put("body", Base64.encodeToString(buffer.toByteArray(), Base64.NO_WRAP));
        } finally { c.disconnect(); }
    }
    void close() {
        closed = true;
        if (port != null) port.close();
        io.shutdown();
        engine.destroy();
    }
}
