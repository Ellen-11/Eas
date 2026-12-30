"""Exercise the header, saved preferences and score lifecycle with a mock provider."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as w:
    browser = w.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    p = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    p.set_default_timeout(15000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    url = "http://localhost:3117/ESE.html"
    p.route(url, lambda r: r.fulfill(path=Path("dist/ESE.html"), content_type="text/html; charset=UTF-8"))
    responses = []
    p.route("https://score.example/**", lambda r: responses.append(r))
    p.goto(url)

    def tap(name):
        p.get_by_role("button", name=name, exact=True).tap()

    def more():
        tap("打开侧边栏")
        tap("更多")

    def send():
        p.get_by_placeholder("发消息…").fill("测试谱曲")
        tap("发送")
        expect(p.locator(".score.waiting")).to_be_visible()

    def reply(text):
        for i in range(200):
            if responses:
                break
            p.wait_for_timeout(50)
        responses.pop(0).fulfill(
            json={"choices": [{"message": {"content": "测试回复", "reasoning_content": text}}]},
            headers={"Access-Control-Allow-Origin": "*"},
        )
        expect(p.locator(".score.waiting")).to_have_count(0)

    identity = p.locator("header.top .chatIdentity")
    nickname = p.get_by_label("对方昵称", exact=True)
    expect(identity).to_contain_text("把夏天拍下来，等冬天再看。")
    identity.tap()
    nickname.fill("  小鱼  ")
    tap("保存")
    expect(identity.locator("strong")).to_have_text("小鱼")
    p.reload()
    expect(identity.locator("strong")).to_have_text("小鱼")
    identity.tap()
    nickname.fill("不用保存")
    tap("取消")
    expect(identity.locator("strong")).to_have_text("小鱼")
    identity.tap()
    nickname.clear()
    tap("保存")
    expect(identity.locator("strong")).to_have_text("林屿")

    more()
    switch = p.get_by_role("switch", name="谱曲时自动展开")
    expect(switch).to_be_checked()
    p.locator(".menu", has_text="API 与模型设置").tap()
    tap("添加站点")
    p.get_by_label("站点名称").fill("模拟站点")
    p.get_by_label("API 地址", exact=True).fill("https://score.example/v1")
    p.get_by_label("模型 ID", exact=True).fill("mock")
    tap("确认站点")
    tap("保存设置")
    send()
    score = p.locator(".scoreHead").last
    expect(score).to_have_attribute("aria-expanded", "true")
    reply("示例内容。" * 30)
    expect(score).to_have_attribute("aria-expanded", "true")
    body = p.locator(".scoreBody")
    assert body.evaluate("el=>el.scrollHeight > el.clientHeight && el.clientHeight <= 156")
    score.tap()
    assert score.bounding_box()["height"] == 44
    assert score.locator(".staff").bounding_box()["height"] <= 28

    send()
    score.tap()
    reply("手动收起。")
    expect(score).to_have_attribute("aria-expanded", "false")
    send()
    expect(p.locator(".scoreHead").nth(1)).to_have_attribute("aria-expanded", "false")
    reply("")
    expect(p.locator(".score")).to_have_count(2)

    more()
    switch.tap()
    expect(switch).not_to_be_checked()
    tap("关闭")
    p.reload()
    more()
    expect(switch).not_to_be_checked()
    tap("关闭")
    send()
    expect(score).to_have_attribute("aria-expanded", "false")
    reply("可手动展开。")
    expect(score).to_have_attribute("aria-expanded", "false")
    score.tap()
    expect(p.locator(".scoreBody")).to_have_text("可手动展开。")
    for width in (320, 390, 1280):
        p.set_viewport_size({"width": width, "height": 740})
        for selector in ("header.top", ".scoreHead"):
            assert p.locator(selector).last.evaluate("el=>el.scrollWidth<=el.clientWidth")
    assert not errors, errors
    print("Chat identity, score waiting, folding, preference and sizing passed")
