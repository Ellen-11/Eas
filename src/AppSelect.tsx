import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import { Check } from "lucide-react";
import { useSwipeBack } from "./useSwipeBack";
import "./appSelect.css";

// Keep the form control for labels, sizing, disabled state and change handlers.
// The dialog is in the top layer, even when the trigger is in another dialog.
export function AppSelect(props: ComponentPropsWithoutRef<"select">) {
  const ref = useRef<HTMLSelectElement>(null);
  const [open, setOpen] = useState(false);
  const id = useId();
  function show(el: HTMLSelectElement) {
    if (el.disabled || !el.options.length) return;
    el.focus({ preventScroll: true });
    setOpen(true);
  }
  return (
    <>
      <select
        {...props}
        ref={ref}
        data-choice=""
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => {
          e.preventDefault();
          show(e.currentTarget);
        }}
        onKeyDown={(e) => {
          if (
            !e.nativeEvent.isComposing &&
            ["Enter", " ", "ArrowDown", "ArrowUp", "F4"].includes(e.key)
          ) {
            e.preventDefault();
            show(e.currentTarget);
          }
        }}
      />
      {open &&
        ref.current &&
        createPortal(
          <ChoiceMenu
            id={id}
            control={ref.current}
            close={() => setOpen(false)}
          />,
          document.body,
        )}
    </>
  );
}

function place(menu: HTMLDialogElement, control: HTMLSelectElement) {
  const rect = control.getBoundingClientRect();
  const viewport = window.visualViewport;
  const left = (viewport?.offsetLeft ?? 0) + 10;
  const right = left + (viewport?.width ?? window.innerWidth) - 20;
  const top = (viewport?.offsetTop ?? 0) + 10;
  const bottom = top + (viewport?.height ?? window.innerHeight) - 20;
  const width = Math.min(right - left, Math.max(176, rect.width));
  const below = bottom - rect.bottom - 6;
  const above = rect.top - top - 6;
  const up = below < Math.min(336, menu.scrollHeight + 2) && above > below;
  const space = Math.max(below, above);
  menu.style.width = width + "px";
  menu.style.maxHeight =
    Math.min(336, bottom - top, Math.max(132, space)) + "px";
  menu.style.left =
    Math.max(
      left,
      Math.min(right - width, rect.left + (rect.width - width) / 2),
    ) + "px";
  const y = up ? rect.top - 6 - menu.offsetHeight : rect.bottom + 6;
  menu.style.top =
    Math.max(top, Math.min(bottom - menu.offsetHeight, y)) + "px";
}

function ChoiceMenu({
  id,
  control,
  close,
}: {
  id: string;
  control: HTMLSelectElement;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const swipe = useSwipeBack(close);
  const options = Array.from(control.options);
  const [active, activate] = useState(Math.max(0, control.selectedIndex));
  const prefix = useRef({ value: "", time: 0 });
  const name =
    control.getAttribute("aria-label") ||
    control.labels?.[0]?.innerText.trim() ||
    "选择";
  function reveal() {
    document
      .getElementById(id + "-" + active)
      ?.scrollIntoView({ block: "nearest" });
  }
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    list.current?.focus({ preventScroll: true });
    const layout = () => place(el, control);
    layout();
    window.addEventListener("resize", layout);
    const viewport = window.visualViewport;
    viewport?.addEventListener("resize", layout);
    viewport?.addEventListener("scroll", layout);
    return () => {
      viewport?.removeEventListener("resize", layout);
      viewport?.removeEventListener("scroll", layout);
      window.removeEventListener("resize", layout);
      el.close();
    };
  }, [control]);
  useLayoutEffect(reveal, [active]);
  function choose(index: number) {
    const option = options[index];
    if (!option || option.matches(":disabled") || control.disabled) return;
    close();
    if (index === control.selectedIndex) return;
    control.selectedIndex = index;
    control.dispatchEvent(new Event("input", { bubbles: true }));
    control.dispatchEvent(new Event("change", { bubbles: true }));
  }
  function keyDown(e: KeyboardEvent) {
    e.stopPropagation();
    if (e.nativeEvent.isComposing) return;
    const key = e.key;
    if (key === "Escape" || key === "Tab") {
      e.preventDefault();
      close();
      return;
    }
    if (key === "Enter" || key === " ") {
      e.preventDefault();
      choose(active);
      return;
    }
    let next = active;
    if (key === "Home") next = 0;
    else if (key === "End") next = options.length - 1;
    else if (key === "ArrowDown") next++;
    else if (key === "ArrowUp") next--;
    else if (key.length === 1 && !e.ctrlKey && !e.metaKey) {
      const now = performance.now();
      const value =
        (now - prefix.current.time < 650 ? prefix.current.value : "") +
        key.toLowerCase();
      prefix.current = { value, time: now };
      next = options.findIndex((o) => o.label.toLowerCase().startsWith(value));
    } else return;
    e.preventDefault();
    const step = key === "ArrowUp" || key === "End" ? -1 : 1;
    while (options[next]?.matches(":disabled")) next += step;
    if (options[next]) activate(next);
  }
  return (
    <dialog
      ref={dialog}
      className="choiceMenu"
      aria-label={name}
      onKeyDown={keyDown}
      onCancel={close}
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) close();
      }}
    >
      <div ref={swipe}>
        <div
          ref={list}
          role="listbox"
          id={id}
          tabIndex={-1}
          aria-label={name}
          aria-activedescendant={id + "-" + active}
        >
          {options.map((option, i) => {
            const group = option.parentElement;
            const heading =
              group instanceof HTMLOptGroupElement &&
              group.firstElementChild === option;
            return (
              <div key={i}>
                {heading && <small>{group.label}</small>}
                <div
                  id={id + "-" + i}
                  role="option"
                  aria-selected={option.selected}
                  aria-disabled={option.matches(":disabled")}
                  data-active={active === i}
                  onClick={() => choose(i)}
                >
                  <span>{option.label}</span>
                  {option.selected && <Check size={16} strokeWidth={1.8} />}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </dialog>
  );
}
