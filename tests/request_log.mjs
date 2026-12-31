import assert from "node:assert/strict";
import { requestLog, startRequest, updateEvent } from "../src/requestLog.ts";
import { newPool, lane, vault, route, listModels } from "../src/routing.ts";

const site = {
  id: "a",
  name: "private-site",
  protocol: "openai",
  models: ["private-model"],
  url: "https://example.invalid/private-path",
  requiresAuth: true,
  window: 0,
};
const cred = {
  keys: ["private-1", "private-2"],
  headers: { "X-Test": "private-header" },
};
const pool = newPool();
pool.enabled = true;
pool.sites = [site];
pool.chain = [lane(site.id, site.models[0])];
vault.set(site.id, cred);
let count = 0;
globalThis.fetch = async (_, init) => {
  if (init.method === "GET")
    return Response.json({ data: [{ id: site.models[0] }] });
  if (!count++) return new Response("private-response", { status: 401 });
  return Response.json({
    choices: [{ message: { content: "private-reply" } }],
  });
};
await listModels(site, cred, new AbortController().signal);
await route(
  pool,
  "chat",
  [{ role: "user", content: "private-query" }],
  () => {},
);
assert.deepEqual(
  requestLog.read().map((r) => [r.method, r.status, r.result]),
  [
    ["POST", 200, "成功"],
    ["POST", 401, "失败"],
    ["GET", 200, "成功"],
  ],
);
assert.ok(!JSON.stringify(requestLog.read()).includes("private"));
const pending = startRequest("联网搜索", "搜索网页", "POST");
const slow = startRequest("MCP", "initialize", "POST");
pending.fail(new DOMException("private-aborted", "AbortError"));
slow.fail(new DOMException("private-timeout", "TimeoutError"));
assert.equal(requestLog.read()[1].result, "已取消");
assert.equal(requestLog.read()[0].reason, "请求超时");
startRequest("MCP", "tools/list", "POST").fail(new TypeError("private-error"));
updateEvent("start:manifest");
updateEvent("end:0:dns");
assert.equal(requestLog.read()[0].reason, "域名解析失败");
updateEvent("start:apk");
updateEvent("end:503:http");
assert.equal(requestLog.read()[0].status, 503);
assert.equal(requestLog.read()[0].result, "失败");
assert.ok(!JSON.stringify(requestLog.read()).includes("private"));
for (let i = 0; i < 102; i++) startRequest("MCP", "initialize", "POST").ok();
assert.equal(requestLog.read().length, 100);
const cleared = startRequest("MCP", "tools/list", "POST");
requestLog.clear();
cleared.ok();
assert.equal(requestLog.read().length, 0);
console.log(
  "Log retries, privacy, capacity, cancellation, timeout and native update statuses passed",
);
