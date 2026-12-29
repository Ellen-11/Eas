import assert from "node:assert/strict";
import {
  baseUrl,
  newPool,
  lane,
  route,
  vault,
  chainFor,
  parseHeaders,
  migratePool,
  probe,
  listModels,
  rollover,
  cancelRoutes,
} from "../src/routing.ts";
assert.throws(() => baseUrl("http://insecure.example"));
assert.throws(() => baseUrl("https://example.com/v1?token=12"));
assert.throws(() => parseHeaders('{"Authorization":"invalid"}'));
assert.equal(
  baseUrl("https://main.example/v1/chat/completions/"),
  "https://main.example/v1",
);
assert.equal(migratePool("https://mock.test/v1", "A", true).sites.length, 0);
assert.equal(
  migratePool("https://mock.test/v1", "A", false).chain[0].model,
  "A",
);
const pool = newPool();
pool.enabled = true;
const site = (id, protocol = "openai") => ({
  id,
  name: id,
  protocol,
  url: "https://" + id + ".example/v1",
  window: 0,
  models: [id],
  requiresAuth: true,
});
pool.sites = [site("a"), site("b", "anthropic"), site("c", "gemini")];
pool.chain = pool.sites.map((x) => lane(x.id, x.id));
const [a, b, c] = pool.chain;
c.roles = ["diary", "vision"];
a.limit = 2;
for (const s of pool.sites)
  vault.set(s.id, {
    keys: s.id === "a" ? ["k1", "k2"] : ["k3"],
    headers: { "X-App": "ESE" },
  });
let seen = [],
  handler;
globalThis.fetch = async (url, options) => {
  const body = options.body ? JSON.parse(options.body) : null;
  seen.push([url, options.headers.get("Authorization"), body]);
  assert.equal(options.headers.get("X-App"), "ESE");
  return handler(url, options.headers, body, options.signal);
};
const ask = (role = "chat", image) =>
  route(
    pool,
    role,
    [
      { role: "system", content: "s" },
      { role: "user", content: "u", image },
    ],
    () => {},
  );
const answer = (s) => Response.json({ choices: [{ message: { content: s } }] });
handler = (_, h) =>
  h.get("authorization") === "Bearer k1"
    ? new Response("", { status: 401 })
    : answer("good");
assert.equal(await ask(), "good");
assert.deepEqual(
  seen.map((r) => r[1]),
  ["Bearer k1", "Bearer k2"],
);
assert.equal(pool.usage[a.id].attempts, 1);
handler = (url, h, body) => {
  if (url.includes("a.example")) return new Response("", { status: 503 });
  assert.equal(h.get("x-api-key"), "k3");
  assert.equal(body.system, "s");
  assert.equal(body.messages[0].content, "u");
  return Response.json({ content: [{ text: "备用" }] });
};
assert.equal(await ask(), "备用");
assert.ok(pool.usage[a.id].until > Date.now());
assert.equal(await ask("care"), "备用");
assert.equal(seen.length, 5);
assert.deepEqual(chainFor(pool, "diary"), [c]);
c.enabled = false;
await assert.rejects(ask("diary"), /没有启用/);
c.enabled = true;
handler = (url, h, body) => {
  assert.ok(url.endsWith("/models/c:generateContent"));
  assert.equal(h.get("x-goog-api-key"), "k3");
  assert.equal(body.contents[0].parts[1].inlineData.data, "YWJj");
  return Response.json({
    candidates: [{ content: { parts: [{ text: "图片" }] } }],
  });
};
assert.equal(await ask("vision", "data:image/png;base64,YWJj"), "图片");
handler = () =>
  Response.json({
    models: [{ name: "models/gemini" }, { name: "models/gemini" }],
  });
assert.deepEqual(
  await listModels(pool.sites[2], vault.get("c"), new AbortController().signal),
  ["gemini"],
);
handler = () => answer("ok");
await probe(pool.sites[0], vault.get("a"), "a", new AbortController().signal);
pool.day = "2025-01-01";
rollover(pool);
assert.deepEqual(pool.usage, {});
seen = [];
await ask();
await ask();
assert.deepEqual(
  seen.map((x) => x[1]),
  ["Bearer k2", "Bearer k1"],
);
vault.clear();
await assert.rejects(ask(), /重新填写/);
assert.equal(seen.length, 2);
vault.set("b", { keys: ["secret"], headers: {} });
handler = () => new Response("", { status: 429 });
b.roles = ["chat", "care"];
const before = seen.length;
globalThis.fetch = async (url, opt) =>
  new Promise((_, reject) =>
    opt.signal.addEventListener("abort", () => reject(opt.signal.reason)),
  );
const job = ask();
cancelRoutes();
await assert.rejects(job, { name: "AbortError" });
assert.equal(pool.usage[b.id].last, "已取消");
assert.ok(!JSON.stringify(pool).includes("secret"));
console.log(
  "Protocol adapters, key rotation, quota, cooldown, privacy, fallback and cancellation passed",
);

{
  const { parseReply } = await import("../src/routing.ts");
  assert.deepEqual(
    parseReply('```JSON\n{"lines":[" hi ",null, 2,"  ","ok"]}\n```').lines,
    ["hi", "ok"],
  );
  assert.throws(() => parseReply('{"memory":"private"}'), /缺少/);
  assert.throws(() => parseReply('{"lines":["OK"],"memory":'), /不完整/);
  assert.throws(() => parseReply('{"lines":["  "]}'), /有效/);
  assert.throws(() => baseUrl("https://provider.example/v1?"));
  const pool = newPool();
  pool.enabled = true;
  pool.sites = [site("test1"), site("test2")].map((x) => ({
    ...x,
    requiresAuth: false,
  }));
  pool.chain = pool.sites.map((s) => lane(s.id, s.id));
  const [first, backup] = pool.chain;
  const send = (persist = () => {}, image) =>
    route(pool, "chat", [{ role: "user", content: "你好", image }], persist);
  let calls = 0;
  globalThis.fetch = async (url) => {
    calls++;
    return answer(url.includes("test1") ? '{"memory":"不要显示"}' : "正常消息");
  };
  await assert.rejects(
    send(async () => false),
    /未保存/,
  );
  assert.equal(pool.usage[first.id].attempts, 0);
  await assert.rejects(send(undefined, "data:image/png;base64,YWJj"), /识图/);
  assert.equal(calls, 0);
  pool.sites[0].window = 512;
  pool.tokens = 512;
  assert.equal(await send(), "正常消息");
  assert.equal(calls, 1);
  assert.equal(pool.usage[first.id].until, 0);
  assert.equal(pool.usage[first.id].attempts, 0);
  pool.tokens = 0;
  assert.equal(await send(), "正常消息");
  assert.equal(calls, 3);
  assert.equal(pool.usage[first.id].failed, 1);
  assert.equal(pool.usage[backup.id].success, 2);
  assert.ok(!JSON.stringify(pool).includes("不要显示"));
  console.log(
    "Malformed replies, image isolation, storage gate and local context limits passed",
  );
}

{
  const { parseMemory, parseReply } = await import("../src/routing.ts");
  assert.equal(parseMemory("null"), null);
  assert.throws(() => parseMemory('[{"quote":"x"}]'));
  assert.throws(() => parseMemory('{"quote":"x","layer":"bad"}'));
  assert.throws(() => parseReply('以下是回复 {"lines":[],"memory":"私密"}'));
  const pool = newPool();
  pool.enabled = true;
  pool.sites = [site("shared")];
  pool.chain = [lane("shared", "shared")];
  vault.set("shared", { keys: ["first", "second"], headers: {} });
  const headers = [];
  globalThis.fetch = async (_, options) => {
    headers.push(options.headers.get("Authorization"));
    return answer("ok");
  };
  const send = () =>
    route(pool, "chat", [{ role: "user", content: "hi" }], async () => true);
  await Promise.all([send(), send()]);
  assert.deepEqual(headers, ["Bearer first", "Bearer second"]);
  pool.chain[0].limit = 3;
  const out = await Promise.allSettled([send(), send()]);
  assert.equal(out.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal(headers.length, 3);
  console.log(
    "Concurrent key rotation, quota and extraction format checks passed",
  );
}

{
  const { parseReply } = await import("../src/routing.ts");
  const lines = ["一", "二", "三", "四", "五"];
  assert.deepEqual(parseReply("一\r\n 二\r三\n\n四\u2028五 ").lines, lines);
  const parsed = parseReply(JSON.stringify({
    lines: ["一\n\n二", " \r\n", " 三", "四\n五 "], sticker: "hug", memory: "原话",
  }));
  assert.deepEqual(parsed.lines, lines);
  assert.equal(parsed.sticker, "hug");
  assert.equal(parsed.memory, "原话");
}

{
  const { parseReply } = await import("../src/routing.ts");
  const note = { mood: "平静", aside: "想一起散步。", intent: "邀请", memoryQuote: "公园" };
  const raw = JSON.stringify({
    lines: ["第一条\n第二条"],
    roleNote: { ...note, secret: "ignored" },
    reasoning_content: "not for display",
  });
  const parsed = parseReply("<think>ignore\nthis</think>" + raw);
  assert.deepEqual(parsed.roleNote, note);
  assert.deepEqual(parsed.lines, ["第一条", "第二条"]);
  assert.equal(parseReply('{"lines":["hi"],"roleNote":{}}').roleNote, undefined);
  assert.equal(parseReply(JSON.stringify({lines:["hi"], roleNote:{...note, mood:"x".repeat(31)}})).roleNote, undefined);
  assert.deepEqual(parseReply("<think>ignore</think>正文").lines, ["正文"]);
  assert.throws(() => parseReply("<think>incomplete"));
  assert.throws(() => parseReply('{"roleNote":{}}'));
}
