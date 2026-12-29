import { useEffect, useEffectEvent, useLayoutEffect, useState } from "react";
import { mobile } from "./platform";

// An editor inside a sheet must get Back before the sheet itself. Other
// surfaces (e.g. stickers behind a profile) must not consume that press.
type Surface = "panel" | "profile" | "drawer" | "tray" | "call";
const steps: { surface: Surface; back: () => void }[] = [];

export function useBackStep(
  enabled: boolean,
  back: () => void,
  surface: Surface = "panel",
) {
  const run = useEffectEvent(back);
  useLayoutEffect(() => {
    if (!mobile || !enabled) return;
    const step = { surface, back: () => run() };
    steps.push(step);
    return () => {
      steps.splice(steps.indexOf(step), 1);
    };
  }, [enabled, surface]);
}

export function stepBack(surface: Surface) {
  for (let i = steps.length - 1; i >= 0; i--) {
    if (steps[i].surface === surface) {
      steps[i].back();
      return true;
    }
  }
  return false;
}

// Selecting a tab already on the path returns there without creating a loop.
export function useBackTabs<T extends string | number>(initial: T) {
  const [path, setPath] = useState<T[]>([initial]);
  useBackStep(path.length > 1, () => setPath(path.slice(0, -1)));
  function choose(next: T) {
    setPath((prev) => {
      if (!mobile) return [next];
      const i = prev.indexOf(next);
      return i < 0 ? [...prev, next] : prev.slice(0, i + 1);
    });
  }
  return [path[path.length - 1], choose] as const;
}

// Android handles system gestures and cancels WebView touches it takes over.
// Also recognize gestures delivered to the WebView (e.g. three-button mode).
export function useAndroidBack(back: () => void) {
  const run = useEffectEvent(back);
  useEffect(() => {
    if (!mobile) return;
    const edge = 24;
    const distance = 56;
    let start: { x: number; y: number; direction: number } | undefined;
    let lastSwipe = -Infinity;

    function cancel() {
      start = undefined;
    }
    function begin(e: TouchEvent) {
      cancel();
      lastSwipe = -Infinity;
      if (e.touches.length !== 1 || (window.visualViewport?.scale ?? 1) > 1.01)
        return;
      const { clientX: x, clientY: y } = e.touches[0];
      if (x > edge && x < window.innerWidth - edge) return;
      // Touch hit testing can snap to a nearby field even in the margin.
      const hit = document.elementFromPoint(x, y);
      if (hit?.closest("input, textarea, select, [contenteditable], [data-drag]"))
        return;
      start = { x, y, direction: x <= edge ? 1 : -1 };
    }
    function inward(touch: Touch) {
      if (!start) return 0;
      const dx = (touch.clientX - start.x) * start.direction;
      const dy = Math.abs(touch.clientY - start.y);
      if (Math.max(Math.abs(dx), dy) >= 10 && dx < 1.5 * dy) {
        cancel();
        return 0;
      }
      return dx;
    }
    function move(e: TouchEvent) {
      if (e.touches.length !== 1) cancel();
      else if (start) inward(e.touches[0]);
    }
    function end(e: TouchEvent) {
      const go =
        start && !e.touches.length && inward(e.changedTouches[0]) >= distance;
      cancel();
      if (!go) return;
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
      lastSwipe = performance.now();
      run();
    }
    const listener = mobile.then((device) =>
      device.onBack(() => {
        cancel();
        // Some WebViews finish the touch before the native callback arrives.
        if (performance.now() - lastSwipe > 250) run();
        lastSwipe = -Infinity;
      }),
    );
    window.addEventListener("touchstart", begin, {
      capture: true,
      passive: true,
    });
    window.addEventListener("touchmove", move, {
      capture: true,
      passive: true,
    });
    window.addEventListener("touchend", end, { capture: true, passive: false });
    window.addEventListener("touchcancel", cancel, true);
    window.addEventListener("blur", cancel);
    return () => {
      window.removeEventListener("touchstart", begin, true);
      window.removeEventListener("touchmove", move, true);
      window.removeEventListener("touchend", end, true);
      window.removeEventListener("touchcancel", cancel, true);
      window.removeEventListener("blur", cancel);
      void listener.then((handle) => handle.remove());
    };
  }, []);
}
