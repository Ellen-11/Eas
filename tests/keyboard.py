"""Simulate keyboard viewport events on the built app, without a real IME."""
import os
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as w:
    browser = w.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    p = browser.new_page(viewport={"width": 375, "height": 812}, is_mobile=True, has_touch=True)
    errors = []
    p.on("pageerror", lambda error: errors.append(str(error)))
    p.set_default_timeout(6000)
    p.goto(os.getenv("ESE_TEST_URL", "http://127.0.0.1:3100/ESE.html"))
    p.wait_for_selector(".writeField")
    p.evaluate("""() => {
        window.setKeyboard = (h, top = 0) => {
            Object.defineProperties(visualViewport, {
                height: {value: h, configurable: true},
                offsetTop: {value: top, configurable: true}
            });
            visualViewport.dispatchEvent(new Event('resize'));
        };
    }""")

    def keyboard(height, top=0):
        p.evaluate("args => setKeyboard(...args)", [height, top])
        p.wait_for_function("h => Math.abs(document.querySelector('main').clientHeight - h) < 1", arg=height)
        p.wait_for_timeout(250)

    def visible(field):
        # Check clipping by the actual form (including sticky controls), not just the screen.
        bounds = field.evaluate("""field => {
            const r = field.getBoundingClientRect();
            let top = visualViewport.offsetTop, bottom = top + visualViewport.height;
            for (let panel = field.parentElement; panel; panel = panel.parentElement) {
                if (getComputedStyle(panel).overflowY === 'visible') continue;
                const box = panel.getBoundingClientRect();
                top = Math.max(top, box.top);
                bottom = Math.min(bottom, box.bottom);
                const sticky = panel.querySelector(':scope > .subHead');
                if (sticky) top = Math.max(top, sticky.getBoundingClientRect().bottom);
            }
            return [top, r.top, r.bottom, bottom];
        }""")
        start, y, end, limit = bounds
        assert start - 1 <= y < end <= limit + 1, bounds

    def tap(name):
        p.get_by_role("button", name=name, exact=True).last.tap()

    draft = p.get_by_placeholder("发消息…")
    draft.fill("保留草稿")
    initial = draft.bounding_box()["y"]
    keyboard(370, 24)
    visible(draft)
    assert p.locator(".log").evaluate("e => e.scrollHeight-e.scrollTop-e.clientHeight < 2")
    draft.blur()
    keyboard(812)
    assert abs(draft.bounding_box()["y"] - initial) <= 1
    for action in ("转账", "收款"):
        tap(action)
        amount = p.get_by_label(action + "金额", exact=True)
        amount.fill("12")
        keyboard(370, 24)
        visible(amount)
        note = p.get_by_label(action + "备注")
        note.fill("午饭")
        p.wait_for_timeout(400)
        visible(note)
        note.blur()
        keyboard(812)
        tap("关闭")
        expect(draft).to_have_value("保留草稿")

    tap("表情")
    tap("共享表情包")
    tap("管理")
    tap("编辑表情包 晚安")
    description = p.get_by_label("表情描述")
    description.focus()
    keyboard(308)
    visible(description)
    visible(draft)
    description.blur()
    keyboard(812)
    tap("表情")

    tap("打开侧边栏")
    tap("我的资料")
    p.get_by_label("编辑资料", exact=True).first.tap()
    persona = p.locator(".profileWindow textarea")
    persona.focus()
    p.wait_for_timeout(400)
    profile = p.locator(".profileWindow")
    original = profile.evaluate("el => el.scrollTop")
    keyboard(330)
    visible(persona)
    assert profile.evaluate("el => el.scrollTop") > original + 100
    # A keyboard can be dismissed while the field still has focus.
    keyboard(812)
    assert abs(profile.evaluate("el => el.scrollTop") - original) <= 1
    keyboard(330)
    name = p.get_by_label("昵称", exact=True)
    name.evaluate("el => el.focus({preventScroll: true})")
    p.wait_for_timeout(400)
    visible(name)
    name.blur()
    keyboard(812)
    tap("关闭资料")

    p.locator(".sideMenu").get_by_role("button", name="角色人设", exact=True).tap()
    bio = p.locator(".sideHost textarea")
    bio.focus()
    # Consecutive native frames must not start a second animation.
    heights = p.evaluate("""async () => {
        const samples = [];
        for (const h of [798, 690, 532, 410, 320, 280]) {
            await new Promise(requestAnimationFrame);
            setKeyboard(h);
            samples.push(document.querySelector('main').clientHeight);
        }
        return samples;
    }""")
    assert heights == [798, 690, 532, 410, 320, 280], heights
    visible(bio)
    bio.blur()
    keyboard(812)
    tap("关闭")

    tap("更多")
    p.locator(".menu", has_text="API 与模型设置").tap()
    tap("添加站点")
    model = p.get_by_label("模型 ID", exact=True)
    model.fill("chat")
    keyboard(260, 24)
    visible(model)
    site = p.get_by_label("站点名称")
    site.focus()
    p.wait_for_timeout(400)
    visible(site)
    # A manual scroll during editing must survive dismissal.
    body = p.locator(".modBody")
    body.evaluate("""el => {
        el.dispatchEvent(new Event('touchmove', {bubbles: true}));
        el.scrollTop = 80;
    }""")
    site.blur()
    keyboard(812)
    assert abs(body.evaluate("el => el.scrollTop") - 80) <= 1
    expect(model).to_have_value("chat")
    assert not errors, errors
    browser.close()
    print("Keyboard checks passed")
