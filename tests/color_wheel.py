"""Check color edits on Android WebView assets with real touch events."""
import json
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as w:
    b = w.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    p = b.new_page(viewport={"width": 375, "height": 812}, is_mobile=True, has_touch=True)
    p.set_default_timeout(10000)
    session = p.context.new_cdp_session(p)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.goto("http://127.0.0.1:3101/")

    def button(name):
        return p.get_by_role("button", name=name, exact=True).last

    def click(name):
        button(name).click()

    def drag(x, y, dx, dy):
        for n in range(7):
            session.send("Input.dispatchTouchEvent", {
                "type": "touchStart" if n==0 else "touchMove" if n<6 else "touchEnd",
                "touchPoints": [{"x":x+dx*n/5, "y":y+dy*n/5}] if n<6 else [],
            })

    def studio():
        click("更多")
        click("美化中心")
        click("配色")
        expect(p.locator(".paintGrid button")).to_have_count(16)
        expect(p.locator('input[type="color"]')).to_have_count(0)

    studio()
    code = p.get_by_label("HEX 色号")
    dialog = p.locator(".colorDialog")
    click("侧栏文字")
    start = code.input_value()
    ring = p.locator(".hueRing").bounding_box()
    w = ring["width"]
    drag(ring["x"]+w/2,ring["y"]+w*.06,w*.44,w*.44)
    assert abs(int(p.locator(".hueRing").get_attribute("aria-valuenow"))-90)<2
    plane = p.locator(".svPad").bounding_box()
    w = plane["width"]
    drag(plane["x"]+w/2,plane["y"]+w/2,w*.25,w*.25)
    assert abs(int(p.get_by_label("饱和度",exact=True).input_value())-75)<2
    assert abs(int(p.get_by_label("明度",exact=True).input_value())-25)<2
    assert code.input_value() != start
    p.get_by_label("不透明度",exact=True).fill("50")
    assert code.input_value().endswith("80")
    assert p.locator(".wheelRail i").first.bounding_box()["width"] > 100
    drag(3,355,124,0)
    expect(dialog).to_have_count(0)
    click("侧栏文字")
    expect(code).to_have_value(start)
    code.fill("#no")
    expect(button("保存")).to_be_disabled()
    drag(371,355,-124,0)
    expect(dialog).to_have_count(0)
    click("角色气泡")
    p.locator(".hueRing").press("Home")
    assert code.input_value() != "#FFFFFFF2"
    p.keyboard.press("Escape")
    expect(dialog).to_have_count(0)
    print("Hue, saturation, brightness, opacity, invalid input and both edges passed")

    values = {
        "ink":"#664455", "ownText":"#823345", "hisText":"#395542",
        "mine":"#ffaabb", "other":"#deffdd", "paper":"#f1e4ed",
        "header":"#f4d3ed", "bar":"#fbe5ef", "buttonColor":"#96345e",
        "sideBackground":"#38253c","sideText":"#fff4ee","sideIcon":"#ff89bd",
        "accent":"#bb5379","scoreText":"#802352","scoreStaff":"#65789a80",
        "scoreBackground":"#fddbeb99",
    }
    for k,v in values.items():
        p.locator('[data-color="'+k+'"]').click()
        code.fill(v)
        click("保存")
    click("衣柜")
    with p.expect_download() as dl:
        click("导出当前")
    look = json.loads(dl.value.path().read_text())
    for k,v in values.items():
        assert look[k]==v, (k,look[k],v)
    click("关闭")
    p.reload()
    expect(p.locator("main")).to_have_css("color", "rgb(102, 68, 85)")
    expect(p.locator(".log .msg.mine .bubble").first).to_have_css("color","rgb(130, 51, 69)")
    expect(p.locator(".log .msg:not(.mine) .bubble").first).to_have_css("color","rgb(57, 85, 66)")
    expect(p.locator(".entry .send")).to_have_css("background-color", "rgb(150, 52, 94)")
    expect(p.locator("article > .paper")).to_have_css("background-color","rgb(241, 228, 237)")
    click("打开侧边栏")
    expect(p.locator(".sideMenu")).to_have_css("background-color","rgb(56, 37, 60)")
    expect(p.locator(".sideRoles .sideRow").first).to_have_css("color","rgb(255, 244, 238)")
    expect(p.locator(".sideIcon svg").first).to_have_css("color","rgb(255, 137, 189)")
    expect(p.locator(".sideFoot svg").first).to_have_css("color","rgb(255, 137, 189)")
    click("美化中心")
    click("配色")
    click("侧栏背景")
    expect(code).to_have_value("#38253C")
    click("恢复默认颜色")
    click("保存")
    click("关闭")
    click("打开侧边栏")
    expect(p.locator(".sideMenu")).not_to_have_css("background-color","rgb(56, 37, 60)")
    expect(p.locator(".sideIcon svg").first).to_have_css("color","rgb(255, 137, 189)")
    assert not errors,errors
    print("All 16 colors, export, reload, chat, sidebar and per-color reset passed")
    b.close()
