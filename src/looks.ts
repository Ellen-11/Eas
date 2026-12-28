import type { CSSProperties } from "react";
const bubbleDefaults = {
  bonLeft: "",
  bonRight: "",
  bonFace: "smile",
  bonTrim: "all",
  bonPalette: "berry",
  bonMix: "duo",
  bonQuiet: false,
  bonMotion: true,
};
const original = {
  ...bubbleDefaults,
  name: "蔷薇手账",
  paper: "#fff4f4",
  accent: "#c56885",
  ink: "#653d49",
  other: "#fffdfb",
  mine: "#ffdae5",
  ownText: "#653d49",
  header: "#fffafa",
  bar: "#fff9fa",
  radius: 17,
  gap: 18,
  line: 1.6,
  padding: 15,
  avatar: 41,
  round: 50,
  framed: true,
  group: true,
  transparent: 95,
  stamp: true,
  align: false,
  trim: true,
  bows: true,
  kitten: true,
  pattern: true,
  blur: 0,
  tint: 0,
  wall: "",
  frame: "",
  sticker: "",
  mineImg: "",
  otherImg: "",
  headImg: "",
  sendImg: "",
  css: "",
  letter: 0,
  float: false,
  outline: true,
};
// Prior themes had one set of options for both sides. Use the old value
// for each missing partner field, including false, zero and empty strings.
function partnerDefaults(l: typeof original) {
  return {
    hisFace: l.bonFace,
    hisTrim: l.bonTrim,
    hisPalette: l.bonPalette,
    hisMix: l.bonMix,
    hisQuiet: l.bonQuiet,
    hisMotion: l.bonMotion,
    hisRadius: l.radius,
    hisTransparent: l.transparent,
    hisOutline: l.outline,
    hisSticker: l.sticker,
    hisText: l.ink,
  };
}
export const base = { ...original, ...partnerDefaults(original) };
export type Look = typeof base;
export function upgradeLook(saved: Partial<Look>): Look {
  const l = { ...original, ...saved };
  return { ...l, ...partnerDefaults(l), ...saved };
}
export const themes: Look[] = [
  original,
  {
    ...original,
    name: "紫藤来信",
    accent: "#8a70bd",
    paper: "#f5efff",
    mine: "#e5d6fc",
    other: "#ffffff",
    ink: "#504462",
    ownText: "#504462",
    header: "#fcfaff",
    bar: "#fcfaff",
    kitten: false,
  },
  {
    ...original,
    name: "原味奶油",
    accent: "#a67557",
    paper: "#f8f3e8",
    mine: "#fbe1bd",
    ink: "#5d4637",
    ownText: "#5d4637",
    header: "#fffdf6",
    bar: "#fffdf6",
    bows: false,
    pattern: false,
    trim: false,
    round: 28,
    float: true,
  },
  {
    ...original,
    name: "晴空海岸",
    accent: "#387fbd",
    paper: "#edf7ff",
    mine: "#3989d4",
    ink: "#20344d",
    ownText: "#ffffff",
    header: "#f8fcff",
    bar: "#ffffff",
    wall: "sea",
    bows: false,
    kitten: false,
    pattern: false,
    trim: false,
    framed: false,
    outline: false,
    float: true,
  },
].map(upgradeLook);
export const artKeys = [
  "wall",
  "frame",
  "sticker",
  "hisSticker",
  "mineImg",
  "otherImg",
  "headImg",
  "sendImg",
] as const;
export type Slot = (typeof artKeys)[number];
export const isPhoto = (s: string) =>
  /^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/]+=*$/.test(s);
export function parseLook(value: unknown): Look {
  if (!value || typeof value !== "object") throw Error();
  const l = { ...base };
  const legacy = partnerDefaults(original);
  for (const [key, v] of Object.entries(base)) {
    const x = (value as Record<string, unknown>)[key];
    if (x === undefined && Object.hasOwn(bubbleDefaults, key)) continue;
    if (x === undefined && Object.hasOwn(legacy, key)) {
      // Partner fields follow the validated original fields in base.
      Object.assign(l, {
        [key]: partnerDefaults(l)[key as keyof typeof legacy],
      });
      continue;
    }
    if (x === undefined || typeof v !== typeof x) throw Error();
    if (
      typeof v === "number" &&
      (Number(x) < 0 || Number(x) > 100 || !Number.isFinite(x))
    )
      throw Error();
    if (typeof v === "string") {
      const s = String(x);
      if (v.startsWith("#") && !/^#[\da-f]{6}$/i.test(s)) throw Error();
      if (
        artKeys.includes(key as Slot) &&
        s &&
        !(key === "wall" && s === "sea") &&
        !isPhoto(s)
      )
        throw Error();
    }
    Object.assign(l, { [key]: x });
  }
  if (
    l.avatar < 25 ||
    l.avatar > 65 ||
    l.padding > 36 ||
    l.gap > 50 ||
    l.line < 1 ||
    l.line > 3 ||
    l.letter > 8 ||
    l.blur > 20 ||
    !l.name.trim() ||
    l.name.length > 40 ||
    l.css.length > 5000
  )
    throw Error();
  return l;
}
export function styles(l: Look) {
  const props: Record<string, string> = {};
  for (const [k, v] of Object.entries(l)) {
    if (typeof v === "number")
      props["--" + k] =
        k === "round" ||
        k === "transparent" ||
        k === "hisTransparent" ||
        k === "tint"
          ? v + "%"
          : k === "line"
            ? String(v)
            : v + "px";
    else if (typeof v === "string" && v.startsWith("#")) props["--" + k] = v;
  }
  for (const k of artKeys)
    if (l[k] && l[k] !== "sea") props["--" + k] = 'url("' + l[k] + '")';
  return props as CSSProperties;
}
export function flags(l: Look) {
  return [
    "trim",
    "bows",
    "kitten",
    "framed",
    "pattern",
    "align",
    "float",
    "outline",
    "hisOutline",
    "sticker",
    "hisSticker",
    "frame",
    "sendImg",
  ]
    .filter((k) => l[k as keyof Look])
    .join(" ");
}
// Restrict user styles to decorative properties and known chat elements.
export function customStyles(input: string) {
  const rules = [];
  for (const [, target, body] of input.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = target.trim();
    if (
      ![
        ".bubble",
        ".mine .bubble",
        ".msg .face",
        ".top",
        ".who strong",
        ".entry",
        ".send",
        ".song",
        ".photo",
        ".log",
      ].includes(selector)
    )
      continue;
    const safe = body
      .split(";")
      .filter(
        (x) =>
          /^\s*(color|opacity|font-weight|font-style|font-size|border(?:-radius|-color)?|text-shadow|box-shadow|background-color|letter-spacing|line-height|text-decoration)\s*:\s*[-\w .%,#()]+$/i.test(
            x,
          ) && !/(url|attr|var|image|expression)\s*\(/i.test(x),
      );
    if (safe.length)
      rules.push(
        ".stationery " +
          selector +
          "{" +
          safe.map((x) => x + " !important").join(";") +
          "}",
      );
  }
  return rules.join("\n");
}
