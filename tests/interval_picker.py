"""The two text interval controls share one setting. Calls keep their own timer."""
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as w:
    browser = w.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    p = browser.new_page(viewport={"width": 375, "height": 812}, is_mobile=True, has_touch=True)
    p.set_default_timeout(10000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.goto("http://127.0.0.1:3101/")
    picker = p.locator(".intervalPicker:visible")

    def click(name):
        p.get_by_role("button", name=name, exact=True).last.click()

    def option(name):
        return picker.get_by_role("radio", name=name, exact=True)

    def verify(label, selected):
        expect(picker).to_have_accessible_name(label)
        expect(picker.get_by_role("radio")).to_have_count(9)
        expect(option(selected)).to_be_checked()
        assert picker.get_by_role("radio").evaluate_all(
            "items => items.map(x => +x.value)") == [0, 1, 10, 30, 60, 180, 360, 720, 1440]
        assert picker.evaluate("""el => {
          const boxes=Array.from(el.querySelectorAll('label span'), x=>x.getBoundingClientRect())
          return new Set(boxes.map(x=>x.y)).size===3 && boxes.every(x=>x.height>=44)
            && el.scrollWidth <= el.clientWidth + 1
        }""")

    click("角色中心")
    click("角色人设")
    verify("空闲后主动发消息", "关闭")
    option("12 小时").check()
    click("关闭")
    click("更多")
    click("消息通知")
    click("设置主动消息间隔")
    verify("空闲后主动发消息", "关闭")
    option("3 小时").check()
    click("保存")
    expect(p.get_by_role("dialog")).to_have_count(0)
    p.reload()
    click("角色中心")
    click("生活与情绪")
    verify("主动关怀间隔", "3 小时")
    option("10 分钟").check()
    click("关闭")
    p.set_viewport_size({"width": 320, "height": 600})
    click("更多")
    click("语音设置")
    verify("AI 主动来电", "关闭")
    option("24 小时").check()
    verify("AI 主动来电", "24 小时")
    click("关闭")
    p.reload()
    click("角色中心")
    click("角色人设")
    verify("空闲后主动发消息", "10 分钟")
    option("关闭").check()
    click("保存")
    click("更多")
    click("语音设置")
    verify("AI 主动来电", "24 小时")
    option("关闭").check()
    assert not errors, errors
    print("Nine presets, narrow layout, cancel, save, shared text interval and independent calls passed")
    browser.close()
