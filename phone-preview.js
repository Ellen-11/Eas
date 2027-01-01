// Run the standalone preview once, in a phone-sized viewport on large screens.
// Keep narrow windows native so the real keyboard can resize the page.
function openPreview() {
  document.currentScript.remove();
  const source = document.getElementById("preview-app");
  if (matchMedia("(max-width: 500px)").matches) {
    const app = document.createElement("script");
    app.type = "module";
    app.textContent = source.textContent;
    source.replaceWith(app);
    return;
  }

  // srcdoc keeps the app self-contained and shares this preview's storage.
  source.type = "module";
  const phone = document.createElement("iframe");
  phone.title = "ESE 手机预览";
  phone.srcdoc = "<!doctype html>" + document.documentElement.outerHTML;
  phone.width = "390";
  phone.height = "844";
  phone.style.cssText = "border:0;display:block;background:white";
  document.body.style.cssText =
    "margin:0;height:100dvh;overflow:hidden;display:grid;place-items:center;grid-template:100% / 100%;background:#f0f5fb";
  document.body.replaceChildren(phone);
  source.remove();
  function fit() {
    const scale = Math.min(1, (innerWidth - 24) / phone.width, (innerHeight - 24) / phone.height);
    phone.style.transform = "scale(" + Math.max(0, scale) + ")";
  }
  fit();
  window.addEventListener("resize", fit);
}

export function phonePreview(html) {
  return html
    .replace('<script type="module">', '<script id="preview-app" type="text/plain">')
    .replace("</body>", () => `<script>(${openPreview.toString()})();</script></body>`);
}
