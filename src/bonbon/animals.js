import { library, css, painters } from "./painters.js";

// One clock for every visible message. Keep the SVG symbols local to each
// shadow root so two chat rows can safely reference the same geometry.
const active = new Set();
let raf;
let last = 0;
function tick(now) {
  if (now - last >= 32) {
    last = now;
    for (const node of active) node.paint(now);
  }
  raf = active.size ? requestAnimationFrame(tick) : null;
}
const visibility = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    if (isIntersecting && target.isConnected) active.add(target);
    else active.delete(target);
  }
  if (active.size && !raf) raf = requestAnimationFrame(tick);
});
const size = new ResizeObserver((entries) => {
  for (const { target } of entries)
    if (target.isConnected) target.paint(performance.now(), true);
});
const symbols = [...library.content.children].filter(
  (e) => e.localName === "svg",
);
const kinds = ["snow", "grey", "black", "polar"];
class Animal extends HTMLElement {
  connectedCallback() {
    const kind = this.getAttribute("kind"),
      side = this.getAttribute("side");
    const action = this.getAttribute("action");
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    const p = (this.painter = painters[kind]);
    const guest = this.getAttribute("guest") || "snow";
    const style = document.createElement("style");
    style.textContent = css + `
      .message .bubble { white-space: normal }
      .bubble > svg { opacity: var(--bubble-opacity, 1) }
    `;
    p.setTime(0);
    const row =
      kind === "polar"
        ? p.addMessage(guest, "", action)
        : p.addMessage([kind === "black" ? action : side, ""], 0);
    row.classList.add(kind, side);
    const box = (this.box = row.querySelector(".bubble"));
    row.replaceChildren(box);
    box.querySelector(".words").replaceChildren(document.createElement("slot"));
    root.replaceChildren(
      style,
      ...symbols
        .filter(
          (e, i) =>
            kinds[i] === kind || (kind === "polar" && kinds[i] === guest),
        )
        .map((e) => e.cloneNode(true)),
      row,
    );
    this.paused =
      this.hasAttribute("paused") ||
      matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.start = performance.now() - (action === "hug" ? 3340 : 900);
    this.paint(performance.now(), true);
    size.observe(this);
    if (!this.paused) visibility.observe(this);
  }
  paint(now, fit = false) {
    this.painter.setTime(this.paused ? 3340 : now - this.start);
    if (fit) this.painter.fit(this.box);
    else this.painter.pose(this.painter.cats.get(this.box));
  }
  disconnectedCallback() {
    active.delete(this);
    visibility.unobserve(this);
    size.unobserve(this);
    this.painter.cats.delete(this.box);
  }
}
customElements.define("tide-animal", Animal);
