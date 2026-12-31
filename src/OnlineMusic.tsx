import { useState, useEffect, useRef } from "react";
import {
  ChevronLeft,
  ChevronRight,
  CalendarHeart,
  Heart,
  LogOut,
  Music2,
  Play,
  Plus,
  QrCode,
  Radio,
  Search,
  X,
} from "lucide-react";
import type { Listening } from "./listening";
import {
  platforms,
  type Platform,
  type Profile,
  type Playlist,
  type Song,
  type Page,
} from "./musicProtocol";
import { musicRequest } from "./musicClient";
import "./onlineMusic.css";

type Props = { music: Listening; close: () => void; back: () => void };
type View = {
  op: "search" | "daily" | "fm" | "playlist";
  title: string;
  query?: string;
  id?: string;
};
export function OnlineMusic(props: Props) {
  const [source, setSource] = useState<Platform>(
    props.music.current.online?.source ?? "netease",
  );
  return (
    <div
      className="listenSheet onlineSheet"
      role="dialog"
      aria-label="在线音乐"
    >
      <header>
        <button
          aria-label="返回播放列表"
          data-music-back=""
          onClick={props.back}
        >
          <ChevronLeft size={21} />
        </button>
        <h3>在线音乐</h3>
        <button aria-label="收起" onClick={props.close}>
          <X size={20} />
        </button>
      </header>
      <div className="musicTabs">
        {(["netease", "qq"] as const).map((p) => (
          <button
            key={p}
            aria-pressed={source === p}
            onClick={() => setSource(p)}
          >
            {platforms[p]}
          </button>
        ))}
      </div>
      <Library key={source} {...props} source={source} />
    </div>
  );
}

function Login({
  source,
  done,
  cancel,
}: {
  source: Platform;
  done: (p: Profile) => void;
  cancel: () => void;
}) {
  const [image, setImage] = useState("");
  const [hint, message] = useState("正在获取二维码…");
  const [error, fail] = useState("");
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let alive = true,
      timer = 0;
    const problem = (e: Error) => {
      if (alive) fail(e.message);
    };
    const check = async () => {
      try {
        const result = await musicRequest(source, "poll");
        if (!alive) return;
        if (result.status === "expired") return fail("二维码已失效");
        if (result.status === "success" && result.profile)
          return done(result.profile);
        if (result.status === "scanned") message("已扫码，请在手机上确认登录");
        timer = window.setTimeout(check, 1800);
      } catch (e) {
        problem(e as Error);
      }
    };
    musicRequest(source, "qr")
      .then((qr) => {
        if (!alive) return;
        setImage(qr.image);
        message(
          source === "qq" ? "请用手机 QQ 扫码" : "请用网易云音乐 App 扫码",
        );
        timer = window.setTimeout(check, 1800);
      })
      .catch(problem);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [attempt, source]);
  return (
    <section className="musicLogin">
      <strong>{platforms[source]}登录</strong>
      {image && !error && <img src={image} alt="登录二维码" />}
      <div role="status">{error || hint}</div>
      <p>
        同一部手机可尝试截图后从相册识别。
        <br />
        登录信息加密保存在这台设备上，请勿分享二维码。
      </p>
      <div>
        <button onClick={cancel} data-login-cancel="">
          取消
        </button>
        <button
          onClick={() => {
            setImage("");
            fail("");
            message("正在获取二维码…");
            retry((n) => n + 1);
          }}
        >
          刷新二维码
        </button>
      </div>
    </section>
  );
}

function Library({ music, source, close }: Props & { source: Platform }) {
  const [user, profile] = useState<Profile | null>(null);
  const [checking, check] = useState(true);
  const [login, signIn] = useState(false);
  const [accountVersion, reload] = useState(0);
  const [accountError, setAccountError] = useState("");
  const [lists, setLists] = useState<Playlist[]>();
  const [liked, setLiked] = useState<Set<string>>();
  const [saving, save] = useState("");
  const [keyword, setKeyword] = useState("");
  const [view, setView] = useState<View>();
  const [page, setPage] = useState<Page>();
  const [error, fail] = useState("");
  const [loading, load] = useState(false);
  const current = useRef(0);
  const scroll = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let alive = true;
    check(true);
    setAccountError("");
    musicRequest(source, "profile")
      .then((p) => {
        if (alive) profile(p);
      })
      .catch((e) => {
        if (alive) setAccountError(e.message);
      })
      .finally(() => {
        if (alive) check(false);
      });
    return () => {
      alive = false;
    };
  }, [source, accountVersion]);
  useEffect(() => {
    let alive = true;
    setLists(undefined);
    setLiked(undefined);
    if (user) {
      musicRequest(source, "playlists")
        .then((rows) => {
          if (alive) setLists(rows);
        })
        .catch((e) => {
          if (alive) setAccountError(e.message);
        });
      musicRequest(source, "liked")
        .then((ids) => {
          if (alive) setLiked(new Set(ids));
        })
        .catch(() => {});
    }
    return () => {
      alive = false;
    };
  }, [source, user]);
  function home() {
    current.current++;
    setView(undefined);
    setPage(undefined);
    load(false);
    fail("");
    scroll.current?.scrollTo(0, 0);
  }
  async function show(next: View, offset = 0) {
    const ticket = ++current.current;
    load(true);
    fail("");
    setView(next);
    if (!offset) {
      setPage(undefined);
      scroll.current?.scrollTo(0, 0);
    }
    try {
      const result = await musicRequest(source, next.op, {
        id: next.id,
        query: next.query,
        offset,
      });
      if (ticket !== current.current) return;
      setPage((prev) =>
        offset && prev
          ? { ...result, tracks: [...prev.tracks, ...result.tracks] }
          : result,
      );
    } catch (e) {
      if (ticket === current.current) fail((e as Error).message);
    } finally {
      if (ticket === current.current) load(false);
    }
  }
  async function logout() {
    if (!confirm("退出" + platforms[source] + "并移除本次加入的该平台曲目？"))
      return;
    check(true);
    try {
      await musicRequest(source, "logout");
      music.forget(source);
      home();
      profile(null);
      setAccountError("");
    } catch (e) {
      music.toast((e as Error).message);
    } finally {
      check(false);
    }
  }
  async function favorite(song: Song) {
    const like = !liked?.has(song.id);
    save(song.id);
    try {
      await musicRequest(source, "like", { id: song.id, like });
      const next = new Set(liked);
      if (like) next.add(song.id);
      else next.delete(song.id);
      setLiked(next);
      music.toast(like ? "已添加到我喜欢" : "已取消喜欢");
    } catch (e) {
      music.toast((e as Error).message);
    } finally {
      save("");
    }
  }
  function play(songs: Song[]) {
    music.enqueue(source, songs, songs[0]);
    close();
  }
  if (login)
    return (
      <Login
        source={source}
        cancel={() => {
          signIn(false);
          reload((n) => n + 1);
        }}
        done={(p) => {
          profile(p);
          signIn(false);
          setAccountError("");
          home();
        }}
      />
    );
  return (
    <>
      <form
        className="catalogSearch"
        onSubmit={(e) => {
          e.preventDefault();
          const query = keyword.trim();
          if (query) void show({ op: "search", query, title: "搜索结果" });
        }}
      >
        <Search size={18} />
        <input
          type="search"
          value={keyword}
          maxLength={100}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="搜索歌名、歌手"
          aria-label="搜索歌名、歌手"
        />
        <button type="submit" disabled={!keyword.trim()}>
          搜索
        </button>
      </form>
      <div className="catalogScroll" ref={scroll}>
        {view ? (
          <>
            <div className="musicSection">
              <button onClick={home} aria-label="返回曲库" data-catalog-back="">
                <ChevronLeft size={18} />
                <strong>{view.title}</strong>
              </button>
              {page?.tracks.length ? (
                <button onClick={() => play(page.tracks)}>
                  <Play size={14} />
                  播放全部 ({page.tracks.length})
                </button>
              ) : null}
            </div>
            {page?.tracks.map((song, i) => (
              <div className="queueRow" key={song.id + ":" + i}>
                <button className="queueTrack" onClick={() => play([song])}>
                  <Artwork src={song.cover} />
                  <span>
                    <strong>{song.title}</strong>
                    <span>
                      {song.vip ? "VIP · " : ""}
                      {song.artist}
                    </span>
                  </span>
                </button>
                {liked && (
                  <button
                    className="catalogIcon"
                    disabled={!!saving}
                    aria-pressed={liked.has(song.id)}
                    aria-label={
                      (liked.has(song.id) ? "取消喜欢 " : "喜欢 ") + song.title
                    }
                    onClick={() => favorite(song)}
                  >
                    <Heart
                      size={17}
                      fill={liked.has(song.id) ? "currentColor" : "none"}
                    />
                  </button>
                )}
                <button
                  className="catalogIcon"
                  aria-label={"加入播放列表 " + song.title}
                  onClick={() => music.enqueue(source, [song])}
                >
                  <Plus size={20} />
                </button>
              </div>
            ))}
            {loading ? (
              <p role="status">正在加载…</p>
            ) : error ? (
              <button
                className="musicRetry"
                onClick={() => show(view, page?.next)}
              >
                {error} · 重试
              </button>
            ) : (
              <>
                {!page?.tracks.length && <p>没有找到歌曲</p>}
                {page?.next !== undefined && (
                  <button
                    className="musicRetry"
                    onClick={() => show(view, page.next)}
                  >
                    加载更多
                  </button>
                )}
              </>
            )}
          </>
        ) : (
          <>
            <div className="musicAccount" data-guest={!user}>
              {user ? (
                <>
                  <Artwork src={user.avatar} />
                  <strong>{user.nickname}</strong>
                  <button disabled={checking} onClick={logout}>
                    <LogOut size={15} />
                    退出登录
                  </button>
                </>
              ) : (
                <>
                  <div>
                    <strong>{checking ? "正在检查账号…" : "我的音乐"}</strong>
                    <small>登录后查看喜欢的歌和收藏歌单</small>
                  </div>
                  <button
                    className="importTrack"
                    disabled={checking}
                    onClick={() => signIn(true)}
                  >
                    <QrCode size={16} />
                    扫码登录
                  </button>
                </>
              )}
            </div>
            {accountError && (
              <button
                className="musicRetry"
                onClick={() => reload((n) => n + 1)}
              >
                {accountError} · 重试
              </button>
            )}
            <div className="catalogPicks">
              <button
                onClick={() =>
                  user ? show({ op: "daily", title: "每日推荐" }) : signIn(true)
                }
                disabled={checking}
              >
                <CalendarHeart size={22} />
                每日推荐
                <ChevronRight size={16} />
              </button>
              <button
                onClick={() =>
                  user ? show({ op: "fm", title: "私人电台" }) : signIn(true)
                }
                disabled={checking}
              >
                <Radio size={22} />
                私人电台
                <ChevronRight size={16} />
              </button>
            </div>
            {user && (
              <>
                <div className="musicSection">
                  <strong>我的歌单</strong>
                  <small>{lists?.length ?? ""}</small>
                </div>
                {!lists && !accountError && <p>正在读取歌单…</p>}
                {lists?.length === 0 && <p>还没有歌单</p>}
                {lists?.map((list, i) => (
                  <div className="queueRow" key={list.id + ":" + i}>
                    <button
                      className="queueTrack"
                      onClick={() =>
                        show({ op: "playlist", id: list.id, title: list.name })
                      }
                    >
                      <Artwork src={list.cover} />
                      <span>
                        <strong>{list.name}</strong>
                        <span>
                          {list.liked ? "我喜欢" : list.own ? "创建" : "收藏"}
                          {list.trackCount !== undefined
                            ? " · " + list.trackCount + " 首"
                            : ""}
                        </span>
                      </span>
                      <ChevronRight size={17} />
                    </button>
                  </div>
                ))}
              </>
            )}
            <p>
              由 CoCo Music 提供曲库接入 · GPL-3.0
              <br />
              播放范围以平台授权和账号权益为准
            </p>
          </>
        )}
      </div>
    </>
  );
}
function Artwork({ src }: { src?: string }) {
  return src?.startsWith("https://") ? (
    <img
      className="listenCover"
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      src={src}
    />
  ) : (
    <span className="musicPlaceholder listenCover">
      <Music2 size={19} />
    </span>
  );
}
