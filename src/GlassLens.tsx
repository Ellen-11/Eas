import { useState } from "react";

// Red/green encode the horizontal/vertical offsets of the sampled backdrop.
// Keep the center flat and bend only the rim, leaving foreground text untouched.
function makeLensMap() {
  const canvas = document.createElement("canvas");
  canvas.width = 192;
  canvas.height = 96;
  const { width: w, height: h } = canvas;
  const context = canvas.getContext("2d");
  if (!context) return;
  const map = context.createImageData(w, h);
  const edge = (t: number, length: number) =>
    Math.max(0, 1 - t / 16) ** 2 - Math.max(0, 1 - (length - 1 - t) / 16) ** 2;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (x + y * w) * 4;
      map.data[i] = 128 + edge(x, w) * 125;
      map.data[i + 1] = 128 + edge(y, h) * 125;
      map.data[i + 3] = 255;
    }
  }
  context.putImageData(map, 0, 0);
  return canvas.toDataURL();
}

export function GlassLens() {
  const [map] = useState(makeLensMap);
  return (
    <svg
      width="0"
      height="0"
      aria-hidden="true"
      style={{ position: "absolute" }}
    >
      <defs>
        <filter
          id="ese-lens"
          x="0"
          y="0"
          width="100%"
          height="100%"
          colorInterpolationFilters="sRGB"
        >
          {map && (
            <feImage
              href={map}
              width="100%"
              height="100%"
              preserveAspectRatio="none"
              result="rim"
            />
          )}
          {map && (
            <feDisplacementMap
              in="SourceGraphic"
              in2="rim"
              scale="12"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          )}
        </filter>
      </defs>
    </svg>
  );
}
