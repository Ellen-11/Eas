package app.ese.chat;

import android.app.AlertDialog;
import android.content.*;
import android.content.pm.*;
import android.net.Uri;
import android.provider.Settings;
import android.util.Base64;
import java.io.*;
import java.net.*;
import java.security.MessageDigest;
import java.security.cert.CertificateFactory;
import java.util.Arrays;
import org.json.JSONObject;

final class Updates {
    static final String ROOT = "https://raw.githubusercontent.com/Ellen-11/Eas/refs/heads/android-download/";
    final MainActivity app;
    final PackageManager pm;
    final PackageInfo installed;
    final SharedPreferences prefs;
    final File dir;
    final JSONObject bundled;
    volatile JSONObject running, installer;
    volatile boolean trial;
    boolean requestedPermission;

    Updates(MainActivity app) throws Exception {
        this.app = app;
        pm = app.getPackageManager();
        installed = pm.getPackageInfo(app.getPackageName(), PackageManager.GET_SIGNATURES);
        prefs = app.getSharedPreferences("signed-updates", 0);
        dir = app.getNoBackupFilesDir();
        bundled = new JSONObject(read(app.getAssets().open("release.json")));
        if (prefs.getInt("native", 0) != installed.versionCode)
            commit(prefs.edit().clear().putInt("native", installed.versionCode));
        if (prefs.contains("trial")) reject();
        JSONObject active = new JSONObject(prefs.getString("active", bundled.toString()));
        running = active;
        if (prefs.contains("pending")) {
            JSONObject next = new JSONObject(prefs.getString("pending", ""));
            if (next.getInt("revision") > active.getInt("revision")) {
                commit(prefs.edit().putInt("trial", next.getInt("revision")).remove("pending"));
                trial = true;
                running = next;
            }
        }
    }

    static void commit(SharedPreferences.Editor e) throws IOException {
        if (!e.commit()) throw new IOException();
    }
    void reject() throws IOException {
        commit(prefs.edit().putInt("bad", prefs.getInt("trial", -1)).remove("trial").remove("pending"));
        trial = false;
    }
    void ready() throws Exception {
        if (trial) {
            commit(prefs.edit().putString("active", running.toString()).remove("trial"));
            trial = false;
        }
    }
    File page(JSONObject info) throws Exception {
        return new File(dir, "page-" + info.getInt("revision") + ".html");
    }
    InputStream content() throws Exception {
        JSONObject info = running;
        if (info == bundled || info.getInt("revision") == bundled.getInt("revision"))
            return app.getAssets().open("ESE.html");
        File file = page(info);
        if (!matches(file, info.getJSONObject("web"))) {
            if (trial) {
                reject();
                running = new JSONObject(prefs.getString("active", bundled.toString()));
                return content();
            }
            commit(prefs.edit().remove("active"));
            running = bundled;
            return app.getAssets().open("ESE.html");
        }
        return new FileInputStream(file);
    }
    static String read(InputStream in) throws IOException {
        try (InputStream s = in; ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[4096];
            for (int n; (n = s.read(buf)) != -1;) {
                if (out.size() + n > 65536) throw new IOException();
                out.write(buf, 0, n);
            }
            return out.toString("UTF-8");
        }
    }
    private boolean logging;
    private int httpStatus;
    private void finishRequest(Exception error) {
        if (!logging) return;
        logging = false;
        String reason = "";
        if (error != null) {
            if (error instanceof SocketTimeoutException) reason = "timeout";
            else if (error instanceof UnknownHostException) reason = "dns";
            else if (error instanceof javax.net.ssl.SSLException) reason = "tls";
            else if (error instanceof SecurityException) reason = "verify";
            else if (error instanceof org.json.JSONException) reason = "manifest";
            else if (httpStatus > 0 && httpStatus != 200) reason = "http";
            else reason = "network";
        }
        app.send("request:end:" + httpStatus + ":" + reason);
    }
    private InputStream fetch(String path) throws IOException {
        finishRequest(null);
        httpStatus = 0;
        logging = true;
        boolean manualManifest = path.startsWith("update.json?check=");
        app.send("request:start:" + (manualManifest || path.equals("update.json") ? "manifest"
                : path.startsWith("web/") ? "web" : "apk"));
        HttpURLConnection c = (HttpURLConnection)new URL(ROOT + path).openConnection();
        if (manualManifest) c.setRequestProperty("Cache-Control", "no-cache");
        c.setInstanceFollowRedirects(false);
        c.setUseCaches(false);
        c.setConnectTimeout(12000);
        c.setReadTimeout(30000);
        httpStatus = c.getResponseCode();
        if (httpStatus != 200) { c.disconnect(); throw new IOException(); }
        return c.getInputStream();
    }
    static boolean matches(File file, JSONObject meta) throws Exception {
        if (!file.isFile() || file.length() != meta.getLong("size")) return false;
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        try (InputStream s = new FileInputStream(file)) {
            byte[] buf = new byte[32768];
            for (int n; (n = s.read(buf)) != -1;) digest.update(buf, 0, n);
        }
        StringBuilder hex = new StringBuilder();
        for (byte b : digest.digest()) hex.append(String.format("%02x", b & 255));
        return hex.toString().equals(meta.getString("sha256"));
    }
    void download(String path, File file, JSONObject meta) throws Exception {
        long size = meta.getLong("size");
        if (size < 1 || size > 128L * 1024 * 1024) throw new IOException();
        if (matches(file, meta)) return;
        File tmp = new File(file.getPath() + ".part");
        try {
            try (InputStream in = fetch(path); FileOutputStream out = new FileOutputStream(tmp)) {
                byte[] buf = new byte[32768];
                for (int n; (n = in.read(buf)) != -1;) {
                    if ((size -= n) < 0) throw new IOException();
                    out.write(buf, 0, n);
                }
                out.getFD().sync();
            }
            if (!matches(tmp, meta) || !tmp.renameTo(file)) throw new IOException();
        } finally { tmp.delete(); }
    }
    JSONObject verify(JSONObject envelope) throws Exception {
        byte[] body = Base64.decode(envelope.getString("payload"), 0);
        java.security.Signature sig = java.security.Signature.getInstance("SHA256withRSA");
        sig.initVerify(CertificateFactory.getInstance("X.509").generateCertificate(
            new ByteArrayInputStream(installed.signatures[0].toByteArray())));
        sig.update(body);
        if (!sig.verify(Base64.decode(envelope.getString("signature"), 0))) throw new SecurityException();
        JSONObject info = new JSONObject(new String(body, "UTF-8"));
        if (!installed.packageName.equals(info.getString("package"))) throw new SecurityException();
        return info;
    }
    void check(boolean manual) throws Exception {
        try {
            checkChannel(manual);
        } catch (Exception error) {
            finishRequest(error);
            throw error;
        } finally {
            finishRequest(null);
        }
    }
    private void checkChannel(boolean manual) throws Exception {
        File[] pages = dir.listFiles((folder, name) -> name.matches("page-[0-9]+[.]html"));
        JSONObject pendingInfo = new JSONObject(prefs.getString("pending", "{}"));
        int pending = pendingInfo.optInt("revision", -1);
        if (pages != null) for (File old : pages) {
            if (!old.equals(page(running)) && !old.getName().equals("page-" + pending + ".html"))
                old.delete();
        }
        app.status("正在检查更新", null, false);
        // A manual check must not reuse the CDN's cached startup response.
        String manifest = manual ? "update.json?check=" + System.currentTimeMillis() : "update.json";
        JSONObject raw = new JSONObject(read(fetch(manifest)));
        if (!raw.has("payload") && raw.getInt("versionCode") <= 3) {
            app.status("暂无新版本", null, false);
            return;
        }
        JSONObject next = verify(raw);
        int revision = next.getInt("revision");
        int current = running.getInt("revision");
        if (pending > current && revision <= pending) {
            app.status("已下载，下次启动自动更新", pendingInfo, false);
            return;
        }
        if (revision < current) {
            app.status("更新清单版本较旧，请稍后重试", null, false);
            return;
        }
        if (revision == current) {
            app.status("已是最新版本", null, false);
            return;
        }
        if (revision <= prefs.getInt("bad", 0)) {
            app.status("上次更新启动失败，已恢复原版本", null, false);
            return;
        }
        int code = next.getInt("versionCode");
        if (code < installed.versionCode) throw new SecurityException();
        app.status("正在下载 " + next.getString("name"), next, false);
        if (code > installed.versionCode) {
            File apk = Files.file(app, Files.APK);
            download("ESE.apk?v=" + code, apk, next);
            PackageInfo pkg = pm.getPackageArchiveInfo(apk.getPath(), PackageManager.GET_SIGNATURES);
            if (pkg == null || !installed.packageName.equals(pkg.packageName) ||
                pkg.versionCode != code || !pkg.versionName.equals(next.getString("versionName")) ||
                !Arrays.equals(installed.signatures, pkg.signatures)) throw new SecurityException();
            installer = next;
            app.status("已下载，等待系统确认", next, true);
            app.runOnUiThread(() -> install(false));
        } else {
            download("web/" + revision + ".html", page(next), next.getJSONObject("web"));
            commit(prefs.edit().putString("pending", next.toString()));
            app.status("已下载，下次启动自动更新", next, false);
        }
    }
    void install(boolean manual) {
        if (installer == null || app.isFinishing() || app.isDestroyed() || !app.hasWindowFocus()) return;
        try {
            if (!pm.canRequestPackageInstalls()) {
                app.status("请允许 ESE 安装更新", installer, true);
                if (!manual && prefs.getInt("prompted", 0) != installer.getInt("versionCode")) {
                    prefs.edit().putInt("prompted", installer.getInt("versionCode")).apply();
                    new AlertDialog.Builder(app).setTitle("已下载 " + installer.getString("name"))
                        .setMessage("请在系统设置中允许 ESE 安装更新。")
                        .setPositiveButton("去设置", (dialog, which) -> {
                            requestedPermission = true;
                            try { app.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                                Uri.parse("package:" + installed.packageName))); }
                            catch (Exception e) { requestedPermission = false; }
                        }).setNegativeButton("稍后", null).show();
                } else if (manual) {
                    requestedPermission = true;
                    app.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + installed.packageName)));
                }
                return;
            }
            app.startActivity(new Intent(Intent.ACTION_VIEW)
                .setDataAndType(Files.APK, "application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
        } catch (Exception e) { app.status("无法打开安装程序", installer, true); }
    }
}
