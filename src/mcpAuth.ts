import { RequestIssue } from "./requestLog";
import type { McpToolRules } from "./mcpTools";
type Field = { name: string; value: string };
export type McpAuth =
  | { type: "none" }
  | { type: "bearer"; token: string }
  | { type: "apiKey" | "headers"; fields: Field[] };

export type McpService = {
  id: string;
  name: string;
  url: string;
  auth?: McpAuth["type"];
  enabled?: boolean;
  toolRules?: McpToolRules;
};

export function emptyAuth(type: McpAuth["type"]): McpAuth {
  switch (type) {
    case "none":
      return { type };
    case "bearer":
      return { type, token: "" };
    case "apiKey":
    case "headers":
      return {
        type,
        fields: [{ name: type === "apiKey" ? "X-API-Key" : "", value: "" }],
      };
  }
}

// Only authentication fields are configurable. Transport and session headers
// belong to the browser or the MCP client.
const reserved =
  /^(?:accept|accept-.*|access-control-.*|connection|content-.*|cookie2?|date|dnt|expect|host|keep-alive|mcp-.*|origin|permissions-policy|proxy-.*|referer|sec-.*|set-cookie|te|trailer|transfer-encoding|upgrade|via|x-http-method(?:-override)?|x-method-override|__proto__|constructor)$/i;

export function authHeaders(auth: McpAuth): Record<string, string> {
  switch (auth.type) {
    case "none":
      return {};
    case "bearer": {
      const token = auth.token.trim();
      if (!token || /[^\x21-\x7e]/.test(token))
        throw new RequestIssue("请填写有效的访问令牌");
      return { Authorization: "Bearer " + token };
    }
    case "apiKey":
    case "headers": {
      const headers: Record<string, string> = {};
      for (const field of auth.fields) {
        const name = field.name.trim().toLowerCase();
        if (!/^[a-z0-9_-]+$/.test(name) || reserved.test(name))
          throw new RequestIssue("请填写可用于鉴权的请求头名称");
        if (Object.hasOwn(headers, name))
          throw new RequestIssue("请求头名称重复");
        const value = field.value.trim();
        if (!value || /[^\x20-\x7e]/.test(value))
          throw new RequestIssue(
            auth.type === "apiKey"
              ? "请填写有效的 API Key"
              : "请填写有效的请求头值",
          );
        headers[name] = value;
      }
      return headers;
    }
  }
}
