import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import {
  needsApproval,
  ruleFor,
  type McpTool,
  type McpToolRule,
  type McpToolRules,
} from "./mcpTools";

function ToolDetails({ tool }: { tool: McpTool }) {
  const schema = tool.inputSchema;
  const props = schema?.properties;
  const fields =
    props && typeof props === "object" ? Object.entries(props) : [];
  const required = Array.isArray(schema?.required) ? schema.required : [];
  if (!fields.length && !tool.description) return null;
  return (
    <div className="mcpDetails">
      {typeof tool.description === "string" && tool.description && (
        <p>{tool.description}</p>
      )}
      {fields.length > 0 && (
        <dl>
          {fields.map(([name, field]) => (
            <div key={name}>
              <dt>
                {name}
                {required.includes(name) && <small>必填</small>}
              </dt>
              <dd>
                {typeof field?.description === "string"
                  ? field.description
                  : typeof field?.type === "string"
                    ? field.type
                    : ""}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

function ToolRow({
  tool,
  rule,
  update,
}: {
  tool: McpTool;
  rule: McpToolRule;
  update: (patch: McpToolRule) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const approval = needsApproval(tool, rule);
  const enabled = rule.enabled !== false;
  return (
    <li>
      <div className="mcpToolRow">
        <button
          type="button"
          className="mcpToolName"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          <span>{tool.name}</span>
          {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
        <button
          type="button"
          className="mcpSwitch"
          role="switch"
          aria-label={tool.name + " 需要审批"}
          aria-checked={approval}
          onClick={() => update({ requireApproval: !approval })}
        >
          需要审批
          <span aria-hidden="true" />
        </button>
        <button
          type="button"
          className="mcpSwitch"
          role="switch"
          aria-label={tool.name + " 启用"}
          aria-checked={enabled}
          onClick={() => update({ enabled: !enabled })}
        >
          启用
          <span aria-hidden="true" />
        </button>
      </div>
      {expanded && <ToolDetails tool={tool} />}
    </li>
  );
}

export function McpToolList({
  tools,
  rules,
  onChange,
}: {
  tools: McpTool[];
  rules: McpToolRules;
  onChange: (rules: McpToolRules) => void;
}) {
  if (!tools.length) return <small>暂无工具</small>;
  return (
    <ul className="mcpToolList">
      {tools.map((tool) => {
        const rule = ruleFor(rules, tool.name);
        return (
          <ToolRow
            key={tool.name}
            tool={tool}
            rule={rule}
            update={(patch) =>
              onChange({ ...rules, [tool.name]: { ...rule, ...patch } })
            }
          />
        );
      })}
    </ul>
  );
}
