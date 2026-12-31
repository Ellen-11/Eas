import { useEffect, useRef, useState } from "react";
import { Check, Minus, Music2, Plus, X } from "lucide-react";
import { lane, tasks, type Lane, type Pool, type Task } from "./routing";
import "./assignment.css";

const roles = Object.keys(tasks) as Task[];
// Each note sits at the end of its own section of the hand-drawn path.
// Intermediate turns keep the shape independent of the spacing between notes.
const bends: Record<Task, [x: number, y: number, approach: string]> = {
  chat: [44, 27, "C 70 14 59 16"],
  care: [24, 76, "C 25 41 23 56"],
  voice: [72, 146, "C 25 111 83 92"],
  vision: [103, 192, "C 68 166 113 164"],
  memory: [46, 251, "C 94 217 49 210"],
  summary: [62, 298, "C 45 272 46 279"],
  growth: [89, 375, "C 91 332 126 321 109 355 Q 104 364"],
  diary: [35, 422, "C 75 386 28 391"],
  secret: [50, 471, "C 40 442 61 445"],
  dream: [24, 523, "C 42 490 17 501"],
  space: [101, 586, "C 34 553 115 538"],
};
const layout = roles.map((task) => {
  const [x, y, approach] = bends[task];
  return { task, x, y, approach };
});
const curve = [
  "M 84 0",
  ...layout.map(({ x, y, approach }) => `${approach} ${x} ${y}`),
  "Q 94 607 60 618",
].join(" ");

const details: Partial<Record<Task, string>> = {
  vision: "包含图片的对话会交给所选模型回复。",
  memory: "开启自动提取后，本轮原文也会发送给所选模型。",
  voice: "模型负责文字回复，语音识别和朗读由设备完成。",
};

type Selection = { task: Task; model?: Lane };
type Props = {
  pool: Pool;
  update: (part: Partial<Pool>) => void;
  library: () => void;
};

function TaskNote({ active = false }: { active?: boolean }) {
  return (
    <Music2
      className="taskNote"
      aria-hidden="true"
      size={22}
      fill={active ? "currentColor" : "none"}
    />
  );
}

export function ModelAssignment({ pool, update, library }: Props) {
  const [selection, select] = useState<Selection>();
  const names = new Map(pool.sites.map((s) => [s.id, s.name]));
  const rows = layout.map((row) => ({
    ...row,
    models: pool.chain.filter((l) => l.roles.includes(row.task)),
  }));
  return (
    <div className="taskList" style={{ height: 618 }}>
      <svg className="taskCurve" width="128" height="100%" aria-hidden="true">
        <path d={curve} />
      </svg>
      {rows.map(({ task, models, x, y }) => (
        <div
          key={task}
          className="taskRow"
          style={{ top: y - 22, left: x - 22 }}
          role="group"
          aria-label={tasks[task]}
        >
          <button
            className="taskAdd"
            aria-label={tasks[task] + "添加模型"}
            title={"为" + tasks[task] + "添加模型"}
            onClick={() => select({ task })}
          >
            <TaskNote active={models.length > 0} />
          </button>
          <button className="taskLabel" onClick={() => select({ task })}>
            {tasks[task]}
          </button>
          <div className="taskModels">
            {models.map((model) => (
              <button
                key={model.id}
                onClick={() => select({ task, model })}
                aria-haspopup="dialog"
                data-paused={!model.enabled || undefined}
                aria-label={
                  model.model +
                  " · " +
                  names.get(model.site) +
                  (model.enabled ? "" : "（暂停）")
                }
              />
            ))}
          </div>
        </div>
      ))}
      {selection && (
        <AssignmentPicker
          selection={selection}
          pool={pool}
          library={library}
          close={() => select(undefined)}
          apply={(chain) => {
            update({ chain });
            select(undefined);
          }}
        />
      )}
    </div>
  );
}

function AssignmentPicker({
  selection,
  pool,
  close,
  apply,
  library,
}: {
  selection: Selection;
  pool: Pool;
  close: () => void;
  apply: (chain: Lane[]) => void;
  library: () => void;
}) {
  const { task, model } = selection;
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  // Draft only. Preserve existing lane ids, priority, pause state and limits.
  const [options] = useState(() => [
    ...pool.chain,
    ...pool.sites.flatMap((site) =>
      site.models
        .filter(
          (name) =>
            !pool.chain.some((l) => l.site === site.id && l.model === name),
        )
        .map((name) => lane(site.id, name, false)),
    ),
  ]);
  const [chosen, setChosen] = useState(
    () =>
      new Set(
        pool.chain.filter((l) => l.roles.includes(task)).map((l) => l.id),
      ),
  );
  const names = new Map(pool.sites.map((s) => [s.id, s.name]));
  function toggle(id: string) {
    const next = new Set(chosen);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setChosen(next);
  }
  function confirmChoices() {
    const next = options
      .filter((l, i) => i < pool.chain.length || chosen.has(l.id))
      .map((l) => {
        const on = chosen.has(l.id);
        if (on === l.roles.includes(task)) return l;
        return {
          ...l,
          roles: on ? [...l.roles, task] : l.roles.filter((t) => t !== task),
        };
      });
    apply(next);
  }
  function move(to?: Task) {
    if (!model || (to && model.roles.includes(to))) return;
    const remaining = model.roles.filter((t) => t !== task);
    apply(
      pool.chain.map((l) =>
        l.id === model.id
          ? { ...l, roles: to ? [...remaining, to] : remaining }
          : l,
      ),
    );
  }
  return (
    <dialog
      ref={dialog}
      className="assignmentPicker"
      aria-labelledby="assignmentTitle"
      onCancel={close}
      onKeyDown={(e) => {
        if (e.key === "Escape") e.stopPropagation();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="assignmentSheet">
        <div className="assignmentHeading">
          <h3 id="assignmentTitle">{model ? "更换功能" : tasks[task]}</h3>
          <button data-swipe-back aria-label="取消分配更改" onClick={close}>
            <X size={20} />
          </button>
        </div>
        {model ? (
          <>
            <p>
              {model.model} · {names.get(model.site)}
              {!model.enabled && " · 已暂停"}
            </p>
            <div className="assignmentOptions">
              {roles.map((to) => (
                <button
                  key={to}
                  onClick={() => move(to)}
                  disabled={model.roles.includes(to)}
                >
                  <TaskNote active={model.roles.includes(to)} />
                  {tasks[to]}
                  {to === task ? (
                    <Check size={16} />
                  ) : model.roles.includes(to) ? (
                    <small>已分配</small>
                  ) : null}
                </button>
              ))}
            </div>
            <button className="assignmentAction" onClick={() => move()}>
              <Minus size={16} />
              移出{tasks[task]}
            </button>
          </>
        ) : options.length ? (
          <>
            {details[task] && <p>{details[task]}</p>}
            <div className="assignmentOptions">
              {options.map((l) => (
                <button
                  key={l.id}
                  aria-pressed={chosen.has(l.id)}
                  onClick={() => toggle(l.id)}
                >
                  <span>
                    {l.model}
                    {(names.size > 1 || !l.enabled) && (
                      <small>
                        {[
                          names.size > 1 && names.get(l.site),
                          !l.enabled && "已暂停",
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </small>
                    )}
                  </span>
                  {chosen.has(l.id) ? <Check size={18} /> : <Plus size={18} />}
                </button>
              ))}
            </div>
            <button className="assignmentAction" onClick={confirmChoices}>
              完成
            </button>
          </>
        ) : (
          <button className="assignmentAction" onClick={library}>
            <Plus size={17} />
            前往模型库添加模型
          </button>
        )}
      </div>
    </dialog>
  );
}
