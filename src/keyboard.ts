import "./keyboard.css";

function editor() {
  const field = document.activeElement;
  if (
    field instanceof HTMLTextAreaElement ||
    (field instanceof HTMLInputElement &&
      /^(text|password|number|email|search|tel|url)$/.test(field.type))
  )
    return field.readOnly ? null : field;
  return field instanceof HTMLElement && field.isContentEditable ? field : null;
}

function easeOut(elapsed: number, duration: number) {
  return 1 - (1 - Math.min(1, Math.max(0, elapsed / duration))) ** 3;
}

export function followKeyboard() {
  const viewport = window.visualViewport;
  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let height = viewport?.height || innerHeight;
  let target = height;
  let resting = height;
  let width = innerWidth;
  let lastResize = -Infinity;
  let animation = 0;
  let scrollFrame = 0;
  const originals = new Map<HTMLElement, number>();

  // Keep the chat header on the pre-IME layout even when Android resizes the WebView.
  function setRestingHeight(value: number) {
    resting = value;
    root.style.setProperty("--resting-height", resting + "px");
    root.dataset.chatHeight = resting <= 540 ? "short" : resting <= 740 ? "compact" : "tall";
  }

  // A deliberate swipe takes precedence over automatic scrolling and restoration.
  function manualScroll() {
    cancelAnimationFrame(scrollFrame);
    originals.clear();
  }

  function reveal(immediate: boolean) {
    cancelAnimationFrame(scrollFrame);
    const field = editor();
    if (
      !field ||
      field.closest(".writeField") ||
      (viewport && viewport.scale !== 1)
    )
      return;

    // Account for inner panels first so their parents only scroll the remaining distance.
    const moves: { panel: HTMLElement; from: number; delta: number }[] = [];
    const rect = field.getBoundingClientRect();
    let moved = 0;
    for (
      let panel = field.parentElement;
      panel && panel !== document.body;
      panel = panel.parentElement
    ) {
      const max = panel.scrollHeight - panel.clientHeight;
      if (max <= 0 || !/auto|scroll/.test(getComputedStyle(panel).overflowY))
        continue;
      const bounds = panel.getBoundingClientRect();
      const header = panel.querySelector<HTMLElement>(":scope > header");
      const inset =
        header && getComputedStyle(header).position === "sticky"
          ? header.offsetHeight
          : 0;
      const margin = Math.max(
        0,
        Math.min(20, (panel.clientHeight - inset - rect.height) / 2),
      );
      const top = bounds.top + inset + margin;
      const bottom = bounds.bottom - margin;
      const shift =
        rect.top - moved < top || rect.height > bottom - top
          ? rect.top - moved - top
          : Math.max(0, rect.bottom - moved - bottom);
      const from = panel.scrollTop;
      const delta = Math.max(-from, Math.min(max - from, shift));
      if (Math.abs(delta) < 1) continue;
      if (height < resting && !originals.has(panel)) originals.set(panel, from);
      moves.push({ panel, from, delta });
      moved += delta;
    }
    if (!moves.length) return;
    const start = performance.now();
    function move(now: number) {
      if (editor() !== field) return;
      const t = immediate || reduced.matches ? 1 : easeOut(now - start, 170);
      for (const { panel, from, delta } of moves)
        panel.scrollTop = from + delta * t;
      if (t < 1) scrollFrame = requestAnimationFrame(move);
    }
    move(start);
  }

  function paint(next: number) {
    const previous = height;
    height = next;
    root.style.setProperty("--vh", height + "px");
    if (height < previous) {
      reveal(true);
    } else if (height > previous && originals.size) {
      // Restore the part of the scroll caused by the keyboard as space returns.
      const share =
        height >= resting - 1 ? 1 : (height - previous) / (resting - previous);
      for (const [panel, initial] of originals) {
        if (panel.isConnected)
          panel.scrollTop += (initial - panel.scrollTop) * share;
      }
      if (share === 1) originals.clear();
    }
  }

  function resize() {
    if (viewport && viewport.scale !== 1) return;
    root.style.setProperty("--view-top", (viewport?.offsetTop || 0) + "px");
    const next = viewport?.height || innerHeight;
    const rotated = width !== innerWidth;
    if (!rotated && next === target) return;
    const editing = !!editor() || originals.size > 0 || resting - target > 80;
    if (rotated || !editing) {
      manualScroll();
      setRestingHeight(next);
    } else if (next > resting) {
      setRestingHeight(next);
    }
    // Use native animation frames when available. Only interpolate discrete jumps.
    const start = performance.now();
    const ease =
      editing &&
      !rotated &&
      start - lastResize > 70 &&
      Math.abs(next - target) > 80 &&
      !reduced.matches;
    lastResize = start;
    width = innerWidth;
    target = next;
    cancelAnimationFrame(animation);
    if (!ease) return paint(next);
    const from = height;
    function step(now: number) {
      const t = easeOut(now - start, 210);
      paint(from + (next - from) * t);
      if (t < 1) animation = requestAnimationFrame(step);
    }
    animation = requestAnimationFrame(step);
  }

  function focus() {
    cancelAnimationFrame(scrollFrame);
    scrollFrame = requestAnimationFrame(() => reveal(false));
  }

  setRestingHeight(height);
  paint(height);
  resize();
  focus();
  const controller = new AbortController();
  const { signal } = controller;
  viewport?.addEventListener("resize", resize, { signal });
  viewport?.addEventListener("scroll", resize, { signal });
  window.addEventListener("resize", resize, { signal });
  document.addEventListener("focusin", focus, { signal });
  document.addEventListener("touchmove", manualScroll, {
    signal,
    passive: true,
  });
  document.addEventListener("wheel", manualScroll, { signal, passive: true });
  return () => {
    cancelAnimationFrame(animation);
    manualScroll();
    controller.abort();
  };
}
