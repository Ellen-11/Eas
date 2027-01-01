package app.ese.chat.standalone;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;
import java.util.function.Consumer;
import java.util.regex.Pattern;
import javax.net.ssl.HttpsURLConnection;
import javax.net.ssl.SSLException;
import org.json.JSONObject;

/** HTTPS transport for Streamable HTTP tool discovery and invocation. */
final class McpTransport {
    private static final int LIMIT = 2 * 1024 * 1024;
    private static final Pattern RESERVED = Pattern.compile(
        "(?:accept-.*|access-control-.*|connection|content-.*|cookie2?|date|dnt|expect|host|" +
        "keep-alive|origin|permissions-policy|proxy-.*|referer|sec-.*|set-cookie|te|trailer|" +
        "transfer-encoding|upgrade|via|x-http-method(?:-override)?|x-method-override|__proto__|constructor)");
    // A cancelled SSE read can still be unwinding when the next step starts.
    private final ExecutorService io = Executors.newFixedThreadPool(2);
    private final Consumer<String> send;
    private final Map<Integer, Call> calls = new ConcurrentHashMap<>();

    McpTransport(Consumer<String> send) { this.send = send; }

    // Called only on the WebView thread. Different enabled services can connect concurrently.
    void start(JSONObject message) throws Exception {
        Call call = new Call(message.getInt("id"), message);
        Call previous = calls.put(call.id, call);
        if (previous != null) previous.cancel();
        io.execute(call);
    }

    void cancel(int id) {
        Call call = calls.get(id);
        if (call != null) call.cancel();
    }

    void close() {
        for (Call call : calls.values()) call.cancel();
        calls.clear();
        io.shutdownNow();
    }

    private static boolean validHeader(String name, String value) {
        String key = name.toLowerCase(Locale.ROOT);
        return key.matches("[a-z0-9_-]+") && !RESERVED.matcher(key).matches()
            && (!key.startsWith("mcp-") || key.equals("mcp-protocol-version") || key.equals("mcp-session-id"))
            && value.matches("[ -~]+");
    }

    private final class Call implements Runnable {
        final int id;
        private JSONObject request;
        private volatile HttpsURLConnection active;
        private volatile boolean cancelled;

        Call(int id, JSONObject request) { this.id = id; this.request = request; }

        void cancel() {
            if (cancelled) return;
            cancelled = true;
            HttpsURLConnection conn = active;
            // disconnect() may block while an SSE response is being read.
            if (conn != null) new Thread(conn::disconnect, "MCP close").start();
        }

        private void emit(String part) {
            if (!cancelled) send.accept("mcp:" + id + ":" + part);
        }

        public void run() {
            try {
                if (!cancelled) post();
            } catch (UnknownHostException e) { emit("error:dns"); }
            catch (SSLException e) { emit("error:tls"); }
            catch (SocketTimeoutException e) { emit("error:timeout"); }
            catch (ConnectException | NoRouteToHostException e) { emit("error:connect"); }
            catch (IOException e) { emit("error:network"); }
            catch (Exception e) { emit("error:invalid"); }
            finally {
                calls.remove(id, this);
                request = null;
                active = null;
            }
        }

        private void post() throws Exception {
            URI uri = new URI(request.getString("url"));
            if (!"https".equals(uri.getScheme()) || uri.getHost() == null ||
                uri.getRawUserInfo() != null || uri.getRawQuery() != null || uri.getRawFragment() != null)
                throw new IllegalArgumentException();
            JSONObject rpc = request.getJSONObject("rpc");
            String method = rpc.getString("method");
            boolean notification = "notifications/initialized".equals(method);
            boolean invoke = "tools/call".equals(method);
            if (invoke) {
                JSONObject params = rpc.getJSONObject("params");
                if (params.getString("name").trim().isEmpty() || params.optJSONObject("arguments") == null)
                    throw new IllegalArgumentException();
            }
            if (!"2.0".equals(rpc.getString("jsonrpc")) ||
                !(notification || invoke || "initialize".equals(method) || "tools/list".equals(method)))
                throw new IllegalArgumentException();
            byte[] body = rpc.toString().getBytes(StandardCharsets.UTF_8);
            JSONObject headers = request.getJSONObject("headers");
            HttpsURLConnection conn = (HttpsURLConnection) uri.toURL().openConnection();
            active = conn;
            try {
                if (cancelled) return;
                conn.setInstanceFollowRedirects(false);
                conn.setUseCaches(false);
                conn.setConnectTimeout(12000);
                conn.setReadTimeout(20000);
                conn.setRequestMethod("POST");
                conn.setDoOutput(true);
                conn.setFixedLengthStreamingMode(body.length);
                conn.setRequestProperty("Content-Type", "application/json");
                conn.setRequestProperty("Accept", "application/json, text/event-stream");
                for (Iterator<?> it = headers.keys(); it.hasNext();) {
                    String name = (String) it.next(), value = headers.getString(name);
                    if (name.equalsIgnoreCase("accept")) continue;
                    if (!validHeader(name, value)) throw new IllegalArgumentException();
                    conn.setRequestProperty(name, value);
                }
                if (cancelled) return;
                try (OutputStream out = conn.getOutputStream()) { out.write(body); }
                int status = conn.getResponseCode();
                if (status < 200 || status > 599) throw new IOException();
                JSONObject meta = new JSONObject().put("status", status);
                for (String name : new String[]{"Content-Type", "Mcp-Session-Id", "WWW-Authenticate"}) {
                    String value = conn.getHeaderField(name);
                    if (value != null && value.matches("[ -~]+")) meta.put(name, value);
                }
                emit("head:" + meta);
                // Never forward an error page, a redirect target, or a notification body.
                if (status < 300 && status != 204 && status != 205 && !notification) {
                    try (InputStream in = conn.getInputStream()) {
                        byte[] buf = new byte[16384];
                        int size = 0;
                        for (int n; !cancelled && (n = in.read(buf)) != -1;) {
                            if ((size += n) > LIMIT) { emit("error:limit"); return; }
                            emit("data:" + Base64.getEncoder().encodeToString(Arrays.copyOf(buf, n)));
                        }
                    }
                }
                emit("end");
            } finally {
                active = null;
                conn.disconnect();
            }
        }
    }
}
