const storageKey = "ese:care-notices";
export function notices() {
  try {
    return (
      typeof Notification !== "undefined" &&
      Notification.permission === "granted" &&
      localStorage.getItem(storageKey) === "yes"
    );
  } catch {
    return false;
  }
}
export async function toggleNotices(enabled: boolean) {
  if (enabled) {
    if (!window.isSecureContext || typeof Notification === "undefined")
      throw Error(
        "需要支持通知的 HTTPS 浏览器。iPhone 请先添加到主屏幕并从那里打开",
      );
    if ((await Notification.requestPermission()) !== "granted")
      throw Error("未获通知权限，请在系统或浏览器中允许通知");
  }
  localStorage.setItem(storageKey, enabled ? "yes" : "no");
}
export async function notifyCare(test = false) {
  if (!notices()) return;
  const options = {
    body: test ? "通知已开启" : "收到一条主动消息，点按查看",
    tag: "ese-care",
  };
  const registration = await navigator.serviceWorker
    ?.getRegistration()
    .catch(() => undefined);
  if (registration?.active && registration.showNotification) {
    await registration.showNotification("ESE", options);
  } else {
    const n = new Notification("ESE", options);
    n.onclick = () => {
      window.focus();
      n.close();
    };
  }
}
