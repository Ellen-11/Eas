import assert from "node:assert/strict";
import {
  applyCoupleTool,
  coupleSnapshot,
  readCoupleTool,
} from "../src/coupleTools.ts";
import { route, newPool, lane, parseReply } from "../src/routing.ts";

const actions = { text: "要不要一起看海？" };
for (const protocol of ["openai", "anthropic", "gemini"]) {
  const pool = newPool();
  pool.enabled = true;
  pool.sites = [
    {
      id: "s",
      name: "test",
      url: "https://mock.test/v1",
      protocol,
      models: ["a"],
      requiresAuth: false,
      window: 0,
    },
  ];
  pool.chain = [lane("s", "a")];
  let fallback = false;
  let requests = 0;
  globalThis.fetch = async (_, options) => {
    const body = JSON.parse(options.body);
    requests++;
    if (fallback && body.tools)
      return new Response("unsupported tools", { status: 400 });
    if (fallback)
      return Response.json({
        choices: [
          {
            message: {
              content: JSON.stringify({
                lines: ["来了"],
                coupleTool: { name: "couple_post", ...actions },
              }),
            },
          },
        ],
      });
    const definitions = body.tools[0]?.functionDeclarations ?? body.tools;
    assert.deepEqual(
      definitions.map((t) => (t.function || t).name),
      ["couple_post", "couple_comment", "couple_reply"],
    );
    if (protocol === "gemini")
      return Response.json({
        candidates: [
          {
            content: {
              parts: [{ functionCall: { name: "couple_post", args: actions } }],
            },
          },
        ],
      });
    if (protocol === "anthropic")
      return Response.json({
        content: [{ type: "tool_use", name: "couple_post", input: actions }],
      });
    return Response.json({
      choices: [
        {
          message: {
            content: null,
            tool_calls: [
              {
                function: {
                  name: "couple_post",
                  arguments: JSON.stringify(actions),
                },
              },
            ],
          },
        },
      ],
    });
  };
  const ask = async () =>
    parseReply(
      (await route(
        pool,
        "chat",
        [
          { role: "system", content: "s", coupleTools: true },
          { role: "user", content: "hi" },
        ],
        () => {},
      )).text,
      true,
    );
  const received = await ask();
  assert.deepEqual(received.lines, []);
  assert.equal(received.coupleTool.text, actions.text);
  if (protocol === "openai") {
    fallback = true;
    const retry = await ask();
    assert.deepEqual(retry.lines, ["来了"]);
    assert.equal(retry.coupleTool.name, "couple_post");
    assert.equal(requests, 3);
  }
}

assert.equal(readCoupleTool({ name: "delete_post", text: "x" }), undefined);
assert.equal(
  readCoupleTool({ name: "couple_reply", postId: "1", text: "x" }),
  undefined,
);
assert.equal(readCoupleTool({ name: "couple_post", text: " " }), undefined);
const posts = [
  {
    t: 1,
    text: "message",
    author: -1,
    img: "never send",
    comments: [{ author: -1, t: 2, text: "user comment" }],
  },
];
const snapshot = coupleSnapshot(posts);
assert.ok(!JSON.stringify(snapshot).includes("never send"));
const reply = {
  name: "couple_reply",
  postId: "1",
  commentId: "2",
  text: "好",
  author: -1,
};
assert.ok(!applyCoupleTool(posts, [], reply));
assert.ok(applyCoupleTool(posts, snapshot, reply));
assert.equal(posts[0].comments[1].author, 0);
assert.equal(posts[0].comments[1].replyTo, 2);
assert.ok(!applyCoupleTool(posts, snapshot, reply));
posts[0].comments = [];
assert.ok(!applyCoupleTool(posts, snapshot, reply));
assert.ok(!applyCoupleTool([], snapshot, { ...reply, name: "couple_comment" }));
console.log(
  "Three tool protocols, tool-only turns, fallback, author, duplicate and stale target checks passed",
);
