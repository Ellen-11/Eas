import fs from "node:fs";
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
const assets = fs.readdirSync("dist/assets").map((a) => "./assets/" + a);
const version = assets.join("/");
fs.writeFileSync(
  "dist/sw.js",
  `
const prefix='tide:'+self.registration.scope
const version=prefix+${JSON.stringify(version)}
const files=${JSON.stringify(["./", "./index.html", "./manifest.webmanifest", "./icon.png", "./small.png", "./icon.svg", ...assets])}
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(files))))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 const keys=await caches.keys()
 await Promise.all(keys.filter(k=>k.startsWith(prefix+'./assets/')&&k!==version).map(k=>caches.delete(k)))
 await self.clients.claim()
})()))
self.addEventListener('notificationclick',e=>{
 e.notification.close()
 e.waitUntil((async()=>{
  const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true})
  const tab=windows.find(c=>c.url.startsWith(self.registration.scope))
  if(tab)return tab.focus()
  return self.clients.openWindow(self.registration.scope)
 })())
})
self.addEventListener('fetch',e=>{
 if(e.request.method==='GET'&&files.some(f=>new URL(f,self.registration.scope).href===e.request.url))
 e.respondWith(caches.open(version).then(async c=>(await c.match(e.request))||fetch(e.request)))
})
`,
);
