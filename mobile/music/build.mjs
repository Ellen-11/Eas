import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
const result = await build({
  entryPoints: ["mobile/music/service.ts"],
  bundle: true,
  platform: "browser",
  target: "chrome100",
  minify: true,
  write: false,
  metafile: true,
});
const licenses = [
  "CoCo Music · markcxx · GPL-3.0-only · 590fd44 (adapted for ESE)",
  readFileSync("mobile/music/coco/LICENSE", "utf8"),
];
for (const name of new Set(
  Object.keys(result.metafile.inputs)
    .filter((x) => x.startsWith("node_modules/"))
    .map((x) => x.match(/^node_modules\/((?:@[^/]+\/)?[^/]+)/)[1]),
)) {
  const file =
    { dijkstrajs: "LICENSE.md", qrcode: "license" }[name] || "LICENSE";
  licenses.push(
    name,
    readFileSync("node_modules/" + name + "/" + file, "utf8"),
  );
}
writeFileSync("dist/music-notices.txt", licenses.join("\n\n"));
writeFileSync(
  "dist/music.html",
  '<!doctype html><meta charset="utf-8"><script>' +
    result.outputFiles[0].text.replaceAll("</script", "<\\/script") +
    "</script>",
);
