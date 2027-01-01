"""Build and publish ESE Standalone. The download branch is updated by one normal push."""
import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
REMOTE = "https://github.com/Ellen-11/Eas.git"
BRANCH = "android-download"
PACKAGE = "app.ese.chat.standalone"
CERT = "4b94027b42a31d7c56eee79b783c10b241fff6055f4c8f0a4f1daaf5f112ded8"
KEY_VARS = ("ESE_STORE", "ESE_ALIAS", "ESE_PASS", "ESE_KEY_PASS", "ESE_STORE_BASE64")


def require(ok, message):
    if not ok:
        raise SystemExit(message)


def run(*args, data=None, cwd=None, signing=False, show=False):
    env = os.environ.copy()
    if not signing:
        for key in KEY_VARS:
            env.pop(key, None)
    if args[0] != "git":
        for key in ("GH_TOKEN", "GITHUB_TOKEN"):
            env.pop(key, None)
    return subprocess.run(args, cwd=cwd or ROOT, input=data, env=env, check=True,
                          stdout=None if show else subprocess.PIPE).stdout


def tools(name):
    return Path(os.environ["ANDROID_HOME"]) / "build-tools" / os.getenv("BUILD_TOOLS", "35.0.0") / name


def meta(path):
    return dict(size=path.stat().st_size, sha256=hashlib.sha256(path.read_bytes()).hexdigest())


def apk_id(apk):
    line = run(tools("aapt"), "dump", "badging", apk).decode().splitlines()[0]
    fields = dict(re.findall(r"(\w+)='([^']*)'", line))
    require(fields["name"] == PACKAGE, "Wrong APK package")
    return dict(package=PACKAGE, versionCode=int(fields["versionCode"]), versionName=fields["versionName"])


def verify(folder):
    apk = folder / "ESE.apk"
    envelope = json.loads((folder / "update.json").read_bytes())
    require(envelope["versionName"] == "1.1.1" and envelope["versionCode"] == 3
            and envelope["legacyApk"] == "legacy/ESE-1.1.1.apk"
            and meta(folder / envelope["legacyApk"]) == {k: envelope[k] for k in ("size", "sha256")},
            "Invalid legacy channel")
    report = run(tools("apksigner"), "verify", "--print-certs-pem", apk)
    require(report.count(b"BEGIN CERTIFICATE") == 1, "Expected one signing certificate")
    pem = report[report.index(b"-----BEGIN CERTIFICATE"):]
    der = run("openssl", "x509", "-outform", "DER", data=pem)
    require(hashlib.sha256(der).hexdigest() == CERT, "Unexpected APK signer")
    body = base64.b64decode(envelope["payload"], validate=True)
    with tempfile.TemporaryDirectory() as temp:
        pub, sig = Path(temp)/"public.pem", Path(temp)/"signature"
        pub.write_bytes(run("openssl", "x509", "-pubkey", "-noout", data=pem))
        sig.write_bytes(base64.b64decode(envelope["signature"], validate=True))
        run("openssl", "dgst", "-sha256", "-verify", pub, "-signature", sig, data=body)
    info = json.loads(body)
    require(type(info["revision"]) is int and info["revision"] > 0, "Invalid revision")
    expected = dict(**apk_id(apk), **meta(apk), revision=info["revision"])
    require(envelope["standalone"] == expected and all(info[k] == v for k, v in expected.items()),
            "Signed metadata, APK and standalone summary disagree")
    page = folder / "web" / f'{info["revision"]}.html'
    require(meta(page) == info["web"], "Web digest mismatch")
    print(f'Verified {info["name"]}, versionCode {info["versionCode"]}, revision {info["revision"]}', flush=True)
    return envelope, info


def target(old):
    attrs = ElementTree.parse(ROOT/"mobile/AndroidManifest.xml").getroot().attrib
    android = "{http://schemas.android.com/apk/res/android}"
    release = json.loads((ROOT/"mobile/release.json").read_bytes())
    require(attrs["package"] == PACKAGE and release["name"] == attrs[android+"versionName"]
            and re.fullmatch(r"\d+\.\d+\.\d+", release["name"]) and release["notes"].strip(),
            "Invalid release metadata")
    code = int(attrs[android+"versionCode"])
    require(code > old["versionCode"] and type(release["revision"]) is int
            and release["revision"] > old["revision"], "Version already published or downgraded")
    return dict(package=PACKAGE, versionCode=code, versionName=release["name"]), release


def check_key():
    for var in KEY_VARS[:3]:
        require(os.environ.get(var), f"Missing {var}. Use the original standalone signing environment.")
    cert = run("keytool", "-exportcert", "-keystore", os.environ["ESE_STORE"],
               "-alias", os.environ["ESE_ALIAS"], "-storepass:env", "ESE_PASS", signing=True)
    require(hashlib.sha256(cert).hexdigest() == CERT, "Wrong key. Expected ESE Standalone 1.2.7.")
    if not os.getenv("ESE_KEY_PASS"):
        os.environ["ESE_KEY_PASS"] = os.environ["ESE_PASS"]


def prepare(folder, envelope, identity, release, source):
    unsigned = ROOT / "dist/unsigned/unsigned.apk"
    page = Path("web") / f'{release["revision"]}.html'
    web = ROOT / "dist/unsigned" / page
    require(not (folder / page).exists(), "Revision already exists")
    require(apk_id(unsigned) == identity, "Wrong build")
    run(tools("zipalign"), "-c", "4", unsigned)
    with zipfile.ZipFile(unsigned) as z:
        require(json.loads(z.read("assets/release.json")) == release and
                z.read("assets/ESE.html") == web.read_bytes(), "Wrong assets")
    apk = folder / "ESE.apk"
    shutil.copyfile(web, folder / page)
    run(tools("apksigner"), "sign", "--ks", os.environ["ESE_STORE"], "--ks-key-alias",
        os.environ["ESE_ALIAS"], "--ks-pass", "env:ESE_PASS", "--key-pass", "env:ESE_KEY_PASS",
        "--v4-signing-enabled", "false", "--out", apk, unsigned, signing=True)
    summary = dict(**identity, revision=release["revision"], **meta(apk))
    body = json.dumps({**summary, **release, "web": meta(web)}, ensure_ascii=False).encode()
    signature = run("java", "mobile/Sign.java", "apk", data=body, signing=True).decode().strip()
    envelope.update(standalone=summary, payload=base64.b64encode(body).decode(), signature=signature)
    (folder/"update.json").write_text(json.dumps(envelope, indent=2)+"\n")
    verify(folder)
    doc = folder / "README.md"
    tail = doc.read_text().split("## 原版\n", 1)[1]
    link = f"https://github.com/Ellen-11/Eas/tree/{source}"
    doc.write_text(f"""# ESE 安卓下载

[下载 ESE 独立版 {release["name"]}](https://raw.githubusercontent.com/Ellen-11/Eas/refs/heads/android-download/ESE.apk?v={identity["versionCode"]})

独立版用户可在「设置 → 应用更新」中检查更新，按安卓系统提示确认覆盖安装。请保留旧版和应用数据。

{release["notes"]}

[本版源码]({link}) · [音乐服务与开源许可]({link}/mobile/music/README.md)

## 原版
{tail}""")
    return page


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=["check", "rehearse", "publish"])
    parser.add_argument("--ci-artifact", action="store_true", help="Use this run's isolated build job")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp) / "channel"
        run("git", "clone", "-q", "--depth=1", "--branch", BRANCH, REMOTE, folder)
        require(not any(f.is_symlink() for f in folder.rglob("*")), "Unexpected symlink in channel")
        envelope, old = verify(folder)
        if args.mode == "check":
            return
        identity, release = target(old)
        require(not run("git", "status", "--porcelain"), "Commit the release sources first")
        source = run("git", "rev-parse", "HEAD").decode().strip()
        if args.mode == "publish":
            ref = run("git", "ls-remote", REMOTE, "refs/heads/android-standalone").decode().split()
            require(ref and ref[0] == source, "Release must match the android-standalone branch")
        check_key()
        if args.ci_artifact:
            require(os.getenv("GITHUB_ACTIONS") == "true", "Only use artifacts in Actions")
        else:
            run("npm", "ci", "--no-audit", "--no-fund", show=True)
            run("npm", "run", "build", show=True)
            run(sys.executable, "mobile/build.py", "unsigned", show=True)
        require(not run("git", "status", "--porcelain"), "Build modified sources")
        page = prepare(folder, envelope, identity, release, source)
        if args.mode == "rehearse":
            print("Rehearsal passed. Nothing pushed.")
            return
        run("git", "add", "--", "ESE.apk", "update.json", page, "README.md", cwd=folder)
        run("git", "commit", "-m", "Publish ESE Standalone "+release["name"], cwd=folder)
        commit = run("git", "rev-parse", "HEAD", cwd=folder).decode().strip()
        run("git", "push", "origin", "HEAD:refs/heads/"+BRANCH, cwd=folder)
        head = run("git", "ls-remote", REMOTE, "refs/heads/"+BRANCH).decode().split()[0]
        require(head == commit, "Remote moved. Recheck with python mobile/publish.py check")
        print("Published", release["name"], commit)


if __name__ == "__main__":
    main()
