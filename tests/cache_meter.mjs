import assert from "node:assert/strict";
import {
  normalizeUsage,
  sumUsage,
  recordUsage,
  newMeter,
  meterKey,
  savings,
} from "../src/cacheMeter.ts";
import { newPool, route, lane } from "../src/routing.ts";

const openai = (usage) => normalizeUsage({ usage }, "openai");
const a = openai({
  prompt_tokens: 1000,
  prompt_tokens_details: { cached_tokens: 800 },
  completion_tokens: 100,
});
assert.equal(a.input, 1000);
assert.equal(a.ordinary, 200);
assert.equal(a.read, 800);
assert.equal(openai({ prompt_tokens: 1000 }).read, undefined);
assert.equal(
  openai({ prompt_tokens: 8, prompt_tokens_details: { cached_tokens: 10 } })
    .read,
  undefined,
);
assert.equal(
  openai({ prompt_tokens: 8, prompt_tokens_details: { cached_tokens: -3 } })
    .read,
  undefined,
);
const deep = openai({
  prompt_cache_hit_tokens: 0,
  prompt_cache_miss_tokens: 250,
});
assert.equal(deep.input, 250);
assert.equal(deep.read, 0);
const native = normalizeUsage(
  {
    usage: {
      input_tokens: 12,
      output_tokens: 20,
      cache_read_input_tokens: 890,
      cache_creation_input_tokens: 98,
      cache_creation: {
        ephemeral_5m_input_tokens: 28,
        ephemeral_1h_input_tokens: 70,
      },
    },
  },
  "anthropic",
);
assert.deepEqual(native, {
  input: 1000,
  ordinary: 12,
  output: 20,
  read: 890,
  write: 98,
  five: 28,
  hour: 70,
});
const gem = normalizeUsage(
  {
    usageMetadata: {
      promptTokenCount: 3000,
      cachedContentTokenCount: 1000,
      candidatesTokenCount: 14,
    },
  },
  "gemini",
);
assert.equal(gem.ordinary, 2000);
assert.equal(gem.output, 14);
const t = { site: "a", name: "s", model: "m" };
const meter = newMeter();
const add = (v, n = 0) => {
  const d = "2026-01-" + String(10 + n);
  recordUsage(meter, d, t, "chat", v, Date.parse(d));
};
add(a);
add(deep);
add(openai({ prompt_tokens: 9999 }));
let total = sumUsage(meter.days);
assert.equal(total.calls, 3);
assert.equal(total.measured, 2);
assert.equal(total.tokens.input, 11249);
assert.equal(total.pricedRead / total.denominator, 0.64);
assert.equal(savings(meter.days, {}), undefined);
const price = { [meterKey(t)]: { input: 10, read: 1, write: 12, hour: 20 } };
assert.equal(savings(meter.days, price), 0.0072);
add(native, 1);
assert.equal(
  savings(meter.days, price),
  (800 * 9 + 890 * 9 - 28 * 2 - 70 * 10) / 1e6,
);
for (let i = 0; i < 102; i++) add(a, 7);
assert.equal(meter.days.length, 2);
assert.equal(meter.recent.length, 100);
assert.equal(sumUsage(meter.days).calls, 103);
const pool = newPool();
pool.enabled = true;
pool.sites = [
  {
    id: "a",
    protocol: "anthropic",
    name: "site",
    url: "https://test.example/v1",
    models: ["m"],
    window: 0,
  },
];
pool.chain = [lane("a", "m")];
const rows = [
  { role: "system", content: "stable", cachePrefix: true },
  { role: "user", content: "old" },
  { role: "assistant", content: "previous" },
  { role: "user", content: "last" },
];
let reports = 0;
for (const mode of [undefined, "1h", "off", "openai"]) {
  pool.cacheTTL = mode;
  if (mode === "openai") pool.sites[0].protocol = "openai";
  let sent;
  globalThis.fetch = async (url, options) => {
    sent = JSON.parse(options.body);
    return Response.json({
      content: [{ type: "text", text: "ok" }],
      choices: [{ message: { content: "ok" } }],
      usage: { input_tokens: 22 },
    });
  };
  assert.equal(
    (await route(
      pool,
      "chat",
      rows,
      () => {},
      undefined,
      (site, model, json) => {
        assert.equal(site.id, "a");
        assert.equal(model, "m");
        assert.equal(json.usage.input_tokens, 22);
        reports++;
      },
    )).text,
    "ok",
  );
  if (mode === "off" || mode === "openai")
    assert.ok(!JSON.stringify(sent).includes("cache_control"));
  else {
    assert.equal(sent.system[0].cache_control.type, "ephemeral");
    assert.equal(sent.system[0].cache_control.ttl, mode);
    assert.deepEqual(sent.messages.at(-2).content[0].cache_control, {
      type: "ephemeral",
    });
    assert.equal(sent.messages.at(-1).content, "last");
  }
}
assert.equal(reports, 4);
console.log(
  "Cache meter: four protocols, coverage, pricing, retention and native breakpoints passed.",
);
