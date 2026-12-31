import type { Protocol } from "./routing";

export type McpTool = {
  name: string;
  description?: string;
  annotations?: { readOnlyHint?: boolean; destructiveHint?: boolean };
  inputSchema?: Record<string, unknown>;
};

export type McpToolRule = { enabled?: boolean; requireApproval?: boolean };
export type McpToolRules = Record<string, McpToolRule>;

export function ruleFor(
  rules: McpToolRules | undefined,
  name: string,
): McpToolRule {
  return rules && Object.hasOwn(rules, name) ? rules[name] : {};
}

export function needsApproval(tool: McpTool, rule?: McpToolRule) {
  if (typeof rule?.requireApproval === "boolean") return rule.requireApproval;
  const hints = tool.annotations;
  return hints?.readOnlyHint !== true || hints.destructiveHint === true;
}

export type McpBinding = {
  service: string;
  tool: McpTool;
  rule?: McpToolRule;
  active: () => boolean;
  execute: (args: object, signal: AbortSignal) => Promise<string>;
};

// A turn owns its allowlist. Provider retries must never repeat side effects.
export function mcpTurn(bindings: McpBinding[]) {
  const enabled = bindings.filter((binding) => binding.rule?.enabled !== false);
  if (!enabled.length) return;
  const allowed = new Map<string, McpBinding>();
  const definitions = enabled.map((binding, i) => {
    const { service, tool } = binding;
    const name = (
      "mcp_" +
      i +
      "_" +
      tool.name.replace(/[^a-zA-Z0-9_-]/g, "_")
    ).slice(0, 64);
    allowed.set(name, binding);
    return {
      name,
      description: (
        service +
        " · " +
        tool.name +
        " " +
        (tool.description || "")
      ).slice(0, 1024),
      parameters: tool.inputSchema ?? { type: "object", properties: {} },
    };
  });
  return { allowed, definitions, used: false };
}

export type McpTurn = NonNullable<ReturnType<typeof mcpTurn>>;

export function mcpSchemas(turn: McpTurn, protocol: Protocol, other: object[]) {
  const defs = turn.definitions.filter((d) =>
    turn.allowed.get(d.name)?.active(),
  );
  if (!defs.length) return other;
  if (protocol === "gemini") return [...other, { functionDeclarations: defs }];
  if (protocol === "anthropic")
    return [
      ...other,
      ...defs.map(({ name, description, parameters }) => ({
        name,
        description,
        input_schema: parameters,
      })),
    ];
  return [...other, ...defs.map((fn) => ({ type: "function", function: fn }))];
}

type Call = { name: string; id?: string; args: unknown };

async function run(turn: McpTurn, call: Call, signal: AbortSignal) {
  const binding = turn.allowed.get(call.name);
  if (!binding?.active()) return "工具未启用";
  let args = call.args;
  if (typeof args === "string") {
    try {
      args = JSON.parse(args);
    } catch {
      return "参数无效";
    }
  }
  if (!args || typeof args !== "object" || Array.isArray(args))
    return "参数无效";
  signal.throwIfAborted();
  if (needsApproval(binding.tool, binding.rule)) {
    const detail = JSON.stringify(args, null, 2);
    if (detail.length > 4000) return "参数过长，未执行";
    if (
      !confirm(
        "允许调用「" +
          binding.service +
          "」的 " +
          binding.tool.name +
          " 并把结果发给当前模型？\n\n" +
          detail,
      )
    )
      return "用户已拒绝，未执行";
  }
  if (!binding.active()) return "工具已关闭";
  try {
    const result = await binding.execute(args, signal);
    return binding.active() ? result.slice(0, 12000) : "工具已关闭";
  } catch {
    signal.throwIfAborted();
    return "工具未返回有效结果，请检查请求日志，不要重试";
  }
}

// One bounded batch followed by a text-only reply. Keep the provider's
// original assistant message (including Gemini thought signatures) intact.
export function planMcp(
  turn: McpTurn,
  protocol: Protocol,
  body: any,
  json: any,
  signal: AbortSignal,
) {
  if (turn.used) return;
  const gemini = protocol === "gemini";
  const anthropic = protocol === "anthropic";
  const message = gemini
    ? json.candidates?.[0]?.content
    : anthropic
      ? { role: "assistant", content: json.content }
      : json.choices?.[0]?.message;
  const calls: Call[] = gemini
    ? message?.parts?.flatMap((p: any) =>
        p.functionCall ? [p.functionCall] : [],
      )
    : anthropic
      ? message.content
          ?.filter((p: any) => p.type === "tool_use")
          .map((p: any) => ({ id: p.id, name: p.name, args: p.input }))
      : message?.tool_calls?.map((p: any) => ({
          id: p.id,
          name: p.function?.name,
          args: p.function?.arguments,
        }));
  if (!calls?.some((c) => turn.allowed.has(c.name))) return;
  return async () => {
    turn.used = true;
    const outputs = [];
    for (const call of calls) {
      const text: string =
        outputs.length < 4 ? await run(turn, call, signal) : "超出本轮调用上限";
      outputs.push(
        gemini
          ? {
              functionResponse: {
                name: call.name,
                id: call.id,
                response: { result: text },
              },
            }
          : anthropic
            ? { type: "tool_result", tool_use_id: call.id, content: text }
            : { role: "tool", tool_call_id: call.id, content: text },
      );
    }
    const { tools, ...next } = body;
    if (gemini)
      next.contents = [
        ...body.contents,
        message,
        { role: "user", parts: outputs },
      ];
    else {
      if (anthropic) {
        next.tools = tools;
        next.tool_choice = { type: "none" };
      }
      next.messages = [
        ...body.messages,
        message,
        ...(anthropic ? [{ role: "user", content: outputs }] : outputs),
      ];
    }
    return next;
  };
}
