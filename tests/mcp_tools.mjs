import assert from "node:assert/strict";
import { lane, newPool, route } from "../src/routing.ts";
import { mcpTurn, needsApproval, ruleFor } from "../src/mcpTools.ts";

assert.equal(mcpTurn([{ rule: { enabled: false } }]), undefined);
assert.deepEqual(ruleFor({}, "constructor"), {});
for (const annotations of [
  undefined,
  { readOnlyHint: false },
  { destructiveHint: true },
]) {
  const tool = { name: "action", annotations };
  assert.equal(needsApproval(tool), true);
  assert.equal(needsApproval(tool, { requireApproval: false }), false);
}
assert.equal(
  needsApproval(
    { name: "read", annotations: { readOnlyHint: true } },
    { requireApproval: true },
  ),
  true,
);

for (const protocol of ["openai", "anthropic", "gemini"]) {
  const pool = newPool();
  pool.enabled = true;
  pool.sites = [
    {
      id: "s",
      name: "site",
      url: "https://mock.invalid",
      protocol,
      models: ["m"],
      requiresAuth: false,
      window: 0,
    },
  ];
  pool.chain = [lane("s", "m")];
  for (const mode of [
    "read",
    "deny",
    "approve",
    "disabled",
    "badHint",
    "fail",
  ]) {
    let active = true,
      sent = 0,
      prompts = 0,
      runs = 0,
      reports = 0;
    const mcp = mcpTurn([
      {
        service: "日历",
        tool: {
          name: "event",
          annotations:
            mode === "deny"
              ? undefined
              : {
                  readOnlyHint: mode !== "approve",
                  destructiveHint: mode === "badHint",
                },
        },
        active: () => active,
        async execute(args) {
          runs++;
          assert.deepEqual(args, { key: "test" });
          return "fixture result";
        },
      },
    ]);
    globalThis.confirm = (detail) => {
      prompts++;
      assert.match(detail, /日历.*event/s);
      assert.match(detail, /key.*test/s);
      return mode === "approve";
    };
    const gemini = protocol === "gemini",
      claude = protocol === "anthropic";
    globalThis.fetch = async (_, options) => {
      const body = JSON.parse(options.body);
      sent++;
      if (sent === 1) {
        const defs = gemini
          ? body.tools.flatMap((t) => t.functionDeclarations)
          : body.tools.map((t) => t.function ?? t);
        assert.ok(defs.some((t) => t.name === "couple_post"));
        const name = defs.find((t) => t.name.startsWith("mcp_")).name;
        const args = { key: "test" };
        if (mode === "disabled") active = false;
        return Response.json(
          gemini
            ? {
                candidates: [
                  {
                    content: {
                      role: "model",
                      parts: [
                        {
                          functionCall: { name, args },
                          thoughtSignature: "sig",
                        },
                      ],
                    },
                  },
                ],
              }
            : claude
              ? {
                  content: [
                    { type: "tool_use", id: "call", name, input: args },
                  ],
                }
              : {
                  choices: [
                    {
                      message: {
                        role: "assistant",
                        tool_calls: [
                          {
                            id: "call",
                            type: "function",
                            function: { name, arguments: JSON.stringify(args) },
                          },
                        ],
                      },
                    },
                  ],
                },
        );
      }
      if (mode === "fail") return new Response("", { status: 400 });
      if (gemini)
        assert.equal(body.contents.at(-2).parts[0].thoughtSignature, "sig");
      const result = gemini
        ? body.contents.at(-1).parts[0].functionResponse.response.result
        : claude
          ? body.messages.at(-1).content[0].content
          : body.messages.at(-1).content;
      assert.equal(
        result,
        mode === "disabled"
          ? "工具未启用"
          : ["deny", "badHint"].includes(mode)
            ? "用户已拒绝，未执行"
            : "fixture result",
      );
      const text = JSON.stringify({ lines: ["完成"] });
      return Response.json(
        gemini
          ? { candidates: [{ content: { parts: [{ text }] } }] }
          : claude
            ? { content: [{ type: "text", text }] }
            : { choices: [{ message: { content: text } }] },
      );
    };
    const reply = route(
      pool,
      "chat",
      [
        { role: "system", content: "system", coupleTools: true, mcp },
        { role: "user", content: "test" },
      ],
      () => {},
      undefined,
      () => reports++,
    );
    if (mode === "fail") await assert.rejects(reply, /MCP/);
    else assert.match((await reply).text, /完成/);
    assert.equal(
      prompts,
      ["deny", "approve", "badHint"].includes(mode) ? 1 : 0,
    );
    assert.equal(runs, ["read", "approve", "fail"].includes(mode) ? 1 : 0);
    assert.equal(sent, 2);
    assert.equal(reports, 2);
  }
  console.log(
    protocol,
    "MCP auto-read, approval, denial, conflicting hints, disable and no retry passed",
  );
}
