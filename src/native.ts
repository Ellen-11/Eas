import { App } from "@capacitor/app";
import { Capacitor, registerPlugin } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import { LocalNotifications } from "@capacitor/local-notifications";
import { SpeechRecognition } from "@capacitor-community/speech-recognition";
import { TextToSpeech } from "@capacitor-community/text-to-speech";
import type { SpeechSettings } from "./speech";

export const onResume = (wake: () => void) => App.addListener("resume", wake);

const Documents = registerPlugin<{
  save(options: { name: string }): Promise<void>;
}>("BackupDocument");
export const onBack = (handler: () => void) =>
  App.addListener("backButton", handler);
export const minimize = () => App.minimizeApp();

const channelId = "ese-care";
export async function allowNotifications(request = false) {
  const status = request
    ? await LocalNotifications.requestPermissions()
    : await LocalNotifications.checkPermissions();
  if (status.display !== "granted") return false;
  if (Capacitor.getPlatform() === "android") {
    await LocalNotifications.createChannel({
      id: channelId,
      name: "主动消息与语音来电",
      importance: 4,
      visibility: 0,
    });
  }
  return true;
}

export async function notify(body: string, signal?: AbortSignal) {
  if (signal?.aborted) return;
  if (!(await allowNotifications()))
    throw Error("请在系统设置中允许 ESE 发送通知");
  if (signal?.aborted) return;
  const id = signal ? (Date.now() % 2000000000) + 2 : 1;
  await LocalNotifications.schedule({
    notifications: [
      { id, title: "ESE", body, channelId, smallIcon: "ic_stat_ese" },
    ],
  });
  if (signal) {
    const clear = () =>
      void LocalNotifications.removeDeliveredNotificationsById({
        ids: [id],
      }).catch(() => {});
    if (signal.aborted) clear();
    else signal.addEventListener("abort", clear, { once: true });
  }
}

// Use bounded chunks instead of converting the entire music archive to base64.
export async function saveBackup(file: Blob, name: string) {
  const path = "ese-export/" + name;
  const directory = Directory.Cache;
  try {
    const chunk = 3 * 256 * 1024;
    for (let offset = 0; offset < file.size; offset += chunk) {
      const data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(Error("读取备份失败"));
        reader.onload = () => resolve(String(reader.result).split(",")[1]);
        reader.readAsDataURL(file.slice(offset, offset + chunk));
      });
      if (!offset)
        await Filesystem.writeFile({ path, directory, data, recursive: true });
      else await Filesystem.appendFile({ path, directory, data });
    }
    await Documents.save({ name });
  } finally {
    await Filesystem.deleteFile({ directory, path }).catch(() => {});
  }
}

export async function cleanExports() {
  const directory = Directory.Cache;
  const { files } = await Filesystem.readdir({ path: "ese-export", directory });
  for (const file of files)
    if (
      /^ESE-[\dTZ-]+\.ese$/.test(file.name) &&
      Date.now() - file.mtime > 300000
    )
      await Filesystem.deleteFile({
        path: "ese-export/" + file.name,
        directory,
      });
}

export async function voices() {
  return (await TextToSpeech.getSupportedVoices()).voices;
}

export const silenceVoice = () => TextToSpeech.stop();
export async function speak(
  text: string,
  config: SpeechSettings,
  signal: AbortSignal,
) {
  const available = config.voice ? await voices() : [];
  const index = available.findIndex((v) => v.voiceURI === config.voice);
  if (signal.aborted) return;
  await TextToSpeech.speak({
    text,
    lang: available[index]?.lang || config.language,
    pitch: config.pitch,
    rate: config.rate,
    voice: index < 0 ? undefined : index,
  });
}

export const stopListening = () => SpeechRecognition.stop();
export async function recognize(
  language: string,
  signal: AbortSignal,
  started: () => void,
) {
  if (!(await SpeechRecognition.available()).available)
    throw Error("系统语音识别不可用，可在语音设置中改用转写接口");
  if (signal.aborted) return;
  const result = await SpeechRecognition.requestPermissions();
  if (result.speechRecognition !== "granted")
    throw Error("请允许 ESE 使用麦克风和语音识别");
  if (signal.aborted) return;
  started();
  const { matches } = await SpeechRecognition.start({
    language,
    maxResults: 1,
    popup: false,
    partialResults: false,
  });
  const text = matches?.[0]?.trim();
  if (!text) throw Error("没有听清，请再说一次");
  return text;
}
