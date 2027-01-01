"""Validate the standalone phone preview and composer on desktop and touch screens."""
from playwright.sync_api import expect, sync_playwright

with sync_playwright() as driver:
    browser = driver.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    url = "http://localhost:3117/ESE-Preview.html"
    errors = []

    def load(width, height, mobile):
        page = browser.new_page(viewport=dict(width=width, height=height), is_mobile=mobile,
                                has_touch=mobile, reduced_motion="reduce")
        page.set_default_timeout(12000)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.route(url, lambda route: route.fulfill(path="dist/ESE-Preview.html",
                   content_type="text/html; charset=utf-8"))
        page.context.set_offline(True)
        page.goto(url)
        return page

    desktop = load(1280, 920, False)
    frame = desktop.locator("iframe")
    app = desktop.frame_locator("iframe")
    field = app.locator(".writeField textarea")
    expect(field).to_be_visible()
    assert field.evaluate("() => [innerWidth, innerHeight]") == [390, 844]
    assert desktop.locator("main").count() == 0
    for width, height in [(1280, 920), (970, 615)]:
        desktop.set_viewport_size(dict(width=width, height=height))
        desktop.wait_for_function("""() => {
            const r = document.querySelector('iframe').getBoundingClientRect();
            return r.y >= 0 && Math.abs(r.y * 2 + r.height - innerHeight) < 1 &&
                Math.abs(r.x * 2 + r.width - innerWidth) < 1;
        }""")
        field.click()
        field.fill("预览测试")
        app.locator(".send").click()
        expect(field).to_have_value("")
        expect(app.locator(".log .msg").last).to_contain_text("预览测试")
    desktop.context.close()

    phone = load(390, 844, True)
    expect(phone.locator(".writeField textarea")).to_be_visible()
    expect(phone.locator("iframe")).to_have_count(0)
    for width in (320, 340, 360, 375, 390, 430):
        phone.set_viewport_size(dict(width=width, height=844))
        buttons = phone.locator(".entry button").evaluate_all("""buttons => buttons.map(b => {
            const r = b.getBoundingClientRect(), icon = b.querySelector('svg').getBoundingClientRect();
            return [r.left, r.right, r.height, icon.x + icon.width/2, b.title];
        })""")
        assert [b[4] for b in buttons[1:]] == ["转账", "相册", "表情", "发送"]
        assert all(0 <= l < x < r <= width and r-l >= 44 and h >= 44 for l,r,h,x,_ in buttons)
        assert all(a[1] <= b[0] and abs(b[3]-a[3]-38) < 1 for a,b in zip(buttons[1:],buttons[2:]))
        if width == 390:
            assert phone.locator(".writeField textarea").bounding_box()["width"] >= 168
    phone.context.close()
    assert not errors, errors
    browser.close()
    print("Phone preview, desktop interaction and touch targets OK")
