import { mobile } from "./platform";
import { useBackStep } from "./androidBack";
import { CallPreferences } from "./IncomingCall";
import { formatInterval } from "./IntervalPicker";
import { useEffect, useRef, useState } from "react";
import {
  Bell,
  DatabaseBackup,
  MessageCircleHeart,
  AudioLines,
  Download,
  Upload,
  CloudUpload,
  Play,
} from "lucide-react";
import { createBackup, readBackup, applyBackup } from "./backup";
import * as gh from "./githubBackup";
import { speech, saveSpeech, readAloud, canRecord } from "./speech";
import { notices, notifyCare, toggleNotices } from "./notifications";
import { db } from "./store";
import "./device.css";

export function DeviceLinks({ open }: { open: (target: string) => void }) {
  return (
    <div className="deviceLinks">
      {(
        [
          ["数据备份", DatabaseBackup],
          ["语音设置", AudioLines],
          ["消息通知", Bell],
          ["AI 思考链", MessageCircleHeart],
        ] as const
      ).map(([name, Icon]) => (
        <button key={name} onClick={() => open(name)}>
          <Icon size={20} />
          {name}
        </button>
      ))}
    </div>
  );
}
function issue(e: unknown) {
  return e instanceof Error ? e.message : "操作失败，请检查设备设置";
}
function Check({
  title,
  checked,
  change,
}: {
  title: string;
  checked: boolean;
  change: (v: boolean) => void;
}) {
  return (
    <label className="deviceCheck">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => change(e.target.checked)}
      />
      {title}
    </label>
  );
}
export function NoticePanel({ open }: { open: (name: string) => void }) {
  const [enabled, set] = useState(notices),
    [hint, say] = useState("");
  async function update(turnOn: boolean) {
    try {
      await toggleNotices(turnOn);
      set(notices());
      say(turnOn ? "已开启，系统可能根据专注模式静音。" : "通知已关闭");
    } catch (e) {
      say(issue(e));
    }
  }
  const minutes = db.people[0].auto;
  return (
    <div className="form device">
      <h4>主动消息提醒</h4>
      <p>提醒主动消息和语音来电，隐藏聊天正文。普通聊天回复不会打扰你。</p>
      <button className="primary" onClick={() => update(!enabled)}>
        {enabled ? "关闭系统通知" : "开启系统通知"}
      </button>
      {enabled && (
        <button
          className="soft"
          onClick={() =>
            notifyCare(true)
              .then(() => say("已请求发送测试通知"))
              .catch(() => say("请检查系统通知权限、横幅和免打扰设置"))
          }
        >
          发送测试通知
        </button>
      )}
      {hint && <p role="status">{hint}</p>}
      <div className="deviceNote">
        <strong>
          {minutes ? "空闲 " + formatInterval(minutes) + "后主动联系" : "主动消息尚未开启"}
        </strong>
        <p>
          开启通知后，应用在后台仍运行时也会检查主动消息，可能产生模型费用。系统挂起或关闭后无法定时唤醒。免打扰设置继续生效。
        </p>
        <button className="soft" onClick={() => open("角色人设")}>
          设置主动消息间隔
        </button>
        <button className="soft" onClick={() => open("语音设置")}>
          设置 AI 主动来电
        </button>
      </div>
      <p>
        {mobile ? "请在系统设置中允许 ESE 发送通知并显示横幅。" :
          "请使用 HTTPS。iPhone 或 iPad 请先添加到主屏幕，再从图标打开并授权。是否显示横幅由系统决定。"}
      </p>
    </div>
  );
}
export function SpeechPanel({ tryCall }: { tryCall: () => void }) {
  const [s, set] = useState(speech),
    [hint, say] = useState("");
  const [voices, list] = useState<SpeechSynthesisVoice[]>([]);
  const stop = useRef<() => void>(() => {});
  const [preview, playing] = useState(false);
  useEffect(() => {
    if (mobile) {
      void mobile.then(m => m.voices()).then(list).catch(() => say("系统音色列表不可用，可以尝试默认音色"));
      return () => stop.current();
    }
    const synth = window.speechSynthesis;
    const refresh = () => list(synth?.getVoices() ?? []);
    refresh();
    synth?.addEventListener?.("voiceschanged", refresh);
    return () => {
      stop.current();
      synth?.removeEventListener?.("voiceschanged", refresh);
    };
  }, []);
  function change(v: Partial<typeof s>) {
    stop.current();
    playing(false);
    say("");
    set({ ...s, ...v });
  }
  function field(
    k:
      | "ttsBase"
      | "sttBase"
      | "ttsKey"
      | "sttKey"
      | "sttModel"
      | "ttsModel"
      | "voiceId",
    title: string,
  ) {
    return (
      <label>
        {title}
        <input
          value={s[k]}
          autoComplete="off"
          type={k.endsWith("Key") ? "password" : "text"}
          onChange={(e) =>
            change({
              [k]: e.target.value,
              ...(k === "ttsBase"
                ? { ttsKey: "" }
                : k === "sttBase"
                  ? { sttKey: "" }
                  : {}),
            })
          }
        />
      </label>
    );
  }
  return (
    <div className="form device">
      <CallPreferences tryCall={tryCall} />
      <h4>对方的声音</h4>
      {((s.tts && s.needsTTSKey && !s.ttsKey) ||
        (s.stt && s.needsSTTKey && !s.sttKey)) && (
        <p>请重新填写语音接口密钥。留空保存将改为无密钥请求。</p>
      )}
      <label>
        朗读方式
        <select
          value={s.tts ? "api" : "os"}
          onChange={(e) => change({ tts: e.target.value === "api" })}
        >
          <option value="os">系统朗读</option>
          <option value="api">自定义语音接口</option>
        </select>
      </label>
      {s.tts ? (
        <>
          {field("ttsBase", "朗读基础地址")}
          {field("ttsModel", "朗读模型")}
          {field("voiceId", "音色 ID")}
          {field("ttsKey", "朗读 API Key")}
          <p>
            兼容 OpenAI /audio/speech，发送回复文字并播放返回的 MP3。音色 ID
            请按服务商填写。
          </p>
        </>
      ) : (
        <>
          <label>
            系统音色
            <select
              value={s.voice}
              onChange={(e) => change({ voice: e.target.value })}
            >
              <option value="">跟随系统</option>
              {voices.map((v, i) => (
                <option key={i} value={v.voiceURI}>
                  {v.name} · {v.lang}
                </option>
              ))}
            </select>
          </label>
          <label>
            音调 · {s.pitch.toFixed(1)}
            <input
              type="range"
              min=".5"
              max="2"
              step=".1"
              value={s.pitch}
              onChange={(e) => change({ pitch: +e.target.value })}
            />
          </label>
        </>
      )}
      <label>
        语速 · {s.rate.toFixed(1)} 倍
        <input
          type="range"
          min=".5"
          max="2"
          step=".1"
          value={s.rate}
          onChange={(e) => change({ rate: +e.target.value })}
        />
      </label>
      <button
        className="soft"
        onClick={() => {
          stop.current();
          if (preview) {
            playing(false);
            return;
          }
          say("");
          playing(true);
          stop.current = readAloud(
            "嗨，我在听。今天过得怎么样？",
            s,
            playing,
            say,
          );
        }}
      >
        <Play size={15} />
        {preview ? "停止试听" : "试听声音"}
      </button>
      <h4>听懂我的话</h4>
      <label>
        识别方式
        <select
          value={s.stt ? "api" : "os"}
          onChange={(e) => change({ stt: e.target.value === "api" })}
        >
          <option value="os">{mobile ? "系统语音识别" : "浏览器识别"}</option>
          <option value="api">自定义转写接口</option>
        </select>
      </label>
      <label>
        说话语言
        <select
          value={s.language}
          onChange={(e) => change({ language: e.target.value })}
        >
          {Object.entries({
            "zh-CN": "普通话",
            "zh-TW": "中文（台湾）",
            "en-US": "英语",
            "ja-JP": "日语",
            "ko-KR": "韩语",
          }).map(([id, t]) => (
            <option value={id} key={id}>
              {t}
            </option>
          ))}
        </select>
      </label>
      {s.stt ? (
        <>
          {field("sttBase", "转写基础地址")}
          {field("sttModel", "转写模型")}
          {field("sttKey", "转写 API Key")}
          <p>
            {canRecord()
              ? "通话中点「说话」录音，点「结束」或满 60 秒后上传音频至 /audio/transcriptions。转写文字自动发送，不保留录音。"
              : "当前环境无法录音，请检查麦克风权限或改用系统语音识别。"}
          </p>
        </>
      ) : (
        <p>
          语音识别可能使用设备厂商的网络服务。通话中停顿后自动发送识别文字，普通语音输入只填入草稿。
        </p>
      )}
      <p>
        接口需支持跨域，可能计费。请填写含版本的基础地址，例如
        https://api.openai.com/v1。密钥只留在本次页面，刷新后需重填。
      </p>
      <button
        className="primary"
        onClick={() => {
          try {
            saveSpeech(s);
            say("语音设置已保存");
          } catch (e) {
            say(issue(e));
          }
        }}
      >
        保存语音设置
      </button>
      {hint && (
        <p className="deviceStatus" role="status">
          {hint}
        </p>
      )}
    </div>
  );
}
export function BackupPanel({ cancel }: { cancel: () => void }) {
  const [cloud, switchTab] = useState(false);
  const [p, set] = useState({ ...gh.plan, hours: gh.plan.hours || 24 });
  const [password, unlock] = useState("");
  const [busy, lock] = useState(false),
    [hint, say] = useState("");
  const [, refresh] = useState(0);
  const picker = useRef<HTMLInputElement>(null);
  const alive = useRef(true);
  useEffect(() => {
    const t = setInterval(() => refresh((v) => v + 1), 1500);
    return () => {
      alive.current = false;
      clearInterval(t);
    };
  }, []);
  async function run(task: () => Promise<string>) {
    lock(true);
    say("");
    try {
      say(await task());
    } catch (e) {
      say(issue(e));
    } finally {
      lock(false);
    }
  }
  async function download() {
    if (
      !password &&
      !confirm("未设置密码，导出的文件将包含明文聊天和照片。继续导出？")
    )
      return "";
    const file = await createBackup(password);
    const name = "ESE-" + new Date().toISOString().replace(/[:.]/g, "-") + ".ese";
    if (mobile) {
      await (await mobile).saveBackup(file, name);
      return "备份已保存到所选位置";
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    return "已生成备份，请确认文件已保存";
  }
  async function restore(file: File) {
    const backup = await readBackup(file, password);
    const { data, created } = backup.snapshot;
    const role = data.people[0];
    if (
      !alive.current ||
      !confirm(
        "恢复 " +
          new Date(created).toLocaleString() +
          " 的备份？\n" +
          role.name +
          " · " +
          role.messages.length +
          " 条消息 · " +
          role.notes.length +
          " 条记忆\n" +
          (backup.snapshot.skipMusic
            ? "本次保留当前音乐库。"
            : "音乐库将一并替换。") +
          "将替换本机聊天、设置和其他媒体，关闭主动消息、联网模型与定时备份，并重新加载。此操作无法撤销。",
      )
    )
      return "已取消导入";
    if (gh.busy) throw Error("正在上传，请稍后再试");
    cancel();
    await applyBackup(backup);
    return "已恢复，正在刷新";
  }
  const blocked = busy || gh.busy;
  useBackStep(cloud, () => {
    if (!busy) {
      switchTab(false);
      say("");
    }
  });
  return (
    <div className="form device">
      <div className="deviceSwitch">
        {["本机文件", "GitHub 备份"].map((t, i) => (
          <button
            key={t}
            className={cloud === !!i ? "primary" : "soft"}
            aria-pressed={cloud === !!i}
            disabled={busy}
            onClick={() => {
              switchTab(!!i);
              say("");
            }}
          >
            {i === 1 && <CloudUpload size={16} />}
            {t}
          </button>
        ))}
      </div>
      {!cloud ? (
        <>
          <div className="deviceNote">
            <strong>
              {db.people[0].messages.length} 条消息 ·{" "}
              {db.people[0].notes.length} 条记忆
            </strong>
            <p>
              包含聊天、照片、记忆、手账、动态、主题、模型配置、歌曲和字体。不含密钥、GitHub
              配置、语音和通知偏好。
            </p>
          </div>
          <label>
            文件密码（留空导出明文）
            <input
              type="password"
              autoComplete="off"
              value={password}
              onChange={(e) => unlock(e.target.value)}
              placeholder="加密时至少 10 位"
            />
          </label>
          <button
            className="primary"
            disabled={blocked}
            onClick={() => run(download)}
          >
            <Download size={17} />
            导出全部数据
          </button>
          <button
            className="soft"
            disabled={blocked}
            onClick={() => picker.current?.click()}
          >
            <Upload size={17} />
            导入备份文件
          </button>
          <input
            type="file"
            aria-label="选择备份文件"
            hidden
            accept={mobile ? undefined : ".ese"}
            ref={picker}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void run(() => restore(file));
            }}
          />
          <p>
            仅导入可信的 .ese 文件。导入会覆盖现有记录，请先导出留底。恢复
            GitHub 备份时，先下载仓库里的 .ese 原文件，再填写对应密码并导入。
          </p>
        </>
      ) : (
        <>
          <div className="deviceNote">
            <strong>
              {gh.plan.hours
                ? "定时备份已开启 · " + gh.plan.repo
                : "定时备份未开启"}
            </strong>
            <p>
              {gh.plan.hours
                ? "每 " +
                  gh.plan.hours +
                  " 小时检查到期，" +
                  (gh.plan.remember ? "本机已记住凭据。" : "刷新页面后停止。")
                : "启用时若没有近期备份，会立即上传一次。"}{" "}
              页面运行时检查，重新打开后可补做一次，关闭时无法唤醒。
            </p>
            {gh.last > 0 && (
              <p>上次成功 · {new Date(gh.last).toLocaleString()}</p>
            )}
            {gh.message && <p role="status">{gh.message}</p>}
          </div>
          <label>
            私有仓库
            <input
              placeholder="owner/repo"
              value={p.repo}
              onChange={(e) =>
                set({ ...p, repo: e.target.value.trim(), token: "" })
              }
            />
          </label>
          <label>
            GitHub 令牌
            <input
              type="password"
              autoComplete="off"
              value={p.token}
              onChange={(e) => set({ ...p, token: e.target.value })}
            />
          </label>
          <label>
            备份加密密码
            <input
              type="password"
              autoComplete="off"
              placeholder="至少 10 位，遗失无法恢复"
              value={p.password}
              onChange={(e) => set({ ...p, password: e.target.value })}
            />
          </label>
          <label>
            备份间隔
            <select
              value={p.hours}
              onChange={(e) => set({ ...p, hours: +e.target.value })}
            >
              {[1, 6, 12, 24, 168].map((h) => (
                <option key={h} value={h}>
                  {h >= 24 ? h / 24 + " 天" : h + " 小时"}
                </option>
              ))}
            </select>
          </label>
          <Check
            title="排除音乐库，恢复时保留本机歌曲"
            checked={p.skipMusic}
            change={(skipMusic) => set({ ...p, skipMusic })}
          />
          <Check
            title="在此设备记住令牌和加密密码"
            checked={p.remember}
            change={(remember) => set({ ...p, remember })}
          />
          <p>
            仅在私人设备上勾选。同源脚本可使用本机凭据。请使用仅限目标仓库的
            Contents 读写令牌。每次在默认分支 ese-backups/ 新建加密文件，最多 45
            MB，历史需自行管理。
          </p>
          <button
            className="primary"
            disabled={blocked}
            onClick={() =>
              run(async () => {
                await gh.configure(p);
                return gh.message || "计划已保存，到期后将自动备份";
              })
            }
          >
            启用或更新定时备份
          </button>
          <button
            className="soft"
            disabled={blocked}
            onClick={() =>
              run(async () => {
                await gh.uploadNow(p);
                return "备份已上传";
              })
            }
          >
            立即备份一次
          </button>
          {!!gh.plan.hours && (
            <button
              className="soft"
              onClick={() =>
                run(async () => {
                  await gh.disableBackup();
                  set({ ...p, token: "", password: "", remember: false });
                  return "已关闭并清除本机备份凭据";
                })
              }
            >
              关闭定时备份并清除凭据
            </button>
          )}
        </>
      )}
      {(busy || hint) && (
        <p className="deviceStatus" role="status">
          {busy ? "正在处理…" : hint}
        </p>
      )}
    </div>
  );
}
