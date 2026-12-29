import { themeDefaults, type Look } from "./looks.ts";

// Keep hue independent of RGB. A gray or black swatch can still remember
// the user's chosen hue while they drag the saturation and value controls.
export type HSV = { h: number; s: number; v: number; a: number };
export const clamp = (n: number) => Math.max(0, Math.min(1, n));
const byte = (n: number) =>
  Math.round(clamp(n) * 255)
    .toString(16)
    .padStart(2, "0");

export function fromHex(hex: string, lastHue = 0): HSV {
  const [r, g, b, a] = [1, 3, 5, 7].map(
    (i) => parseInt(hex.slice(i, i + 2) || "ff", 16) / 255,
  );
  const v = Math.max(r, g, b);
  const delta = v - Math.min(r, g, b);
  const h = !delta
    ? lastHue
    : (60 *
        (v === r
          ? (g - b) / delta
          : v === g
            ? 2 + (b - r) / delta
            : 4 + (r - g) / delta) +
        360) %
      360;
  return { h, s: v ? delta / v : 0, v, a };
}

export function toHex({ h, s, v, a }: HSV) {
  const channel = (n: number) => {
    const k = (n + h / 60) % 6;
    return byte(v * (1 - s * clamp(Math.min(k, 4 - k))));
  };
  const alpha = byte(a);
  return (
    "#" + channel(5) + channel(3) + channel(1) + (alpha === "ff" ? "" : alpha)
  );
}

export const labels = {
  ink: "全局文字",
  ownText: "我的消息",
  hisText: "角色消息",
  mine: "我的气泡",
  other: "角色气泡",
  sideBackground: "侧栏背景",
  sideText: "侧栏文字",
  sideIcon: "侧栏图标",
  header: "顶部栏",
  bar: "输入栏",
  buttonColor: "主按钮",
  scoreBackground: "乐谱背景",
  scoreText: "字体与音符",
  scoreStaff: "五线谱",
  paper: "页面背景",
  accent: "主题强调色",
} as const;
export type ColorKey = keyof typeof labels;

// Legacy bubble skins also use these per-side opacity settings.
const opacityKey = (key: ColorKey) =>
  key === "mine"
    ? "transparent"
    : key === "other"
      ? "hisTransparent"
      : undefined;
export function displayColor(l: Look, key: ColorKey) {
  const opacity = opacityKey(key);
  if (opacity) {
    const color = fromHex(l[key]);
    return toHex({ ...color, a: (color.a * l[opacity]) / 100 });
  }
  if (l[key]) return l[key];
  switch (key) {
    case "scoreStaff": {
      const color = fromHex(l.scoreText || "#468ac4");
      return toHex({ ...color, a: color.a * 0.32 });
    }
    case "scoreBackground":
      return "#edf7ffdb";
    case "scoreText":
      return "#4e7293";
    case "sideBackground":
      return "#eef8ff";
    case "sideText":
      return l.ink;
    case "sideIcon":
      return l.accent;
    case "buttonColor":
      return "#aed6f8";
    default:
      return themeDefaults(l)[key];
  }
}

export function colorPatch(
  look: Look,
  key: ColorKey,
  color: HSV | null,
): Partial<Look> {
  const opacity = opacityKey(key);
  const defaults = themeDefaults(look);
  if (opacity)
    return {
      [key]: color ? toHex({ ...color, a: 1 }) : defaults[key],
      [opacity]: color ? Math.round(color.a * 100) : defaults[opacity],
    };
  return { [key]: color ? toHex(color) : defaults[key] };
}
