import { AppSelect } from "./AppSelect";
import {
  useLayoutEffect,
  useRef,
  useState as state,
  type ReactNode,
} from "react";
import {
  BookHeart,
  ChevronDown,
  Layers,
  SlidersHorizontal,
  Tags,
  Heart,
  Feather,
  UserRound,
  ChevronRight,
  Check,
  Flower2,
  Plus,
} from "lucide-react";
import { db, save, composeFromRecords, type Person } from "./store";
import {
  profile,
  setProfile,
  active,
  heat,
  retire,
  remember,
  fact,
  record,
  emotion,
  calendar,
  life,
  ymd,
  dateLabel,
  track,
  resolve,
  layers,
  grow,
  auditCore,
  type Role,
  type Fact,
  type Thread,
  type Layer,
  type Lore,
  type Mind,
} from "./mind";
import "./mind.css";
import { SnowJournal } from "./SnowJournal";
import "./books.css";
import { LoreUpload } from "./LoreUpload";
const pages = [
  {
    name: "人格",
    icon: UserRound,
    tabs: ["双方设定", "说话偏好", "世界书", "成长与历史"],
  },
  {
    name: "记忆",
    icon: BookHeart,
    tabs: ["记忆库", "待核实", "归档", "操作记录"],
  },
  {
    name: "牵挂",
    icon: Heart,
    tabs: ["生活与情绪", "用户印象", "未完话题", "期盼"],
  },
  {
    name: "手账",
    icon: Feather,
    tabs: ["日记本", "分段摘要", "主动联系", "聊天原文"],
  },
];
function commit(b: Partial<Mind>) {
  Object.assign(db.mind, b);
  save();
}
function Toggle({
  label,
  value,
  on,
}: {
  label: string;
  value: boolean;
  on: (v: boolean) => void;
}) {
  return (
    <label className="switchRow">
      {label}
      <input
        type="checkbox"
        checked={value}
        onChange={(e) => on(e.target.checked)}
      />
    </label>
  );
}
function Field({
  label,
  value,
  on,
  area = false,
  hint = "",
  max = 1500,
}: {
  label: string;
  value: string;
  on: (s: string) => void;
  area?: boolean;
  hint?: string;
  max?: number | null;
}) {
  const props = {
    value,
    placeholder: hint,
    maxLength: max ?? undefined,
    onChange: (e: { target: { value: string } }) => on(e.target.value),
  };
  return (
    <label>
      {label}
      {area ? <textarea {...props} rows={3} /> : <input {...props} />}
    </label>
  );
}
function Tabs({
  options,
  index,
  pick,
}: {
  options: string[];
  index: number;
  pick: (i: number) => void;
}) {
  return (
    <div className="mindChips">
      {options.map((x, i) => (
        <button key={x} aria-pressed={i === index} onClick={() => pick(i)}>
          {x}
        </button>
      ))}
    </div>
  );
}
function Blank({ children }: { children: ReactNode }) {
  return (
    <div className="mindBlank">
      <Flower2 size={22} />
      {children}
    </div>
  );
}
function Source({ t }: { t?: number }) {
  if (!t) return null;
  const m = db.people[0].messages.find((m) => m.t === t);
  return m ? (
    <details className="source">
      <summary>查看原文 · {dateLabel(m.t)}</summary>
      <p>
        {m.platform || "ESE"} · {m.me ? "我" : "他"}　{m.text}
      </p>
    </details>
  ) : null;
}
function Refine({
  refs,
  role,
  accept,
}: {
  refs: number[];
  role?: Role;
  accept: (s: string) => void;
}) {
  const [busy, loading] = state(false),
    [draft, edit] = state(""),
    [error, issue] = state("");
  if (!db.pool.enabled || db.mind.gateway) return null;
  const instruction = role
    ? "以第三人称简要总结" +
      (role === "ai" ? "角色" : "用户") +
      "的表达习惯、主题和变化。区分双方，不要作心理诊断。"
    : "用不超过 300 字总结本段对话的主要事实和未完话题，明确区分用户与角色";
  return (
    <div className="modStack">
      {draft ? (
        <>
          <textarea
            aria-label="整理结果"
            rows={5}
            value={draft}
            onChange={(e) => edit(e.target.value)}
          />
          <div className="mindActions">
            <button onClick={() => edit("")}>取消</button>
            <button
              disabled={!draft.trim()}
              onClick={() => {
                accept(draft);
                edit("");
                save();
              }}
            >
              采用结果
            </button>
          </div>
        </>
      ) : (
        <>
          <small>点击后把本期最后 100 条可用对话文字发送给指定模型。</small>
          <button
            className="soft"
            disabled={busy}
            onClick={async () => {
              loading(true);
              issue("");
              try {
                edit(
                  await composeFromRecords(
                    role ? "growth" : "summary",
                    refs,
                    instruction,
                  ),
                );
              } catch (e) {
                issue((e as Error).message);
              } finally {
                loading(false);
              }
            }}
          >
            {busy ? "正在整理…" : role ? "用模型整理画像" : "用模型整理摘要"}
          </button>
        </>
      )}
      {error && <small role="alert">{error}</small>}
    </div>
  );
}
const loreTypes = { worldbook: "世界书", character: "人物", lore: "设定" };
const loreModes = { app: "仅 App 私聊", molly: "仅自定义语气" };
function LoreEditor({
  item,
  close,
}: {
  item?: Lore;
  close: (saved?: Lore) => void;
}) {
  const [imported, setImported] = state(false);
  const [draft, set] = state<Lore>(() =>
    item
      ? { ...item }
      : { title: "", keys: "", text: "", enabled: true, auto: false },
  );
  function submit() {
    const data = {
      ...draft,
      title: draft.title.trim(),
      text: draft.text.trim(),
      keys: draft.keys.trim(),
      auto: false,
      source: undefined,
    };
    if (item) Object.assign(item, data, { enabled: item.enabled });
    else db.mind.lore.unshift(data);
    close(data);
    save();
  }
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="loreEditor"
      aria-labelledby="loreEditorTitle"
      onCancel={() => close()}
      onKeyDown={(e) => {
        if (e.key === "Escape") e.stopPropagation();
      }}
    >
      <div className="loreToolbar">
        <button data-swipe-back onClick={() => close()}>
          {imported && !item && !draft.title && !draft.text && !draft.keys
            ? "关闭"
            : "取消"}
        </button>
        <strong id="loreEditorTitle">{item ? "编辑条目" : "新增条目"}</strong>
        <button
          className="loreSubmit"
          aria-label={item ? "保存条目" : "添加条目"}
          disabled={!draft.title.trim() || !draft.text.trim()}
          onClick={submit}
        >
          {item ? "保存" : "添加"}
        </button>
      </div>
      <div className="lorePage">
        <input
          className="loreTitle"
          aria-label="条目名称"
          placeholder="条目名称"
          value={draft.title}
          onChange={(e) => set({ ...draft, title: e.target.value })}
        />
        <textarea
          aria-label="设定内容"
          placeholder="写下设定内容…"
          value={draft.text}
          onChange={(e) => set({ ...draft, text: e.target.value })}
        />
        <div className="loreOptions">
          <label>
            <Layers size={17} />
            分类
            <AppSelect
              aria-label="分类"
              value={draft.type || "worldbook"}
              onChange={(e) =>
                set({ ...draft, type: e.target.value as Lore["type"] })
              }
            >
              {Object.entries(loreTypes).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </AppSelect>
            <ChevronDown size={15} />
          </label>
          <label>
            <SlidersHorizontal size={17} />
            生效模式
            <AppSelect
              aria-label="生效模式"
              value={draft.requires_mode || ""}
              onChange={(e) =>
                set({
                  ...draft,
                  requires_mode: (e.target.value ||
                    undefined) as Lore["requires_mode"],
                })
              }
            >
              <option value="">普通条目</option>
              {Object.entries(loreModes).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </AppSelect>
            <ChevronDown size={15} />
          </label>
          {!draft.requires_mode && (
            <label>
              <Tags size={17} />
              触发词
              <input
                aria-label="触发词"
                placeholder="逗号分隔，留空常驻"
                value={draft.keys}
                onChange={(e) => set({ ...draft, keys: e.target.value })}
              />
            </label>
          )}
          <LoreUpload onImported={() => setImported(true)} />
        </div>
      </div>
    </dialog>
  );
}
function Worldbook() {
  const b = db.mind;
  const [filter, setFilter] = state<"all" | keyof typeof loreTypes>("all");
  const [expanded, expand] = state<Lore[]>([]);
  const [editing, edit] = state<Lore | "new" | undefined>();
  const [removing, remove] = state<Lore>();
  const rows = b.lore.filter(
    (x) => filter === "all" || (x.type || "worldbook") === filter,
  );
  function close(saved?: Lore) {
    edit(undefined);
    if (saved && filter !== "all") setFilter(saved.type || "worldbook");
  }
  return (
    <div className="worldbook">
      <div className="mindActions">
        <strong>共 {b.lore.length} 条设定</strong>
        <button className="loreAdd" onClick={() => edit("new")}>
          <Plus size={16} />
          新增条目
        </button>
      </div>
      <Toggle
        label="从聊天自动提取设定"
        value={b.autoLore}
        on={(autoLore) => commit({ autoLore })}
      />
      {editing && (
        <LoreEditor
          item={editing === "new" ? undefined : editing}
          close={close}
        />
      )}
      {!!b.lore.length && (
        <div role="group" className="bookFilters" aria-label="条目分类">
          {(["all", "worldbook", "character", "lore"] as const).map((k) => (
            <button
              key={k}
              aria-pressed={filter === k}
              onClick={() => setFilter(k)}
            >
              {k === "all" ? "全部" : loreTypes[k]}
            </button>
          ))}
        </div>
      )}
      {!rows.length && <div className="bookEmpty">暂无条目</div>}
      <div>
        {rows.map((x, i) => {
          const show = expanded.includes(x);
          return (
            <div className="bookItem" key={i}>
              <div className="bookRow">
                <button
                  aria-expanded={show}
                  onClick={() => {
                    remove(undefined);
                    expand(
                      show ? expanded.filter((v) => v !== x) : [...expanded, x],
                    );
                  }}
                >
                  <ChevronRight size={15} />
                  <span>
                    <strong>{x.title}</strong>
                    <small>
                      {loreTypes[x.type || "worldbook"]} ·{" "}
                      {x.requires_mode
                        ? loreModes[x.requires_mode]
                        : x.keys || "常驻"}
                    </small>
                  </span>
                </button>
                <label className="switchRow">
                  <input
                    type="checkbox"
                    aria-label={x.title}
                    checked={x.enabled}
                    onChange={(e) => {
                      x.enabled = e.target.checked;
                      save();
                    }}
                  />
                </label>
              </div>
              {show && (
                <div className="bookDetail">
                  <p>{x.text}</p>
                  <Source t={x.source} />
                  <div className="mindActions">
                    {removing === x ? (
                      <>
                        <button onClick={() => remove(undefined)}>取消</button>
                        <button
                          onClick={() => {
                            remove(undefined);
                            expand(expanded.filter((v) => v !== x));
                            commit({ lore: b.lore.filter((v) => v !== x) });
                          }}
                        >
                          确认移除
                        </button>
                      </>
                    ) : (
                      <>
                        <small>
                          {x.auto
                            ? "自动提取"
                            : x.imported
                              ? "文件导入"
                              : "手动添加"}
                        </small>
                        <button
                          onClick={() => {
                            remove(undefined);
                            edit(x);
                          }}
                        >
                          编辑条目
                        </button>
                        <button onClick={() => remove(x)}>移除</button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Persona({ tab }: { tab: number }) {
  const b = db.mind;
  const [role, change] = state<Role>("ai"),
    [draft, set] = state(() => structuredClone(profile(db, "ai"))),
    [msg, notice] = state("");
  function switchRole(r: Role) {
    change(r);
    set(structuredClone(profile(db, r)));
    notice("");
  }
  if (tab === 1)
    return (
      <>
        <Toggle
          label="自定义语气"
          value={b.molly}
          on={(molly) => commit({ molly })}
        />
        <Field
          label="说话风格"
          value={b.voice}
          on={(voice) => commit({ voice })}
          area
          hint="写下切换后想听到的语气和用词"
        />
        <p>
          保留身份和经历。可发「切换语气」或「恢复语气」。接入 Ombre
          时，请在聊天中发送切换词，以网关设定为准。
        </p>
        <Field
          label="他怎么称呼我"
          value={b.address}
          on={(address) => commit({ address })}
        />
        <Field
          label="表达习惯"
          value={b.style}
          on={(style) => commit({ style })}
          area
        />
        <Field
          label="不要说的话"
          value={b.forbidden}
          on={(forbidden) => commit({ forbidden })}
          area
        />
        <h4>近期纠正</h4>
        {b.corrections.map((x) => (
          <div className="mindCard" key={x.t}>
            {x.text}
            <button
              onClick={() =>
                commit({ corrections: b.corrections.filter((y) => y !== x) })
              }
            >
              停止提醒
            </button>
          </div>
        ))}
        {!b.corrections.length && (
          <p>在聊天里说「纠正一下……」或「以后别……」，新说法会优先使用。</p>
        )}
      </>
    );
  if (tab === 2) return <Worldbook />;
  const versions = b.versions.filter((v) => v.role === role);
  return (
    <>
      <Tabs
        options={["他的设定", "我的设定"]}
        index={role === "ai" ? 0 : 1}
        pick={(i) => switchRole(i ? "user" : "ai")}
      />
      {tab === 0 ? (
        <>
          <Field
            label="昵称"
            max={24}
            value={draft.name}
            on={(name) => set({ ...draft, name })}
          />
          <Field
            label={role === "ai" ? "基础人格" : "我的身份与性格"}
            area
            value={draft.bio}
            on={(bio) => set({ ...draft, bio })}
          />
          {draft.sections.map((x, i) => (
            <div key={i} className="mindCard">
              <Field
                label="板块名"
                value={x.title}
                on={(title) => {
                  x.title = title;
                  set({ ...draft });
                }}
              />
              <Field
                label="板块内容"
                area
                value={x.text}
                on={(text) => {
                  x.text = text;
                  set({ ...draft });
                }}
              />
              <button
                onClick={() =>
                  set({
                    ...draft,
                    sections: draft.sections.filter((y) => y !== x),
                  })
                }
              >
                移除板块
              </button>
            </div>
          ))}
          <button
            className="soft"
            onClick={() =>
              set({
                ...draft,
                sections: [...draft.sections, { title: "", text: "" }],
              })
            }
          >
            ＋ 自定义板块
          </button>
          <button
            className="primary"
            disabled={
              !draft.name.trim() ||
              draft.sections.some((x) => !x.title.trim() || !x.text.trim())
            }
            onClick={() => {
              setProfile(db, role, draft);
              save();
              notice("已保存");
            }}
          >
            <Check size={16} />
            保存人格
          </button>
          <p>与人设编辑页共用。每人保留最近 20 个旧版本，切换前请保存修改。</p>
        </>
      ) : (
        <>
          <div className="mindActions">
            <strong>阶段画像</strong>
            <button
              className="soft"
              onClick={() => {
                grow(db);
                save();
                notice("已根据本期原文整理");
              }}
            >
              整理本期画像
            </button>
          </div>
          <p>周、月、年结束后自动整理。这些观察独立保留，不会改写基础设定。</p>
          {[...b.growth]
            .sort((a, c) => c.period.localeCompare(a.period))
            .map((x) => (
              <details className="mindCard" key={x.kind + x.period}>
                <summary>
                  {x.period} · {x.kind[0]}画像
                </summary>
                <p>{x[role] || "没有足够的原文"}</p>
                <Refine
                  key={role}
                  role={role}
                  refs={x.refs}
                  accept={(s) => {
                    x[role] = s;
                  }}
                />
              </details>
            ))}
          <h4>历史版本 · {versions.length} / 20</h4>
          {!versions.length && <Blank>修改并保存后，可在这里恢复旧版。</Blank>}
          {versions.map((x, i) => (
            <details className="mindCard" key={i}>
              <summary>
                {dateLabel(x.t)} · {x.profile.name}
              </summary>
              <p>{x.profile.bio}</p>
              {x.profile.sections.map((s, j) => (
                <p key={j}>
                  {s.title} · {s.text}
                </p>
              ))}
              <button
                className="soft"
                onClick={() => {
                  setProfile(db, role, x.profile);
                  switchRole(role);
                  notice("已恢复此版本");
                  save();
                }}
              >
                恢复此版本
              </button>
            </details>
          ))}
        </>
      )}
      {msg && <small role="status">{msg}</small>}
    </>
  );
}
function Facts({
  tab,
  p,
  invalidate,
}: {
  tab: number;
  p: Person;
  invalidate: () => void;
}) {
  const b = db.mind;
  const [filter, change] = state(0),
    [search, query] = state(""),
    [editing, edit] = state<Fact>(),
    [original, select] = state<Fact>(),
    [message, notify] = state("");
  const layerList = Object.keys(layers) as Layer[];
  const rows = p.notes
    .filter((n) =>
      tab === 0
        ? active(n)
        : tab === 1
          ? n.status === "待核实"
          : !active(n) && n.status !== "待核实",
    )
    .filter((n) => !filter || n.layer === layerList[filter - 1])
    .filter((n) => n.text.includes(search))
    .reverse();
  if (editing) {
    const x = editing;
    return (
      <>
        <Field
          label="内容"
          area
          value={x.text}
          on={(text) => edit({ ...x, text })}
        />
        <label>
          记忆层级
          <AppSelect
            value={x.layer}
            onChange={(e) => edit({ ...x, layer: e.target.value as Layer })}
          >
            {layerList.map((k) => (
              <option value={k} key={k}>
                {layers[k]}
              </option>
            ))}
          </AppSelect>
        </label>
        {(["importance", "emotion"] as const).map((k, i) => (
          <label key={k}>
            {i ? "情绪强度" : "重要度"} · {x[k]} / 10
            <input
              type="range"
              min={1}
              max={10}
              value={x[k]}
              onChange={(e) => edit({ ...x, [k]: Number(e.target.value) })}
            />
          </label>
        ))}
        <label>
          有效至 · 留空长期有效
          <input
            type="date"
            value={x.expires}
            onChange={(e) => edit({ ...x, expires: e.target.value })}
          />
        </label>
        <button
          className="primary"
          disabled={!x.text.trim()}
          onClick={() => {
            const updated = remember(
              db,
              { ...x, status: "有效", origin: original ? "本人修订" : "手动" },
              original,
            );
            if (!updated) {
              notify("这条记忆已经存在");
              return;
            }

            if (original) invalidate();
            notify("已保存到" + layers[updated.layer]);
            edit(undefined);
            select(undefined);
            change(0);
            query("");
            save();
          }}
        >
          保存记忆
        </button>
        <button
          onClick={() => {
            edit(undefined);
            select(undefined);
            notify("");
          }}
        >
          取消
        </button>
        {message && <small>{message}</small>}
      </>
    );
  }
  if (tab === 3)
    return (
      <>
        {!b.audit.length && <Blank>写入或修订后会留下操作记录。</Blank>}
        {b.audit.map((a, i) => (
          <div className="mindCard" key={i}>
            <small>{dateLabel(a.t)}</small>
            <strong>{a.action}</strong>
            {a.reason}
            <small>编号 {a.id}</small>
          </div>
        ))}
      </>
    );
  return (
    <>
      {tab === 0 && (
        <>
          <div className="mindActions">
            <Toggle
              label="自动提取"
              value={b.autoLearn}
              on={(autoLearn) => {
                if (!autoLearn) invalidate();
                commit({ autoLearn });
              }}
            />
            <button
              className="soft"
              onClick={() => {
                edit(fact("", layerList[filter - 1] || "long_term"));
                notify("");
              }}
            >
              ＋ 添加记忆
            </button>
          </div>
          <button
            className="auditButton"
            onClick={() => {
              const count = auditCore(db);
              if (count) invalidate();
              save();
              notify("已核对核心记忆，" + count + " 条待核实");
            }}
          >
            检查核心记忆冲突 <ChevronRight size={15} />
          </button>
        </>
      )}
      {tab === 1 && <p>有冲突的条目暂停使用，核实后可修订或归档。</p>}
      {tab === 2 && (
        <p>已遗忘、淡忘、过期和被替代的记忆不参与召回。原聊天仍保留。</p>
      )}
      {message && <small role="status">{message}</small>}
      <input
        type="search"
        placeholder="搜索记忆内容"
        value={search}
        onChange={(e) => query(e.target.value)}
      />
      <Tabs
        options={["全部", "核心", "长期", "近期", "碎片"]}
        index={filter}
        pick={change}
      />
      {rows.map((n) => (
        <div className="mindCard" key={n.t}>
          <div className="mindActions">
            <strong>{layers[n.layer]}</strong>
            <small>
              {active(n)
                ? "热度 " + heat(n)
                : n.status === "有效"
                  ? "已过期"
                  : n.status}
            </small>
          </div>
          <span>{n.text}</span>
          <small>
            {n.origin} · 重要度 {n.importance} · 情绪 {n.emotion}
            {n.expires ? " · 至 " + n.expires : ""}
          </small>
          <Source t={n.source} />
          {n.replacedBy && (
            <small>
              修订后 ·{" "}
              {p.notes.find((x) => x.t === n.replacedBy)?.text ||
                "关联记录已删除"}
            </small>
          )}
          <div className="mindActions">
            <button
              onClick={() => {
                select(n);
                edit({
                  ...n,
                  expires: n.expires && n.expires < ymd() ? "" : n.expires,
                });
                notify("");
              }}
            >
              {tab === 2 ? "重新启用" : "修订"}
            </button>
            {tab !== 2 && (
              <button
                onClick={() => {
                  invalidate();
                  retire(db, n, "已遗忘", "手动移入归档");
                  save();
                }}
              >
                遗忘
              </button>
            )}
          </div>
        </div>
      ))}
      {!rows.length && (
        <Blank>
          {tab === 1 ? "暂无需要核实的记忆" : "这里还没有相符的记忆"}
        </Blank>
      )}
    </>
  );
}
function Relations({ tab, p }: { tab: number; p: Person }) {
  const b = db.mind;
  const [value, type] = state(""),
    [due, date] = state(""),
    [result, write] = state(""),
    [chosen, select] = state<Thread>();
  const mood = emotion(b);
  if (tab === 0)
    return (
      <>
        {(life(b) || mood.t > 0 || p.messages.length > 0) && (
          <div className="mindHero">
            {life(b) && <small>此刻的他 · {life(b)}</small>}
            {mood.t > 0 && (
              <>
                <h2>{mood.label}</h2>
                <span>{mood.thought || "此刻没有特别的心事。"}</span>
                <div className="meters">
                  {[mood.v, mood.a].map((v, i) => (
                    <label key={i}>
                      {i ? "激活度" : "愉悦度"} {v}
                      <meter min="-100" max="100" value={v} />
                    </label>
                  ))}
                </div>
              </>
            )}
            {p.messages.length > 0 && (
              <small>
                交流倾向 · {b.depth}　{calendar(p)}
              </small>
            )}
          </div>
        )}
        <p>本机根据对话估计角色状态，情绪会随时间逐渐平复。</p>
        <details className="mindCard">
          <summary>编辑他的作息</summary>
          {["00–06", "06–09", "09–12", "12–14", "14–18", "18–21", "21–24"].map(
            (t, i) => (
              <Field
                key={t}
                label={t + " 时"}
                value={b.life[i]}
                on={(v) => {
                  b.life[i] = v;
                  save();
                }}
              />
            ),
          )}
        </details>
      </>
    );
  if (tab === 1)
    return (
      <>
        <p>
          从你的表达中整理的印象。推测会标注置信度，否认后不再作为印象使用。
        </p>
        {!b.insights.length && (
          <Blank>聊聊你的喜好、日常习惯或在意的事情吧。</Blank>
        )}
        {b.insights.map((n, i) => (
          <div className="mindCard" key={i}>
            <small>
              {n.category} · {n.state} · 置信度 {n.confidence}%
            </small>
            {n.text}
            <Source t={n.source} />
            <div className="mindActions">
              <button
                onClick={() => {
                  n.state = "认可";
                  n.confidence = 100;
                  record(b, n.source, "认可印象", n.category);
                  save();
                }}
              >
                认可
              </button>
              <button
                onClick={() => {
                  n.state = "否认";
                  n.confidence = 0;
                  record(b, n.source, "否认印象", n.category);
                  save();
                }}
              >
                否认
              </button>
            </div>
          </div>
        ))}
      </>
    );
  const kind = tab === 2 ? "线索" : "期盼";
  return (
    <>
      <Field
        label={tab === 2 ? "还想接着聊的事" : "想一起实现的愿望"}
        value={value}
        on={type}
      />
      <label>
        哪天再问起 · 可选
        <input type="date" value={due} onChange={(e) => date(e.target.value)} />
      </label>
      <button
        className="soft"
        disabled={!value.trim()}
        onClick={() => {
          track(b, value, kind, Date.now(), due);
          type("");
          date("");
          save();
        }}
      >
        添加{kind}
      </button>
      {b.threads
        .filter((x) => x.kind === kind)
        .map((x, i) => (
          <div className="mindCard" key={i}>
            <small>
              {x.state} {x.due && "· " + x.due}
            </small>
            {x.text}
            <Source t={x.source} />
            {x.state === "惦记中" ? (
              chosen === x ? (
                <>
                  <Field label="实际结果" value={result} on={write} />
                  <div className="mindActions">
                    {(tab === 2
                      ? (["已解决"] as const)
                      : (["已实现", "落空"] as const)
                    ).map((v) => (
                      <button
                        key={v}
                        disabled={!result.trim()}
                        onClick={() => {
                          resolve(db, x, v, result);
                          write("");
                          select(undefined);
                          save();
                        }}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <button
                  onClick={() => {
                    select(x);
                    write("");
                  }}
                >
                  记录结果
                </button>
              )
            ) : (
              <p>{x.result}</p>
            )}
            <button
              onClick={() =>
                commit({ threads: b.threads.filter((t) => t !== x) })
              }
            >
              移除{kind}
            </button>
          </div>
        ))}
    </>
  );
}
function Journal({
  tab,
  p,
  open,
}: {
  tab: number;
  p: Person;
  open: (s: string) => void;
}) {
  const b = db.mind;
  if (tab === 1)
    return (
      <>
        <div className="mindHero">
          <small>下一个摘要</small>
          <h2>{p.messages.filter((m) => m.t > b.through).length} / 100</h2>
          <p>
            每满 100
            条自动整理一段，最近七天的摘要参与普通模型聊天。完整原文保留在聊天记录。
          </p>
        </div>
        {b.summaries.map((s) => (
          <details key={s.end} className="mindCard">
            <summary>
              {ymd(s.start)} 至 {ymd(s.end)} · {s.refs.length} 条
            </summary>
            <p>{s.text}</p>
            <Refine
              refs={s.refs}
              accept={(v) => {
                s.text = v;
              }}
            />
            <small>
              {Date.now() - s.end <= 604800000 ? "近七天" : "历史摘要"}
            </small>
          </details>
        ))}
      </>
    );
  if (tab === 2) {
    const rows = p.messages.filter((m) => m.care).reverse();
    return (
      <>
        {!rows.length && (
          <Blank>开启主动关怀后，可在这里查看他因为什么联系你。</Blank>
        )}
        {rows.map((m) => (
          <div key={m.t} className="mindCard">
            <small>{dateLabel(m.t)}</small>
            {m.text}
            <p>缘由 · {m.care?.label}</p>
            <Source t={m.care?.source} />
            <button className="soft" onClick={() => open("继续聊：" + m.text)}>
              接着聊
            </button>
          </div>
        ))}
      </>
    );
  }
  if (tab === 3)
    return (
      <>
        <div className="mindCard">
          <strong>本机共 {p.messages.length} 条消息</strong>
          <button className="soft" onClick={() => open("聊天记录")}>
            搜索聊天原文 <ChevronRight size={16} />
          </button>
        </div>
        <div className="mindCard">
          <strong>记忆来源</strong>
          <p>
            {b.gateway
              ? "当前沿用旧版网关，服务器的人格与本机档案分开保存。"
              : "独立模式使用本机记忆。更换模型时，双方设定、记忆和聊天记录会保留在这个浏览器。"}
          </p>
          <button className="soft" onClick={() => open("设置")}>
            模型与记忆设置
          </button>
        </div>
      </>
    );
  return <SnowJournal p={p} source={(t) => <Source key={t} t={t} />} />;
}
export function MindPanel({
  initialTab = "",
  focused = false,
  p,
  open,
  invalidate,
}: {
  initialTab?: string;
  focused?: boolean;
  invalidate: () => void;
  p: Person;
  open: (s: string) => void;
}) {
  const initialPage = Math.max(
    0,
    pages.findIndex((page) => page.tabs.includes(initialTab)),
  );
  const [page, choose] = state(initialPage),
    [tab, select] = state(
      Math.max(0, pages[initialPage].tabs.indexOf(initialTab)),
    );
  const b = db.mind;
  return (
    <div className="mindPanel">
      {!focused && (
        <div className="mindNav">
          <div className="mindPages">
            {pages.map(({ name, icon: Icon }, i) => (
              <button
                key={name}
                aria-pressed={page === i}
                onClick={() => {
                  choose(i);
                  select(0);
                }}
              >
                <Icon size={19} />
                {name}
              </button>
            ))}
          </div>
          <Tabs options={pages[page].tabs} index={tab} pick={select} />
        </div>
      )}
      <section className="mindBody form" key={page + "-" + tab}>
        {b.gateway && (
          <p className="localNotice">
            本机档案 · 网关聊天使用服务器上的人格与记忆，两边独立保存。
          </p>
        )}
        {page === 0 ? (
          <Persona tab={tab} />
        ) : page === 1 ? (
          <Facts tab={tab} p={p} invalidate={invalidate} />
        ) : page === 2 ? (
          <Relations p={p} tab={tab} />
        ) : (
          <Journal open={open} p={p} tab={tab} />
        )}
      </section>
    </div>
  );
}
