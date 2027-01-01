import { brushes, slime } from "./cottageArt";
import { sceneMs, type Scene, type SceneName } from "./cottageLife";

const phases: Record<SceneName, string[]> = {
  洗漱: ["拿起牙刷", "挤牙膏", "刷刷牙", "漱口", "洗脸"],
  沐浴: ["放热水", "跳进浴缸", "泡泡浴", "玩小黄鸭", "擦干头发"],
  吃饭: ["洗菜", "切胡萝卜", "翻炒", "端菜", "开动啦"],
  健身: ["热身", "举哑铃", "跑步", "弹跳", "擦汗"],
  工作: ["开电脑", "敲键盘", "写代码", "喝咖啡", "保存文件"],
  学习: ["打开笔记", "抄笔记", "思考", "写答案", "检查作业"],
  看书: ["挑一本书", "打开书", "翻页", "读到喜欢的段落", "打瞌睡"],
};
export const phaseName = (name: SceneName, elapsed: number) =>
  phases[name][Math.min(4, Math.floor(elapsed / 4800))];

const ink = "#52374b",
  wood = "#ae6149",
  honey = "#ffc271",
  cream = "#fff0c6",
  white = "#fffdf2",
  sea = "#54bfc9",
  pink = "#f57978",
  green = "#609555",
  navy = "#334264";

// Composite finished sprites to keep pixel edges crisp at 1.5x scale.
let sprite: CanvasRenderingContext2D | undefined;

// Native 224 × 128 scene. All motions are sampled from elapsed time, never from frame count.
export function drawScene(
  c: CanvasRenderingContext2D,
  scene: Scene,
  elapsed: number,
  hour: number,
  reduced: boolean,
) {
  const { rect: r, oval: o, box: b, heart } = brushes(c);
  const { name, joined } = scene;
  const ms = reduced ? 11500 : Math.min(sceneMs - 1, Math.max(0, elapsed));
  const t = Math.floor(ms / 100),
    stage = Math.floor(ms / 4800),
    beat = Math.floor(t / 3) % 2;
  const ramp = (start: number, duration: number) =>
    Math.max(0, Math.min(1, (ms - start) / duration));
  const wave = (size: number, speed = 3) =>
    Math.round(Math.sin(t / speed) * size);
  const mix = (a: number, z: number, k: number) => Math.round(a + (z - a) * k);
  const night = hour >= 19 || hour < 6;
  const wall = (
    wall: string,
    seam: string,
    plank: string,
    edge: string,
    tile = false,
  ) => {
    r(0, 0, 224, 128, wall);
    for (let x = 0; x < 224; x += 16) {
      r(x, 0, 1, 80, seam);
      r(x + 1, 0, 1, 80, "#ffffff25");
    }
    if (tile)
      for (let i = 0; i < 5; i++) {
        r(0, i * 16, 224, 1, seam);
        r(0, i * 16 + 1, 224, 1, "#ffffff55");
        for (let x = 0; x < 224; x += 16)
          r(x + 3, i * 16 + 3, 4, 1, "#ffffff60");
      }
    b(-2, 75, 228, 6, edge);
    r(0, 76, 224, 1, cream);
    for (let i = 0; i < 6; i++) {
      const y = 81 + i * 8;
      r(0, y, 224, 8, plank);
      r(0, y, 224, 1, edge);
      r(0, y + 1, 224, 1, "#ffffff44");
      for (let x = (i % 2) * 20; x < 224; x += 40) {
        r(x, y, 1, 8, edge);
        r(x + 3, y + 4, 11, 1, "#ffffff24");
      }
    }
    r(0, 0, 224, 3, edge);
    r(0, 3, 224, 1, ink);
  };
  function sparkle(x: number, y: number) {
    r(x - 2, y, 5, 1, white);
    r(x, y - 2, 1, 5, white);
  }
  function rug(x: number, y: number, w: number, color: string) {
    o(x, y, w, 14, ink);
    o(x, y, w - 1, 13, color);
    o(x, y, w - 5, 11, cream);
    o(x, y, w - 7, 10, color);
    for (let i = -w + 14; i < w - 10; i += 9)
      r(x + i, y + 9, 3, 1, "#fff5d577");
  }
  function shelf(x: number, y: number, w: number) {
    b(x + 4, y + 4, 4, 5, wood);
    b(x + w - 8, y + 4, 4, 5, wood);
    b(x, y, w, 5, wood);
    r(x + 1, y + 1, w - 2, 1, honey);
  }
  function plant(x: number, y: number) {
    r(x - 1, y - 22, 2, 18, "#345342");
    for (let i = 0; i < 5; i++) {
      const u = x + (i === 4 ? 0 : i % 2 ? 5 : -5),
        v = y - 12 - 3 * i;
      o(u, v, 4, 3, "#306352");
      r(u - 3, v - 2, 6, 3, i % 2 ? "#7dae58" : "#a0cb5f");
    }
    b(x - 6, y - 9, 13, 9, "#df754f");
    b(x - 7, y - 10, 15, 4, honey);
    r(x - 4, y - 6, 2, 4, cream);
  }
  function bottles(x: number, y: number) {
    for (let i = 0; i < 3; i++) {
      const u = x + 10 * i,
        h = 10 + 4 * (i % 2);
      b(u + 2, y - h - 3, 4, 5, ink);
      b(u, y - h, 8, h, [pink, sea, honey][i]);
      r(u + 1, y - h + 2, 1, 4, white);
      r(u + 2, y - 6, 4, 3, cream);
    }
  }
  function books(x: number, y: number, n: number) {
    for (let i = 0; i < n; i++) {
      const h = 12 + ((i * 7) % 9),
        u = x + 6 * i;
      b(u, y - h, 7, h, [pink, "#689fc4", green, honey, "#ae78a2"][i % 5]);
      r(u + 1, y - h + 3, 5, 1, cream);
      r(u + 2, y - 4, 3, 1, cream);
    }
  }
  function pane(x: number, y: number, w: number, h: number, city = false) {
    b(x - 3, y - 3, w + 6, h + 6, wood);
    for (let i = 0; i < h; i++)
      r(
        x,
        y + i,
        w,
        1,
        (night
          ? ["#303567", "#544b88", "#9d6fa1", "#f79896"]
          : ["#70b6f3", "#94d9fe", "#ffe6aa", "#ffbb83"])[
          Math.floor((i * 4) / h)
        ],
      );
    o(x + w - 16, y + 12, 6, 6, "#fff4b0");
    if (night) {
      o(x + w - 18, y + 10, 5, 5, "#43427e");
      for (let i = 0; i < 18; i++)
        r(x + 3 + ((i * 23) % (w - 6)), y + 3 + ((i * 7) % 20), 1, 1, white);
    } else
      for (const dx of [12, Math.floor(w * 0.49)]) {
        o(x + dx, y + 13, 9, 2, white);
        o(x + dx + 2, y + 11, 4, 3, white);
      }
    for (let i = 0; i < w; i++) {
      const depth = city
        ? 7 + ((Math.floor(i / 10) * 13) % 19)
        : Math.round(10 + 5 * Math.sin(i / 11) + 3 * Math.sin(i / 5));
      r(x + i, y + h - depth, 1, depth, city || night ? navy : "#558878");
      if (city && i % 10 === 3)
        for (let j = 3; j < depth - 2; j += 5) r(x + i, y + h - j, 2, 2, honey);
    }
    b(x + Math.floor(w / 2) - 1, y, 3, h, honey);
    r(x, y + Math.floor(h * 0.48), w, 2, wood);
    shelf(x - 6, y + h, w + 12);
  }
  function lamp(x: number, y: number) {
    r(x, 0, 2, y, ink);
    o(x, y + 7, 6, 5, cream);
    for (let i = 0; i < 8; i++) {
      const w = 4 + i;
      r(x - w, y + i, w * 2, 1, ink);
      r(x - w + 1, y + i, w * 2 - 2, 1, honey);
    }
    r(x - 11, y + 7, 22, 1, white);
  }
  function steam(x: number, y: number) {
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 10; j++)
        r(
          x + 7 * i + Math.round(Math.sin((t + j) / 3)),
          y - j - ((i + t) % 7),
          1,
          1,
          "#fff9e9bc",
        );
  }
  function foam(x: number, y: number, size: number) {
    o(x, y, size, size, "#85d5e9");
    o(x, y, size - 1, size - 1, "#e5ffff");
    r(x - 1, y - 1, 2, 1, white);
  }
  function stream(x: number, y: number, h: number) {
    r(x, y, 4, h, "#65daed");
    for (let i = 0; i < h; i += 5) r(x + 1, y + i + (t % 4), 1, 2, white);
  }
  function counter(x: number, y: number, w: number) {
    b(x + 5, y + 4, 7, 18, wood);
    b(x + w - 12, y + 4, 7, 18, wood);
    b(x, y, w, 9, wood);
    r(x + 1, y + 1, w - 2, 3, honey);
    r(x + 2, y + 1, w - 4, 1, cream);
  }
  function book(x: number, y: number, turn: boolean) {
    for (const d of [-19, 0]) {
      b(x + d, y, 20, 14, "#bf5246");
      r(x + d + 2, y + 1, 16, 10, cream);
      for (let j = 0; j < 3; j++)
        r(x + d + 4, y + 3 + j * 3, 11 - j, 1, "#bb926e");
    }
    if (turn) {
      const dx = 17 - (t % 15) * 2;
      b(x + Math.min(dx, 0), y - 2, Math.abs(dx) + 2, 13, white, "#b49067");
    }
  }
  function mug(x: number, y: number) {
    b(x + 7, y + 2, 7, 7, cream);
    b(x, y, 10, 11, pink);
    r(x + 1, y + 1, 8, 2, wood);
    steam(x - 1, y);
  }
  function actor(
    x: number,
    y: number,
    blue = false,
    flight = 0,
    asleep = false,
  ) {
    if (!sprite) {
      const atlas = document.createElement("canvas");
      atlas.width = atlas.height = 40;
      sprite = atlas.getContext("2d")!;
    }
    sprite.clearRect(0, 0, 40, 40);
    slime(sprite, blue, 20, 38, t + (blue ? 6 : 0), flight, blue, asleep);
    c.save();
    c.imageSmoothingEnabled = false;
    c.drawImage(sprite.canvas, Math.round(x) - 30, Math.round(y) - 57, 60, 60);
    c.restore();
  }
  const approach = ramp(0, 2000);
  const walk = (x: number, y: number) =>
    actor(mix(23, x, approach), y, false, (approach * 3) % 1);
  function friend(x = 164, y = 99) {
    if (!joined) return;
    actor(x, y, true);
    heart(x - 4, y - 43 + beat);
    if (name === "洗漱" && stage === 2) {
      b(x - 26, y - 10, 25, 4, sea);
      foam(x - 5, y - 9, 3);
    } else if (name === "看书" || name === "学习") book(x, y - 6, false);
    else if (name === "吃饭" && stage === 4) {
      o(x, y - 4, 13, 3, white);
      o(x, y - 6, 9, 3, honey);
    } else if (name === "工作") mug(x + 10, y - 6);
  }

  if (name === "洗漱") {
    wall("#a2e0d5", "#6daba9", "#7dbfc0", "#558d97", true);
    // Brass mirror and porcelain washstand
    b(53, 10, 107, 53, wood);
    b(56, 13, 101, 47, honey);
    b(58, 15, 97, 43, "#bce5f2");
    for (let i = 0; i < 40; i++) {
      r(62 + i, 56 - i, 6, 1, "#dcf6ff");
      r(110 + i, 56 - i, 2, 1, white);
    }
    r(106, 16, 2, 41, wood);
    sparkle(77, 23);
    sparkle(134, 39);
    shelf(5, 38, 42);
    bottles(12, 38);
    shelf(171, 36, 48);
    plant(192, 36);
    b(177, 49, 38, 4, wood);
    b(182, 51, 22, 23, pink);
    r(183, 68, 20, 2, cream);
    rug(108, 109, 78, "#5599bb");
    b(16, 76, 192, 19, "#eead71");
    for (let x = 19; x < 201; x += 37) {
      b(x, 78, 36, 15, "#cc8660");
      r(x + 13, 81, 10, 2, honey);
    }
    b(11, 71, 202, 7, white);
    b(121, 54, 5, 18, "#689cb0");
    b(111, 53, 15, 5, "#d4f4f8");
    r(112, 57, 4, 3, ink);
    if (stage >= 3) stream(112, 60, 14);
    o(113, 74, 24, 5, ink);
    o(113, 73, 23, 5, white);
    o(113, 73, 19, 3, sea);
    bottles(166, 71);
    plant(31, 71);
    walk(85, 102);
    friend();
    if (stage === 0) {
      const x = mix(49, 102, ramp(2100, 2400));
      b(x, 78, 4, 22, pink);
      r(x + 1, 78, 6, 6, white);
    } else if (stage === 1) {
      b(91, 92, 27, 4, pink);
      r(92, 89, 9, 4, white);
      b(95, 68 + beat, 8, 15, sea);
      r(97, 82, 4, 4, cream);
      r(98, 85, 2, Math.round(ramp(5200, 1700) * 6), white);
    } else if (stage === 2) {
      const x = 86 + wave(6, 1.4);
      b(x, 91, 30, 4, pink);
      r(x + 1, 89, 9, 4, white);
      for (let i = 0; i < 9; i++)
        foam(80 + i * 2, 92 + ((i + beat) % 3), 2 + (i % 2));
      for (let i = 0; i < 4; i++) foam(109 + i * 4, 88 - ((i * 7 + t) % 21), 2);
    } else if (stage === 3) {
      b(97, 88 + wave(4), 13, 14, sea);
      r(98, 89 + wave(4), 11, 2, white);
      for (let i = 0; i < 5; i++) foam(80 + i * 3, 94 + ((i + t) % 6), 2);
    } else {
      b(64, 89 + wave(3), 43, 11, cream);
      r(66, 96 + wave(3), 39, 2, sea);
      sparkle(58, 78 + beat * 5);
      sparkle(108, 72 - beat * 5);
    }
  } else if (name === "沐浴") {
    wall("#c8bbdd", "#a093c4", "#aa98c6", "#726799", true);
    pane(87, 10, 65, 43);
    lamp(42, 14);
    shelf(4, 59, 51);
    bottles(14, 59);
    plant(183, 51);
    shelf(168, 51, 46);
    r(202, 3, 6, 73, "#9c6187");
    for (let i = 0; i < 5; i++)
      r(200 + i * 5, 4, 4, 72, i % 2 ? "#dc8b98" : "#fab29c");
    rug(117, 111, 81, "#c76e95");
    b(45, 65, 145, 45, ink);
    b(47, 67, 141, 39, "#8ca4bc");
    b(52, 49, 6, 22, "#d2f2ff");
    b(53, 48, 24, 6, "#cdeffc");
    r(73, 53, 4, 4, ink);
    const water = mix(92, 77, ramp(0, 5500));
    if (stage === 0) stream(73, 57, water - 57);
    r(50, water, 136, 102 - water, "#45bcd3");
    const jump = ramp(4800, 1500);
    const x = mix(34, 105, jump);
    const y = mix(95, 85, jump) + wave(2, 5);
    if (stage > 0) actor(x, y, false, jump % 1);
    friend(155, 87);
    r(50, water, 136, 100 - water, "#7edbed88");
    for (let i = 0; i < 24; i++)
      foam(51 + i * 6, water + ((i + beat) % 3), 2 + (i % 3));
    for (const a of [59, 168]) b(a, 106, 10, 9, honey);
    b(45, 92, 146, 18, "#c2dfea");
    b(42, 89, 152, 7, white);
    r(48, 96, 140, 2, "#82a5ca");
    heart(115, 100);
    if (stage === 0) actor(31, 101);
    if (stage === 2 || stage === 3) {
      for (let j = 0; j < 10; j++)
        foam(60 + ((j * 17) % 119), 72 - ((j * 13 + t) % 57), 2 + (j % 3));
      for (let i = 0; i < 6; i++) foam(94 + i * 4, y - 31 + (i % 2), 4);
    }
    const duck = stage === 3 ? 87 + wave(18, 6) : 167;
    o(duck, 80 + beat, 7, 4, "#ffbf28");
    o(duck - 4, 75 + beat, 4, 4, "#ffe55c");
    r(duck - 6, 74 + beat, 1, 2, ink);
    r(duck - 10, 76 + beat, 4, 2, "#ff7537");
    if (stage === 4) {
      b(85, 48 + wave(3), 40, 13, cream);
      r(86, 56 + wave(3), 38, 2, pink);
    }
    steam(57, 70);
    steam(162, 67);
  } else if (name === "吃饭") {
    wall("#ffdb9f", "#ecac78", "#df9865", "#9c5545");
    pane(76, 10, 76, 43);
    plant(136, 53);
    for (const x of [4, 38, 161, 190]) {
      b(x, 8, 31, 36, wood);
      b(x + 2, 10, 27, 31, "#e89255");
      r(x + 4, 12, 23, 2, honey);
      r(x + 14, 35, 5, 3, cream);
    }
    shelf(6, 47, 61);
    shelf(166, 47, 50);
    for (let i = 0; i < 4; i++) {
      r(14 + i * 14, 51, 2, 10, ink);
      o(15 + i * 14, 62, 3, 5, i % 2 ? ink : wood);
    }
    for (let x = 0; x < 225; x += 10)
      for (let j = 0; j < 2; j++)
        r(x, 69 + j * 6, 9, 5, (j + x / 10) % 2 ? cream : pink);
    b(2, 79, 220, 21, wood);
    b(0, 76, 224, 6, cream);
    b(9, 82, 45, 16, navy);
    b(12, 85, 39, 10, "#756076");
    r(15, 86, 32, 2, cream);
    bottles(181, 76);
    plant(163, 76);
    const serving = ramp(14400, 3100),
      cookX = mix(73, 109, serving);
    walk(cookX, 99);
    friend(166, 100);
    counter(14, 98, 195);
    b(19, 107, 185, 10, cream);
    for (let x = 23; x < 200; x += 12) r(x, 108, 6, 8, pink);
    if (stage === 0) {
      b(92, 77, 6, 19, "#b3dce4");
      b(93, 76, 18, 6, white);
      stream(106, 82, 13);
      o(108, 96, 17, 4, sea);
      o(107, 92 + beat, 6, 4, green);
      o(114, 94, 5, 4, green);
    } else if (stage === 1) {
      b(63, 94, 63, 5, honey);
      for (let i = 0; i < 7; i++) o(77 + i * 6, 92 - (i % 2), 2, 3, "#ff792e");
      b(85, 78 + beat * 7, 16, 9, white);
      r(100, 80 + beat * 7, 10, 3, ink);
    } else if (stage === 2) {
      b(80, 95, 48, 4, ink);
      r(90, 91, 24, 4, "#f85427");
      o(103, 89 + beat, 20, 5, navy);
      r(64, 87 + beat, 23, 3, ink);
      for (let i = 0; i < 10; i++) {
        const z = ((t + i * 7) % 13) / 13;
        o(
          88 + i * 3,
          88 - Math.round(46 * z * (1 - z)),
          2,
          2,
          [green, honey, pink][i % 3],
        );
      }
      steam(99, 74);
    } else {
      const x = mix(83, 117, serving),
        y = stage === 3 ? 64 + wave(2) : 95;
      o(x, y, 21, 4, white);
      for (let i = 0; i < 10; i++)
        o(x - 13 + 3 * i, y - 3 - (i % 3), 3, 2, [pink, honey, green][i % 3]);
      steam(x - 5, y - 7);
      if (stage === 4) {
        const dy = wave(3, 2);
        r(114, 87 + dy, 23, 1, ink);
        r(114, 89 + dy, 23, 1, ink);
        o(114, 88 + dy, 3, 2, honey);
        heart(135, 55 + beat);
      }
    }
  } else if (name === "健身") {
    wall("#9bcee2", "#82b7cb", "#9d93ae", "#534d73");
    pane(9, 11, 62, 45, true);
    pane(153, 11, 62, 45, true);
    b(79, 10, 66, 25, navy);
    for (let i = 0; i < 45; i++)
      r(
        90 + i,
        22 + (i === 21 ? -7 : i === 23 ? 6 : i === 24 ? 3 : 0),
        1,
        2,
        "#a9fc9b",
      );
    heart(99 + Math.floor((t % 36) / 2), 17);
    b(6, 65, 49, 26, navy);
    b(168, 65, 50, 26, navy);
    for (const x of [12, 174])
      for (let i = 0; i < 3; i++) {
        const u = x + i * 14;
        o(u, 75, 6, 6, [pink, sea, honey][i]);
        o(u, 75, 2, 2, navy);
        r(u - 5, 84, 10, 2, white);
      }
    rug(113, 107, 101, "#5866a5");
    b(33, 92, 156, 21, "#715b97");
    r(35, 94, 152, 3, "#a792bd");
    const reps = stage === 1;
    const running = stage === 2;
    if (running) {
      b(34, 101, 120, 9, navy);
      for (let i = 0; i < 8; i++)
        r(37 + i * 14 + (13 - (t % 14)), 104, 5, 2, cream);
      b(144, 64, 6, 40, navy);
      b(133, 61, 20, 9, ink);
      r(135, 63, (t % 14) + 2, 4, sea);
    }
    const x = joined ? 87 : 110;
    const flight = running ? (t % 5) / 5 : stage === 3 ? (t % 10) / 10 : 0;
    if (stage === 0) walk(x, 99 + wave(3));
    else actor(x, 99, false, flight);
    friend(157, 101);
    if (reps) {
      const lift = 79 + wave(16, 4);
      for (const a of [x - 33, x + 33]) {
        r(a - 8, lift, 16, 4, ink);
        for (const d of [-9, 6]) b(a + d, lift - 4, 5, 12, honey);
      }
    } else if (stage === 4) {
      b(x - 24, 66 + wave(3), 48, 10, white);
      r(x - 22, 69 + wave(3), 44, 2, pink);
      b(43, 92, 11, 16, sea);
      b(45, 88, 7, 5, white);
    }
    for (let i = 0; i < 4; i++)
      o(x - 28 - i * 3, 69 + ((t + i * 11) % 22), 1, 2, white);
  } else if (name === "工作") {
    wall("#646387", "#535878", "#7b6580", "#423759");
    pane(125, 9, 83, 56, true);
    shelf(9, 40, 96);
    books(17, 40, 9);
    plant(88, 40);
    lamp(114, 11);
    for (let i = 0; i < 3; i++) {
      b(13 + i * 14, 53 + (i % 2) * 4, 12, 12, [cream, honey, pink][i]);
      r(16 + i * 14, 56 + (i % 2) * 4, 6, 1, wood);
    }
    rug(110, 112, 92, "#506488");
    walk(77, 96);
    friend(176, 98);
    counter(15, 96, 194);
    b(124, 82, 8, 15, ink);
    r(116, 94, 24, 2, navy);
    b(101, 47, 56, 40, navy);
    r(104, 50, 50, 32, "#162e4c");
    if (t > 12) {
      r(104, 50, 50, 4, "#88b0cd");
      for (let j = 0; j < 3; j++)
        r(106 + j * 4, 51, 2, 2, [pink, honey, green][j]);
      for (let j = 0; j < 7; j++)
        r(
          108 + (j % 3) * 2,
          56 + j * 3,
          j === 6 ? t % 36 : 10 + ((j * 13) % 29),
          1,
          ["#ffbd77", "#67ead2", "#fe94be"][j % 3],
        );
      if (stage === 4) {
        b(110, 58, 38, 17, cream);
        r(113, 65, Math.floor(32 * ramp(19200, 3700)), 3, green);
        if (t >= 230) heart(126, 56);
      }
    }
    b(55, 91, 49, 7, navy);
    for (let i = 0; i < 12; i++)
      r(
        57 + 4 * i,
        93,
        3,
        2,
        (stage === 1 || stage === 2) && i === t % 12 ? pink : white,
      );
    if (stage === 1 || stage === 2) {
      o(66, 91 + beat, 5, 2, ink);
      o(92, 92 - beat, 5, 2, ink);
    }
    mug(stage === 3 ? 87 : 30, stage === 3 ? 83 + wave(3) : 86);
  } else if (name === "学习") {
    wall("#c4d098", "#afbf87", "#da976a", "#854c48");
    b(47, 8, 123, 48, honey);
    b(50, 11, 117, 42, "#37625f");
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 4; j++)
        r(58 + i * 34 + j * 6, 19 + i * 8, 4, 2, cream);
    for (let i = 0; i < 21; i++) {
      r(126 + i, 43 - i, 1, 1, white);
      r(146, 43 - i, 1, 1, white);
      r(126 + i, 43, 1, 1, white);
    }
    r(74, 48, 9, 2, white);
    r(87, 48, 11, 2, pink);
    shelf(4, 42, 38);
    books(7, 42, 5);
    shelf(176, 39, 44);
    plant(198, 39);
    walk(88, 99);
    friend(158, 98);
    counter(11, 99, 202);
    books(177, 99, 5);
    b(31, 56, 4, 43, wood);
    b(31, 55, 24, 4, honey);
    b(42, 56, 19, 9, green);
    r(43, 64, 17, 2, white);
    book(92, 89, stage === 0);
    if (stage === 2) {
      o(119, 60 + beat, 6, 7, honey);
      r(117, 67 + beat, 5, 3, ink);
      sparkle(127, 53);
      r(118, 59 + beat, 2, 5, white);
    } else if (stage === 1 || stage === 3) {
      const tip = 83 + (t % 21);
      for (let i = 0; i < 16; i++)
        r(tip + Math.floor(i / 2), 95 - i + beat, 3, 1, i < 3 ? ink : honey);
      r(tip + 7, 78 + beat, 4, 4, pink);
    } else if (stage === 4) {
      for (let i = 0; i < 8; i++)
        r(97 + i, 94 - Math.abs(i - 2), 1, 2, "#bb3446");
      heart(114, 61 + beat);
    }
  } else {
    wall("#f3bc91", "#e9a77e", "#d48d64", "#8d4a4c");
    pane(51, 7, 126, 59);
    for (const x of [5, 184]) {
      b(x, 9, 35, 77, wood);
      for (let i = 0; i < 3; i++) {
        b(x + 2, 12 + i * 23, 31, 23, ink);
        books(x + 3, 34 + i * 23, 4);
      }
    }
    for (const x of [43, 171])
      for (let i = 0; i < 63; i++) {
        const w = Math.floor(9 + Math.abs(i - 40) * 0.18);
        r(x, i + 4, w, 1, "#9f4a60");
        r(x + 2, i + 4, 4, 1, pink);
        r(x, i === 40 ? 44 : 45, 10, 2, honey);
      }
    plant(152, 66);
    lamp(75, 11);
    rug(112, 112, 85, "#b66261");
    b(47, 64, 132, 41, "#ad5059");
    b(50, 67, 126, 30, "#e88a74");
    for (let i = 0; i < 9; i++) o(57 + i * 14, 74, 1, 1, wood);
    b(46, 94, 132, 13, pink);
    for (const x of [39, 170]) {
      b(x, 80, 17, 27, "#c96463");
      b(x + 3, 107, 9, 7, wood);
    }
    const x = joined ? 87 : 107;
    if (stage === 0) walk(x, 94);
    else actor(x, 94 + wave(1, 6), false, 0, stage === 4);
    friend(145, 95);
    if (stage === 0) b(87, 89, 34, 12, green);
    else book(x, stage === 4 ? 94 : 86 + beat, stage === 2);
    if (stage === 3) heart(x + 23, 57 + wave(3));
    if (stage === 4)
      for (let i = 0; i < 3; i++) {
        const a = x + 15 + i * 7,
          v = 56 - i * 8 + wave(2);
        r(a, v, 6, 1, white);
        r(a, v + 5, 6, 1, white);
        for (let j = 1; j <= 4; j++) r(a + 5 - j, v + j, 1, 1, white);
      }
  }
}
