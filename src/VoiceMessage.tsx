import { useEffect, useRef, useState, type PointerEvent } from "react";
import { AudioLines, Mic, Pause, Play, X } from "lucide-react";
import "./voiceMessage.css";

import type { VoiceClip } from "./voiceClip";
type Press = {
  id: number;
  x: number;
  y: number;
  timer: number;
  held: boolean;
  cancel: boolean;
  recorder?: MediaRecorder;
  started?: number;
  elapsed?: number;
};

let playing: HTMLAudioElement | undefined;
const stopMic = (stream: MediaStream) =>
  stream.getTracks().forEach((t) => t.stop());

export function useVoicePress(
  send: (clip: VoiceClip) => void,
  toast: (text: string) => void,
  enabled: boolean,
) {
  const press = useRef<Press | undefined>(undefined);
  const suppressClick = useRef(false);
  const [status, show] = useState("");
  function finish(submit: boolean) {
    const session = press.current;
    if (!session) return;
    press.current = undefined;
    clearTimeout(session.timer);
    show("");
    const recorder = session.recorder;
    if (!recorder) {
      if (session.held && submit) toast("麦克风准备好后，请重新长按录音");
      return;
    }
    const elapsed = (session.elapsed = performance.now() - session.started!);
    if (!submit || session.cancel || elapsed < 300) {
      recorder.onstop = null;
      if (submit && !session.cancel) toast("录音时间太短");
    }
    if (recorder.state !== "inactive") recorder.stop();
    stopMic(recorder.stream);
  }

  useEffect(() => {
    const cancel = () => finish(false);
    const hide = () => {
      if (document.hidden) cancel();
    };
    if (!enabled) cancel();
    window.addEventListener("blur", cancel);
    window.addEventListener("pagehide", cancel);
    document.addEventListener("visibilitychange", hide);
    return () => {
      cancel();
      window.removeEventListener("blur", cancel);
      window.removeEventListener("pagehide", cancel);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [enabled]);

  async function record(session: Press) {
    session.held = suppressClick.current = true;
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      finish(false);
      toast("当前环境无法录音，请使用支持麦克风的浏览器或新版 App");
      return;
    }
    show("正在打开麦克风…");
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (press.current !== session) return stopMic(stream);
      playing?.pause();
      const recording = new MediaRecorder(stream, {
        audioBitsPerSecond: 32000,
      });
      const chunks: Blob[] = [];
      recording.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      recording.onerror = () => {
        recording.onstop = null;
        if (press.current === session) finish(false);
        toast("录音失败，请重试");
      };
      recording.onstop = () => {
        if (press.current === session) {
          finish(false);
          return toast("录音中断，未发送");
        }
        const blob = new Blob(chunks, {
          type: chunks[0]?.type || recording.mimeType,
        });
        if (!blob.size) return toast("没有录到声音，请重试");
        send({
          blob,
          seconds: Math.max(1, Math.round(session.elapsed! / 1000)),
        });
      };
      recording.start();
      session.recorder = recording;
      session.started = performance.now();
      show(session.cancel ? "松开取消" : "松开发送，向上滑动取消");
    } catch (error) {
      if (stream) stopMic(stream);
      if (press.current !== session) return;
      finish(false);
      toast(
        error instanceof DOMException && error.name === "NotAllowedError"
          ? "请允许使用麦克风后再长按录音"
          : "无法打开麦克风，请检查设备和权限",
      );
    }
  }

  type PressEvent = PointerEvent<HTMLTextAreaElement>;
  return {
    status,
    handlers: {
      onPointerDown(e: PressEvent) {
        if (!enabled || !e.isPrimary || e.button !== 0 || press.current) return;
        suppressClick.current = false;
        const session: Press = {
          id: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          held: false,
          cancel: false,
          timer: window.setTimeout(() => void record(session), 380),
        };
        press.current = session;
        e.currentTarget.setPointerCapture(e.pointerId);
      },
      onPointerMove(e: PressEvent) {
        const session = press.current;
        if (!session || e.pointerId !== session.id) return;
        const up = session.y - e.clientY;
        if (!session.held) {
          if (Math.hypot(up, session.x - e.clientX) > 12) finish(false);
          return;
        }
        session.cancel = up > 52;
        if (session.recorder)
          show(session.cancel ? "松开取消" : "松开发送，向上滑动取消");
      },
      onPointerUp(e: PressEvent) {
        const session = press.current;
        if (e.pointerId !== session?.id) return;
        finish(session.y - e.clientY <= 52);
      },
      onPointerCancel() {
        finish(false);
      },
      onLostPointerCapture(e: PressEvent) {
        if (e.pointerId === press.current?.id) finish(false);
      },
      onContextMenu(e: React.MouseEvent) {
        if (press.current || suppressClick.current) e.preventDefault();
      },
      onClick(e: React.MouseEvent<HTMLTextAreaElement>) {
        if (suppressClick.current) {
          e.preventDefault();
          e.currentTarget.blur();
        }
      },
    },
  };
}

export function RecordingHint({ status }: { status: string }) {
  const Icon = status === "松开取消" ? X : Mic;
  return (
    <div className="recordingHint" role="status">
      <Icon size={22} />
      {status}
    </div>
  );
}

export function VoiceMessage({
  clip,
  menu,
}: {
  clip: VoiceClip;
  menu?: () => void;
}) {
  const [active, setActive] = useState(false);
  const [failed, fail] = useState(false);
  const player = useRef<HTMLAudioElement | undefined>(undefined);
  useEffect(
    () => () => {
      const audio = player.current;
      if (!audio) return;
      if (playing === audio) playing = undefined;
      audio.pause();
      URL.revokeObjectURL(audio.src);
      player.current = undefined;
    },
    [clip.blob],
  );
  function toggle() {
    let audio = player.current;
    if (!audio) {
      audio = player.current = new Audio(URL.createObjectURL(clip.blob));
      audio.onplaying = () => setActive(true);
      audio.onpause = audio.onended = () => setActive(false);
    }
    if (!audio.paused) return audio.pause();
    playing?.pause();
    playing = audio;
    fail(false);
    audio.play().catch((e) => {
      if (e.name !== "AbortError") fail(true);
    });
  }
  return (
    <button
      className="voiceMessage"
      aria-label={`${active ? "暂停" : "播放"}语音，${clip.seconds}秒`}
      onClick={toggle}
      onContextMenu={
        menu &&
        ((event) => {
          event.preventDefault();
          menu();
        })
      }
    >
      {active ? <Pause size={17} /> : <Play size={17} />}
      <AudioLines size={24} />
      {failed ? "播放失败" : clip.seconds + "″"}
    </button>
  );
}
