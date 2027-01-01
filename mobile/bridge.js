(() => {
  // The host transfers a private channel only to the packaged top-level page.
  let port,
    recognition,
    utterance,
    serial = 0;
  const queue = [];
  window.eseNative = send;
  window.eseMusic = value => send("music", { value });
  function send(action, options = {}) {
    const message = JSON.stringify({ action, ...options });
    if (port) port.postMessage(message);
    else queue.push(message);
  }
  window.addEventListener("message", (event) => {
    if (port || event.data !== "ese" || !event.ports[0]) return;
    port = event.ports[0];
    port.onmessage = ({ data }) => {
      if (data.startsWith("music:")) {
        window.dispatchEvent(new CustomEvent("eseMusicResult", { detail: data.slice(6) }));
      } else if (data === "mcp:ready") {
        window.eseMcp = (request) => send(request.rpc ? "mcp" : "cancelMcp", request);
      } else if (data.startsWith("mcp:")) {
        window.dispatchEvent(new CustomEvent("eseMcpResponse", { detail: data }));
      } else if (data.startsWith("request:") || data.startsWith("status:") || data.startsWith("credentials:")) {
        window.dispatchEvent(new CustomEvent("eseMessage", { detail: data }));
      } else if (data.startsWith("voice:") && recognition) {
        const current = recognition;
        recognition = null;
        const transcript = data.slice(6);
        if (transcript) current.onresult?.({ results: [[{ transcript }]] });
        else current.onerror?.({ error: "no-speech" });
        current.onend?.();
      } else if (data === "start:" + serial) utterance?.onstart?.();
      else if (data === "end:" + serial) utterance?.onend?.();
    };
    for (const item of queue.splice(0)) port.postMessage(item);
  });
  window.SpeechRecognition = class {
    start() {
      recognition = this;
      send("listen");
    }
    stop() {
      this.abort();
      this.onend?.();
    }
    abort() {
      if (recognition === this) recognition = null;
    }
  };
  if (!window.speechSynthesis) {
    window.SpeechSynthesisUtterance = class {
      constructor(text) {
        this.text = text;
      }
    };
    Object.defineProperty(window, "speechSynthesis", {
      value: {
        speak(item) {
          utterance = item;
          send("speak", { id: ++serial, text: item.text });
        },
        cancel() {
          utterance = null;
          send("stop");
        },
      },
    });
  }

  async function save(anchor) {
    const name = anchor.download;
    try {
      const blob = await (await fetch(anchor.href)).blob();
      const reader = new FileReader();
      reader.onload = () =>
        send("save", { name, data: reader.result.split(",")[1] });
      reader.onerror = () => alert("读取导出内容失败");
      reader.readAsDataURL(blob);
    } catch {
      alert("导出失败，请重试");
    }
  }
  document.addEventListener(
    "click",
    (e) => {
      const result = e.target.closest?.(".networkTools a[href]");
      if (result && e.isTrusted && /^https?:$/.test(result.protocol)) {
        e.preventDefault();
        send("openSearchResult", { url: result.href });
        return;
      }
      const a = e.target.closest?.("a[download]");
      if (a && a.protocol === "blob:") {
        e.preventDefault();
        save(a);
      }
    },
    true,
  );
  // Studio creates detached download links, which never bubble to document.
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (this.download && !this.isConnected && this.protocol === "blob:")
      save(this);
    else click.call(this);
  };
  window.eseBack = () => {
    for (const selector of [
      ".cabinDialog[open] [aria-label='关闭']",
      "dialog[open] [data-swipe-back]",
      "button.zoom",
      ".profileWindow [aria-label='返回资料']",
      ".profileWindow [aria-label='返回']",
      ".listenScrim [data-login-cancel]",
      ".listenScrim [data-catalog-back]",
      ".listenScrim [data-music-back]",
      ".listenScrim [aria-label=收起]",
      ".listenTop [aria-label='关闭']",
      ".callEnd",
      ".modal [data-swipe-back]",
      ".modal header [aria-label='返回上一级']",
      ".modal header [aria-label='返回侧边栏']",
      ".modal header [aria-label='关闭']",
      ".sideDrawer [data-swipe-back]",
      ".sideDrawer [aria-label='返回侧边栏首页']",
      ".sideDrawer [aria-label='关闭侧边栏']",
      "[aria-label='更多功能'][aria-expanded=true]",
      ".reactionTray ~ * [aria-label='表情']",
      ".cabinTouch [aria-label='取消互动']",
      ".cabinReturn",
      ".cabinBar [aria-label='返回聊天']",
    ]) {
      const button = Array.from(document.querySelectorAll(selector)).find(
        item => item.getClientRects().length && !item.disabled
      );
      if (button) {
        button.click();
        return true;
      }
    }
    return false;
  };
})();
