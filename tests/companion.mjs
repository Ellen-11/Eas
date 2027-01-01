import assert from "node:assert/strict";
import {
  parseCompanionReply,
  parseReply,
  lane,
  newPool,
  route,
} from "../src/routing.ts";
import {
  normalizePreferences,
  companionDefaults,
  playableLyrics,
  lyricIndex,
  lyricVersion,
} from "../src/companion.ts";

assert.deepEqual(
  normalizePreferences({
    limit: 500,
    frequency: "invalid",
    active: "on",
    seconds: 0,
  }),
  companionDefaults,
);
const lyrics = ["intro", "first", "last", "outside"].map((text, i) => ({
  at: i * 10,
  text,
}));
const trial = playableLyrics({ lyrics, trial: { start: 10, end: 30 } });
assert.deepEqual(trial, lyrics.slice(1, 3));
assert.equal(lyricIndex(trial, 9), -1);
assert.equal(lyricIndex(trial, 10), 0);
assert.equal(lyricIndex(trial, 29), 1);
assert.notEqual(lyricVersion(trial), lyricVersion(lyrics));
assert.notEqual(
  lyricVersion(trial),
  lyricVersion([{ at: 10, text: "edited" }, trial[1]]),
);
assert.throws(() => parseCompanionReply('{"say":123}'));
assert.throws(() => parseCompanionReply('{"lines":["hello"]}'));
assert.throws(() => parseReply("{}"));
const pool = newPool();
pool.enabled = true;
pool.sites = [
  {
    id: "t",
    name: "test",
    models: ["chat"],
    url: "https://model.invalid/v1",
    protocol: "openai",
    requiresAuth: false,
    window: 0,
  },
];
pool.chain = [lane("t", "chat")];
for (const reply of [{}, { note: "海风" }, { say: "吹吹风吧" }]) {
  globalThis.fetch = async () =>
    Response.json({
      choices: [{ message: { content: JSON.stringify(reply) } }],
    });
  const result = await route(
    pool,
    "care",
    [
      { role: "system", content: "listen", companion: true },
      { role: "user", content: "song" },
    ],
    () => {},
  );
  assert.deepEqual(parseCompanionReply(result.text), reply);
}
console.log(
  "PASS: trial bounds, lyric cache, silence, note-only and message-only model responses",
);
