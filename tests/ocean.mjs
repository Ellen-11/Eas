import assert from "node:assert/strict";
import { base, flags, migrateDefaultLook, paperClass, parseLook, styles, themes } from "../src/looks.ts";

const rose = themes.find((theme) => theme.name === "蔷薇手账");
assert.deepEqual(migrateDefaultLook(rose), base);
for (const theme of themes) assert.deepEqual(parseLook(theme), theme);
const ocean = themes.find((theme) => theme.name === "海豚晴空");
assert.equal(paperClass(ocean.wall), "paper dolphin");
assert.ok(flags(ocean).includes("dolphinSky"));
assert.equal(base.name, "秋千虚空");
assert.equal(paperClass(base.wall), "paper swingScene");
assert.ok(flags(base).includes("swing"));
assert.throws(() => parseLook({ ...base, sticker: "swingScene" }));
assert.equal(styles(base)["--headImg"], undefined);
assert.throws(() => parseLook({ ...base, sticker: "dolphin" }));
const personal = {
  accent: "#06427e",
  wall: "data:image/webp;base64,AAAA",
  headImg: "data:image/png;base64,BBBB",
  hisTransparent: 0,
  bonLeft: "doze",
  frame: "angel",
};
const migrated = migrateDefaultLook({ ...rose, ...personal });
assert.deepEqual(migrated, { ...base, ...personal });
assert.equal(paperClass(migrated.wall), "paper custom");
assert.ok(!flags(migrated).includes("dolphinSky"));
assert.equal(styles(migrated)["--wall"], 'url("' + personal.wall + '")');
assert.equal(migrateDefaultLook(themes.at(-1)), themes.at(-1));
console.log("Ocean preset, theme imports and custom look migration passed");
