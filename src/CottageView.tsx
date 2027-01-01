import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Bath,
  BookOpen,
  ChevronLeft,
  ChevronUp,
  Dumbbell,
  GraduationCap,
  Laptop,
  NotebookTabs,
  Plus,
  Sparkles,
  Trash2,
  Utensils,
  X,
} from "lucide-react";
import { clock, db, save, type Person } from "./store";
import { activities, dayPlan, latestActivity, meals } from "./cottage";
import { CottageRoom } from "./CottageRoom";
import { slime } from "./cottageArt";
import "./cottage.css";

const icons = [
  Utensils,
  Sparkles,
  Bath,
  Dumbbell,
  Laptop,
  GraduationCap,
  BookOpen,
];

const portraits = new Map<boolean, string>();
function portrait(blue: boolean) {
  if (!portraits.has(blue)) {
    const canvas = document.createElement("canvas");
    canvas.width = 36;
    canvas.height = 30;
    const c = canvas.getContext("2d");
    if (c) slime(c, blue, 18, 26);
    portraits.set(blue, canvas.toDataURL());
  }
  return portraits.get(blue);
}

export function SlimeFace({
  blue,
  onClick,
}: {
  blue: boolean;
  onClick: () => void;
}) {
  return (
    <button
      className="slimeFace"
      aria-label={blue ? "我的资料" : "角色资料"}
      onClick={onClick}
    >
      <img alt="" src={portrait(blue)} />
    </button>
  );
}

type Props = {
  person: Person;
  menu: ReactNode;
  exit: () => void;
  send: (text: string, activity: string) => void;
  busy: boolean;
};
export function CottageView({ person, menu, exit, send, busy }: Props) {
  const [folded, fold] = useState(false);
  const [now, tick] = useState(Date.now);
  const [page, setPage] = useState<"今日" | "自定义">("今日");
  const modal = useRef<HTMLDialogElement>(null);
  const home = person.cottage!;
  const plan = dayPlan(home, now);
  const activity = latestActivity(person.messages, now);

  const [dishes, edit] = useState(plan.dishes);
  const [name, setName] = useState("");
  const [request, setRequest] = useState("");
  const taken =
    activities.some((a) => a[0] === name.trim()) ||
    home.extras.some((a) => a.name === name.trim()) ||
    name.trim() === "休息";
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 10000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    edit(dayPlan(home, Date.now()).dishes);
  }, [plan.date]);
  function show(tab: typeof page) {
    setPage(tab);
    edit(plan.dishes);
    modal.current?.showModal();
  }
  const history = person.messages.filter(
    (m) => m.home && m.t >= new Date(plan.date + "T00:00:00").getTime(),
  );
  return (
    <div className={"cabin" + (folded ? " folded" : "")}>
      <header className="cabinBar">
        <button onClick={exit} aria-label="返回聊天">
          <ChevronLeft />
        </button>
        {menu}
        <strong>我们的小屋</strong>
        <button onClick={() => show("今日")}>
          <NotebookTabs size={16} />
          今日
        </button>
        <button
          aria-label={folded ? "展开小屋" : "收起小屋"}
          aria-expanded={!folded}
          onClick={() => fold(!folded)}
        >
          <ChevronUp size={19} />
        </button>
      </header>
      <div className="cabinInside">
        <CottageRoom
          home={home}
          now={now}
          meal={plan.meal}
          activity={activity}
          showMenu={() => show("今日")}
        />
        <div className="cabinActions">
          {activities.map(([label, text], i) => {
            const Icon = icons[i];
            return (
              <button
                key={label}
                data-stop={label}
                disabled={busy}
                title={"发送：" + text}
                onClick={() => send(text, label)}
              >
                <Icon />
                {label}
              </button>
            );
          })}
          <button data-stop="自定义" onClick={() => show("自定义")}>
            <Plus />
            自定义
          </button>
        </div>
      </div>
      <dialog
        className="cabinDialog"
        ref={modal}
        aria-label={page === "今日" ? "小屋今日" : "自定义活动"}
      >
        <header>
          <strong>{page === "今日" ? "小屋今日" : "自定义活动"}</strong>
          <button onClick={() => modal.current?.close()} aria-label="关闭">
            <X size={20} />
          </button>
        </header>
        {page === "今日" ? (
          <>
            <p>
              点地板或家具移动蓝色史莱姆，点黑红史莱姆互动。离开后蓝色史莱姆会停在原地。
            </p>
            <h4>今日菜单 · {plan.date}</h4>
            <p>
              每天自动换菜，也可以自己点菜。
              {db.mind.gateway
                ? "网关模式下仅本机可见。"
                : "菜单会随聊天提供给当前角色。"}
            </p>
            <form
              key={plan.date}
              onSubmit={(e) => {
                e.preventDefault();
                home.menu = {
                  date: plan.date,
                  dishes: dishes.map((s) => s.trim()),
                };
                save();
                modal.current?.close();
              }}
            >
              {meals.map((meal, i) => (
                <label key={meal}>
                  {meal}
                  <input
                    maxLength={60}
                    value={dishes[i]}
                    onChange={(e) =>
                      edit(dishes.map((s, j) => (i === j ? e.target.value : s)))
                    }
                  />
                </label>
              ))}
              <button
                className="cabinSave"
                disabled={dishes.some((s) => !s.trim())}
              >
                保存菜单
              </button>
            </form>
            <h4>一起做过的事</h4>
            {history.length ? (
              history.map((m) => (
                <p key={m.t}>
                  <time>{clock(m.t)}</time>　{m.home}
                </p>
              ))
            ) : (
              <p>点选活动，就能邀请黑红史莱姆一起参加。</p>
            )}
            <h4>黑红史莱姆的模拟日常</h4>
            {plan.routine.map(([h, task]) => (
              <p key={h}>
                <time>{String(h).padStart(2, "0")}:00</time>　{task}
              </p>
            ))}
          </>
        ) : (
          <>
            <p>点击已保存的活动，就会把邀请发到当前聊天。</p>
            {home.extras.map((item) => (
              <div className="cabinExtra" key={item.name}>
                <button
                  disabled={busy}
                  onClick={() => {
                    modal.current?.close();
                    send("一起" + item.name + "吧。" + item.request, item.name);
                  }}
                >
                  <b>{item.name}</b>
                  <span>{item.request}</span>
                </button>
                <button
                  aria-label={"删除" + item.name}
                  onClick={() => {
                    home.extras = home.extras.filter((a) => a !== item);
                    save();
                  }}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
            <h4>新增活动</h4>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!name.trim() || taken) return;
                home.extras.push({
                  name: name.trim(),
                  request: request.trim(),
                });
                setName("");
                setRequest("");
                save();
              }}
            >
              <input
                aria-label="活动名称"
                placeholder="活动名称，例如 睡前故事"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={12}
              />
              <textarea
                aria-label="陪伴方式"
                placeholder="希望 TA 怎么陪你？例如 给我讲一个小熊的故事。"
                rows={3}
                maxLength={200}
                value={request}
                onChange={(e) => setRequest(e.target.value)}
              />
              {taken && <p>这个活动已存在，换个名字吧。</p>}
              <button className="cabinSave" disabled={!name.trim() || taken}>
                保存活动
              </button>
            </form>
          </>
        )}
      </dialog>
    </div>
  );
}
