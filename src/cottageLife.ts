// Coordinates are the slimes' feet in the native pixel scene.
export type Point = { x: number; y: number };
export const world = { width: 224, height: 128 };
export const touches = ["摸摸", "抱抱", "贴贴"] as const;
export type Touch = (typeof touches)[number];
const clamp = (x: number, min: number, max: number) =>
  Math.round(Math.min(max, Math.max(min, x)));
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const middle = (x: number) => x > 77 && x < 147;

export function floor(x: number, y: number): Point {
  return { x: clamp(x, 18, 206), y: clamp(y, middle(x) ? 110 : 82, 123) };
}

// A tap above the floor picks the nearest piece of furniture.
export function destination(x: number, y: number): Point {
  if (y >= 76 && !(middle(x) && y < 94)) return floor(x, y);
  if (x < 61) return floor(39, 85);
  if (x > 174) return floor(191, 84);
  if (x >= 91 && x <= 133 && y >= 58) return floor(112, 112);
  return floor(x < 112 ? 74 : 154, 84);
}

class Hopper {
  path: Point[] = [];
  flight = 0;
  facingLeft: boolean;
  private start: Point;
  private elapsed = 0;
  position: Point;
  constructor(position: Point, left = false) {
    this.position = position;
    this.start = position;
    this.facingLeft = left;
  }
  stop() {
    this.path = [];
    this.flight = 0;
    this.elapsed = 0;
    this.start = this.position;
  }
  go(target: Point) {
    this.stop();
    const p = this.position;
    // Route around the table using the open strip at the front.
    if (
      (p.x <= 77 && target.x > 77) ||
      (p.x >= 147 && target.x < 147) ||
      middle(p.x)
    ) {
      if (p.y < 110) this.path.push({ x: p.x, y: 112 });
      if (target.y < 110) this.path.push({ x: target.x, y: 112 });
    }
    if (distance(this.path.at(-1) ?? p, target) > 0) this.path.push(target);
  }
  step(ms: number, reduced: boolean) {
    const end = this.path[0];
    if (!end) return;
    if (reduced) {
      this.position = this.path.at(-1)!;
      this.stop();
      return;
    }
    const dx = end.x - this.start.x,
      dy = end.y - this.start.y;
    if (dx) this.facingLeft = dx < 0;
    const hops = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 29));
    this.elapsed += ms;
    const phase = Math.min(hops, this.elapsed / 310);
    this.flight = phase % 1;
    this.position = {
      x: Math.round(this.start.x + (dx * phase) / hops),
      y: Math.round(this.start.y + (dy * phase) / hops),
    };
    if (phase >= hops) {
      this.start = this.position = end;
      this.elapsed = 0;
      this.path.shift();
    }
  }
}
type Task = { label: string; spot: Point };
const kitchen = { label: "准备饭菜", spot: floor(42, 84) };
const flowers = { label: "给花浇水", spot: floor(69, 84) };
const reading = { label: "翻翻书", spot: floor(186, 85) };
const rest = { label: "打个盹", spot: floor(154, 86) };
const tea = { label: "泡一杯茶", spot: floor(112, 113) };

// Derive the current solo activity from local time even after a long absence.
export function solo(now: number): Task {
  const h = new Date(now).getHours();
  const slot = Math.floor(now / 15000);
  const preferred =
    h < 7 || h >= 22
      ? rest
      : [7, 8, 11, 12, 17, 18].includes(h)
        ? kitchen
        : h === 9
          ? flowers
          : h === 14
            ? tea
            : reading;
  const sweep = {
    label: "打扫地毯",
    spot: floor(24 + ((slot * 37) % 175), 118),
  };
  const walk = {
    label: "四处逛逛",
    spot: floor(20 + ((slot * 61) % 183), 92 + (slot % 29)),
  };
  const choices = [preferred, walk, flowers, reading, sweep, tea];
  if (h < 7 || h >= 22) return [rest, tea, reading, walk][slot % 4];
  return choices[slot % choices.length];
}

function alongside(p: Point, gap: number) {
  const options = [-gap, gap]
    .map((dx) => floor(p.x + dx, p.y))
    .filter((q) => Math.abs(q.x - p.x) === gap);
  return options.sort((a, b) => Math.abs(a.y - p.y) - Math.abs(b.y - p.y))[0];
}

// The companion can visit the toolbar without dispatching a player's invitation.
const routines = [
  ["洗漱", "沐浴"],
  ["工作", "学习", "看书"],
  ["健身", "沐浴"],
  ["洗漱", "吃饭"],
  ["看书", "自定义"],
] as const;
type Stop = (typeof routines)[number][number];
export type SceneName = Exclude<Stop, "自定义">;
export const sceneMs = 24000;
const isScene = (name: string): name is SceneName =>
  name !== "自定义" &&
  routines.some((route) => route.some((step) => step === name));
export type Scene = { name: SceneName; started: number; joined: boolean };
export type Trip = {
  route: readonly Stop[];
  index: number;
  started: number;
  progress: number;
};

function firstRoute(hour: number) {
  if (hour < 6 || hour >= 21) return 0;
  if (hour < 10 || hour === 12 || hour === 18) return 3;
  if (hour < 17) return 1;
  return 2;
}

export class CottageLife {
  trip?: Trip;
  scene?: Scene;

  private enter(name: SceneName, now: number) {
    this.blue.stop();
    this.red.stop();
    this.scene = { name, started: now, joined: false };
  }

  leaveScene(now: number) {
    this.scene = undefined;
    this.visit("来贴贴", now, 6500);
    this.nextOuting = now + 26000;
  }
  private nextOuting = 0;
  private routeIndex = 0;
  get stop() {
    const trip = this.trip;
    return trip?.progress === 1 ? trip.route[trip.index] : undefined;
  }
  private advanceTrip(now: number, reduced: boolean) {
    const trip = this.trip!;
    const duration = reduced ? 0 : 680;
    const elapsed = now - trip.started;
    trip.progress = elapsed >= duration ? 1 : elapsed / duration;
    if (trip.index === trip.route.length) {
      if (trip.progress === 1) {
        this.visit("来贴贴", now, 6500);
        this.nextOuting = now + 26000;
      }
    } else if (
      elapsed >=
      duration + (trip.route[trip.index] === "自定义" ? 4000 : sceneMs)
    ) {
      this.scene = undefined;
      trip.index++;
      trip.started = now;
      trip.progress = 0;
    } else if (this.stop && this.stop !== "自定义" && !this.scene) {
      this.enter(this.stop, trip.started + duration);
    }
  }
  readonly blue: Hopper;
  red: Hopper;
  label = "回来啦";
  private due = 0;

  private followAt = 0;
  private lastVisit = 0;
  private close = false;
  private approaching = false;
  private suspended = false;
  constructor(saved: Point | undefined, now: number) {
    this.blue = new Hopper(
      saved ? floor(saved.x, saved.y) : floor(177, 94),
      true,
    );
    this.red = new Hopper(solo(now).spot);
    this.greet(now);
  }
  private plan(
    label: string,
    where: Point,
    now: number,
    duration: number,
    close = false,
  ) {
    if (this.trip) {
      this.trip = undefined;
      this.nextOuting = now + 26000;
    }
    this.label = label;
    this.close = close;
    this.approaching = close && this.blue.path.length > 0;
    this.scene = undefined;
    this.followAt = 0;
    this.due = now + duration;
    this.red.go(where);
  }
  private visit(label: string, now: number, ms: number) {
    this.lastVisit = now;
    this.plan(
      label,
      alongside(this.blue.position, label === "抱抱" ? 23 : 29),
      now,
      ms,
      true,
    );
  }
  private greet(now: number) {
    this.visit("回来啦", now, 5500);
    this.routeIndex = firstRoute(new Date(now).getHours());
    this.nextOuting = now + 5500;
  }
  pause() {
    this.suspended = true;
    this.blue.stop();
  }
  // Only explicit taps or key presses may start a blue path.
  move(target: Point, now: number) {
    if (this.suspended || this.scene) return;
    if (this.trip) this.leaveScene(now);
    this.nextOuting = Math.max(this.nextOuting, now + 5500);
    this.blue.go(target);
    if (this.close || now - this.lastVisit > 20000) this.followAt = now + 900;
  }
  touch(kind: Touch, now: number) {
    if (!this.suspended) this.visit(kind, now, 6500);
  }
  invite(scene: string, now: number) {
    if (this.suspended) return;
    if (isScene(scene)) {
      this.plan("陪你" + scene, this.red.position, now, sceneMs);
      this.enter(scene, now);
    } else this.visit(scene === "休息" ? "陪你休息" : "陪在你身边", now, 8500);
  }
  get near() {
    return distance(this.red.position, this.blue.position) <= 35;
  }
  get status() {
    if (this.trip) {
      const target = this.trip.route[this.trip.index];
      if (!target) return "跳回小屋";
      if (!this.stop) return "去" + target;
      return target === "自定义" ? "自由活动" : "正在" + target;
    }
    return this.label;
  }
  tick(now: number, ms: number, reduced = false) {
    if (this.suspended) {
      this.suspended = false;
      this.red = new Hopper(solo(now).spot);
      this.greet(now);
    }
    this.blue.step(ms, reduced);
    if (this.trip) {
      this.advanceTrip(now, reduced);
      return;
    }
    if (this.scene) {
      if (now - this.scene.started >= sceneMs) {
        if (this.scene.name === "吃饭") {
          this.visit("开饭啦", now, 7500);
          this.nextOuting = now + 26000;
        } else this.leaveScene(now);
      }
      return;
    }
    const p = this.blue.position;
    if (this.approaching && !this.blue.path.length) {
      this.approaching = false;
      this.red.go(alongside(p, this.label === "抱抱" ? 23 : 29));
    }
    if (this.followAt && now >= this.followAt && !this.blue.path.length) {
      this.visit("跟着你", now, 5500);
    } else if (now >= this.due) {
      if (now >= this.nextOuting) {
        if (this.blue.path.length) return;
        this.red.stop();
        this.followAt = 0;
        this.close = false;
        this.trip = {
          route: routines[this.routeIndex++ % routines.length],
          index: 0,
          started: now,
          progress: reduced ? 1 : 0,
        };
        return;
      } else if (now - this.lastVisit >= 30000) this.visit("来贴贴", now, 7000);
      else {
        const task = solo(now);
        const target =
          distance(task.spot, p) < 31 ? alongside(p, 32) : task.spot;
        this.plan(
          task.label,
          target,
          now,
          Math.min(this.nextOuting - now, 15000 - (now % 15000)),
        );
      }
    }
    // If the player chooses our spot, yield without ever pushing them.
    if (
      !this.blue.path.length &&
      !this.red.path.length &&
      distance(p, this.red.position) < 22
    )
      this.red.go(alongside(p, 29));
    this.red.step(ms, reduced);
    if (!this.red.path.length) this.red.facingLeft = this.red.position.x > p.x;
  }
}

// Live display state is never written to the archive.
export const liveStatus = new WeakMap<object, string>();
