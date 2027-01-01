"""Offline release checks against an existing standalone download checkout."""
from pathlib import Path
import json
import os
import shutil
import subprocess
import sys
import tempfile
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "mobile"))
import publish

source = Path(sys.argv[1]).resolve()
envelope, old = publish.verify(source)
identity, release = publish.target(old)
assert identity["versionCode"] > old["versionCode"]
assert release["revision"] > old["revision"]
assert publish.apk_id(Path("dist/unsigned/unsigned.apk")) == identity


def reject(call):
    try:
        call()
    except (SystemExit, subprocess.CalledProcessError):
        return
    raise AssertionError("Invalid release accepted")


reject(lambda: publish.target({**old, "revision": release["revision"]}))
reject(lambda: publish.target({**old, "versionCode": identity["versionCode"]}))

with tempfile.TemporaryDirectory() as tmp:
    tmp = Path(tmp)
    folder = tmp / "channel"
    shutil.copytree(source, folder, ignore=shutil.ignore_patterns(".git"))
    manifest = folder / "update.json"
    bad = dict(envelope, signature="AAAA")
    manifest.write_text(json.dumps(bad))
    reject(lambda: publish.verify(folder))
    manifest.write_text(json.dumps(envelope))
    key = tmp / "test.p12"
    with patch.dict(os.environ, ESE_STORE=str(key), ESE_PASS=os.urandom(18).hex(), ESE_ALIAS="test"):
        publish.run("keytool", "-genkeypair", "-alias", "test", "-keystore", key,
                    "-storepass:env", "ESE_PASS", "-keyalg", "RSA", "-dname", "CN=Local test",
                    "-validity", "2", signing=True)
        reject(publish.check_key)
        # Exercise signing and post-sign verification entirely in an isolated fixture.
        cert = publish.run("keytool", "-exportcert", "-keystore", key, "-alias", "test",
                           "-storepass:env", "ESE_PASS", signing=True)
        import hashlib
        fixture = tmp/"fixture"
        (fixture/"mobile").mkdir(parents=True)
        fingerprint = hashlib.sha256(cert).hexdigest()
        java = (publish.ROOT/"mobile/Sign.java").read_text()
        (fixture/"mobile/Sign.java").write_text(java.replace(publish.CERT, fingerprint))
        shutil.copytree(publish.ROOT/"dist/unsigned", fixture/"dist/unsigned")
        with patch.object(publish, "ROOT", fixture), patch.object(publish, "CERT", fingerprint):
            publish.check_key()
            page = publish.prepare(folder, envelope, identity, release, "local-fixture")
            assert (folder/page).exists()
            assert (folder/"legacy/ESE-1.1.1.apk").read_bytes() == (source/"legacy/ESE-1.1.1.apk").read_bytes()
            (folder/page).write_bytes(b"damaged")
            reject(lambda: publish.verify(folder))
        reject(lambda: publish.verify(folder))

print("Standalone release checks passed. No remote writes.")
