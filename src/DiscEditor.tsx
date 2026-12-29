import { useLayoutEffect, useRef, useState } from "react";
import { ImagePlus, Minus, Plus, RotateCcw } from "lucide-react";
import type { DiscCover, Track } from "./listening";

// Crop in source pixels. Keeping the centre independent of the preview size
// makes the same framing survive screen rotation and switching disc styles.
export function DiscEditor({
  image,
  track,
  cancel,
  choose,
  apply,
}: {
  image: HTMLImageElement;
  track: Track;
  cancel: () => void;
  choose: () => void;
  apply: (result: DiscCover) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const [full, setFull] = useState(track.cover?.full ?? false);
  const w = image.naturalWidth,
    h = image.naturalHeight;
  const initial = { x: w / 2, y: h / 2, zoom: 1 };
  const [crop, setCrop] = useState(initial);
  const [error, setError] = useState(false);
  const side = Math.min(w, h) / crop.zoom;
  const pixels = Math.min(w, h, 900);
  function move(dx: number, dy: number, zoom = crop.zoom) {
    const z = Math.max(1, Math.min(4, zoom));
    const half = Math.min(w, h) / z / 2;
    setCrop((prev) => ({
      x: Math.min(w - half, Math.max(half, prev.x - dx)),
      y: Math.min(h - half, Math.max(half, prev.y - dy)),
      zoom: z,
    }));
  }

  useLayoutEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context) return setError(true);
    context.imageSmoothingQuality = "high";
    context.fillStyle = "#201921";
    context.fillRect(0, 0, pixels, pixels);
    context.drawImage(
      image,
      crop.x - side / 2,
      crop.y - side / 2,
      side,
      side,
      0,
      0,
      pixels,
      pixels,
    );
  }, [image, crop, side, pixels]);

  function save() {
    try {
      const src = canvas.current?.toDataURL("image/webp", 0.91);
      if (!src?.startsWith("data:image/")) throw Error();
      apply({ src, full });
    } catch {
      setError(true);
    }
  }

  return (
    <div className="discEditor" role="dialog" aria-label="自定义唱片">
      <header>
        <button onClick={cancel} autoFocus>
          取消
        </button>
        <h3>自定义唱片</h3>
        <button className="discApply" disabled={error} onClick={save}>
          完成
        </button>
      </header>
      <div className="discPreview">
        <div
          className="wax"
          data-drag=""
          data-full={full}
          tabIndex={0}
          aria-label="拖动或使用方向键调整图片"
          onKeyDown={(e) => {
            if (
              !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(
                e.key,
              )
            )
              return;
            e.preventDefault();
            move(
              e.key === "ArrowLeft"
                ? -side / 25
                : e.key === "ArrowRight"
                  ? side / 25
                  : 0,
              e.key === "ArrowUp"
                ? -side / 25
                : e.key === "ArrowDown"
                  ? side / 25
                  : 0,
            );
          }}
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
          }}
          onPointerMove={(e) => {
            const last = drag.current;
            if (!last || last.id !== e.pointerId || !canvas.current) return;
            const scale = side / canvas.current.getBoundingClientRect().width;
            move((e.clientX - last.x) * scale, (e.clientY - last.y) * scale);
            last.x = e.clientX;
            last.y = e.clientY;
          }}
          onLostPointerCapture={() => {
            drag.current = null;
          }}
        >
          <canvas
            width={pixels}
            height={pixels}
            className="cropCanvas"
            ref={canvas}
          />
        </div>
      </div>
      <div className="discTools">
        <strong>{track.name}</strong>
        <p role={error ? "alert" : undefined}>
          {error
            ? "无法生成唱片，请重新选图"
            : "拖动图片调整位置，滑动下方滑块缩放"}
        </p>
        <div className="discZoom">
          <button
            aria-label="缩小"
            disabled={crop.zoom <= 1}
            onClick={() => move(0, 0, crop.zoom - 0.2)}
          >
            <Minus size={18} />
          </button>
          <input
            type="range"
            min={1}
            max={4}
            step=".01"
            aria-label="图片缩放"
            aria-valuetext={Math.round(crop.zoom * 100) + "%"}
            value={crop.zoom}
            onChange={(e) => move(0, 0, Number(e.target.value))}
          />
          <button
            aria-label="放大"
            disabled={crop.zoom >= 4}
            onClick={() => move(0, 0, crop.zoom + 0.2)}
          >
            <Plus size={18} />
          </button>
        </div>
        <div className="discModes">
          <button aria-pressed={!full} onClick={() => setFull(false)}>
            保留黑胶
          </button>
          <button aria-pressed={full} onClick={() => setFull(true)}>
            铺满唱片
          </button>
        </div>
        <div className="discActions">
          <button onClick={choose}>
            <ImagePlus size={17} />
            重新选图
          </button>
          <button onClick={() => setCrop(initial)}>
            <RotateCcw size={16} />
            重置位置
          </button>
        </div>
      </div>
    </div>
  );
}
