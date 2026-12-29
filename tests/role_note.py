"""Visible role descriptions stay separate from chat, even with multiple bubbles."""
import json
import os
import re
from playwright.sync_api import sync_playwright, expect


with sync_playwright() as w:
    b = w.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    p = b.new_page(viewport={"width": 375, "height": 812}, is_mobile=True, has_touch=True)
    errors, requests = [], []
    p.set_default_timeout(9000)
    p.on("pageerror", lambda error: errors.append(str(error)))
    aside = "有点想念那天海边的风。"
    memory = "一起看了海边小猫的照片。"

    def respond(route):
        requests.append(route.request.post_data_json)
        n = len(requests)
        reply = {"lines": ["今天也想去看海。\n要不要一起？"] if n == 1 else [f"回信 {n}"]}
        if n != 4:
            reply["roleNote"] = {"mood": "怀念", "aside": aside, "intent": "邀请你去海边。",
                                 "memoryQuote": memory if n == 1 else "并不存在的记忆"}
        message = {"content": "<think>internal_only</think>" + json.dumps(reply),
                   "reasoning_content": "private_field"}
        route.fulfill(json={"choices": [{"message": message}]})

    def click(name):
        p.get_by_role("button", name=name, exact=True).last.click()

    def shot(name):
        if os.getenv("ESE_SHOTS"):
            p.screenshot(path=os.environ["ESE_SHOTS"] + "/" + name + ".png", animations="disabled")

    def mode(current, target):
        click("更多")
        click("AI 思考链")
        field = p.get_by_label("思考链展示方式", exact=True)
        expect(field).to_have_value(current)
        field.select_option(target)
        shot("note-settings")
        click("关闭")

    def send(text):
        p.get_by_placeholder("发消息…").fill(text)
        click("发送")

    def check_staff(container):
        width, gap = container.evaluate("""card => {
            const staff = card.querySelector('.scoreStaff').getBoundingClientRect()
            const title = card.querySelector('.scoreTitle').getBoundingClientRect()
            return [staff.width, title.left - staff.right]
        }""")
        assert width > 100 and 0 < gap <= 6.5, (width, gap)
        notes = container.locator(".scoreStaff .scoreNote")
        expect(notes).to_have_count(4)
        assert notes.evaluate_all("""nodes => nodes.every(node => {
            const css = getComputedStyle(node)
            return !node.classList.contains('note') &&
                css.backgroundColor === 'rgba(0, 0, 0, 0)' &&
                css.backgroundImage === 'none' && css.boxShadow === 'none' &&
                css.animationName === 'scoreBounce'
        })""")

    p.route("https://note.example/**", respond)
    p.goto("http://127.0.0.1:3100/ESE.html")
    click("更多")
    p.locator(".menu", has_text="API 与模型设置").click()
    click("添加站点")
    p.get_by_placeholder("例如 · 我的主站").fill("测试")
    p.get_by_placeholder("https://api.example.com/v1").fill("https://note.example/v1")
    p.get_by_placeholder("本机服务可留空").fill("test-key")
    p.get_by_label("模型 ID", exact=True).fill("chat")
    click("确认站点")
    click("保存设置")
    send("还记得海边的小猫吗？")
    waiting = p.locator(".scorePending .scorePaper")
    expect(waiting).to_contain_text("谱曲中")
    check_staff(waiting)
    card = p.locator(".log .roleNote")
    bubbles = p.locator(".log .msg:not(.mine) .bubble")
    expect(bubbles.last).to_have_text("要不要一起？")
    expect(card).to_have_count(1)
    expect(waiting).to_have_count(0)
    check_staff(card)
    expect(card.locator("summary")).to_have_text(re.compile(r"谱曲 [1-9]\d* s"))
    duration = card.locator("summary").inner_text()
    expect(card.locator(".roleDescription")).to_be_hidden()
    assert "roleNote" in json.dumps(requests[0])
    card.locator("summary").click()
    expect(card.locator(".roleDescription")).to_be_visible()
    expect(card).to_contain_text(aside)
    expect(card).to_contain_text(memory)
    assert "回复意图" not in card.inner_text()
    assert "虚构角色描写" not in card.inner_text()
    assert not any(x in p.locator(".log").text_content() for x in ["private_field", "internal_only"])
    assert len(requests) == 1
    expect(bubbles.last).to_be_in_viewport()
    shot("note-chat")
    bubbles.last.click()
    expect(p.locator(".modal .roleDescription")).to_contain_text(aside)
    expect(p.locator(".modal .roleDescription")).to_contain_text("邀请你去海边。")
    check_staff(p.locator(".modal"))
    click("关闭")
    mode("collapsed", "expanded")
    expect(card.locator(".roleDescription")).to_be_visible()
    bubbles.filter(has_text="今天也想去看海").click()
    click("删除消息")
    expect(card).to_have_count(1)
    send("好呀")
    expect(bubbles.last).to_have_text("回信 2")
    expect(card).to_have_count(2)
    expect(card.last.locator(".roleDescription")).to_be_visible()
    assert "并不存在的记忆" not in card.last.text_content()
    assert aside not in json.dumps(requests[1], ensure_ascii=False)
    p.set_viewport_size({"width": 320, "height": 640})
    mode("expanded", "hidden")
    expect(card).to_have_count(0)
    send("出发")
    expect(p.locator(".typing i")).to_have_count(3)
    expect(waiting).to_have_count(0)
    expect(bubbles.last).to_have_text("回信 3")
    assert "roleNote" not in json.dumps(requests[2])
    mode("hidden", "expanded")
    expect(card).to_have_count(2)
    send("到了")
    expect(bubbles.last).to_have_text("回信 4")
    expect(card).to_have_count(2)
    p.reload()
    expect(card).to_have_count(2)
    expect(card.first.locator("summary")).to_have_text(duration)
    check_staff(card.first)
    expect(card.first.locator(".roleDescription")).to_be_visible()
    assert p.locator(".log").evaluate("el=>el.scrollWidth<=el.clientWidth+1")
    assert not errors, errors
    b.close()
    print("One card per reply, memory matching, tap, deletion, settings, privacy and reload passed")
