import assert from "node:assert/strict";
import { base, flags, migrateDefaultLook, paperClass, parseLook, styles, themes } from "../src/looks.ts";

const rose = themes.find((theme) => theme.name === "蔷薇手账");
assert.deepEqual(migrateDefaultLook(rose), base);
for (const theme of themes) assert.deepEqual(parseLook(theme), theme);
const oldLook = { ...base };
delete oldLook.scoreBackground;
delete oldLook.scoreText;
assert.deepEqual(parseLook(oldLook), base);
const score = { ...base, scoreBackground: "#ffe7ed", scoreText: "#94465f" };
assert.deepEqual(parseLook(score), score);
assert.equal(styles(score)["--scoreBackground"], score.scoreBackground);
assert.equal(styles(score)["--scoreText"], score.scoreText);
assert.equal(styles(base)["--scoreBackground"], undefined);
assert.throws(() => parseLook({ ...base, scoreBackground: "url(example)" }));
assert.throws(() => parseLook({ ...base, scoreText: "#zz0000" }));
assert.equal(paperClass(base.wall), "paper dolphin");
assert.ok(flags(base).includes("dolphinSky"));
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
