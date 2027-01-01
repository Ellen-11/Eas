import fs from "node:fs";
import { phonePreview } from "./phone-preview.js";
let html = fs
  .readFileSync("dist/index.html", "utf8")
  .replace(/<link rel="(icon|apple-touch-icon|manifest)"[^>]+>/g, "")
  .replace(
    /<link [^>]*href="(.+?css)">/,
    (_, p) => "<style>" + fs.readFileSync("dist/" + p, "utf8") + "</style>",
  )
  .replace(
    /<script [^>]*src="(.+?js)"><\/script>/,
    (_, p) =>
      '<script type="module">' +
      fs
        .readFileSync("dist/" + p, "utf8")
        .replaceAll("</script", "<\\/script") +
      "</script>",
  );
fs.writeFileSync("dist/ESE.html", html);
// The preview uses its own existing storage namespace and the same clean startup.
const preview = html
  .replace("<head>", '<head><meta name="ese-preview" content="local">')
  .replace("<title>ESE</title>", "<title>ESE · 手机预览</title>");
fs.writeFileSync("dist/ESE-Preview.html", phonePreview(preview));
const assets = fs.readdirSync("dist/assets").map((a) => "./assets/" + a);
const version = assets.join("/");
fs.writeFileSync(
  "dist/sw.js",
  `
const prefix='tide:'+self.registration.scope
const version=prefix+${JSON.stringify(version)}
const files=${JSON.stringify(["./", "./index.html", "./manifest.webmanifest", "./icon.png", "./small.png", "./icon.svg", ...assets])}
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(files))))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix+'./assets/')&&k!==version).map(k=>caches.delete(k))))))
self.addEventListener('fetch',e=>{
 if(e.request.method==='GET'&&files.some(f=>new URL(f,self.registration.scope).href===e.request.url))
 e.respondWith(caches.open(version).then(async c=>(await c.match(e.request))||fetch(e.request)))
})
`,
);
