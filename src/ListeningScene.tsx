import { useEffect, useState, type CSSProperties } from "react";

type Scene = {
  image: string;
  unsampled?: boolean;
  tone: "light" | "dark";
  accent: string;
};

// Work on a small, square copy of the same crop used in the record label.
// Limit the extremes before blurring so a bright sky or dark corner cannot
// hide the controls, even when the rest of the image is very different.
function sample(image: HTMLImageElement): Scene {
  const size = 24;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const w = image.naturalWidth,
    h = image.naturalHeight;
  const side = Math.min(w, h);
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "#f6f9fd";
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(
    image,
    (w - side) / 2,
    (h - side) / 2,
    side,
    side,
    0,
    0,
    size,
    size,
  );
  const frame = ctx.getImageData(0, 0, size, size);
  const pixels = frame.data;
  let light = 0;
  const tint = [0, 0, 0];
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i],
      g = pixels[i + 1],
      b = pixels[i + 2];
    light += 0.213 * r + 0.715 * g + 0.072 * b;
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    for (let c = 0; c < 3; c++) tint[c] += pixels[i + c] * chroma;
  }
  const dark = light / (size * size) < 95;
  const peak = Math.max(...tint) || 1;
  const accent = tint.map((v) =>
    Math.round((dark ? 213 : 19) + (40 * v) / peak),
  );
  // Keep luminance on the opposite side of the palette from the ink.
  // Dark scenes are capped at 86 RMS, light scenes at least 169 luma.
  const mist = dark ? 0 : 255;
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i],
      g = pixels[i + 1],
      b = pixels[i + 2];
    const luma = 0.213 * r + 0.715 * g + 0.072 * b;
    const strength = dark
      ? Math.min(
          0.84,
          86 / Math.max(1, Math.hypot(0.46 * r, 0.85 * g, 0.27 * b)),
        )
      : Math.min(0.72, 86 / Math.max(1, 255 - luma));
    for (let c = 0; c < 3; c++)
      pixels[i + c] = mist + (pixels[i + c] - mist) * strength;
  }
  ctx.putImageData(frame, 0, 0);
  return {
    image: canvas.toDataURL(),
    tone: dark ? "dark" : "light",
    accent: "rgb(" + accent.join(",") + ")",
  };
}

function useArtwork(src?: string) {
  const [scene, setScene] = useState<Scene>();
  useEffect(() => {
    if (!src) {
      setScene(undefined);
      return;
    }
    const img = new Image();
    if (/^https?:/i.test(src)) img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        setScene(sample(img));
      } catch {
        // Some artwork hosts allow display but not canvas pixel access.
        setScene({
          image: src,
          unsampled: true,
          tone: "dark",
          accent: "#f4f6fc",
        });
      }
    };
    img.onerror = () => {
      if (img.crossOrigin) {
        img.removeAttribute("crossorigin");
        img.src = src;
      } else setScene(undefined);
    };
    img.src = src;
    return () => {
      img.onload = img.onerror = null;
    };
  }, [src]);
  return scene;
}

function Layer({ scene }: { scene?: Scene }) {
  if (!scene)
    return (
      <div className="listenScenery">
        <span className="listenCover" />
      </div>
    );
  return (
    <div className="discScenery" data-unsampled={scene.unsampled}>
      <img src={scene.image} alt="" />
    </div>
  );
}

const fadeMs = 800;

export function useListeningScene(src?: string) {
  const scene = useArtwork(src);
  const [last, setLast] = useState(scene);
  const [colors, setColors] = useState(scene);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setColors(scene);
      setLast(scene);
      return;
    }
    // Switch foreground contrast halfway through the dissolve.
    const midpoint = window.setTimeout(() => setColors(scene), fadeMs / 2);
    const finish = window.setTimeout(() => setLast(scene), fadeMs);
    return () => {
      window.clearTimeout(midpoint);
      window.clearTimeout(finish);
    };
  }, [scene]);
  const backdrop = (
    <div aria-hidden="true" className="listenBackdrop">
      <Layer scene={last} />
      {last !== scene && (
        <div
          key={scene?.image ?? "default"}
          className="sceneFade"
          style={{ "--cover-fade": fadeMs + "ms" } as CSSProperties}
        >
          <Layer scene={scene} />
        </div>
      )}
    </div>
  );
  return { backdrop, colors };
}
