import { useCallback, useLayoutEffect, useRef } from "react";

// Keep native editing, scrolling and app-specific dragging in control.
function reserved(target: Element) {
  if (
    target.closest(
      'input, textarea, select, [contenteditable], [role="slider"], [data-no-back-swipe]',
    )
  )
    return true;
  for (let el: Element | null = target; el; el = el.parentElement) {
    const style = getComputedStyle(el);
    if (style.touchAction === "none") return true;
    if (
      el.scrollWidth > el.clientWidth + 1 &&
      /auto|scroll/.test(style.overflowX)
    )
      return true;
  }
  return false;
}

export function useSwipeBack(back?: (target: Element) => void) {
  const action = useRef(back);
  useLayoutEffect(() => {
    action.current = back;
  }, [back]);

  // A stable callback ref keeps one listener per surface even as its state changes.
  return useCallback((node: HTMLElement | null) => {
    if (!node) return;
    let origin: { x: number; y: number; id: number } | undefined;
    function cancel() {
      origin = undefined;
    }
    function start(event: TouchEvent) {
      cancel();
      if (
        !action.current ||
        event.touches.length !== 1 ||
        reserved(event.target as Element)
      )
        return;
      const touch = event.touches[0];
      origin = { x: touch.clientX, y: touch.clientY, id: touch.identifier };
    }
    function move(event: TouchEvent) {
      if (!origin) return;
      const touch = event.touches[0];
      if (event.touches.length !== 1 || touch.identifier !== origin.id)
        return cancel();
      const dx = Math.abs(touch.clientX - origin.x);
      const dy = Math.abs(touch.clientY - origin.y);
      if (dy > 12 && dy > dx) return cancel();
      // Cancel browser history swipes without blocking vertical scrolling.
      if (event.cancelable && dx >= 8 && dx >= dy * 2) event.preventDefault();
    }
    function end(event: TouchEvent) {
      const first = origin;
      cancel();
      if (!first || event.touches.length || event.defaultPrevented) return;
      const touch = event.changedTouches[0];
      if (!touch || touch.identifier !== first.id) return;
      const dx = Math.abs(touch.clientX - first.x);
      const dy = Math.abs(touch.clientY - first.y);
      if (
        dx < 60 ||
        dx < dy * 2 ||
        window.getSelection()?.isCollapsed === false
      )
        return;
      // Only the innermost active surface handles a completed swipe.
      event.stopPropagation();
      action.current?.(event.target as Element);
    }
    node.addEventListener("touchstart", start, { passive: true });
    node.addEventListener("touchmove", move, { passive: false });
    node.addEventListener("touchcancel", cancel);
    node.addEventListener("touchend", end);
    return () => {
      node.removeEventListener("touchstart", start);
      node.removeEventListener("touchmove", move);
      node.removeEventListener("touchcancel", cancel);
      node.removeEventListener("touchend", end);
    };
  }, []);
}
