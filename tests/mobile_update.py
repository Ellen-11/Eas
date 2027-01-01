"""Exercise the packaged HTML over a private MessageChannel without credentials or network."""
from pathlib import Path
import os, base64, hashlib, json, zipfile
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography.hazmat.primitives.serialization.pkcs7 import load_der_pkcs7_certificates
from cryptography.exceptions import InvalidSignature
from playwright.sync_api import sync_playwright, expect

folder = Path("dist/test-channel")
envelope = json.loads((folder/"update.json").read_text())
payload = json.loads(base64.b64decode(envelope["payload"]))
apk = folder/"ESE.apk"
html = (folder/"web"/f'{payload["revision"]}.html').read_bytes()
assert hashlib.sha256(html).hexdigest() == payload["web"]["sha256"]
assert hashlib.sha256(apk.read_bytes()).hexdigest() == payload["sha256"] == envelope["sha256"]
assert zipfile.ZipFile(apk).read("assets/ESE.html") == html
with zipfile.ZipFile(apk) as archive:
    signer = next(n for n in archive.namelist() if n.endswith(".RSA"))
    public_key = load_der_pkcs7_certificates(archive.read(signer))[0].public_key()
body = base64.b64decode(envelope["payload"])
signature = base64.b64decode(envelope["signature"])
public_key.verify(signature, body, padding.PKCS1v15(), hashes.SHA256())
try:
    public_key.verify(signature, body + b" ", padding.PKCS1v15(), hashes.SHA256())
except InvalidSignature:
    pass
else:
    raise AssertionError("Changed manifest was accepted")
url = "https://appassets.androidplatform.net/ESE.html"
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    p = browser.new_page(viewport={"width":390,"height":844},reduced_motion="reduce")
    p.set_default_timeout(6500)
    p.set_default_navigation_timeout(60000)
    policy = Path("mobile/src/MainActivity.java").read_text().split('String POLICY = "')[1].split('"')[0]
    def serve(body):
        p.unroute(url)
        p.route(url,lambda r:r.fulfill(body=body,content_type="text/html; charset=utf-8",
                                      headers={"Content-Security-Policy":policy}))
    p.context.set_offline(True)
    errors = []
    p.on("pageerror",lambda e: errors.append(str(e)))
    def connect(current):
        p.evaluate("""current => {
        const channel=new MessageChannel();
        window.actions=[];
        channel.port1.onmessage=({data})=>{
            const {action}=JSON.parse(data);
            actions.push(action);
            if(action==='restore') channel.port1.postMessage('credentials:{}');
            if(action==='ready'){
                channel.port1.postMessage('request:start:manifest');
                channel.port1.postMessage('request:end:200:');
            }
            if(action==='ready'||action==='updates') channel.port1.postMessage('status:'+JSON.stringify({
                current,label:action==='ready'?'已是最新版本':'已下载，等待系统确认',install:action==='updates'
            }));
        };
        window.postMessage('ese',location.origin,[channel.port2]);
    }""",current)
    previous = os.getenv("ESE_PREVIOUS_APK")
    if previous:
        with zipfile.ZipFile(previous) as archive:
            serve(archive.read("assets/ESE.html"))
            old = json.loads(archive.read("assets/release.json"))
        p.goto(url)
        connect(old)
        p.get_by_placeholder("发消息…").fill("我喜欢夏天")
        p.get_by_role("button",name="发送",exact=True).first.click()
        # Standalone 1.2.7 does not invent a reply when no model is configured.
        expect(p.get_by_text("我喜欢夏天",exact=True).last).to_be_visible()
        p.wait_for_timeout(500)
        p.reload()
        connect(old)
        expect(p.get_by_text("我喜欢夏天",exact=True).last).to_be_visible()
    serve(html)
    p.goto(url)
    connect(payload)
    p.wait_for_timeout(200)
    if previous:
        expect(p.get_by_text("我喜欢夏天",exact=True).last).to_be_visible()
        p.get_by_placeholder("发消息…").fill("也喜欢冬天")
        p.get_by_role("button",name="发送",exact=True).first.click()
        expect(p.get_by_text("也喜欢冬天",exact=True).last).to_be_visible()
        expect(p.get_by_text("我喜欢夏天",exact=True).last).to_be_visible()
    def tap(name):
        p.get_by_role("button",name=name,exact=True).first.click()
    tap("打开侧边栏")
    tap("设置")
    tap("应用更新")
    expect(p.locator(".eseUpdate")).to_contain_text(payload["notes"])
    expect(p.locator(".eseUpdate")).to_contain_text("已是最新版本")
    tap("检查更新")
    tap("继续安装")
    p.wait_for_timeout(200)
    assert p.evaluate("actions")==["restore","ready","updates","install"]
    tap("返回侧边栏")
    tap("请求日志")
    expect(p.locator(".requestLog")).to_contain_text("检查版本")
    expect(p.locator(".requestLog")).to_contain_text("HTTP 200")
    assert not errors, errors
    browser.close()
    print("Mobile update channel passed")
