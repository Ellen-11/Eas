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
