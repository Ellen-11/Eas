import { AppSelect } from "./AppSelect";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  NotebookPen,
  PenLine,
  Snowflake,
  X,
} from "lucide-react";
import { Anniversary } from "./Anniversary";
import { Avatar } from "./avatar";
import {
  compose,
  kinds,
  period,
  writeEntry,
  ymd,
  type Entry,
  type Kind,
} from "./mind";
import { db, save, writeWithModel, type Person } from "./store";

type Mark = [number, number];
const atNoon = (date: string) => Date.parse(date + "T12:00:00");
function JournalCalendar({
  entries,
  month,
  move,
  select,
  selected,
}: {
  entries: Entry[];
  month: string;
  move: (m: string) => void;
  select: (date: string) => void;
  selected: string;
}) {
  const [year, number] = month.split("-").map(Number);
  const first = new Date(year, number - 1, 1);
  const dates = new Set(entries.map((e) => ymd(e.t)));
  function shift(n: number) {
    move(ymd(new Date(year, number - 1 + n, 1, 12).getTime()).slice(0, 7));
  }
  return (
    <div className="snowCalendar">
      <div className="mindActions">
        <button aria-label="上个月" onClick={() => shift(-1)}>
          <ChevronLeft size={17} />
        </button>
        <strong>
          {year} 年 {number} 月
        </strong>
        <button
          aria-label="下个月"
          disabled={month >= ymd().slice(0, 7)}
          onClick={() => shift(1)}
        >
          <ChevronRight size={17} />
        </button>
      </div>
      <div className="snowGrid">
        {Array.from("一二三四五六日", (d) => (
          <small key={d}>{d}</small>
        ))}
        {Array.from({ length: new Date(year, number, 0).getDate() }, (_, i) => {
          const date = month + "-" + String(i + 1).padStart(2, "0");
          return (
            <button
              key={date}
              style={
                !i
                  ? { gridColumnStart: ((first.getDay() + 6) % 7) + 1 }
                  : undefined
              }
              aria-label={date + (dates.has(date) ? " 有日记" : "")}
              aria-pressed={date === selected}
              aria-current={date === ymd() ? "date" : undefined}
              disabled={date > ymd()}
              onClick={() => select(date)}
            >
              {i + 1}
              {dates.has(date) && <Snowflake size={11} />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function MarkedText({ entry }: { entry: Entry }) {
  const body = useRef<HTMLDivElement>(null);
  const [selected, select] = useState<Mark>();
  const marks = entry.marks || [];
  useEffect(() => {
    function selection() {
      const el = body.current,
        sel = window.getSelection();
      if (
        !el ||
        !sel?.rangeCount ||
        sel.isCollapsed ||
        !el.contains(sel.anchorNode) ||
        !el.contains(sel.focusNode) ||
        !sel.toString().trim()
      )
        return select(undefined);
      const range = sel.getRangeAt(0);
      const prefix = range.cloneRange();
      prefix.selectNodeContents(el);
      prefix.setEnd(range.startContainer, range.startOffset);
      const start = prefix.toString().length;
      select([start, start + range.toString().length]);
    }
    document.addEventListener("selectionchange", selection);
    return () => document.removeEventListener("selectionchange", selection);
  }, []);
  function update(next: Mark[]) {
    entry.marks = next;
    window.getSelection()?.removeAllRanges();
    select(undefined);
    save();
  }
  function add([a, b]: Mark) {
    const rest = marks.filter(([i, j]) => {
      if (j < a || i > b) return true;
      a = Math.min(a, i);
      b = Math.max(b, j);
      return false;
    });
    update([...rest, [a, b] as Mark].sort((x, y) => x[0] - y[0]));
  }
  const segments: ReactNode[] = [];
  let pos = 0;
  for (const [i, j] of marks) {
    segments.push(
      entry.text.slice(pos, i),
      <mark key={i}>{entry.text.slice(i, j)}</mark>,
    );
    pos = j;
  }
  segments.push(entry.text.slice(pos));
  return (
    <>
      <div className="snowProse" ref={body}>
        {segments}
      </div>
      {selected && (
        <button
          className="markSelection"
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => add(selected)}
        >
          划线
        </button>
      )}
      {!!marks.length && (
        <details className="snowMarks">
          <summary>我的划线 · {marks.length}</summary>
          {marks.map(([i, j], n) => (
            <div key={i}>
              <span>{entry.text.slice(i, j)}</span>
              <button
                aria-label="取消划线"
                onClick={() => update(marks.filter((_, k) => k !== n))}
              >
                <X size={15} />
              </button>
            </div>
          ))}
        </details>
      )}
    </>
  );
}

function WritingSheet({
  children,
  close,
}: {
  children: ReactNode;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-label="写一篇"
      className="snowSheet"
      onCancel={close}
      onKeyDown={(e) => {
        if (e.key === "Escape") e.stopPropagation();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="snowWrite">{children}</div>
    </dialog>
  );
}

// Keep underlines on unchanged passages when editing a saved entry.
function retainedMarks(entry: Entry, text: string) {
  let end = 0;
  const result: Mark[] = [];
  for (const [i, j] of entry.marks || []) {
    const quote = entry.text.slice(i, j);
    const index = text.indexOf(quote, end);
    if (index < 0) continue;
    if (text.indexOf(quote, index + 1) !== -1 && index !== i) continue;
    end = index + quote.length;
    result.push([index, end]);
  }
  return result;
}

function Reader({
  initial,
  close,
  source,
}: {
  initial: Entry;
  close: () => void;
  source: (t: number) => ReactNode;
}) {
  const [entry, setEntry] = useState(initial);
  const saved = db.mind.entries.includes(entry);
  const [draft, edit] = useState<string | undefined>(
    saved ? undefined : entry.text,
  );
  const [busy, loading] = useState(false);
  const [error, notice] = useState("");
  const [method, setMethod] = useState(entry.method);
  const root = useRef<HTMLDivElement>(null);
  const canGenerate = db.endpoint && !db.mind.gateway && entry.refs.length > 0;
  function top() {
    root.current?.closest("section")?.scrollTo(0, 0);
  }
  useLayoutEffect(top, []);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  function back() {
    request.current?.abort();
    if (draft !== undefined && saved) {
      edit(undefined);
      notice("");
      setMethod(entry.method);
    } else close();
  }
  async function generate() {
    loading(true);
    notice("");
    try {
      const controller = new AbortController();
      request.current = controller;
      const result = await writeWithModel(entry, controller.signal);
      if (controller.signal.aborted) return;
      edit(result.text);
      setMethod(result.method);
      top();
    } catch {
      if (!request.current?.signal.aborted)
        notice("生成失败，原稿已保留。请检查模型设置。");
    } finally {
      loading(false);
    }
  }
  function store() {
    if (!draft?.trim()) return;
    const next = { ...entry, text: draft, method };
    if (draft !== entry.text) {
      next.marks = retainedMarks(entry, draft);
      delete next.feedback;
    }
    writeEntry(db.mind, next);
    save();
    setEntry(next);
    edit(undefined);
    notice("");
    top();
  }
  return (
    <div className="snowReader" ref={root}>
      <div className="mindActions">
        <button data-swipe-back onClick={back}>
          <ChevronLeft size={16} />
          {draft !== undefined ? "取消" : "返回目录"}
        </button>
        {draft === undefined ? (
          <button disabled={busy} onClick={() => edit(entry.text)}>
            <PenLine size={15} />
            编辑
          </button>
        ) : (
          <button disabled={busy || !draft.trim()} onClick={store}>
            保存这篇
          </button>
        )}
      </div>
      <div className="snowPaper">
        <small>
          {entry.period}　·　{entry.kind}
        </small>
        {draft === undefined ? (
          <MarkedText entry={entry} />
        ) : (
          <textarea
            aria-label="手账正文"
            value={draft}
            rows={11}
            disabled={busy}
            onChange={(e) => {
              edit(e.target.value);
              setMethod("手动编辑");
            }}
          />
        )}
        <small>{method}</small>
      </div>
      {draft === undefined && (
        <div className="snowFeedback">
          {(["写得真", "写得假"] as const).map((v) => (
            <button
              key={v}
              aria-pressed={entry.feedback === v}
              onClick={() => {
                entry.feedback = entry.feedback === v ? undefined : v;
                save();
              }}
            >
              {v}
            </button>
          ))}
        </div>
      )}
      {canGenerate && (
        <div className="snowRedo">
          <button disabled={busy} onClick={generate}>
            {busy ? "正在写…" : "让他重新写一篇"}
          </button>
          <small>将角色设定和来源原文发送给当前模型</small>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {!!entry.refs.length && (
        <details>
          <summary>来源原文</summary>
          {entry.refs.map(source)}
        </details>
      )}
    </div>
  );
}

export function SnowJournal({
  p,
  source,
}: {
  p: Person;
  source: (t: number) => ReactNode;
}) {
  const b = db.mind;
  const [opened, open] = useState<Entry>();
  const [calendar, toggle] = useState(false);
  const [month, move] = useState(ymd().slice(0, 7));
  const [selected, select] = useState("");
  const [filter, setFilter] = useState<Kind | "">("");
  const [writing, write] = useState(false);
  const [kind, choose] = useState<Kind>("日记");
  const [date, setDate] = useState(ymd());
  const [message, notice] = useState("");
  const [limit, show] = useState(12);
  const entries = b.entries.filter((e) => !filter || e.kind === filter);
  const rows = entries.filter((e) => !selected || ymd(e.t) === selected);
  const root = useRef<HTMLDivElement>(null);
  const scroll = useRef(0);
  function view(e: Entry) {
    scroll.current = root.current?.closest("section")?.scrollTop || 0;
    write(false);
    open(e);
  }
  useLayoutEffect(() => {
    if (!opened) root.current?.closest("section")?.scrollTo(0, scroll.current);
  }, [opened]);
  function create() {
    const time = date === ymd() ? Date.now() : atNoon(date);
    const entry =
      b.entries.find(
        (e) => e.kind === kind && e.period === period(kind, time),
      ) || compose(db, kind, time);
    if (entry) {
      if (filter && filter !== kind) setFilter("");
      if (selected && selected !== ymd(entry.t)) select("");
      view(entry);
    } else notice("这段时间还没有可整理的聊天。");
  }
  if (opened)
    return (
      <Reader initial={opened} close={() => open(undefined)} source={source} />
    );
  return (
    <div className="snowJournal" ref={root}>
      <div
        className="snowCover"
        onClick={(e) => {
          if (e.target === e.currentTarget) toggle(!calendar);
        }}
      >
        <div className="snowPair">
          <Avatar owner={-1} size={60} plain />
          <Avatar owner={0} size={60} plain />
        </div>
        <Anniversary
          value={p.anniversary}
          today={ymd()}
          onChange={(v) => {
            p.anniversary = v;
            save();
          }}
        />
        <button
          className="snowToggle"
          aria-expanded={calendar}
          onClick={() => toggle(!calendar)}
        >
          <CalendarDays size={15} />
          {calendar ? "收起日历" : "展开日历"}
          <ChevronDown size={14} />
        </button>
      </div>
      {calendar && (
        <JournalCalendar
          entries={entries}
          month={month}
          move={(m) => {
            move(m);
            select("");
          }}
          selected={selected}
          select={(day) => {
            const matches = entries.filter((e) => ymd(e.t) === day);
            if (matches.length === 1) view(matches[0]);
            else {
              select(day === selected ? "" : day);
              show(12);
            }
          }}
        />
      )}
      <div className="snowHeading">
        {selected ? (
          <button onClick={() => select("")}>
            {selected}
            <X size={14} />
          </button>
        ) : (
          <strong>最近的日记</strong>
        )}
        <AppSelect
          aria-label="类型筛选"
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value as Kind | "");
            show(12);
          }}
        >
          <option value="">全部</option>
          {kinds.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </AppSelect>
        <button
          aria-expanded={writing}
          onClick={() => {
            setDate(selected || ymd());
            choose(filter || "日记");
            notice("");
            write(!writing);
          }}
        >
          <NotebookPen size={16} />
          写一篇
        </button>
      </div>
      {writing && (
        <WritingSheet close={() => write(false)}>
          <div className="mindActions">
            <label>
              选择日期
              <input
                type="date"
                max={ymd()}
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  notice("");
                }}
              />
            </label>
            <button
              data-swipe-back
              aria-label="取消写作"
              onClick={() => write(false)}
            >
              <X size={18} />
            </button>
          </div>
          <div className="snowKinds">
            {kinds.map((k) => (
              <button
                key={k}
                aria-pressed={kind === k}
                onClick={() => {
                  choose(k);
                  notice("");
                }}
              >
                {k}
              </button>
            ))}
          </div>
          <button
            className="primary"
            disabled={!date || date > ymd()}
            onClick={create}
          >
            打开或整理{kind}
          </button>
          {message && <p role="status">{message}</p>}
        </WritingSheet>
      )}
      {!rows.length && !writing && <div className="bookEmpty">暂无日记</div>}
      <div className="snowScraps">
        {rows.slice(0, limit).map((e) => (
          <button key={e.kind + e.period} onClick={() => view(e)}>
            <small>
              {e.period}　·　{e.kind}
            </small>
            <span>{e.text.slice(0, 140)}</span>
          </button>
        ))}
      </div>
      {rows.length > limit && (
        <button onClick={() => show(limit + 12)}>更早的日记</button>
      )}
      <label className="switchRow">
        自动整理日记、周记、月记和年记
        <input
          type="checkbox"
          checked={b.autoJournal}
          onChange={(e) => {
            b.autoJournal = e.target.checked;
            save();
          }}
        />
      </label>
    </div>
  );
}
