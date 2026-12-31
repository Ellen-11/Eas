"""Exercise both sides of a simulated transfer. Run against the built single file."""
import json
import os
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as w:
    browser = w.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    p = browser.new_page(viewport={"width": 375, "height": 812}, is_mobile=True, has_touch=True)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.set_default_timeout(5000)
    p.goto(os.getenv("ESE_TEST_URL", "http://127.0.0.1:3100/ESE.html"))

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
        {"lines":["收到"]},
        {"lines":["好"],"transfer":{"amount":"5.20"}},
        {"lines":["好"],"transfer":{"amount":"0.01"}},
        {"lines":["好"],"transfer":{"amount":"99999.99"}},
        {"lines":["已付款"]},
        {"lines":["留着自己用吧"],"returnTransfer":True},
        {"lines":["午饭我请"],"transfer":{"amount":"12.30","note":"吃点好的"}},
        {"lines":["这次先不转了"],"transfer":{"amount":"-8"}},
        {"lines":["这次先不付啦"],"returnTransfer":True},
    ]
    def mock(route):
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
    expect(cards).to_have_count(1)
    expect(cards.first).to_have_attribute("data-status", "received")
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
    tap("退回")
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
    tap("收款")
    p.get_by_label("收款金额", exact=True).fill("8.88")
    p.get_by_label("收款备注").fill("早餐")
    tap("发起收款 ¥8.88")
    expect(cards.last).to_contain_text("已收款")
    p.reload()
    expect(cards.last).to_contain_text("早餐")
    cards.last.tap()
    expect(p.locator(".remitDetail")).to_contain_text("收款对象")
    tap("关闭")
    open_form()
    tap("520")
    confirm.tap()
    expect(cards).to_have_count(6)
    expect(cards.last).to_have_attribute("data-status", "returned")
    say("给我转12.30")
    expect(cards).to_have_count(7)
    expect(cards.last).to_contain_text("吃点好的")
    expect(cards.last).to_contain_text("¥12.30")
    say("再给我转一笔")
    expect(p.get_by_text("这次先不转了",exact=True)).to_be_visible()
    expect(cards).to_have_count(7)
    tap("收款")
    tap("52")
    confirm.tap()
    expect(cards).to_have_count(8)
    expect(cards.last).to_contain_text("已拒绝")
    assert not responses
    assert not errors, errors
    browser.close()
    print("Transfer UI passed")
