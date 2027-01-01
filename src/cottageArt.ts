import type { CottageLife } from "./cottageLife";
// Draw at native pixel resolution. Each sprite is anchored at its feet.
export function brushes(c: CanvasRenderingContext2D) {
  function rect(x: number, y: number, w: number, h: number, color: string) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function oval(x: number, y: number, rx: number, ry: number, color: string) {
    for (let dy = -ry; dy <= ry; dy++) {
      const r = Math.round(rx * Math.sqrt(1 - (dy / (ry + 0.35)) ** 2));
      rect(x - r, y + dy, r * 2 + 1, 1, color);
    }
  }
  function box(
    x: number,
    y: number,
    w: number,
    h: number,
    color: string,
    edge = "#62394a",
  ) {
    rect(x, y, w, h, edge);
    rect(x + 1, y + 1, w - 2, h - 2, color);
  }
  function heart(x: number, y: number) {
    [
      "0110110",
      "1222221",
      "1322221",
      "1222221",
      "0122210",
      "0012100",
      "0001000",
    ].forEach((row, j) =>
      [...row].forEach((v, i) => {
        if (+v)
          rect(x + i, y + j, 1, 1, ["", "#9e3849", "#ff525b", "#ffdbbb"][+v]);
      }),
    );
  }
  return { rect, oval, box, heart };
}

export function slime(
  c: CanvasRenderingContext2D,
  blue: boolean,
  x: number,
  y: number,
  t = 0,
  flight = 0,
  left = blue,
  asleep = false,
) {
  const { rect, oval } = brushes(c);
  const edge = blue ? "#1d3875" : "#260f27",
    body = blue ? "#42befc" : "#292037";
  const low = blue ? "#2366db" : "#bd1236",
    rim = blue ? "#65e4ff" : "#594057";
  const shine = blue ? "#edffff" : "#ffa1a8";
  const frame = t % 24,
    blink = asleep || t % 49 === 35;
  c.save();
  const arc = 4 * flight * (1 - flight);
  c.translate(x, y - Math.round(arc * 10));
  if (left) c.scale(-1, 1);
  if (flight > 0) {
    const stretch = arc * 0.26 - 0.16;
    c.scale(1 - stretch, 1 + stretch);
  }
  const lift = frame < 8 ? 0 : frame < 16 ? 1 : 2;
  const widths = [
    5, 8, 10, 11, 12, 13, 13, 14, 14, 15, 15, 15, 16, 16, 16, 16, 15, 14, 12, 9,
  ];
  const shape = [
    ...widths.slice(0, 10),
    ...Array<number>(lift).fill(15),
    ...widths.slice(10),
  ];
  shape.forEach((w, i) => {
    const v = i - shape.length;
    rect(-w, v, 2 * w, 1, edge);
    if (i && v < -1) {
      rect(1 - w, v, 2 * w - 2, 1, v >= -4 ? low : body);
      if (i <= 8) rect(1 - w, v, 2, 1, rim);
      if (i < 3) rect(1 - w, v, 2 * w - 2, 1, rim);
      if (v >= -9)
        for (const d of [-1, 1]) rect(d < 0 ? 1 - w : w - 3, v, 2, 1, low);
    }
  });
  c.translate(0, -lift);
  rect(-8, -17, 4, 2, shine);
  rect(-10, -15, 3, 2, shine);
  rect(-5, -18, 2, 1, shine);
  rect(9, -14, 2, 1, rim);
  for (const dx of [-4, 7]) {
    const eye = blue ? "#132661" : "#ff3048";
    rect(dx, -11 + (blink ? 2 : 0), 3, blink ? 1 : 5, eye);
    if (!blink) rect(dx, -11, 1, 2, "#fff6e7");
    rect(dx + (dx < 0 ? -3 : 2), -6, 3, 1, blue ? "#ffa4b5" : "#ff4959");
  }
  rect(1, -7, 1, 1, edge);
  rect(2, -6, 3, 1, edge);
  rect(5, -7, 1, 1, edge);
  c.translate(0, lift);
  rect(-10, -4, 4, 1, blue ? "#4c9bfa" : "#ff3750");
  rect(-7, -5, 2, 1, low);
  rect(9, -4, 3, 1, low);
  rect(10, -5, 1, 1, low);
  c.restore();
}

export function drawCabin(
  c: CanvasRenderingContext2D,
  hour: number,
  scene: string,
  t: number,
  life: CottageLife,
  reduced: boolean,
) {
  const { rect: r, oval: o, box: b, heart } = brushes(c);
  const ink = "#62394a",
    wood = "#a65a44",
    gold = "#ffd586",
    white = "#fff4ce";
  const night = hour < 6 || hour >= 19,
    dusk = hour >= 16;
  // Boards and timber frame
  r(0, 0, 224, 128, "#ffd598");
  for (let x = 0; x < 224; x += 9) {
    r(x, 0, 1, 64, "#edac75");
    r(x + 1, 0, 1, 64, "#ffe2ae");
    r(x + 5, (x * 7) % 49, 1, 7, "#ffc886");
  }
  for (let x = 0; x <= 216; x += 54) {
    b(x, 0, 8, 65, wood);
    r(x + 1, 0, 2, 63, "#d57d53");
    r(x + 5, 0, 1, 63, "#834043");
  }
  b(0, -2, 224, 8, wood);
  r(0, 1, 224, 1, "#db8c56");
  b(0, 60, 224, 7, wood);
  r(0, 61, 224, 1, gold);
  for (let i = 0; i < 9; i++) {
    const y = 67 + i * 7;
    r(0, y, 224, 7, ["#de8c60", "#e89b64", "#e69261"][i % 3]);
    r(0, y, 224, 1, "#a35549");
    r(0, y + 1, 224, 1, "#ffc37a");
    for (let x = (i * 23) % 47; x < 224; x += 47) {
      r(x, y, 1, 7, "#ae604e");
      r(x + 3, y + 3, 11, 1, "#ce7955");
      r(x + 22, y + 5, 17, 1, "#f6ac69");
    }
  }
  function plant(x: number, y: number) {
    r(x - 1, y - 16, 2, 11, "#46624b");
    for (let i = 0; i < 5; i++) {
      const u = x + (i % 2 ? 1 : -1) * (i === 4 ? 0 : 4),
        v = y - 10 - 2 * i;
      o(u, v, 3, 2, "#41614c");
      r(u - 2, v - 1, 4, 2, i % 2 ? "#73a94d" : "#94bd58");
    }
    b(x - 5, y - 7, 11, 8, "#d26548");
    b(x - 6, y - 8, 13, 3, "#ff9952");
    r(x - 3, y - 5, 2, 4, gold);
  }
  // Window and layered landscape
  b(73, 8, 78, 45, wood);
  b(76, 11, 72, 39, "#fbaa78");
  for (let y = 12; y < 49; y++)
    r(
      77,
      y,
      70,
      1,
      (night
        ? ["#393772", "#555086", "#89649e", "#ff9d8a"]
        : dusk
          ? ["#af83af", "#fb9987", "#ffc584", "#ffed9a"]
          : ["#73baf1", "#82d2fa", "#a8e4fc", "#ffefc4"])[
        Math.floor((y - 12) / 10)
      ],
    );
  o(131, 22, 5, 5, "#fff2ad");
  if (night) {
    o(129, 20, 4, 4, "#555086");
    for (let i = 0; i < 17; i++)
      r(80 + ((i * 23) % 64), 14 + ((i * 3) % 15), 1, 1, white);
  } else
    for (const x of [86, 109, 139]) {
      const y = x === 109 ? 18 : 25;
      o(x, y, 6, 2, white);
      o(x + 4, y + 1, 8, 1, white);
      o(x, y - 2, 3, 2, white);
    }
  for (let x = 77; x < 147; x++) {
    const y = 32 + Math.round(Math.sin(x * 0.13) * 4);
    r(x, y, 1, 49 - y, night ? "#514470" : "#81b68a");
    const z = 39 + Math.round(Math.sin(x * 0.2) * 3);
    r(x, z, 1, 49 - z, night ? "#213754" : "#448579");
    if (x % 6 === 0)
      for (let j = 0; j < 8; j++)
        r(
          x - (j >> 1),
          z - 6 + j,
          (j >> 1) * 2 + 1,
          1,
          night ? "#213754" : "#448579",
        );
  }
  for (const x of [98, 123]) b(x, 11, 3, 39, "#e79957");
  b(76, 30, 72, 3, "#e79957");
  b(68, 51, 88, 4, "#d77450");
  r(69, 52, 86, 1, gold);
  for (const flip of [false, true]) {
    c.save();
    if (flip) {
      c.translate(224, 0);
      c.scale(-1, 1);
    }
    for (let i = 0; i < 43; i++) {
      const w =
        i < 24 ? 22 - Math.floor(i * 0.55) : 9 + Math.floor((i - 24) * 0.31);
      r(65, 7 + i, w, 1, ink);
      r(66, 7 + i, w - 2, 1, "#ce5049");
      r(68, 7 + i, 2, 1, "#ff8764");
      r(62 + w, 7 + i, 2, 1, "#fc7257");
    }
    b(64, 30, 11, 4, gold);
    c.restore();
  }
  plant(88, 50);
  // Kitchen, copper mugs and simmering pot
  b(9, 25, 42, 4, wood);
  r(10, 26, 40, 1, gold);
  for (let i = 0; i < 4; i++) {
    const x = 13 + i * 9;
    b(
      x,
      16 + (i % 2) * 3,
      7,
      10 - (i % 2) * 3,
      [white, "#95d1c0", "#ffa554", "#ff8070"][i],
    );
    r(x, 15 + (i % 2) * 3, 7, 2, wood);
    r(x + 2, 20 + (i % 2) * 2, 3, 2, white);
  }
  for (const x of [14, 22, 30]) {
    r(x, 29, 1, 6, ink);
    o(x, 36, 2, 3, ink);
    o(x, 36, 1, 2, gold);
  }
  b(3, 54, 55, 22, wood);
  b(1, 51, 59, 5, "#f9a45a");
  r(2, 52, 57, 1, white);
  for (const x of [5, 17]) {
    b(x, 57, 12, 17, "#da7c49");
    r(x + 4, 60, 4, 2, gold);
  }
  b(31, 57, 25, 17, "#675064");
  b(34, 62, 19, 9, "#482f47");
  for (const x of [37, 42, 47]) {
    r(x, 59, 3, 2, white);
    r(x, 67, 3, 2, "#ff6040");
    r(x + 1, 65 + ((t + x) % 3), 1, 3, gold);
  }
  plant(14, 50);
  b(29, 44, 29, 3, ink);
  b(33, 42, 21, 9, "#8acac4");
  r(34, 44, 19, 2, "#d1f2dc");
  b(31, 40, 25, 3, "#47858e");
  b(41, 37, 5, 4, ink);
  function steam(x: number, y: number) {
    for (let j = 0; j < 3; j++)
      for (let k = 0; k < 7; k++)
        r(
          x + j * 6 + Math.round(Math.sin((k + t) / 2)),
          y - k - ((t + j * 3) % 5),
          1,
          1,
          "#fff9dbbb",
        );
  }
  steam(37, 36);
  // Bookshelf, lamp, potted tree
  b(176, 24, 43, 46, wood);
  for (let i = 0; i < 2; i++) {
    const y = 27 + 14 * i;
    b(179, y, 37, 13, "#753d41");
    for (let j = 0; j < 8; j++) {
      const x = 181 + j * 4,
        h = 6 + (((j + 3 * i) * 7) % 6);
      r(
        x,
        y + 12 - h,
        3,
        h,
        ["#dd6652", "#559c93", gold, "#be7b97", "#8abd6a"][(j + i) % 5],
      );
      r(x, y + 14 - h, 3, 1, white);
    }
  }
  for (const x of [179, 198]) {
    b(x, 55, 18, 12, "#c2764a");
    r(x + 6, 58, 5, 2, gold);
  }
  plant(205, 23);
  b(180, 11, 14, 13, "#fff0bb");
  heart(184, 14);
  r(163, 35, 2, 37, ink);
  b(157, 71, 14, 3, wood);
  for (let i = 0; i < 12; i++) {
    const w = 5 + (i >> 1);
    r(164 - w, 29 + i, 2 * w, 1, ink);
    r(165 - w, 29 + i, 2 * w - 2, 1, i === 10 ? "#f48342" : gold);
  }
  o(164, 42, 3, 1, white);
  // Fairy lights
  for (let x = 0; x < 224; x++) {
    const y = 5 + Math.round(5 * Math.abs(Math.sin((x * Math.PI) / 56)));
    r(x, y, 1, 1, ink);
    if (x % 14 === 7) {
      o(x, y + 2, 2, 2, "#ef9b4c");
      o(x, y + 2, 1, 1, white);
    }
  }
  // Woven rug
  for (const [w, h, color] of [
    [72, 16, "#99494a"],
    [70, 15, "#bf4f51"],
    [66, 13, "#ffbd78"],
    [63, 12, "#bd4950"],
    [57, 10, "#e47059"],
  ] as const)
    o(112, 86, w, h, color);
  for (let x = 70; x <= 154; x += 12) {
    r(x, 97, 3, 1, gold);
    r(x + 1, 96, 1, 3, gold);
  }
  const gym = scene === "健身",
    bath = scene === "沐浴";
  const { red, blue, label } = life;
  const target = blue.path.at(-1);
  if (target) {
    o(target.x, target.y, 6, 2, white);
    o(target.x, target.y, 4, 1, "#449ded");
  }
  // The front lane stays open, including during exercise and bathing.
  if (bath) {
    b(89, 80, 46, 11, "#91cbd6");
    b(87, 79, 50, 4, "#ffe9bf");
    for (let j = 0; j < 9; j++)
      o(92 + j * 5, 79, 3, 1 + ((j + (t % 2)) % 3), "#effffb");
    steam(106, 76);
  } else if (gym) {
    for (const x of [60, 164]) {
      b(x - 7, 79, 15, 4, "#858598");
      for (const dx of [-7, 4]) b(x + dx, 76, 4, 10, "#483453");
    }
  } else {
    b(97, 85, 4, 9, wood);
    b(123, 85, 4, 9, wood);
    b(93, 83, 38, 6, wood);
    r(94, 84, 36, 2, gold);
    if (scene === "吃饭") {
      o(112, 82, 12, 3, white);
      for (let i = 0; i < 7; i++)
        o(
          105 + i * 2,
          81 - (i % 3),
          2,
          2,
          ["#cb4332", "#ee9848", "#75a247"][i % 3],
        );
      steam(105, 76);
    } else if (scene === "工作") {
      b(102, 71, 20, 12, "#5c6489");
      r(100, 83, 24, 2, ink);
      heart(109, 73);
    } else if (scene === "学习" || scene === "看书") {
      for (const x of [99, 112]) {
        b(x, 76, 13, 9, white);
        for (let j = 0; j < 3; j++) r(x + 3, 78 + j * 2, 7, 1, "#d88a68");
      }
    } else {
      for (const x of [103, 116]) {
        if (scene === "洗漱") {
          r(x + 2, 68, 2, 12, white);
          r(x + 3, 68, 3, 4, "#7dd7eb");
        } else b(x + 5, 78, 5, 5, gold);
        b(x, 76, 8, 9, x === 103 ? "#f65f51" : "#4ca9df");
        r(x + 1, 77, 6, 1, white);
      }
      if (scene !== "洗漱") steam(106, 75);
    }
  }

  for (const actor of [red, blue].sort((a, b) => a.position.y - b.position.y)) {
    const { x, y } = actor.position;
    const isBlue = actor === blue;
    if (!isBlue && life.trip) continue;
    const training =
      !isBlue && !actor.path.length && label === "一起健身" && !reduced;
    o(x, y, 16, 3, "#77253966");
    slime(
      c,
      isBlue,
      x,
      y,
      t + (isBlue ? 5 : 0),
      training ? (t % 5) / 5 : actor.flight,
      actor.facingLeft,
    );
  }
  if (life.trip) return;
  const { x, y } = red.position;
  if (!red.path.length) {
    const phase = Math.floor(t / 3) % 2;
    const side = x < 112 ? 1 : -1;
    const u = x + side * 17;
    if (label === "打个盹") {
      for (let i = 0; i < 2; i++) {
        const a = x + 4 + i * 6,
          v = y - 28 - i * 6 - phase;
        r(a, v, 5, 1, white);
        r(a, v + 4, 5, 1, white);
        for (let k = 1; k < 4; k++) r(a + 4 - k, v + k, 1, 1, white);
      }
    } else if (label === "给花浇水") {
      b(x + 10, y - 13, 10, 8, "#55bdd2");
      r(x + 19, y - 11, 5, 3, "#55bdd2");
      for (let i = 0; i < 3; i++)
        r(x + 22 + i * 2, y - 8 + ((i + t) % 6), 1, 2, "#b2ffff");
    } else if (label === "打扫地毯") {
      const a = u + phase * 4;
      r(a, y - 17, 2, 16, wood);
      b(a - 4, y - 5, 11, 6, gold);
      r(a - 6, y - 3, 1, 1, white);
      r(a + 7, y - 6, 2, 1, white);
    } else if (label === "翻翻书") {
      for (let j = 0; j < 2; j++) {
        b(x - 11 + 11 * j, y - 5, 11, 8, white);
        r(x - 9 + 11 * j, y - 2, 6, 1, wood);
      }
      r(x - 1 + phase, y - 6, 1, 8, gold);
    } else if (label === "泡一杯茶") {
      b(u - 4, y - 7, 9, 8, "#f8c686");
      steam(u - 6, y - 11);
    } else if (label === "准备饭菜" || label === "开饭啦") {
      o(x, y - 23, 13, 2, white);
      for (let j = 0; j < 5; j++)
        o(
          x - 6 + j * 3,
          y - 25 - (j % 2),
          2,
          2,
          ["#db5938", gold, "#7baa4b"][j % 3],
        );
      steam(x - 6, y - 29);
    }
    if (life.near) {
      const mid = Math.round((x + blue.position.x) / 2);
      const top = Math.min(y, blue.position.y) - 31 - phase;
      heart(mid - 3, top);
      if (label === "抱抱") {
        heart(mid - 14, top + 3);
        heart(mid + 8, top + 3);
        o(mid, y - 5, 4, 2, "#f592a1");
      } else if (label === "摸摸") {
        o(x, y - 22 - phase * 2, 6, 2, "#80ddff");
        r(x - 4, y - 23 - phase * 2, 4, 1, white);
      } else if (label === "贴贴" || label === "来贴贴") {
        for (const a of [mid - 9, mid + 9]) {
          r(a, top - 1 + phase * 4, 1, 5, white);
          r(a - 2, top + 1 + phase * 4, 5, 1, white);
        }
      }
    }
  }
}

// Small transparent sprite for the jump out of the room and each toolbar pose.
export function drawVisitor(
  c: CanvasRenderingContext2D,
  t: number,
  stop: string | undefined,
  left: boolean,
) {
  const { rect: r, oval: o, box: b, heart } = brushes(c);
  c.clearRect(0, 0, 44, 40);
  const beat = Math.floor(t / 3) % 2;
  const white = "#fffadf",
    sky = "#76dcff",
    gold = "#ffc665";
  slime(c, false, 22, 36, t, stop === "健身" ? (t % 6) / 6 : 0, left);
  switch (stop) {
    case "洗漱":
      o(23, 31, 5, 2, white);
      r(23 + beat * 3, 30, 16, 2, sky);
      r(24 + beat * 3, 28, 5, 3, white);
      for (let i = 0; i < 3; i++)
        o(15 + i * 3, 29 - ((i + t) % 6), 1, 1, white);
      break;
    case "沐浴":
      b(3, 31, 38, 8, sky);
      for (let i = 0; i < 7; i++)
        o(6 + i * 5, 31, 3, 2 + ((i + beat) % 2), white);
      for (let i = 0; i < 3; i++) {
        const y = 19 - ((i * 4 + t) % 12);
        o(32 + 4 * i, y, 2, 2, sky);
        r(31 + 4 * i, y - 1, 2, 1, white);
      }
      break;
    case "吃饭":
      o(22, 35, 11, 4, "#d75a49");
      o(22, 33, 10, 2, white);
      r(24, 29 - beat * 2, 11, 1, gold);
      r(24, 31 - beat * 2, 11, 1, gold);
      break;
    case "健身":
      for (const x of [2, 33]) {
        r(x, 25 - 8 * beat, 9, 2, "#56698b");
        for (const d of [0, 6]) r(x + d, 22 - 8 * beat, 3, 8, "#304366");
      }
      break;
    case "工作":
      b(10, 28, 24, 10, "#768ba5");
      r(8, 38, 28, 2, "#384457");
      r(20, 32, 4, 2, white);
      break;
    case "学习":
    case "看书":
      for (const x of [9, 22]) {
        b(x, 30, 13, 9, white);
        r(x + 2, 33, 8, 1, "#bd7f55");
      }
      r(21 + beat, 30, 1, 9, gold);
      break;
    case "自定义":
      heart(19, 4 + beat);
      break;
  }
}
