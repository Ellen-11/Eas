import { useEffect, useRef, useState } from "react";
import { Phone, PhoneIncoming, Volume2, VolumeX } from "lucide-react";
import { Avatar } from "./avatar";
import { notices, notifyIncoming } from "./notifications";
import { db, save, type Person } from "./store";

export const callIntervals = [0, 1, 10, 30, 60, 180, 360, 720, 1440];
export function scheduleCall(p: Person) {
  p.nextCall = p.callInterval ? Date.now() + p.callInterval * 60000 : 0;
}

export function CallPreferences({ tryCall }: { tryCall: () => void }) {
  const p = db.people[0];
  return (
    <section className="deviceNote callSettings">
      <label>
        AI 主动来电
        <select
          aria-label="AI 主动来电"
          value={p.callInterval || 0}
          onChange={(e) => {
            p.callInterval = Number(e.target.value);
            scheduleCall(p);
            void save();
          }}
        >
          {callIntervals.map((n) => (
            <option key={n} value={n}>
              {n
                ? "空闲 " + (n >= 60 ? n / 60 + " 小时" : n + " 分钟") + "后"
                : "关闭"}
            </option>
          ))}
        </select>
      </label>
      <p>
        选好即生效，和主动文字消息分开计时。接听后对方先开口，点「说话」才打开麦克风。拒接或
        30 秒未接后，等你再发消息才重新计时。
      </p>
      <p>
        遵循免打扰。应用关闭或被系统挂起时无法来电。接听可能产生模型和朗读费用。
      </p>
      <button className="soft" onClick={tryCall}>
        <PhoneIncoming size={16} />
        体验来电
      </button>
      <small>体验会使用已保存的音色，计入通话记录并重置来电计时。</small>
      {p.calls.length > 0 && (
        <details>
          <summary>最近通话</summary>
          {p.calls.slice(0, 10).map((item, i) => (
            <div className="recentCall" key={i}>
              <span>
                {item.fromMe ? "拨出" : "来电"} ·{" "}
                {new Date(item.t).toLocaleString([], {
                  month: "numeric",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
              <span>
                {item.outcome === "missed"
                  ? "未接"
                  : item.outcome === "declined"
                    ? "已拒接"
                    : item.seconds + " 秒"}
              </span>
            </div>
          ))}
        </details>
      )}
    </section>
  );
}

// A short telephone alert, independent of speech, music and microphone access.
function ring() {
  if (!window.AudioContext || document.hidden) return;
  const ctx = new AudioContext();
  function pulse() {
    if (document.hidden || ctx.state !== "running") return;
    const gain = ctx.createGain();
    gain.connect(ctx.destination);
    const t = ctx.currentTime;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.035, t + 0.05);
    gain.gain.linearRampToValueAtTime(0, t + 0.85);
    for (const hz of [440, 480]) {
      const osc = ctx.createOscillator();
      osc.frequency.value = hz;
      osc.connect(gain);
      osc.start(t);
      osc.stop(t + 0.86);
    }
  }
  void ctx
    .resume()
    .then(pulse)
    .catch(() => {});
  const timer = setInterval(pulse, 3500);
  return () => {
    clearInterval(timer);
    void ctx.close().catch(() => {});
  };
}

type Result = "accept" | "declined" | "missed";
export function IncomingCall({
  resolve,
}: {
  resolve: (result: Result, started: number) => void;
}) {
  const [started] = useState(Date.now);
  const [muted, mute] = useState(false);
  const dialog = useRef<HTMLDivElement>(null);
  const finished = useRef(false);
  const [noticeError, setError] = useState(false);
  function decide(result: Result) {
    if (finished.current) return;
    finished.current = true;
    resolve(Date.now() - started >= 30000 ? "missed" : result, started);
  }
  useEffect(() => {
    dialog.current?.focus({ preventScroll: true });
    const abort = new AbortController();
    if (notices())
      void notifyIncoming(abort.signal).catch(() => {
        if (!abort.signal.aborted) setError(true);
      });
    const expire = () => {
      if (Date.now() - started >= 30000) decide("missed");
    };
    const timeout = setTimeout(
      () => decide("missed"),
      Math.max(0, started + 30000 - Date.now()),
    );
    document.addEventListener("visibilitychange", expire);
    return () => {
      abort.abort();
      clearTimeout(timeout);
      document.removeEventListener("visibilitychange", expire);
    };
  }, []);
  useEffect(() => {
    if (muted) return;
    try {
      return ring();
    } catch {
      mute(true);
    }
  }, [muted]);
  return (
    <div className="shade callStage">
      <div
        className="voiceCall"
        role="dialog"
        aria-label="语音来电"
        aria-modal="true"
        ref={dialog}
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.key === "Escape") decide("declined");
        }}
      >
        <div className="ringLayout">
          <div className="ringHeading">
            <PhoneIncoming size={17} /> 语音来电
          </div>
          <div className="callIdentity" data-active="true">
            <div className="callPortrait">
              <Avatar owner={0} plain size={128} />
              <i />
            </div>
            <strong>{db.people[0].name}</strong>
            <span>邀请你语音通话</span>
          </div>
          <button
            className="ringMute"
            aria-pressed={muted}
            onClick={() => mute(!muted)}
          >
            {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
            {muted ? "恢复响铃" : "静音"}
          </button>
          <div className="callActions">
            <button className="callEnd" onClick={() => decide("declined")}>
              <span>
                <Phone fill="currentColor" />
              </span>
              拒接
            </button>
            <button className="callAccept" onClick={() => decide("accept")}>
              <span>
                <Phone fill="currentColor" />
              </span>
              接听
            </button>
          </div>
          <small>
            {noticeError
              ? "系统通知未送达，请检查通知权限"
              : "接听后可用文字回应"}
          </small>
        </div>
      </div>
    </div>
  );
}
