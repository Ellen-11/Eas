import { db } from "./store";
export type CardData = {
  signature: string;
  gender: string;
  location: string;
  tags: string;
  cover: string;
  photos: string[];
  liked: boolean;
};
const examples = [
  ["把夏天拍下来，等冬天再看。", "男", "福建 · 厦门", "摄影,骑行,猫咪"],
  ["趁天晴，去看一场展！", "女", "上海", "插画,旅行"],
  ["今天也要晒太阳。", "", "", "猫咪,午睡"],
  ["书里有另一种人生。", "男", "", "电影,阅读"],
  ["戴上耳机就出发。", "女", "", "电台,音乐"],
  ["明天也要一起跑步。", "男", "", "运动"],
  ["最喜欢出去玩了。", "", "", "散步"],
  ["一条小鱼干就很快乐。", "", "", "美食"],
];
export function cardFor(id: number): CardData {
  if (db.cards[id]) return db.cards[id];
  const [signature, gender, location, tags] = (id === -1
    ? ["想把每个晴天都收藏起来。", "女", "浙江 · 杭州", "看海,听歌,旅行"]
    : examples[id]) || ["", "", "", ""];
  return {
    signature,
    gender,
    location,
    tags,
    liked: false,
    cover: id === -1 ? "@1" : id === 0 ? "@0" : id % 2 ? "@3" : "@2",
    photos:
      id === -1 ? ["@3", "@2", "@cat"] : id === 0 ? ["@2", "@cat", "@3"] : [],
  };
}
export const ownerOf = (id: number) => (id === -1 ? db.me : db.people[id]);
export const cardId = (id: number) => "10" + String(520008 + id + 1);
export const tagsOf = (s: string) =>
  s
    .split(/[,，、\s]+/)
    .filter(Boolean)
    .slice(0, 8);
