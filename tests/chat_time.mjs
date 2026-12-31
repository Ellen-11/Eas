import assert from "node:assert/strict";
import { mock } from "node:test";
import { localTimeSuffix } from "../src/chatTime.ts";
import { lane, newPool, route, probe } from "../src/routing.ts";
import { mcpTurn } from "../src/mcpTools.ts";

const instant = new Date("2026-12-31T14:04:46Z");
for (const [zone, value] of [
  ["Asia/Shanghai", "2026年12月31日 星期四 22:04:46 UTC+8"],
  ["Asia/Kathmandu", "2026年12月31日 星期四 19:49:46 UTC+5:45"],
  ["America/St_Johns", "2026年12月31日 星期四 10:34:46 UTC-3:30"],
  ["Pacific/Auckland", "2027年1月1日 星期五 03:04:46 UTC+13"],
]) {
  process.env.TZ = zone;
  assert.equal(localTimeSuffix(instant), "\n\n[当前时间：" + value + "]");
}
process.env.TZ = "Asia/Shanghai";
mock.timers.enable({ apis: ["Date"], now: instant.getTime() });
const pool = newPool();
pool.enabled = true;
const site = {
  id: "s",
  name: "mock",
  url: "https://mock.invalid/v1",
  models: ["m"],
  protocol: "openai",
  window: 4096,
  requiresAuth: false,
};
pool.sites = [site];
pool.chain = [lane("s", "m")];
pool.chain[0].roles = ["chat", "care", "voice", "vision", "summary"];
const sent = [];
let useTool = false;
globalThis.fetch = async (_, options) => {
  const body = JSON.parse(options.body);
  sent.push(body);
  if (useTool && body.tools) {
    const fn = { name: body.tools[0].function.name, arguments: "{}" };
    return Response.json({
      choices: [
        {
          message: {
            role: "assistant",
            tool_calls: [{ id: "1", type: "function", function: fn }],
          },
        },
      ],
    });
  }
  return Response.json({
    choices: [{ message: { content: "收到" } }],
    content: [{ type: "text", text: "收到" }],
    candidates: [{ content: { parts: [{ text: "收到" }] } }],
  });
};
const rows = [
  { role: "system", content: "setup", cachePrefix: true },
  { role: "user", content: "过去" },
  { role: "assistant", content: "回复" },
  { role: "user", content: "今天", dynamic: "上下文" },
];
const suffix = "\n\n[当前时间：2026年12月31日 星期四 22:04:46 UTC+8]";
for (const protocol of ["openai", "anthropic", "gemini"]) {
  site.protocol = protocol;
  for (const task of ["chat", "voice", "vision", "care", "summary"]) {
    const input = structuredClone(rows);
    if (task === "vision") input.at(-1).image = "data:image/png;base64,YWJj";
    if (task === "voice" && protocol !== "anthropic")
      input.at(-1).audio = "YWJj";
    const before = structuredClone(input);
    await route(pool, task, input, () => {});
    assert.deepEqual(input, before);
    const wire = sent.at(-1);
    const msg = (wire.messages ?? wire.contents).at(-1);
    const content = msg.content ?? msg.parts;
    const text =
      typeof content === "string"
        ? content
        : content.filter((p) => p.text).at(-1).text;
    assert.ok(text.endsWith("今天" + (task === "summary" ? "" : suffix)));
    assert.equal(
      JSON.stringify(wire).split("[当前时间：").length - 1,
      task === "summary" ? 0 : 1,
    );
    await route(pool, task, input, () => {}, undefined, undefined, () => false);
    assert.ok(!JSON.stringify(sent.at(-1)).includes("[当前时间："));
    assert.deepEqual(input, before);
  }
}
site.protocol = "openai";
await probe(site, { keys: [], headers: {} }, "m", new AbortController().signal);
assert.equal(sent.at(-1).messages.at(-1).content, "请只回复 OK");
useTool = true;
rows[0].mcp = mcpTurn([
  {
    service: "fixture",
    tool: { name: "lookup", annotations: { readOnlyHint: true } },
    active: () => true,
    execute: async () => {
      mock.timers.tick(10000);
      return "result";
    },
  },
]);
await route(pool, "chat", rows, () => {});
assert.ok(sent.at(-2).messages.at(-1).content.endsWith(suffix));
assert.equal(
  sent.at(-1).messages.at(-3).content,
  "上下文今天" + suffix.replace("04:46", "04:56"),
);
assert.equal(sent.at(-1).messages.at(-1).content, "result");
// Disabling while a tool executes must also remove the earlier stamp
// from the second request's copy of the original user turn.
let enabled = true;
rows[0].mcp = mcpTurn([
  {
    service: "fixture",
    tool: { name: "lookup", annotations: { readOnlyHint: true } },
    active: () => true,
    execute: async () => {
      enabled = false;
      return "result";
    },
  },
]);
await route(pool, "chat", rows, () => {}, undefined, undefined, () => enabled);
assert.match(sent.at(-2).messages.at(-1).content, /当前时间：/);
assert.equal(sent.at(-1).messages.at(-3).content, "上下文今天");
assert.equal(sent.at(-1).messages.at(-1).content, "result");
mock.timers.reset();
console.log(
  "Device timezone, rollover, all chat protocols, proactive chat, attachments, MCP refresh and isolation passed",
);
