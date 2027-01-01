"""Exercise both sides of a simulated transfer. Run against the built single file."""
import json
import os
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as w:
    browser = w.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    p = browser.new_page(viewport={"width": 375, "height": 812}, is_mobile=True, has_touch=True, reduced_motion="reduce")
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.set_default_timeout(15000)
    url = "http://localhost:3117/ESE.html"
    p.route(url, lambda r: r.fulfill(path="dist/ESE-Preview.html", content_type="text/html; charset=utf-8"))
    p.context.set_offline(True)
    p.goto(url, timeout=60000)

    def tap(name):
        p.get_by_role("button", name=name, exact=True).last.tap()

    def say(text):
        draft.fill(text)
        tap("发送")

    def open_form():
        tap("转账")

    def shot(name):
        if os.getenv("ESE_SHOTS"):
            p.screenshot(path=os.path.join(os.environ["ESE_SHOTS"], name+".png"), animations="disabled")

    draft = p.get_by_placeholder("发消息…")
    amount = p.get_by_label("转账金额", exact=True)
    confirm = p.locator(".remitForm .primary")
    cards = p.locator(".log .remitCard")
    # Route every model request to a local stub. No keys or third-party services.
    p.set_viewport_size({"width":375, "height":812})
    responses = [
        {"lines":["收到"],"transferDecisions":{"1":"receive"}},
        {"lines":["好"],"transfer":{"amount":"5.20"}},
        {"lines":["好"],"transfer":{"amount":"0.01"}},
        {"lines":["好"],"transfer":{"amount":"99999.99"}},
        {"lines":["留着自己用吧"],"returnTransfer":True},
        {"lines":["午饭我请"],"transfer":{"amount":"12.30","note":"吃点好的"}},
        {"lines":["这次先不转了"],"transfer":{"amount":"-8"}},
        {"lines":["看到了"]},
        {"lines":["先放着"],"transferDecisions":{"2":"unknown","3":"receive"}},
        {"lines":["第一笔收下了，第二笔退回了"],"transferDecisions":{"1":"receive","2":"return"}},
        {"lines":["不用客气"],"transferDecisions":{"1":"receive"}},
    ]
    requests = []
    def mock(route):
        requests.append(json.dumps(route.request.post_data_json, ensure_ascii=False))
        content = json.dumps(responses.pop(0))
        route.fulfill(json={"choices":[{"message":{"content":content}}]},
                      headers={"Access-Control-Allow-Origin":"*"})
    p.route("https://mock.test/**", mock)
    tap("更多功能")
    tap("模型")
    if not p.get_by_role("button",name="添加站点",exact=True).count():
        tap("模型库")
    tap("添加站点")
    p.get_by_label("站点名称").fill("转账测试")
    p.get_by_label("API 地址",exact=True).fill("https://mock.test/v1")
    p.get_by_label("模型 ID",exact=True).fill("chat")
    tap("确认站点")
    tap("保存设置")
    expect(p.get_by_role("button", name="收款", exact=True)).to_have_count(0)
    draft.fill("还没写完")
    open_form()
    for bad in ["0", "0.00", "-1", "1e3", "12.345", "100000", "NaN"]:
        amount.fill(bad)
        expect(confirm).to_be_disabled()
    tap("52")
    p.get_by_placeholder("写句悄悄话（选填）").fill("请你喝一杯热可可 ♡")
    expect(confirm).to_contain_text("52.00")
    expect(p.locator(".remitForm > small")).to_have_count(0)
    shot("ESE-Transfer-Form")
    confirm.tap()
    expect(draft).to_have_value("还没写完")
    expect(cards.last).to_have_attribute("data-status", "pending")
    assert not requests
    draft.fill("")
    tap("发送")
    expect(cards).to_have_count(1)
    expect(cards.first).to_have_attribute("data-status", "received")
    assert "transferDecisions" in requests[0]
    say("给我转 5.20 元")
    expect(cards).to_have_count(2)
    expect(cards.last).to_contain_text("¥5.20")
    expect(cards.last).not_to_contain_text("模拟转账")
    shot("ESE-Transfer")
    cards.last.tap()
    expect(p.locator(".remitDetail")).not_to_contain_text("真实资金")
    shot("ESE-Transfer-Detail")
    tap("确认收款")
    expect(cards.last).to_have_attribute("data-status", "received")
    cards.last.tap()
    expect(p.locator(".remitActions")).to_have_count(0)
    tap("关闭")
    say("给我转账0.01")
    expect(cards).to_have_count(3)
    cards.last.tap()
    tap("拒绝收款")
    tap("取消")
    expect(cards.last).to_have_attribute("data-status", "pending")
    tap("拒绝收款")
    tap("确认退回")
    expect(cards.last).to_have_attribute("data-status","returned")
    p.reload()
    expect(cards).to_have_count(3)
    expect(cards.last).to_contain_text("已退回")
    expect(cards.first).to_contain_text("热可可")
    tap("搜索聊天记录")
    p.get_by_placeholder("搜索聊天记录").fill("[转账]")
    expect(p.locator(".record")).to_have_count(3)
    tap("关闭")
    p.set_viewport_size({"width":320, "height":568})
    say("给我转99999.99")
    expect(cards).to_have_count(4)
    assert cards.last.evaluate("el=>el.querySelector('strong').scrollWidth <= el.querySelector('strong').clientWidth")
    cards.last.tap()
    tap("从这里截取他的视角")
    expect(p.locator(".shotModal .mine .remitCard").first).to_contain_text("等待对方收款")
    tap("关闭")
    open_form()
    tap("520")
    confirm.tap()
    tap("发送")
    expect(cards).to_have_count(5)
    expect(cards.last).to_have_attribute("data-status", "returned")
    say("给我转12.30")
    expect(cards).to_have_count(6)
    expect(cards.last).to_contain_text("吃点好的")
    expect(cards.last).to_contain_text("¥12.30")
    say("再给我转一笔")
    expect(p.get_by_text("这次先不转了",exact=True)).to_be_visible()
    expect(cards).to_have_count(6)
    for preset, text in [("52", "看到了"), ("520", "先放着")]:
        open_form()
        tap(preset)
        confirm.tap()
        tap("发送")
        expect(p.get_by_text(text, exact=True)).to_be_visible()
        expect(cards.last).to_have_attribute("data-status", "pending")
    say("这两笔你自己决定")
    expect(cards.nth(6)).to_have_attribute("data-status", "received")
    expect(cards.nth(7)).to_have_attribute("data-status", "returned")
    say("谢谢你")
    expect(p.get_by_text("不用客气", exact=True)).to_be_visible()
    expect(cards.nth(3)).to_have_attribute("data-status", "pending")
    expect(cards.nth(5)).to_have_attribute("data-status", "pending")
    assert "transferDecisions" not in requests[-1]
    p.reload()
    expect(cards.nth(6)).to_have_attribute("data-status", "received")
    expect(cards.nth(7)).to_have_attribute("data-status", "returned")
    assert not responses
    assert not errors, errors
    browser.close()
    print("Transfer UI passed")
