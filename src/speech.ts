import { mobile } from "./platform";
import { baseUrl } from "./routing";

const defaults = {
  language: "zh-CN",
  voice: "",
  rate: 1,
  pitch: 1,
  tts: false,
  needsTTSKey: false,
  needsSTTKey: false,
  ttsBase: "https://api.openai.com/v1",
  ttsModel: "tts-1",
  voiceId: "alloy",
  stt: false,
  sttBase: "https://api.openai.com/v1",
  sttModel: "whisper-1",
};
export type SpeechSettings = typeof defaults & {
  ttsKey: string;
  sttKey: string;
};
const prefKey = "ese:speech";
function load(): SpeechSettings {
  try {
    return {
      ...defaults,
      ...JSON.parse(localStorage.getItem(prefKey) || "{}"),
      ttsKey: "",
      sttKey: "",
    };
  } catch {
    return { ...defaults, ttsKey: "", sttKey: "" };
  }
}
export let speech = load();
export function saveSpeech(next: SpeechSettings) {
  const { ttsKey, sttKey, ...pref } = next;
  if (pref.tts) {
    pref.ttsBase = baseUrl(pref.ttsBase);
    if (!pref.ttsModel.trim() || !pref.voiceId.trim())
      throw Error("请填写朗读模型和音色 ID");
  }
  if (pref.stt) {
    pref.sttBase = baseUrl(pref.sttBase);
    if (!pref.sttModel.trim()) throw Error("请填写转写模型");
  }
  pref.needsTTSKey = !!ttsKey.trim();
  pref.needsSTTKey = !!sttKey.trim();
  localStorage.setItem(prefKey, JSON.stringify(pref));
  speech = { ...pref, ttsKey, sttKey };
}
async function request(
  url: string,
  key: string,
  body: string | FormData,
  signal: AbortSignal,
) {
  const headers = new Headers();
  if (key.trim()) headers.set("Authorization", "Bearer " + key.trim());
  if (typeof body === "string") headers.set("Content-Type", "application/json");
  const res = await fetch(url, {
    method: "POST",
    body,
    headers,
    signal: AbortSignal.any([signal, AbortSignal.timeout(60000)]),
    credentials: "omit",
    redirect: "error",
    referrerPolicy: "no-referrer",
  });
  if (!res.ok)
    throw Error("语音接口返回 " + res.status + "，请检查密钥、地址和模型");
  return res;
}
export function speechError(e: unknown) {
  if (e instanceof DOMException && e.name === "NotAllowedError")
    return "未获麦克风或播放权限，请检查系统设置";
  return e instanceof Error && e.name === "Error"
    ? e.message
    : "语音服务不可用，请检查网络、跨域权限和设备设置";
}
export function readAloud(
  text: string,
  config: SpeechSettings,
  onActive: (v: boolean) => void,
  onError: (msg: string) => void,
) {
  const ctrl = new AbortController();
  let audio: HTMLAudioElement | undefined, url: string | undefined;
  function stop() {
    if (ctrl.signal.aborted) return;
    ctrl.abort();
    if (audio) audio.pause();
    if (url) URL.revokeObjectURL(url);
    if (!config.tts && mobile) void mobile.then(m => m.silenceVoice()).catch(() => {});
    else if (!config.tts) window.speechSynthesis?.cancel();
    onActive(false);
  }
  function fail(e: unknown) {
    if (ctrl.signal.aborted) return;
    stop();
    onError(speechError(e));
  }
  async function play() {
    if (!config.tts && mobile) {
      const device = await mobile;
      if (ctrl.signal.aborted) return;
      onActive(true);
      await device.speak(text, config, ctrl.signal);
      if (!ctrl.signal.aborted) {
        ctrl.abort();
        onActive(false);
      }
      return;
    }
    if (!config.tts) {
      if (!window.speechSynthesis) throw Error("此设备不支持系统朗读");
      const u = new SpeechSynthesisUtterance(text);
      const voice = speechSynthesis
        .getVoices()
        .find((v) => v.voiceURI === config.voice);
      if (voice) u.voice = voice;
      u.lang = voice?.lang || config.language;
      u.rate = config.rate;
      u.pitch = config.pitch;
      u.onstart = () => {
        if (!ctrl.signal.aborted) onActive(true);
      };
      u.onend = stop;
      u.onerror = () => fail(Error("系统朗读失败，请检查音色"));
      speechSynthesis.speak(u);
      return;
    }
    if (config.needsTTSKey && !config.ttsKey.trim())
      throw Error("请在语音设置中重新填写朗读密钥");
    const res = await request(
      baseUrl(config.ttsBase) + "/audio/speech",
      config.ttsKey,
      JSON.stringify({
        input: text,
        model: config.ttsModel.trim(),
        voice: config.voiceId.trim(),
        speed: config.rate,
        response_format: "mp3",
      }),
      ctrl.signal,
    );
    const data = await res.blob();
    if (ctrl.signal.aborted) return;
    url = URL.createObjectURL(data);
    audio = new Audio(url);
    audio.onended = stop;
    audio.onerror = () => fail(Error("无法播放接口返回的音频"));
    audio.onplaying = () => {
      if (!ctrl.signal.aborted) onActive(true);
    };
    await audio.play();
  }
  void play().catch(fail);
  return stop;
}
export const canRecord = () =>
  !!navigator.mediaDevices?.getUserMedia &&
  typeof MediaRecorder !== "undefined";
export function recordTurn(
  config: SpeechSettings,
  transcribing: () => void,
  done: (text: string) => void,
  fail: (message: string) => void,
) {
  const ctrl = new AbortController();
  let recorder: MediaRecorder | undefined;
  let stream: MediaStream | undefined;
  let timer: number | undefined;
  function release() {
    clearTimeout(timer);
    stream?.getTracks().forEach((t) => t.stop());
  }
  function abort() {
    ctrl.abort();
    if (recorder?.state === "recording") recorder.stop();
    release();
  }
  function error(e: unknown) {
    if (ctrl.signal.aborted) return;
    abort();
    fail(speechError(e));
  }
  function stop() {
    if (recorder?.state === "recording") recorder.stop();
    else if (!recorder) error(Error("录音尚未开始，请重新说话"));
  }
  async function start() {
    if (config.needsSTTKey && !config.sttKey.trim())
      throw Error("请在语音设置中重新填写转写密钥");
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (ctrl.signal.aborted) {
      release();
      return;
    }
    const chunks: Blob[] = [];
    const rec = (recorder = new MediaRecorder(stream));
    rec.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    rec.onerror = () => error(Error("录音失败，请重试"));
    rec.onstop = () => {
      release();
      if (ctrl.signal.aborted) return;
      transcribing();
      async function send() {
        if (!chunks.length) throw Error("未录到声音，请重试");
        const mime = (chunks[0].type || rec.mimeType).split(";")[0];
        const ext = mime.includes("mp4")
          ? "mp4"
          : mime.includes("ogg")
            ? "ogg"
            : "webm";
        const form = new FormData();
        form.append("file", new Blob(chunks, { type: mime }), "voice." + ext);
        form.append("model", config.sttModel.trim());
        form.append("language", config.language.split("-")[0]);
        const res = await request(
          baseUrl(config.sttBase) + "/audio/transcriptions",
          config.sttKey,
          form,
          ctrl.signal,
        );
        const result = await res.json();
        if (typeof result.text !== "string" || !result.text.trim())
          throw Error("没有听清，请再说一次");
        if (!ctrl.signal.aborted) done(result.text.trim());
      }
      void send().catch(error);
    };
    rec.start();
    timer = window.setTimeout(stop, 60000);
  }
  void start().catch(error);
  return { abort, stop };
}
