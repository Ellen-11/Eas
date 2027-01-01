import { liveStatus, solo, type Point } from "./cottageLife";
import { ymd } from "./mind";
import type { Message, Person } from "./store";

export type Cottage = {
  player?: Point;
  extras: { name: string; request: string }[];
  menu?: { date: string; dishes: string[] };
};

export const activities = [
  [
    "吃饭",
    "我饿啦，今天做了什么好吃的？",
    "给你盛好啦，趁热吃。",
    /我饿|肚子饿|想吃饭|开饭|一起吃饭/,
  ],
  [
    "洗漱",
    "陪我一起洗漱吧。",
    "牙膏挤好了，蓝色的杯子是你的，我们一起刷牙吧。",
    /去洗漱|一起洗漱|去刷牙/,
  ],
  [
    "沐浴",
    "我想洗个澡。",
    "给你留了条蓬松的大浴巾。水温试一下，喜欢再进去泡。",
    /想洗个?澡|去洗澡|想泡澡|去沐浴/,
  ],
  [
    "健身",
    "陪我运动一会儿吧。",
    "垫子铺好了！跟我一起慢慢伸个懒腰，先热热身。",
    /一起健身|去健身|陪我运动|想运动/,
  ],
  [
    "工作",
    "我要开始工作啦，陪陪我吧。",
    "把热茶放你旁边啦。我会安静地陪着你，先从哪件事开始？",
    /开始工作|要工作|去工作|陪我工作/,
  ],
  [
    "学习",
    "陪我学习一会儿吧。",
    "台灯调亮啦。你先看一小节，待会儿讲给我听好不好？",
    /陪我学习|去学习|开始学习|要学习/,
  ],
  [
    "看书",
    "我们一起看书吧。",
    "我把靠垫挪到窗边了。挨着我坐吧，今天读哪本？",
    /一起看书|去看书|想看书|陪我看书/,
  ],
] as const;

export function detectActivity(text: string) {
  if (/不想|不要|没|明天|昨天|等会|待会|再说/.test(text)) return;
  if (/吃完了|洗完了|结束了|休息一下/.test(text)) return "休息";
  return activities.find((a) => a[3].test(text))?.[0];
}

const recipes = [
  [
    "玉米粥、蒸蛋",
    "蓝莓松饼、牛奶",
    "南瓜粥、小笼包",
    "鸡蛋吐司、豆浆",
    "鲜虾小馄饨",
  ],
  [
    "番茄牛腩饭、炒时蔬",
    "香菇鸡肉面",
    "糖醋排骨、紫菜汤",
    "照烧鸡腿饭",
    "菌菇烩饭、玉米汤",
  ],
  ["草莓布丁", "热可可、曲奇", "红豆小丸子", "蜜桃酸奶", "桂花米糕"],
  [
    "莲藕排骨汤、清炒菜心",
    "番茄鸡蛋面",
    "咖喱土豆饭",
    "清蒸鲈鱼、冬瓜汤",
    "萝卜炖牛肉、米饭",
  ],
];
export const meals = ["早餐", "午餐", "下午茶", "晚餐"];
export function dayPlan(home: Cottage | undefined, time: number) {
  const date = ymd(time);
  const day = Math.floor(Date.parse(date) / 86400000);
  const hour = new Date(time).getHours();
  const dishes =
    home?.menu?.date === date
      ? home.menu.dishes
      : recipes.map((choices, i) => choices[(day * (i + 1)) % choices.length]);
  const slot = hour < 10 ? 0 : hour < 14 ? 1 : hour < 17 ? 2 : 3;
  const routine = [
    [0, "留了一盏小夜灯"],
    [7, "拉开窗帘，准备早餐"],
    [9, "给窗边的绿植浇水"],
    [11, "系上围裙，准备午餐"],
    [14, "泡了一壶果茶"],
    [16, "整理了书架"],
    [17, "在厨房准备晚餐"],
    [20, "把浴巾叠好"],
    [22, "点亮了床头灯"],
  ] as const;
  return {
    date,
    dishes,
    slot,
    meal: meals[slot] + " · " + dishes[slot],
    routine: routine.filter(([h]) => h <= hour),
  };
}
export function latestActivity(rows: Message[], time: number) {
  return [...rows]
    .reverse()
    .find((m) => m.home && time - m.t < 3600000 && ymd(m.t) === ymd(time));
}

export function homeContext(p: Person, inside: boolean, rows: Message[]) {
  if (!inside && !p.cottage) return;
  const now = Date.now();
  const { date, dishes, routine } = dayPlan(p.cottage, now);
  return {
    日期: date,
    当前场景: inside ? "小屋内，黑红史莱姆是你，蓝色史莱姆是用户" : "小屋外",
    黑红史莱姆当前行动:
      (inside && p.cottage && liveStatus.get(p.cottage)) || solo(now).label,
    蓝色史莱姆: inside ? "仅由用户控制，禁止替用户行动" : "离线挂机",
    今日参考菜单: Object.fromEntries(meals.map((meal, i) => [meal, dishes[i]])),
    你在小屋的模拟日常: routine.map(([h, text]) => h + "时" + text),
    近期一起做的事: rows
      .filter((m) => m.home && ymd(m.t) === date)
      .slice(-6)
      .map((m) => m.home),
  };
}

export function localCare(p: Person, text: string, activity?: string) {
  const plan = dayPlan(p.cottage, Date.now());
  const item = activities.find((a) => a[0] === activity);
  if (item) return (activity === "吃饭" ? plan.meal + "。" : "") + item[2];
  if (activity === "休息") return "过来靠一靠吧，我把小毯子拿来了。";
  if (activity)
    return "好呀，一起" + activity + "吧。给你留了身边的位置，慢慢来。";
  if (/今天.*(干了|做了).*什么|今天忙什么/.test(text) && !/吃|饭|菜/.test(text))
    return (
      "今天我" +
      plan.routine
        .slice(-2)
        .map((r) => r[1])
        .join("，还") +
      "。你呢？"
    );
  if (/吃什么|什么菜|做了什么.*吃|菜单|什么饭/.test(text)) {
    const index = meals.findIndex((name) => text.includes(name));
    return (
      (index < 0 ? plan.meal : meals[index] + " · " + plan.dishes[index]) +
      "，要不要一起吃？"
    );
  }
  if (/好累|累坏了/.test(text))
    return "我给你倒了杯温水。先在地毯上躺一会儿，我陪你。";
}
