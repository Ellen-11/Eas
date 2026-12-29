import { CachePanel } from "./CachePanel";
import { useBackStep, useBackTabs } from "./androidBack";
import { useState, useRef, useEffect, type ReactNode } from "react";
import {
  LibraryBig,
  Route,
  SlidersHorizontal,
  Gauge,
  ChartNoAxesColumn,
  Waypoints,
  Plus,
  ChevronDown,
  ChevronUp,
  GripVertical,
  Check,
  ChevronLeft,
  CloudDownload,
  Activity,
  Trash2,
  Pencil,
  Layers3,
  KeyRound,
} from "lucide-react";
import { db, save, setKey } from "./store";
import {
  uid,
  blank,
  vault,
  tasks,
  validateSite,
  parseHeaders,
  baseUrl,
  chainFor,
  lane,
  hasBinding,
  probe,
  listModels,
  today,
  type Site,
  type Lane,
  type Task,
  type Pool,
  type Credentials,
  type Protocol,
} from "./routing";
import "./model.css";

const tabs = [
  ["模型库", LibraryBig],
  ["轮询链", Route],
  ["功能分配", Waypoints],
  ["用量", ChartNoAxesColumn],
  ["缓存监控", Gauge],
  ["参数", SlidersHorizontal],
] as const;
const taskIds = Object.keys(tasks) as Task[];
const protocols = {
  openai: "OpenAI 兼容",
  anthropic: "Anthropic Messages",
  gemini: "Gemini 原生",
};
const unique = (list: string[]) => [
  ...new Set(list.map((x) => x.trim()).filter(Boolean)),
];
function Toggle({
  on,
  change,
  children,
}: {
  on: boolean;
  change: (v: boolean) => void;
  children: ReactNode;
}) {
  return (
    <label className="modToggle">
      <input
        type="checkbox"
        checked={on}
        onChange={(e) => change(e.target.checked)}
      />
      {children}
    </label>
  );
}
function SiteEditor({
  initial,
  secret,
  done,
  cancel,
}: {
  initial: Site;
  secret: Credentials;
  done: (site: Site, c: Credentials) => void;
  cancel: () => void;
}) {
  const [s, set] = useState(initial),
    [keys, setKeys] = useState(secret.keys.length ? secret.keys : [""]),
    [headers, setHeaders] = useState(
      Object.keys(secret.headers).length
        ? JSON.stringify(secret.headers, null, 2)
        : "",
    );
  const [manual, type] = useState(""),
    [available, list] = useState<string[]>([]),
    [search, find] = useState(""),
    [msg, hint] = useState(""),
    [busy, loading] = useState(false),
    [testModel, pick] = useState(s.models[0] || "");
  const ctrl = useRef<AbortController | null>(null);
  useEffect(() => () => ctrl.current?.abort(), []);
  function patch(part: Partial<Site>) {
    hint("");
    set({ ...s, ...part });
  }
  function models(v: string[]) {
    const cleaned = unique(v);
    patch({ models: cleaned });
    if (!cleaned.includes(testModel)) pick(cleaned[0] || "");
  }
  function read() {
    const c = { keys: unique(keys), headers: parseHeaders(headers) };
    const site = {
      ...s,
      name: s.name.trim(),
      url: baseUrl(s.url),
      requiresAuth: !!(c.keys.length || Object.keys(c.headers).length),
      models: unique([...s.models, ...manual.split(/[\s,，]+/)]),
    };
    return { c, site };
  }
  function submit() {
    try {
      const { site, c } = read();
      validateSite(site);
      if (
        initial.requiresAuth &&
        !site.requiresAuth &&
        initial.url === site.url &&
        !confirm("要将此站点改为无密钥、无自定义请求头的连接吗？")
      )
        return;
      done(site, c);
    } catch (e) {
      hint((e as Error).message);
    }
  }
  async function check(test: boolean) {
    loading(true);
    hint("");
    try {
      const { site, c } = read();
      const controller = (ctrl.current = new AbortController());
      if (test) {
        if (!testModel && !site.models.length) throw Error("请先添加一个模型");
        await probe(site, c, testModel || site.models[0], controller.signal);
        hint("连接成功 · " + (testModel || site.models[0]));
      } else {
        const result = await listModels(site, c, controller.signal);
        list(result);
        find("");
        hint("已拉取 " + result.length + " 个模型，点击名称选用");
      }
    } catch (e) {
      hint((e as Error).message);
    } finally {
      loading(false);
    }
  }
  const matches = available.filter((m) =>
    m.toLowerCase().includes(search.trim().toLowerCase()),
  );
  return (
    <div className="modRoot">
      <div className="modHead">
        <button onClick={cancel}>
          <ChevronLeft size={18} />
          返回
        </button>
        <strong>{initial.name ? "编辑站点" : "添加站点"}</strong>
        <span />
      </div>
      <section className="form modBody">
        <label>
          站点名称
          <input
            value={s.name}
            maxLength={42}
            placeholder="例如 · 我的主站"
            onChange={(e) => patch({ name: e.target.value })}
          />
        </label>
        <label>
          接口协议
          <select
            value={s.protocol}
            disabled={busy}
            onChange={(e) => {
              patch({ protocol: e.target.value as Protocol });
              list([]);
            }}
          >
            {Object.entries(protocols).map(([id, n]) => (
              <option value={id} key={id}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <label>
          API 地址
          <input
            disabled={busy}
            type="url"
            value={s.url}
            placeholder={
              s.protocol === "gemini"
                ? "https://generativelanguage.googleapis.com/v1beta"
                : "https://api.example.com/v1"
            }
            onChange={(e) => {
              patch({ url: e.target.value });
              list([]);
              setKeys([""]);
              setHeaders("");
            }}
          />
        </label>
        <div className="modStack">
          <div className="modBetween">
            <strong>API 密钥</strong>
            <button onClick={() => setKeys([...keys, ""])}>
              <Plus size={15} />
              添加 Key
            </button>
          </div>
          {keys.map((k, i) => (
            <div className="modLine" key={i}>
              <input
                type="password"
                autoComplete="off"
                aria-label={"密钥 " + (i + 1)}
                placeholder={i ? "备用密钥" : "本机服务可留空"}
                value={k}
                onChange={(e) => {
                  setKeys(keys.map((v, j) => (i === j ? e.target.value : v)));
                  hint("");
                }}
              />
              {keys.length > 1 && (
                <button
                  aria-label={"移除密钥 " + (i + 1)}
                  onClick={() => setKeys(keys.filter((_, j) => i !== j))}
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          ))}
          <small>
            按次轮换。密钥和请求头只在本页有效，刷新后需重填。修改地址会清空两者。
          </small>
        </div>
        <details className="modCard">
          <summary>上下文窗口与自定义请求头</summary>
          <label>
            上下文窗口 · tokens
            <input
              type="number"
              min="512"
              placeholder="留空不限制"
              value={s.window || ""}
              onChange={(e) => patch({ window: Number(e.target.value) })}
            />
          </label>
          <label>
            附加请求头 · JSON
            <textarea
              autoComplete="off"
              rows={3}
              value={headers}
              placeholder={'{"X-Client":"ESE"}'}
              onChange={(e) => setHeaders(e.target.value)}
            />
          </label>
        </details>
        <div className="modBetween">
          <strong>站点模型 · {s.models.length}</strong>
          <button
            disabled={busy || !s.url}
            className="soft"
            onClick={() => check(false)}
          >
            <CloudDownload size={15} />
            拉取模型
          </button>
        </div>
        <div className="modLine">
          <input
            aria-label="模型 ID"
            value={manual}
            placeholder="输入模型 ID，可逗号分隔"
            onChange={(e) => type(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                models([...s.models, ...manual.split(/[\s,，]+/)]);
                type("");
              }
            }}
          />
          <button
            className="soft"
            disabled={!manual.trim()}
            onClick={() => {
              models([...s.models, ...manual.split(/[\s,，]+/)]);
              type("");
            }}
          >
            添加
          </button>
        </div>
        {!!available.length && (
          <>
            <input
              type="search"
              placeholder="搜索拉取的模型"
              value={search}
              onChange={(e) => find(e.target.value)}
            />
            <div className="modChoices">
              {matches.map((m) => (
                <button
                  key={m}
                  aria-pressed={s.models.includes(m)}
                  onClick={() =>
                    models(
                      s.models.includes(m)
                        ? s.models.filter((x) => x !== m)
                        : [...s.models, m],
                    )
                  }
                >
                  {m}
                </button>
              ))}
              {!matches.length && <small>没有匹配的模型</small>}
            </div>
          </>
        )}
        {s.models.length > 0 && (
          <div className="modChoices">
            {s.models.map((m) => (
              <button
                key={m}
                title={"移除 " + m}
                onClick={() => models(s.models.filter((x) => x !== m))}
              >
                {m} ×
              </button>
            ))}
          </div>
        )}
        <div className="modLine">
          <select
            aria-label="测试模型"
            value={testModel}
            onChange={(e) => pick(e.target.value)}
          >
            {s.models.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
          <button
            className="soft"
            disabled={busy || !s.url}
            onClick={() => check(true)}
          >
            <Activity size={15} />
            测试连接
          </button>
        </div>
        <small>
          测试只向所选模型发送一句测试文字，使用第一把密钥，可能产生费用。站点需允许浏览器跨域调用。
        </small>
      </section>
      <div className="modBottom">
        {(msg || busy) && <small role="status">{busy ? "连接中…" : msg}</small>}
        <button className="primary" disabled={busy} onClick={submit}>
          <Check size={16} />
          确认站点
        </button>
      </div>
    </div>
  );
}
function LaneList({
  pool,
  update,
}: {
  pool: Pool;
  update: (v: Partial<Pool>) => void;
}) {
  const [target, pick] = useState("");
  const list = pool.chain;
  const pending = pool.sites.flatMap((s) =>
    s.models
      .filter((m) => !list.some((l) => l.site === s.id && l.model === m))
      .map((m) => ({ site: s, model: m })),
  );
  const add = pending[Number(target || 0)] || pending[0];
  function patch(l: Lane, part: Partial<Lane>) {
    update({ chain: list.map((x) => (x === l ? { ...l, ...part } : x)) });
  }
  const drag = useRef(-1),
    [over, setOver] = useState(-1);
  function move(i: number, j: number) {
    if (i < 0 || j < 0 || i === j || j >= list.length) return;
    const items = [...list];
    items.splice(j, 0, ...items.splice(i, 1));
    update({ chain: items });
  }
  return (
    <>
      <div className="modBetween">
        <strong>调用顺序</strong>
        <Toggle on={pool.enabled} change={(enabled) => update({ enabled })}>
          启用轮询
        </Toggle>
      </div>
      <small>
        同一用途按下方顺序尝试。拖动手柄或点箭头调整。新条目默认参与聊天，可在功能分配中修改。每日上限填
        0 表示不限。
      </small>
      {pending.length > 0 && (
        <div className="modLine">
          <select
            aria-label="待加入模型"
            value={target || "0"}
            onChange={(e) => pick(e.target.value)}
          >
            {pending.map(({ site, model }, i) => (
              <option key={i} value={i}>
                {site.name} · {model}
              </option>
            ))}
          </select>
          <button
            className="soft"
            onClick={() => {
              if (add) {
                update({
                  chain: [...list, lane(add.site.id, add.model)],
                  enabled: true,
                });
                pick("");
              }
            }}
          >
            加入链
          </button>
        </div>
      )}
      {!list.length && (
        <div className="modEmpty">
          先在模型库添加站点，再选择模型加入轮询链。
        </div>
      )}
      {list.map((l, i) => (
        <div
          data-lane={i}
          key={l.id}
          className={"modCard" + (over === i ? " dropping" : "")}
        >
          <div className="modLine">
            <button
              aria-label="拖动排序"
              data-drag=""
              className="dragGrip"
              onPointerDown={(e) => {
                drag.current = i;
                e.currentTarget.setPointerCapture(e.pointerId);
                setOver(i);
              }}
              onPointerMove={(e) => {
                if (drag.current < 0) return;
                const item = document
                  .elementFromPoint(e.clientX, e.clientY)
                  ?.closest<HTMLElement>("[data-lane]");
                if (item) setOver(Number(item.dataset.lane));
              }}
              onPointerCancel={() => {
                drag.current = -1;
                setOver(-1);
              }}
              onPointerUp={() => {
                move(drag.current, over);
                drag.current = -1;
                setOver(-1);
              }}
            >
              <GripVertical size={17} />
            </button>
            <div className="grow">
              <small>
                {i + 1} · {pool.sites.find((s) => s.id === l.site)?.name}
              </small>
              <strong>{l.model}</strong>
            </div>
            <button
              disabled={!i}
              aria-label="上移"
              onClick={() => move(i, i - 1)}
            >
              <ChevronUp size={20} />
            </button>
            <button
              disabled={i === list.length - 1}
              aria-label="下移"
              onClick={() => move(i, i + 1)}
            >
              <ChevronDown size={20} />
            </button>
          </div>
          <div className="modBetween">
            <Toggle on={l.enabled} change={(enabled) => patch(l, { enabled })}>
              启用
            </Toggle>
            <label className="limitField">
              每日上限
              <input
                type="number"
                min="0"
                value={l.limit || ""}
                placeholder="不限"
                onChange={(e) =>
                  patch(l, { limit: Math.max(0, Math.floor(+e.target.value)) })
                }
              />
            </label>
          </div>
          <details>
            <summary>
              {l.roles.length
                ? l.roles.map((r) => tasks[r]).join("、")
                : "尚未分配用途"}
            </summary>
            <div className="modChoices">
              {taskIds.map((t) => (
                <button
                  key={t}
                  aria-pressed={l.roles.includes(t)}
                  onClick={() =>
                    patch(l, {
                      roles: l.roles.includes(t)
                        ? l.roles.filter((x) => x !== t)
                        : [...l.roles, t],
                    })
                  }
                >
                  {tasks[t]}
                </button>
              ))}
            </div>
          </details>
          <button
            onClick={() => {
              pick("");
              update({ chain: list.filter((x) => x !== l) });
            }}
          >
            移出轮询链
          </button>
        </div>
      ))}
    </>
  );
}
function Assignment({
  pool,
  update,
}: {
  pool: Pool;
  update: (v: Partial<Pool>) => void;
}) {
  const [task, pick] = useState<Task>("chat");
  return (
    <>
      <div className="modChoices roles">
        {taskIds.map((t) => (
          <button key={t} aria-pressed={task === t} onClick={() => pick(t)}>
            {tasks[t]}
          </button>
        ))}
      </div>
      <div className="modStack">
        <strong>{tasks[task]} · 按链序多选</strong>
        <small>
          {task === "chat"
            ? "优先使用第一个可用条目，失败自动顺延。"
            : task === "vision"
              ? "选中后，包含本轮图片的对话会交给识图模型回复。未选时只发送图片占位文字。"
              : task === "memory"
                ? "选中后，在自动提取开启时额外发送本轮用户原文。未选时由对话模型随回复提取。"
                : (task === "voice"
                    ? "分配通话中的文字回复。识别、朗读仍使用设备语音。"
                    : "") + "未选时沿用聊天链。选中后仅使用所选条目。"}
        </small>
        {pool.chain.map((l) => (
          <Toggle
            key={l.id}
            on={l.roles.includes(task)}
            change={(v) =>
              update({
                chain: pool.chain.map((x) =>
                  x === l
                    ? {
                        ...x,
                        roles: v
                          ? [...x.roles, task]
                          : x.roles.filter((r) => r !== task),
                      }
                    : x,
                ),
              })
            }
          >
            {pool.sites.find((s) => s.id === l.site)?.name} · {l.model}
            {!l.enabled && "（暂停）"}
          </Toggle>
        ))}
        {!pool.chain.length && <small>请先添加轮询条目</small>}
      </div>
      <small>
        当前顺序　
        {chainFor(pool, task)
          .map((l) => l.model)
          .join(" → ") || (hasBinding(pool, task) ? "已全部暂停" : "未启用")}
      </small>
    </>
  );
}
function Usage({ pool }: { pool: Pool }) {
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const usage = db.pool.day === today(now) ? db.pool.usage : {};
  const all = Object.values(usage);
  return (
    <>
      <div className="modHero">
        <small>今日调用 · 北京时间 00:00 重置</small>
        <h2>{all.reduce((n, x) => n + x.attempts, 0)} 次</h2>
        <small>
          成功 {all.reduce((n, x) => n + x.success, 0)}　失败{" "}
          {all.reduce((n, x) => n + x.failed, 0)}
        </small>
      </div>
      {pool.chain.map((l) => {
        const site = pool.sites.find((s) => s.id === l.site);
        const missing = site?.requiresAuth && !vault.has(site.id);
        const c = usage[l.id];
        const seconds = Math.ceil(((c?.until || 0) - now) / 1000);
        return (
          <div className="modCard" key={l.id}>
            <strong>
              {pool.sites.find((s) => s.id === l.site)?.name} · {l.model}
            </strong>
            <div className="modBetween">
              <span>
                {c?.attempts || 0} / {l.limit || "不限"}
              </span>
              <span>
                {!l.enabled
                  ? "已暂停"
                  : missing
                    ? "等待填写凭据"
                    : l.limit && (c?.attempts || 0) >= l.limit
                      ? "已达上限"
                      : seconds > 0
                        ? "冷却 " + seconds + " 秒"
                        : "可用"}
              </span>
            </div>
            {l.limit > 0 && <progress value={c?.attempts || 0} max={l.limit} />}
            <small>
              成功 {c?.success || 0} · 失败 {c?.failed || 0}
            </small>
            {c && (
              <small>
                {new Date(c.time).toLocaleTimeString("zh-CN")} · {tasks[c.role]}{" "}
                · {c.last}
              </small>
            )}
          </div>
        );
      })}
      <small>
        按本机发起的站点模型请求计数，同次换 Key
        算一次，切换到备用模型另计。取消也占用一次。测试不计入，实际计费以服务商为准。
      </small>
    </>
  );
}
function Params({
  pool,
  update,
  delay,
  setDelay,
  legacy,
}: {
  pool: Pool;
  update: (v: Partial<Pool>) => void;
  delay: number;
  setDelay: (v: number) => void;
  legacy: () => void;
}) {
  return (
    <>
      <strong>请求参数</strong>
      {(
        [
          ["temperature", "温度", 0, 2, 0.1],
          ["topP", "Top P", 0, 1, 0.05],
          ["tokens", "最大输出 tokens", 1, 1000000, 1],
          ["timeout", "单次超时（秒）", 5, 300, 1],
          ["history", "聊天上下文（条）", 1, 24, 1],
        ] as const
      ).map(([k, label, min, max, step]) => (
        <label key={k}>
          {label}
          <input
            type="number"
            min={min}
            max={max}
            step={step}
            placeholder="服务商默认"
            value={
              pool[k] === null || (k === "tokens" && !pool.tokens)
                ? ""
                : (pool[k] as number)
            }
            onChange={(e) =>
              update({
                [k]:
                  e.target.value === ""
                    ? k === "temperature" || k === "topP"
                      ? null
                      : 0
                    : Number(e.target.value),
              })
            }
          />
        </label>
      ))}
      <label>
        回复等待 · {(delay / 1000).toFixed(2)} 秒
        <input
          type="range"
          min="750"
          max="5000"
          step="50"
          value={delay}
          onChange={(e) => setDelay(+e.target.value)}
        />
      </label>
      <small>
        温度、Top P 和输出上限可留空或恢复默认。Anthropic 必填的输出上限默认最多
        1024。上下文窗口为估算值，优先保留设定和最新消息。
      </small>
      <button
        className="soft"
        onClick={() =>
          update({
            temperature: null,
            topP: null,
            tokens: 0,
            timeout: 45,
            history: 24,
          })
        }
      >
        恢复请求默认值
      </button>
      <details>
        <summary>兼容旧版</summary>
        <p>旧版连接与独立轮询分开使用。切换前请先保存当前修改。</p>
        <button className="soft" onClick={legacy}>
          旧版网关连接
        </button>
      </details>
    </>
  );
}
export function ModelPanel({
  close,
  beforeSave,
  legacy,
}: {
  close: () => void;
  beforeSave: () => void;
  legacy: () => void;
}) {
  const [pool, set] = useState(() => structuredClone(db.pool)),
    [delay, setDelay] = useState(db.delay);
  const [tab, pick] = useBackTabs<number>(0),
    [editing, edit] = useState<Site>(),
    [issue, hint] = useState("");
  const [creds] = useState(() => new Map(vault));
  useBackStep(!!editing, () => edit(undefined));
  const main = chainFor(pool, "chat")[0];
  function update(part: Partial<Pool>) {
    set({ ...pool, ...part });
    hint("");
  }
  function change(site: Site, c: Credentials) {
    const exists = pool.sites.find((s) => s.id === site.id);
    if (pool.sites.some((s) => s.id !== site.id && s.name === site.name))
      throw Error("站点名已存在");
    let chain = pool.chain.filter(
      (l) => l.site !== site.id || site.models.includes(l.model),
    );
    if (
      chain.length !== pool.chain.length &&
      !confirm("移除的模型也会从轮询链和功能分配中移除，继续吗？")
    )
      return;
    if (
      exists &&
      site.url !== exists.url &&
      chain.some((l) => l.site === site.id) &&
      !confirm(
        "该站点已加入轮询链，保存后对应功能将向新地址发送内容。确定更换？",
      )
    )
      return;
    creds.set(site.id, c);
    const first = !pool.sites.length;
    if (first) chain = [lane(site.id, site.models[0])];
    update({
      sites: exists
        ? pool.sites.map((s) => (s.id === site.id ? site : s))
        : [...pool.sites, site],
      chain,
      enabled: first || pool.enabled,
    });
    hint(
      first
        ? "首个模型已加入聊天链，保存后生效。"
        : "站点已更新，请到轮询链选择需要调用的模型。",
    );
    edit(undefined);
  }
  function commit() {
    if (tab === 4 && db.mind.gateway) {
      db.pool.cacheMode = pool.cacheMode;
      db.pool.cacheTail = pool.cacheTail;
      db.pool.cacheTTL = pool.cacheTTL;
      db.pool.prices = pool.prices;
      void save();
      hint("缓存设置已更新，网关连接保持不变");
      return;
    }
    if (pool.enabled && !main) {
      hint("请在轮询链中启用至少一个日常聊天模型，或关闭轮询。");
      return;
    }
    if (pool.chain.some((l) => !Number.isSafeInteger(l.limit) || l.limit < 0)) {
      hint("请检查每日上限，应填写非负整数。");
      return;
    }
    if (
      pool.timeout < 5 ||
      pool.timeout > 300 ||
      !Number.isInteger(pool.timeout) ||
      pool.history < 1 ||
      pool.history > 24 ||
      !Number.isInteger(pool.history) ||
      pool.tokens < 0 ||
      pool.tokens > 1000000 ||
      !Number.isInteger(pool.tokens) ||
      (pool.temperature !== null &&
        (pool.temperature < 0 || pool.temperature > 2)) ||
      (pool.topP !== null && (pool.topP < 0 || pool.topP > 1))
    ) {
      hint(
        "请检查参数范围，超时 5–300 秒，上下文 1–24 条，温度 0–2，Top P 0–1。",
      );
      return;
    }
    if (
      db.mind.gateway &&
      !confirm("保存后切换到独立模式，停用旧版网关连接。确定继续？")
    )
      return;
    beforeSave();
    vault.clear();
    for (const s of pool.sites) {
      const c = creds.get(s.id);
      if (c) vault.set(s.id, c);
    }
    db.pool = { ...pool, day: db.pool.day, usage: db.pool.usage };
    db.delay = delay;
    db.mind.gateway = false;
    setKey("");
    db.endpoint = pool.enabled
      ? pool.sites.find((s) => s.id === main?.site)?.url || ""
      : "";
    db.model = pool.enabled ? main?.model || "" : "";
    save();
    close();
  }
  if (editing)
    return (
      <SiteEditor
        initial={editing}
        secret={creds.get(editing.id) || blank()}
        done={change}
        cancel={() => edit(undefined)}
      />
    );
  return (
    <div className="modRoot">
      <div className="modNav">
        {tabs.map(([name, Icon], i) => (
          <button
            key={name}
            aria-pressed={i === tab}
            onClick={() => {
              pick(i);
              hint("");
            }}
          >
            <Icon size={18} />
            {name}
          </button>
        ))}
      </div>
      <section className="modBody form" key={tab}>
        {tab === 0 && (
          <>
            <div className="modHero">
              <small>ESE · 独立模式</small>
              <h3>{pool.enabled && main ? main.model : "本机演示"}</h3>
              <small>
                {pool.sites.length} 个站点　
                {pool.sites.reduce((n, s) => n + s.models.length, 0)} 个模型　
                {pool.chain.length} 个轮询条目
              </small>
            </div>
            {db.mind.gateway && (
              <p>
                当前仍使用旧版网关。保存设置后切换为独立模式。要继续原连接，请到「参数
                → 兼容旧版」。
              </p>
            )}
            <div className="modBetween">
              <strong>我的站点</strong>
              <button
                className="soft"
                onClick={() =>
                  edit({
                    id: uid(),
                    name: "",
                    url: "",
                    protocol: "openai",
                    models: [],
                    window: 0,
                    requiresAuth: false,
                  })
                }
              >
                <Plus size={15} />
                添加站点
              </button>
            </div>
            {!pool.sites.length && (
              <div className="modEmpty">
                <Layers3 size={27} />
                <strong>添加第一个 API 站点</strong>
                <small>
                  拉取模型或手动填写
                  ID。首个模型会自动加入日常聊天链，后续模型可在「轮询链」中添加。
                </small>
              </div>
            )}
            {pool.sites.map((s) => {
              const auth = creds.get(s.id);
              return (
                <div key={s.id} className="modCard">
                  <div className="modBetween">
                    <strong>{s.name}</strong>
                    <small>{protocols[s.protocol]}</small>
                  </div>
                  <small>{s.url}</small>
                  <div className="modChoices">
                    {s.models.map((m) => (
                      <span key={m}>{m}</span>
                    ))}
                  </div>
                  <div className="modBetween">
                    <small>
                      <KeyRound size={13} />{" "}
                      {auth?.keys.length
                        ? auth.keys.length + " 个 Key"
                        : s.requiresAuth && !auth
                          ? "请重新填写凭据"
                          : auth && Object.keys(auth.headers).length
                            ? "自定义请求头"
                            : "无需密钥"}
                    </small>
                    <button onClick={() => edit(s)}>
                      <Pencil size={14} />
                      编辑
                    </button>
                    <button
                      onClick={() => {
                        if (
                          !confirm(
                            "移除「" + s.name + "」及其轮询条目？保存后生效。",
                          )
                        )
                          return;
                        creds.delete(s.id);
                        const sites = pool.sites.filter((x) => x !== s);
                        update({
                          sites,
                          chain: pool.chain.filter((l) => l.site !== s.id),
                          enabled: !!sites.length && pool.enabled,
                        });
                      }}
                    >
                      <Trash2 size={14} />
                      删除
                    </button>
                  </div>
                </div>
              );
            })}
            <small>
              模型请求从此设备直接发往所选站点。聊天和备用站点可能收到双方设定、近期对话、记忆和日记摘录，请只使用信任的接口。
            </small>
          </>
        )}
        {tab === 1 && <LaneList pool={pool} update={update} />}
        {tab === 2 && <Assignment pool={pool} update={update} />}
        {tab === 3 && <Usage pool={pool} />}
        {tab === 4 && <CachePanel pool={pool} update={update} />}
        {tab === 5 && (
          <Params
            pool={pool}
            update={update}
            delay={delay}
            setDelay={setDelay}
            legacy={legacy}
          />
        )}
      </section>
      <div className="modBottom">
        {issue && <small role="status">{issue}</small>}
        <button onClick={commit} className="primary">
          <Check size={16} />
          {tab === 4 && db.mind.gateway ? "仅保存缓存设置" : "保存设置"}
        </button>
      </div>
    </div>
  );
}
