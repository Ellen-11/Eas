import assert from "node:assert/strict";
import { contextFor, emptyMind, observe } from "../src/mind.ts";
import { newLore, readLoreFile } from "../src/loreImport.ts";

const d = {
  people: [{ name: "林", bio: "", messages: [], notes: [], anniversary: "" }],
  me: { name: "我" },
  persona: "",
  mind: emptyMind(),
};
const file = new File([JSON.stringify({ entries: [
  { comment: "岛屿", key: ["小海岛", "blue ocean"], content: "蓝桥" },
  { name: "四季", key: ["晴天"], constant: true, content: "温暖" },
  { name: "过去", keys: ["岛"], enabled: false, content: "已停用" },
  { key: [], disable: true, content: "隐藏" },
  { key: ["缺正文"] },
] })], "island.JSON");
const { items, skipped } = await readLoreFile(file);
assert.equal(skipped, 1);
d.mind.lore = items;
const lore = (query) => contextFor(d, query).data.世界书;
assert.deepEqual(lore("blue"), [["四季", "温暖"]]);
assert.deepEqual(lore("小海岛"), [["岛屿", "蓝桥"], ["四季", "温暖"]]);
assert.deepEqual(lore("blue ocean"), lore("小海岛"));
observe(d, { t: Date.now(), text: "设定：岛屿=改写", me: true });
assert.equal(items[0].text, "蓝桥");
items[0].enabled = false;
assert.deepEqual(newLore(items, (await readLoreFile(file)).items), []);
assert.deepEqual(lore("小海岛"), [["四季", "温暖"]]);
const plain = await readLoreFile(new File(["天蓝色"], "天空.txt"));
const array = await readLoreFile(new File(['[{"title":"天空","text":"天蓝色"}]'], "云.json"));
assert.deepEqual(newLore([], [...plain.items, ...array.items]), plain.items);
await assert.rejects(readLoreFile(new File([" "], "空.txt")), /为空/);
await assert.rejects(readLoreFile(new File(["{}"], "无.json")), /正文/);
console.log("Imported active, triggered, disabled, multiword and duplicate entries passed");
