"""Build from dist/ESE.html. Only signed release files go into dist/channel."""
import base64, hashlib, json, os, shutil, subprocess, sys, tempfile, zipfile
from pathlib import Path
from xml.etree import ElementTree

root = Path(__file__).resolve().parents[1]
os.chdir(root)
mode = sys.argv[1] if len(sys.argv) == 2 else ""
if mode not in ("test", "apk", "web"):
    sys.exit("Usage: python mobile/build.py test|apk|web")
test = mode == "test"
preview = test and os.environ.get("ESE_MUSIC_PREVIEW") == "1"
out = root / "dist" / ("test-channel" if test else "channel")
if out.exists():
    sys.exit("Run npm run build first. Output already exists.")
sdk = Path(os.environ["ANDROID_HOME"])
tools = sdk / "build-tools" / os.getenv("BUILD_TOOLS", "35.0.0")
jar = sdk / "platforms" / os.getenv("ANDROID_PLATFORM", "android-36") / "android.jar"
attrs = ElementTree.parse("mobile/AndroidManifest.xml").getroot().attrib
android = "{http://schemas.android.com/apk/res/android}"
code = int(attrs[android+"versionCode"])
version = attrs[android+"versionName"]
release = json.loads(Path("mobile/release.json").read_text())
revision = release["revision"]
if type(revision) != int or revision < 4 or not release["notes"].strip():
    sys.exit("Invalid release metadata")

def run(*args, **kwargs):
    return subprocess.run(args, check=True, **kwargs)

def meta(path):
    return dict(size=path.stat().st_size, sha256=hashlib.sha256(path.read_bytes()).hexdigest())

with tempfile.TemporaryDirectory(dir=root/"dist") as folder:
    work = Path(folder)
    assets = work / "assets"
    assets.mkdir()
    channel = work / "channel"
    (channel/"web").mkdir(parents=True)
    web = channel / "web" / f"{revision}.html"
    bridge = Path("mobile/bridge.js").read_text()
    html = Path("dist/ESE.html").read_text()
    if html.count("</head>") != 1:
        sys.exit("Missing head")
    web.write_text(html.replace("</head>", "<script>"+bridge+"</script></head>"))
    apk = channel/"ESE.apk"
    if test:
        os.environ.update(ESE_PASS=os.urandom(16).hex(), ESE_STORE=str(work/"test.p12"), ESE_ALIAS="test")
        run("keytool","-genkeypair","-alias","test","-keystore",os.environ["ESE_STORE"],
            "-storepass:env","ESE_PASS","-keyalg","RSA","-dname","CN=Temporary test","-validity","2")
    for var in ("ESE_STORE", "ESE_PASS", "ESE_ALIAS"):
        if not os.getenv(var):
            sys.exit("Missing " + var)
    if mode == "web":
        prior = Path(os.environ["ESE_CHANNEL"])
        old = json.loads((prior/"update.json").read_text())
        if old["versionCode"] != code or old["versionName"] != version or revision <= old["revision"]:
            sys.exit("Check native version and web revision")
        if meta(prior/"ESE.apk")["sha256"] != old["sha256"]:
            sys.exit("APK mismatch")
        shutil.copyfile(prior/"ESE.apk", apk)
    else:
        run("npm", "run", "build:music")
        for item in ("music.html", "music-notices.txt"):
            shutil.copyfile(root / "dist" / item, assets / item)
        shutil.copyfile(web, assets/"ESE.html")
        shutil.copyfile("mobile/release.json", assets/"release.json")
        manifest = Path("mobile/AndroidManifest.xml")
        sources = list(Path("mobile/src").glob("*.java"))
        if preview:
            # Never reuse the installed ESE app or its FileProvider authority in a side-by-side test.
            original = attrs["package"]
            attrs["package"] += ".companion.musicpreview"
            for path in [manifest, *sources]:
                text = path.read_text().replace(original, attrs["package"])
                if path == manifest:
                    text = text.replace('android:label="ESE"', 'android:label="ESE 陪听预览"')
                    text = text.replace('<uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES"/>', '')
                (work/path.name).write_text(text)
            sources = [work/path.name for path in sources]
            manifest = work/manifest.name
        classes = work/"classes"
        classes.mkdir()
        run("java","-m","jdk.compiler/com.sun.tools.javac.Main","-source","8","-target","8",
            "-classpath",jar,"-d",classes,*sources)
        run(tools/"d8","--min-api","26","--lib",jar,"--output",work,*classes.rglob("*.class"))
        run(tools/"aapt","package","-f","-M",manifest,"-S","mobile/res",
            "-A",assets,"-I",jar,"-F",work/"base.apk")
        with zipfile.ZipFile(work/"base.apk","a") as z:
            z.write(work/"classes.dex","classes.dex",zipfile.ZIP_DEFLATED)
        run(tools/"zipalign","4",work/"base.apk",work/"aligned.apk")
        os.environ.setdefault("ESE_KEY_PASS", os.environ["ESE_PASS"])
        run(tools/"apksigner","sign","--ks",os.environ["ESE_STORE"],"--ks-key-alias",os.environ["ESE_ALIAS"],
            "--ks-pass","env:ESE_PASS","--key-pass","env:ESE_KEY_PASS","--v4-signing-enabled","false",
            "--out",apk,work/"aligned.apk")
    cert = run(tools/"apksigner","verify","--print-certs",apk,stdout=subprocess.PIPE).stdout.decode()
    if not test and "4706f96447ed19da698de49107352029637d7e2ccb7f7ccc6454c072e6702bb7" not in cert:
        sys.exit("Wrong APK signer")
    fields = dict(versionCode=code, versionName=version, revision=revision, **meta(apk))
    payload = json.dumps(dict(package=attrs["package"], **fields, name=release["name"],
                              notes=release["notes"], web=meta(web)),ensure_ascii=False).encode()
    signature = run("java","mobile/Sign.java",mode,input=payload,stdout=subprocess.PIPE).stdout.decode()
    (channel/"update.json").write_text(json.dumps(dict(**fields, signature=signature,
        payload=base64.b64encode(payload).decode()),indent=2))
    channel.rename(out)
    print(out)
