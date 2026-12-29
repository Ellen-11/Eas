import { useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { ArrowRight, RotateCcw, Check } from "lucide-react";
import { useBackStep } from "./androidBack";
import {
  clamp,
  colorPatch,
  displayColor,
  fromHex,
  labels,
  toHex,
  type ColorKey,
  type HSV,
} from "./colorMath";
import { type Look } from "./looks";
import type { ReactNode } from "react";

export function Paint({ color }: { color: string }) {
  return (
    <span className="paintChip" aria-hidden="true">
      <i style={{ background: color }} />
    </span>
  );
}

function Wheel({
  color,
  update,
}: {
  color: HSV;
  update: (delta: Partial<HSV>) => void;
}) {
  function chooseHue(h: number) {
    // Even an initially white or black swatch should respond to the first touch.
    update({ h, s: color.s || 0.65, v: color.v || 0.85 });
  }
  function drag(event: PointerEvent<HTMLDivElement>, plane: boolean) {
    if (!event.isPrimary) return;
    const el = event.currentTarget;
    if (event.type === "pointerdown") {
      if (event.button !== 0) return;
      el.setPointerCapture(event.pointerId);
    } else if (!el.hasPointerCapture(event.pointerId)) return;
    const box = el.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;
    if (plane) update({ s: clamp(x), v: 1 - clamp(y) });
    else
      chooseHue(((Math.atan2(x - 0.5, 0.5 - y) * 180) / Math.PI + 360) % 360);
  }
  const hue = toHex({ ...color, s: 1, v: 1, a: 1 });
  return (
    <div className="wheelPad" data-drag="">
      <div
        className="hueRing"
        role="slider"
        tabIndex={0}
        aria-label="色相"
        aria-valuemin={0}
        aria-valuemax={359}
        aria-valuenow={Math.round(color.h) % 360}
        aria-valuetext={(Math.round(color.h) % 360) + "°"}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 10 : 1;
          const keys: Record<string, number> = {
            ArrowLeft: -step,
            ArrowDown: -step,
            ArrowRight: step,
            ArrowUp: step,
            Home: -color.h,
            End: 359 - color.h,
          };
          if (!(e.key in keys)) return;
          e.preventDefault();
          chooseHue((color.h + keys[e.key] + 360) % 360);
        }}
        onPointerDown={(e) => drag(e, false)}
        onPointerMove={(e) => drag(e, false)}
      >
        <span style={{ transform: "rotate(" + color.h + "deg)" }}>
          <i style={{ background: hue }} />
        </span>
      </div>
      <div
        className="svPad"
        aria-hidden="true"
        style={{ backgroundColor: hue }}
        onPointerDown={(e) => drag(e, true)}
        onPointerMove={(e) => drag(e, true)}
      >
        <i
          style={{
            left: color.s * 100 + "%",
            top: (1 - color.v) * 100 + "%",
            background: toHex({ ...color, a: 1 }),
          }}
        />
      </div>
    </div>
  );
}

function Track({
  label,
  value,
  change,
  start,
  end,
}: {
  label: string;
  value: number;
  change: (value: number) => void;
  start: string;
  end: string;
}) {
  return (
    <label className="wheelTrack">
      <span>{label}</span>
      <span className="wheelRail">
        <i
          style={{
            background: "linear-gradient(90deg," + start + "," + end + ")",
          }}
        />
        <input
          aria-label={label}
          type="range"
          min={0}
          max={100}
          value={Math.round(value * 100)}
          aria-valuetext={Math.round(value * 100) + "%"}
          onChange={(e) => change(+e.target.value / 100)}
        />
      </span>
      <output>{Math.round(value * 100)}%</output>
    </label>
  );
}

export function ColorWheel({
  field,
  look,
  preview,
  close,
  apply,
}: {
  field: ColorKey;
  look: Look;
  preview: (draft: Look) => ReactNode;
  close: () => void;
  apply: (patch: Partial<Look>) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const initial = displayColor(look, field);
  const [color, setColor] = useState(() => fromHex(initial));
  const [action, setAction] = useState<"start" | "reset" | "edit">("start");
  const [typed, setTyped] = useState<string>();
  const invalid =
    typed !== undefined && !/^#?[\da-f]{6}([\da-f]{2})?$/i.test(typed);
  const delta =
    action === "start"
      ? {}
      : colorPatch(look, field, action === "reset" ? null : color);
  const opaque = toHex({ ...color, a: 1 });
  const hex = toHex(color);
  function update(d: Partial<HSV>) {
    setTyped(undefined);
    setAction("edit");
    setColor((c) => ({ ...c, ...d }));
  }
  function reset() {
    const defaults = { ...look, ...colorPatch(look, field, null) };
    setTyped(undefined);
    setAction("reset");
    setColor(fromHex(displayColor(defaults, field)));
  }
  useBackStep(true, close);
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  function save() {
    if (invalid) return;
    if (action !== "start") apply(delta);
    close();
  }
  return (
    <dialog
      ref={dialog}
      className="colorDialog"
      aria-label={labels[field] + "取色器"}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          close();
        }
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="wheelInner">
        <div className="wheelTop">
          <button type="button" onClick={close}>
            取消
          </button>
          <strong>{labels[field]}</strong>
          <button
            type="button"
            className="wheelSave"
            disabled={invalid}
            onClick={save}
          >
            <Check size={16} />
            保存
          </button>
        </div>
        <div className="wheelContent">
          {preview({ ...look, ...delta })}
          <Wheel color={color} update={update} />
          <div className="wheelValues">
            <div aria-label="原色与新颜色" className="paintCompare">
              <Paint color={initial} />
              <ArrowRight size={14} />
              <Paint color={hex} />
            </div>
            <input
              type="text"
              aria-label="HEX 色号"
              aria-invalid={invalid}
              value={typed ?? hex.toUpperCase()}
              maxLength={9}
              autoComplete="off"
              spellCheck={false}
              onFocus={(e) => e.target.select()}
              onChange={(e) => {
                const s = e.target.value.trim();
                setTyped(s);
                if (/^#?[\da-f]{6}([\da-f]{2})?$/i.test(s)) {
                  setColor(fromHex("#" + s.replace(/^#/, ""), color.h));
                  setAction("edit");
                }
              }}
              onBlur={() => {
                if (!invalid) setTyped(undefined);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !invalid) e.currentTarget.blur();
              }}
            />
            <button type="button" aria-label="恢复默认颜色" onClick={reset}>
              <RotateCcw size={14} />
              还原
            </button>
          </div>
          {invalid && (
            <small className="hexError" role="alert">
              请输入 6 位或 8 位十六进制色号
            </small>
          )}
          <div className="wheelLevels">
            <Track
              label="饱和度"
              value={color.s}
              change={(s) => update({ s })}
              start={toHex({ ...color, s: 0, a: 1 })}
              end={toHex({ ...color, s: 1, a: 1 })}
            />
            <Track
              label="明度"
              value={color.v}
              change={(v) => update({ v })}
              start="#000"
              end={toHex({ ...color, v: 1, a: 1 })}
            />
            <Track
              label="不透明度"
              value={color.a}
              change={(a) => update({ a })}
              start={opaque + "00"}
              end={opaque}
            />
          </div>
        </div>
      </div>
    </dialog>
  );
}
