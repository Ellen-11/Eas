import { useState, type ReactNode, type CSSProperties } from "react";

// Sample a thumbnail locally. Weight saturated pixels more than neutral areas.
function palette(image: HTMLImageElement) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.drawImage(image, 0, 0, 32, 32);
  const pixels = ctx.getImageData(0, 0, 32, 32).data;
  const hues = Array<number>(36).fill(0);
  let brightness = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i],
      g = pixels[i + 1],
      b = pixels[i + 2];
    brightness += r * 0.213 + g * 0.715 + b * 0.072;
    const max = Math.max(r, g, b);
    const range = max - Math.min(r, g, b);
    if (range < 10) continue;
    const hue =
      max === r
        ? (g - b) / range
        : max === g
          ? 2 + (b - r) / range
          : 4 + (r - g) / range;
    hues[Math.round((hue + 6) * 6) % 36] += range;
  }
  const peak = Math.max(...hues);
  const dark = brightness / 1024 < 132;
  const hue = hues.indexOf(peak) * 10;
  return {
    backgroundColor: dark ? "rgb(0 0 0 / 65%)" : "rgb(255 255 255 / 72%)",
    dark,
    color: `hsl(${hue} ${peak ? 75 : 0}% ${dark ? 85 : 29}%)`,
  };
}

export function CoupleBackdrop({
  src,
  children,
}: {
  src: string;
  children: ReactNode;
}) {
  const [colors, setColors] = useState<ReturnType<typeof palette>>();
  return (
    <div
      className="love"
      style={{ "--day-color": colors?.color } as CSSProperties}
      data-dark={colors?.dark}
    >
      {src && (
        <div
          className="pairBackdrop"
          style={{ backgroundColor: colors?.backgroundColor }}
          aria-hidden="true"
        >
          <img
            src={src}
            alt=""
            onLoad={(e) => setColors(palette(e.currentTarget))}
          />
        </div>
      )}
      {children}
    </div>
  );
}
