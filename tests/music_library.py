"""Reopen the offline single-file app with the same browser storage, no original files."""
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright, expect

URL = "http://localhost:3119/ESE-Motion.html"
bundle = Path("dist/ESE-Motion.html")
if not bundle.exists():
    bundle = Path("dist/ESE.html")


def start():
    context = w.chromium.launch_persistent_context(
        str(root / "profile"), executable_path="/usr/bin/chromium", args=["--no-sandbox"],
        viewport={"width": 375, "height": 812}, has_touch=True, is_mobile=True, locale="zh-CN",
    )
    page = context.pages[0]
    page.set_default_timeout(10000)
    page.set_default_navigation_timeout(30000)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route(URL, lambda route: route.fulfill(path=bundle, content_type="text/html; charset=UTF-8"))
    page.goto(URL)
    return context, page


def tap(name):
    page.get_by_role("button", name=name, exact=True).last.tap()


def open_player():
    tap("更多功能")
    tap("一起听歌")


def import_tracks(paths):
    with page.expect_file_chooser() as picker:
        tap("导入歌曲")
    picker.value.set_files(paths)
    expect(page.locator(".listenPlayer")).to_have_attribute("data-playing", "true", timeout=10000)
    expect(page.locator(".listenName")).not_to_contain_text("正在保存")


with TemporaryDirectory() as tmp, sync_playwright() as w:
    root = Path(tmp)
    errors = []
    first, second = (root / name for name in ("ESE - 晚风.mp3", "ESE - 初雪.mp3"))
    for path in (first, second):
        path.write_bytes(Path("src/song.mp3").read_bytes())
    context, page = start()
    open_player()
    tap("播放列表")
    import_tracks([first, second])
    expect(page.locator(".listenName strong")).to_have_text("晚风")
    tap("下一曲")
    expect(page.locator(".listenName strong")).to_have_text("初雪")
    tap("听歌选项")
    with page.expect_file_chooser() as picker:
        tap("导入 LRC 歌词")
    picker.value.set_files({
        "name":"timings.lrc", "mimeType":"text/plain", "buffer":"[00:00.00]时间标记".encode(),
    })
    expect(page.locator(".toast")).to_contain_text("歌词已保存")
    context.close()
    for path in (first, second):
        path.rename(path.with_suffix(".moved"))

    context, page = start()
    open_player()
    expect(page.locator(".listenName strong")).to_have_text("初雪")
    expect(page.locator(".listenPlayer")).to_have_attribute("data-playing", "false")
    tap("播放或暂停")
    expect(page.locator(".listenPlayer")).to_have_attribute("data-playing", "true")
    tap("查看歌词")
    expect(page.get_by_role("button", name="时间标记")).to_be_visible()
    tap("返回唱片")
    tap("播放列表")
    expect(page.locator(".queueTrack strong")).to_have_text(["海风来信", "晚风", "初雪"])
    assert page.locator(".listenSheet").evaluate("el => el.clientWidth >= el.scrollWidth")
    page.on("dialog", lambda d: d.accept())
    tap("移除歌曲 晚风")
    expect(page.locator(".queueTrack strong")).to_have_text(["海风来信", "初雪"])
    expect(page.locator(".queueTrack[aria-current=true]")).to_contain_text("初雪")
    expect(page.locator(".listenPlayer")).to_have_attribute("data-playing", "true")

    # A quota failure on one file must not discard other songs or silently report success.
    page.evaluate("""() => {
      const put = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function(value, key) {
        if (String(key).startsWith('ese-audio:') && value.filename === '空间不足.mp3')
          throw new DOMException('Full', 'QuotaExceededError');
        return put.apply(this, arguments);
      };
    }""")
    import_tracks([{"name":name, "mimeType":"audio/mpeg", "buffer":Path("src/song.mp3").read_bytes()}
                   for name in ("空间不足.mp3", "之后导入.mp3")])
    expect(page.locator(".listenName")).to_contain_text("仅本次可用")
    page.reload()
    open_player()
    tap("播放列表")
    expect(page.locator(".queueTrack strong")).to_have_text(["海风来信", "初雪", "之后导入"])
    page.locator(".queueTrack").last.tap()
    expect(page.locator(".listenPlayer")).to_have_attribute("data-playing", "true")
    tap("播放列表")
    tap("移除歌曲 之后导入")
    expect(page.locator(".listenName strong")).to_have_text("海风来信")
    expect(page.locator(".listenPlayer")).to_have_attribute("data-playing", "false")
    page.reload()
    open_player()
    tap("播放列表")
    expect(page.locator(".queueTrack strong")).to_have_text(["海风来信", "初雪"])
    assert not errors, errors
    context.close()
    print("Music library passed: restart, relocated sources, lyrics, queue order, removals and partial quota failure.")
