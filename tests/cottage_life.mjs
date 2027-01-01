import assert from "node:assert/strict";
import {
  CottageLife,
  destination,
  floor,
  solo,
  touches,
  sceneMs,
} from "../src/cottageLife.ts";

let time = new Date(2026, 3, 1, 11, 0).getTime();
const life = new CottageLife(undefined, time);
const origin = { ...life.blue.position };
const seen = new Set();
function pass(ms, expected) {
  for (let elapsed = 0; elapsed < ms; elapsed += 40) {
    time += 40;
    life.tick(time, 40);
    if (expected) assert.deepEqual(life.blue.position, expected);
    for (const actor of [life.red, life.blue]) {
      const { x, y } = actor.position;
      assert.deepEqual(floor(x, y), actor.position);
    }
    seen.add(life.status);
  }
}
pass(4400, origin);
assert.ok(life.near);
pass(190000, origin);
assert.ok(seen.size >= 5);
assert.ok(seen.has("来贴贴"));
for (const kind of touches) {
  life.touch(kind, time);
  pass(4100, origin);
  assert.ok(life.near);
  assert.equal(life.status, kind);
}
for (const name of [
  "学习",
  "工作",
  "健身",
  "洗漱",
  "沐浴",
  "看书",
  "自定义",
  "吃饭",
]) {
  life.invite(name, time);
  pass(4100, origin);
}
pass(sceneMs, origin);
assert.equal(life.status, "开饭啦");
assert.ok(life.near);
for (const [x, y] of [
  [10, 10],
  [211, 30],
  [88, 40],
  [112, 85],
  [180, 120],
  [0, 126],
]) {
  const target = destination(x, y);
  life.move(target, time);
  pass(4400);
  assert.deepEqual(life.blue.position, target);
  pass(3000, target);
}
life.move(floor(200, 83), time);
pass(440);
const stopped = { ...life.blue.position };
life.pause();
life.move(floor(188, 93), time);
time += 86400000;
pass(4900, stopped);
assert.equal(life.blue.path.length, 0);
const resumed = new CottageLife(stopped, time);
assert.deepEqual(resumed.blue.position, stopped);
assert.deepEqual(resumed.red.position, solo(time).spot);
resumed.move(floor(50, 100), time);
resumed.tick(time + 30, 30, true);
assert.deepEqual(resumed.blue.position, { x: 50, y: 100 });
console.log(
  "Independent movement, interactions, meals, furniture, absence and reduced motion passed.",
);

for (const [hour, route] of [
  [7, ["洗漱", "吃饭"]],
  [10, ["工作", "学习", "看书"]],
  [19, ["健身", "沐浴"]],
  [22, ["洗漱", "沐浴"]],
]) {
  const start = new Date(2026, 3, 1, hour).getTime();
  const room = new CottageLife(origin, start);
  const stops = new Set();
  for (let dt = 0; dt <= 11000 + route.length * (sceneMs + 700); dt += 40) {
    room.tick(start + dt, 40);
    if (room.stop) {
      assert.equal(room.scene.name, room.stop);
      if (!stops.has(room.stop)) {
        assert.equal(room.scene.joined, false);
        room.scene.joined = true;
        room.move(floor(21, 90), start + dt);
      }
      stops.add(room.stop);
    }
    assert.deepEqual(room.blue.position, origin);
  }
  assert.deepEqual([...stops], route);
  assert.equal(room.trip, undefined);
  assert.ok(room.near);
}
console.log("Time-dependent routes and return to player passed.");
