"""Verify both glass layers in a standalone, offline browser."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as w:
    browser = w.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    p = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True,
                         has_touch=True, locale="zh-CN")
    p.set_default_timeout(12000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    url = "http://localhost:3117/glass.html"
    html = Path(os.getenv("ESE_HTML", "dist/ESE.html"))
    p.route(url, lambda r: r.fulfill(path=html, content_type="text/html; charset=UTF-8"))
    p.context.set_offline(True)
    p.goto(url)
    switch = p.get_by_role("switch", name="液态玻璃")
    main = p.locator("main.stationery")

    def click(name):
        p.get_by_role("button", name=name, exact=True).first.click()

    def studio():
        click("打开侧边栏")
        click("更多")
        click("美化中心")
        expect(switch).to_be_visible()

    def shot(name):
        if os.getenv("TIDE_SHOTS"):
            p.wait_for_timeout(400)
            p.screenshot(path=Path(os.environ["TIDE_SHOTS"]) / ("ESE-Glass-" + name + ".png"))

    def station(liquid, capture=False):
        click("打开侧边栏")
        click("更多")
        p.locator(".menu", has_text="API 与模型设置").click()
        click("添加站点")
        btn = p.get_by_role("button", name="确认站点")
        expect(btn).to_be_visible()
        image, shadow, lens = btn.evaluate("""el => {
            const s = getComputedStyle(el);
            return [s.backgroundImage, s.boxShadow, s.backdropFilter]
        }""")
        assert "radial-gradient" in image and "inset" in shadow
        assert ("ese-lens" in lens) == liquid, lens
        if capture:
            shot("Button")
        click("关闭")

    studio()
    click("海豚晴空")
    click("关闭")
    station(False, True)
    studio()
    expect(switch).to_have_attribute("aria-checked", "false")
    switch.click()
    expect(main).to_have_attribute("data-liquid", "true")
    click("紫藤来信")
    expect(switch).to_have_attribute("aria-checked", "true")
    click("海豚晴空")
    click("气泡")
    click("拟态水珠")
    click("他的气泡")
    click("水雾玻璃")
    shot("Pair")
    click("主题")
    shot("Switch")
    click("关闭")
    shot("Chat")
    station(True)
    p.reload()
    expect(main).to_have_attribute("data-liquid", "true")
    expect(p.locator("#ese-lens feDisplacementMap")).to_have_count(1)
    mine = p.locator(".log .mine .glassBubble.dew").first
    his = p.locator(".log .msg:not(.mine) .glassBubble.mist").first
    expect(mine).to_be_visible()
    expect(his).to_be_visible()
    studio()
    expect(switch).to_have_attribute("aria-checked", "true")
    p.emulate_media(reduced_motion="reduce")
    assert switch.evaluate("e=>getComputedStyle(e,'::after').animationName") == "none"
    click("气泡")
    p.get_by_role("slider", name="气泡不透明度").fill("0")
    assert mine.evaluate("e=>getComputedStyle(e,'::before').opacity") == "0"
    expect(mine).to_have_css("opacity", "1")
    assert his.evaluate("e=>getComputedStyle(e,'::before').opacity") == "0.95"
    click("主题")
    switch.click()
    expect(main).not_to_have_attribute("data-liquid", "true")
    click("关闭")
    station(False)
    p.reload()
    expect(mine).to_be_visible()
    expect(his).to_be_visible()
    expect(p.locator("#ese-lens")).to_have_count(0)
    assert not errors, errors
    print("Static glass, global optics, motion preference, independent styles and persistence passed")
