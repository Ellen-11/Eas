"""Independent score paper and text overrides in the color studio and chat."""
import os
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as w:
    b = w.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    p = b.new_page(viewport={"width": 375, "height": 812}, is_mobile=True, has_touch=True)
    p.set_default_timeout(10000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.goto(os.getenv("ESE_URL", "http://127.0.0.1:3101/"))

    def click(name):
        p.get_by_role("button", name=name, exact=True).last.click()

    def panel(name):
        click("更多")
        click(name)

    def shot(name):
        if os.getenv("ESE_SHOTS"):
            p.screenshot(path=os.environ["ESE_SHOTS"] + "/ink-" + name + ".png")

    card = p.locator(".paintPreview .roleNote")
    chat = p.locator(".log .roleNote")
    bubble = p.locator(".log .mine .bubble").first
    def bubble_style():
        return bubble.evaluate("el=>[getComputedStyle(el).backgroundColor,getComputedStyle(el).color]")

    def staff_colors(el, notes="rgb(82, 155, 218)", clef="rgb(70, 138, 196)"):
        fills, symbol, lines = el.locator(".scoreStaff").evaluate("""staff => [
            [...staff.querySelectorAll('.scoreNote path, .scoreNote ellipse')].map(
                glyph => getComputedStyle(glyph).fill),
            getComputedStyle(staff.querySelector('svg:first-child path')).fill,
            getComputedStyle(staff, '::before').backgroundImage
        ]""")
        assert fills and set(fills) == {notes}, fills
        assert symbol == clef and clef in lines, (symbol, lines)

    def colors(el, bg, text):
        expect(el).to_have_css("background-color", bg)
        expect(el.locator(".roleDescription p").first).to_have_css("color", text)
        expect(el.locator(".roleDescription small")).to_have_css("color", text)
        expect(el.locator(".scoreTitle")).to_have_css("color", text)
        staff_colors(el, text, text)

    before = bubble_style()
    panel("AI 思考链")
    p.get_by_label("思考链展示方式").select_option("expanded")
    paper = "rgb(255, 231, 237)"
    ink = "rgb(148, 70, 95)"
    default = "rgb(78, 114, 147)"
    expect(p.locator(".noteSettings .roleNote")).to_have_count(1)
    expect(p.locator(".noteSettings input")).to_have_count(0)
    click("关闭")
    panel("美化中心")
    click("配色")
    def edit(label, hex_color=None):
        click(label)
        if hex_color:
            p.get_by_label("HEX 色号").fill(hex_color)
    def set_color(label, hex_color):
        edit(label, hex_color)
        click("保存")
    edit("乐谱背景","#ffe7ed")
    expect(card).to_have_css("background-color", paper)
    expect(card.locator("p").first).to_have_css("color", default)
    staff_colors(card)
    click("保存")
    edit("字体与音符","#94465f")
    colors(card, paper, ink)
    shot("settings")
    click("保存")
    edit("乐谱背景", "#fff1f5")
    colors(card, "rgb(255, 241, 245)", ink)
    click("取消")
    edit("字体与音符", "623155")
    colors(card, paper, "rgb(98, 49, 85)")
    click("恢复默认颜色")
    expect(card.locator("p").first).to_have_css("color", default)
    staff_colors(card)
    expect(card).to_have_css("background-color", paper)
    click("取消")
    edit("乐谱背景")
    click("恢复默认颜色")
    expect(card).to_have_css("background-color", "rgba(0, 0, 0, 0)")
    expect(card.locator("p").first).to_have_css("color", ink)
    staff_colors(card, ink, ink)
    click("取消")
    set_color("五线谱","#8855aa")
    edit("五线谱")
    assert "rgb(136, 85, 170)" in card.locator(".scoreStaff").evaluate(
        "e=>getComputedStyle(e,'::before').backgroundImage")
    expect(card.locator(".scoreNote path").first).to_have_css("fill",ink)
    click("恢复默认颜色")
    staff_colors(card,ink,ink)
    click("保存")
    click("关闭")
    assert bubble_style() == before
    p.get_by_placeholder("发消息…").fill("晚安")
    click("发送")
    expect(p.locator(".scorePending .scorePaper")).to_have_css("background-color", paper)
    staff_colors(p.locator(".scorePending .scorePaper"), ink, ink)
    expect(chat).to_have_count(1)
    expect(p.locator(".typing")).to_have_count(0)
    colors(chat, paper, ink)
    chat.locator("summary").click()
    expect(chat.locator(".roleDescription")).to_be_hidden()
    staff_colors(chat, ink, ink)
    p.reload()
    colors(chat, paper, ink)
    p.locator(".log .msg:not(.mine) .bubble").last.click()
    colors(p.locator(".modal .roleNote"), paper, ink)
    click("关闭")
    p.set_viewport_size({"width": 320, "height": 640})
    panel("美化中心")
    click("紫藤来信")
    click("配色")
    shot("studio")
    edit("乐谱背景")
    colors(card, paper, ink)
    p.get_by_label("HEX 色号").fill("#20334c")
    click("保存")
    edit("字体与音符", "#ffffff")
    colors(card, "rgb(32, 51, 76)", "rgb(255, 255, 255)")
    assert p.locator(".wheelContent").evaluate("e=>e.scrollWidth<=e.clientWidth+1")
    shot("small")
    click("保存")
    assert p.locator(".studioBody").evaluate("e=>e.scrollWidth<=e.clientWidth+1")
    click("关闭")
    panel("AI 思考链")
    colors(p.locator(".noteSettings .roleNote"), "rgb(32, 51, 76)", "rgb(255, 255, 255)")
    assert p.locator(".noteSettings").evaluate("e=>e.scrollWidth<=e.clientWidth+1")
    assert not errors, errors
    print("Score color controls, reset, waiting, reload, theme, studio, detail and 320px passed")
    b.close()
