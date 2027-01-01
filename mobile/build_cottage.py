"""Build from dist/ESE.html. Only signed release files go into dist/channel."""
import base64, hashlib, json, os, shutil, subprocess, sys, tempfile, zipfile
from pathlib import Path
from xml.etree import ElementTree

root = Path(__file__).resolve().parents[1]
os.chdir(root)
mode="apk"
test=preview=False
out=root/"dist"/"cottage"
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
    for var in ("ESE_STORE", "ESE_PASS", "ESE_ALIAS"):
        if not os.getenv(var):
            sys.exit("Missing " + var)
    if attrs["package"] != "app.ese.chat.cottage":
        sys.exit("Cottage preview only")
    else:
        run("npm", "run", "build:music")
        for item in ("music.html", "music-notices.txt"):
            shutil.copyfile(root / "dist" / item, assets / item)
        shutil.copyfile(web, assets/"ESE.html")
        shutil.copyfile("mobile/release.json", assets/"release.json")
        manifest = Path("mobile/AndroidManifest.xml")
        sources = list(Path("mobile/src").glob("*.java"))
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
    expected=run("keytool","-exportcert","-keystore",os.environ["ESE_STORE"],"-alias",os.environ["ESE_ALIAS"],"-storepass:env","ESE_PASS",stdout=subprocess.PIPE).stdout
    if hashlib.sha256(expected).hexdigest() not in cert:
        sys.exit("Cottage certificate mismatch")
    channel.rename(out)
    print(out)
