"""Exercise chat in a resized WebView and a panned visual viewport."""
from pathlib import Path
from playwright.sync_api import sync_playwright


def check_chat(browser, motion):
    page = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True,
                            has_touch=True, reduced_motion=motion)
    page.set_default_timeout(12000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    url = "http://localhost:3117/chat.html"
    page.route(url, lambda route: route.fulfill(path=Path("dist/ESE.html"),
               content_type="text/html; charset=utf-8"))
    page.context.set_offline(True)
    page.goto(url)
    field = page.locator(".writeField textarea")
    send = page.locator(".entry .send")
    log = page.locator("article > .log")
    field.wait_for()

    def measure(height):
        page.wait_for_function("""h =>
            Math.abs(document.querySelector('main').getBoundingClientRect().bottom -
            visualViewport.offsetTop - h) < 1""", arg=height)
        page.evaluate("() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")
        return page.evaluate("""() => {
            const el = s => document.querySelector(s);
            const y = s => el(s).getBoundingClientRect().top - visualViewport.offsetTop;
            const log = el('article > .log');
            return {
                top: ['article > .top', '.chatIdentity', '.chatCall', '.top > .face'].filter(el).map(y),
                composer: el('.compose').getBoundingClientRect().bottom - visualViewport.offsetTop,
                gap: log.scrollHeight - log.scrollTop - log.clientHeight,
                last: log.lastElementChild?.getBoundingClientRect().bottom - visualViewport.offsetTop,
                input: y('.writeField textarea'),
            };
        }""")

    def resize(height):
        page.set_viewport_size({"width": 390, "height": height})
        return measure(height)

    start = measure(844)
    assert len(start["top"]) == 3
    field.tap()
    short = resize(416)
    assert start["top"] == short["top"], (start, short)
    assert abs(short["composer"] - 416) <= 1, short
    field.blur()
    resize(844)
    field.fill("测试发送")
    send.tap()
    page.locator(".log .msg").first.wait_for()
    # Populate this isolated browser context with a configured profile and a long chat.
    page.evaluate("""() => new Promise((resolve, reject) => {
        const request = indexedDB.open('keyval-store');
        request.onsuccess = () => {
            const db = request.result;
            const tx = db.transaction('keyval', 'readwrite');
            tx.oncomplete = () => { db.close(); resolve(); };
            tx.onabort = () => reject(tx.error);
            const store = tx.objectStore('keyval');
            const read = store.get('tide-duet');
            read.onsuccess = () => {
                const profile = read.result.people[0];
                profile.nickname = '测试昵称';
                profile.face = '1';
                profile.messages = Array.from({length: 20}, (_, i) => ({
                    text: '消息 ' + i, t: Date.now() - (20 - i)*1000, me: !!(i % 2)
                }));
                store.put(read.result, 'tide-duet');
            };
        };
    })""")
    page.reload()
    page.locator(".top > .face").wait_for()
    full = measure(844)
    assert len(full["top"]) == 4
    assert log.evaluate("l => l.scrollHeight > l.clientHeight"), full
    field.blur()
    field.tap()
    opened = resize(416)
    assert opened["top"] == full["top"] and abs(opened["gap"]) <= 1, (full, opened)
    assert abs(full["last"] - opened["last"] - 428) <= 2, (full, opened)
    field.fill("第一行")
    field.press("Enter")
    assert field.input_value() == ""
    assert log.locator(".mine .bubble").last.inner_text() == "第一行"
    field.fill("第二条")
    field.press("Shift+Enter")
    field.press("a")
    multi = measure(416)
    assert field.input_value() == "第二条\na"
    assert multi["input"] < opened["input"] and abs(multi["gap"]) <= 1, multi
    field.evaluate("e => e.addEventListener('blur', () => window.lostFocus = true, {once:true})")
    send.tap()
    assert field.evaluate("e => e === document.activeElement && !window.lostFocus")
    assert not field.input_value()
    assert abs(measure(416)["gap"]) <= 1
    log.evaluate("e => e.scrollTop = 40")
    assert resize(382)["gap"] > 50
    field.blur()
    assert resize(844)["top"] == full["top"]
    field.tap()
    page.evaluate("""() => {
        Object.defineProperties(visualViewport, {
            height: {value: 420, configurable: true},
            offsetTop: {value: 25, configurable: true}
        });
        visualViewport.dispatchEvent(new Event('resize'));
    }""")
    panned = measure(420)
    assert panned["top"] == full["top"] and abs(panned["gap"]) <= 1, panned
    assert abs(panned["composer"] - 420) <= 1, panned
    page.evaluate("""() => {
        delete visualViewport.height;
        delete visualViewport.offsetTop;
        visualViewport.dispatchEvent(new Event('resize'));
    }""")
    closed = measure(844)
    assert closed["top"] == full["top"] and abs(closed["gap"]) <= 1, closed
    assert not errors, errors
    page.context.close()
    print("Chat keyboard OK", motion)


with sync_playwright() as driver:
    chromium = driver.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    for mode in ("reduce", "no-preference"):
        check_chat(chromium, mode)
    chromium.close()
