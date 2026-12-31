import QRCode from "qrcode";
import { neteaseAccount } from "./coco/netease/account";
import { qqAccount } from "./coco/qq/account";
import * as neteasePlayback from "./coco/netease/playback";
import * as qqPlayback from "./coco/qq/playback";
import { search } from "./coco/netease/search";
import { dailySongs, personalFm } from "./coco/netease/discovery";
import { playlistDetail } from "./coco/netease/collections";
import * as qq from "./coco/qq/catalog";
import { validId } from "./coco/ids";
import { CatalogError } from "./coco/errors";
import { restore, flush, session } from "./coco/session";
import { connect, send } from "./transport";
import type { Command, Commands, Platform } from "../../src/musicProtocol";
import type { CatalogTrack, UserProfile } from "./coco/types";

const platforms = {
  netease: {
    account: neteaseAccount,
    playback: neteasePlayback,
    search,
    dailySongs,
    personalFm,
    playlistDetail,
  },
  qq: {
    account: qqAccount,
    playback: qqPlayback,
    search: qq.search,
    dailySongs: qq.dailySongs,
    personalFm: qq.personalFm,
    playlistDetail: qq.playlistDetail,
  },
};
const profile = (p: UserProfile | null) =>
  p && { nickname: p.nickname, avatar: p.avatar };
const keys = new Map<Platform, string>();
const limit = 30;
async function run({
  source,
  op,
  id = "",
  offset = 0,
  query = "",
  like,
}: Command): Promise<Commands[keyof Commands]> {
  if (source !== "netease" && source !== "qq") throw new Error();
  const provider = platforms[source];
  const { account, playback } = provider;
  const page = (songs: CatalogTrack[], next?: number) => ({
    tracks: songs
      .filter((t) => validId(source, "song", t.id))
      .map(({ id, title, artist, cover, vip }) => ({
        id,
        title,
        artist,
        cover,
        vip,
      })),
    next,
  });
  if (!Number.isSafeInteger(offset) || offset < 0 || offset > 100000)
    throw new Error();
  if (["lyrics", "stream", "like"].includes(op) && !validId(source, "song", id))
    throw new CatalogError("歌曲编号无效");
  switch (op) {
    case "profile":
      return profile(await account.profile());
    case "qr": {
      keys.delete(source);
      const qr = await account.qrCreate();
      const image =
        qr.image || (await QRCode.toDataURL(qr.url, { width: 384, margin: 3 }));
      keys.set(source, qr.key);
      return { image };
    }
    case "poll": {
      const key = keys.get(source);
      if (!key) return { status: "expired" };
      try {
        const result = await account.qrCheck(key);
        if (result.status === "expired" || result.status === "success")
          keys.delete(source);
        return result.status === "success"
          ? { status: "success", profile: profile(result.profile)! }
          : { status: result.status };
      } catch (e) {
        if (!session.get(source)?.profile) session.clear(source);
        throw e;
      }
    }
    case "logout":
      keys.delete(source);
      await account.logout();
      return null;
    case "search": {
      if (!query.trim() || query.length > 100)
        throw new CatalogError("请输入歌名或歌手");
      const result = await provider.search(query, "song", offset, limit);
      if (result.type !== "song") throw new Error();
      return page(result.items, result.hasMore ? offset + limit : undefined);
    }
    case "playlists":
      return account.userPlaylists();
    case "playlist": {
      if (!validId(source, "playlist", id))
        throw new CatalogError("歌单编号无效");
      const list = await provider.playlistDetail(id, offset, limit);
      return page(list.tracks, list.hasMore ? list.nextOffset : undefined);
    }
    case "daily":
      return page((await provider.dailySongs()).tracks);
    case "fm":
      return page(await provider.personalFm());
    case "stream": {
      const { url, trial } = await playback.songSource(id, "exhigh");
      const link = new URL(url);
      if (
        link.protocol !== "https:" ||
        link.username ||
        link.password ||
        link.port ||
        !/(^|\.)(music\.126\.net|qq\.com|qqmusic\.com)$/.test(link.hostname)
      )
        throw new CatalogError("音乐平台未返回可用的安全播放地址");
      return { url, trial };
    }
    case "lyrics":
      return (await playback.lyrics(id)).lines.map((l) => ({
        at: l.time,
        text: l.text,
      }));
    case "liked":
      return account.likedIds();
    case "like":
      if (typeof like !== "boolean") throw new Error();
      await account.likeSong(id, like);
      return null;
    default:
      throw new Error();
  }
}

// Serialize account changes per platform. Stream and lyric requests stay independent.
const accounts = new Map<Platform, Promise<void>>();
window.addEventListener(
  "message",
  (event) => {
    if (event.data !== "music" || !event.ports[0]) return;
    let restored: Promise<void> | undefined;
    connect(event.ports[0], (input) => {
      const command = JSON.parse(input);
      const { serial, source, op } = command;
      const handle = async () => {
        try {
          await (restored ??= restore().catch(() => {
            restored = undefined;
            throw new CatalogError("音乐账号读取失败，请重试");
          }));
          const result = await run(command).finally(() =>
            flush().catch(() => {
              throw new CatalogError("音乐账号保存失败，请重试");
            }),
          );
          send({ op: "result", serial, result });
        } catch (e) {
          send({
            op: "result",
            serial,
            error:
              e instanceof CatalogError
                ? e.message.slice(0, 120)
                : "音乐服务暂时不可用，请重试",
          });
        }
      };
      if (["profile", "qr", "poll", "logout"].includes(op))
        accounts.set(
          source,
          (accounts.get(source) ?? Promise.resolve()).then(handle),
        );
      else void handle();
    });
    send({ op: "ready" });
  },
  { once: true },
);
