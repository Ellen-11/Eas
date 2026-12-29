"""Edit one bubble without replaying the turn, breaking its score or losing a draft."""
from playwright.sync_api import sync_playwright, expect

URL = "http://127.0.0.1:3100/ESE.html"
with sync_playwright() as w:
    browser = w.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    context = browser.new_context(viewport={"width": 320, "height": 680}, is_mobile=True, has_touch=True)
    p = context.new_page()
    errors = []
    p.on("pageerror", lambda error: errors.append(str(error)))
    p.set_default_timeout(10000)
    p.goto(URL)
    mine = p.locator(".log .mine .bubble")
    theirs = p.locator(".log .msg:not(.mine) .bubble")
    field = p.get_by_label("消息内容", exact=True)
    save = p.get_by_role("button", name="保存修改", exact=True)
    draft = p.get_by_placeholder("发消息…")

    def click(label):
        p.get_by_role("button", name=label, exact=True).click()

    def edit(bubble):
        bubble.click()
        click("编辑消息")
        expect(field).to_be_visible()
        expect(save).to_be_disabled()

    def records():
        return p.evaluate("""async () => {
            const db=await new Promise(resolve=>{
              const q=indexedDB.open('keyval-store')
              q.onsuccess=()=>resolve(q.result)
            })
            const data=await new Promise(resolve=>{
              const q=db.transaction('keyval').objectStore('keyval').get('tide-duet')
              q.onsuccess=()=>resolve(q.result)
            })
            db.close()
            const rows=data.people[0].messages
            return rows.slice(rows.findIndex(m=>m.me && m.text==='有点困了'))
        }""")

    draft.fill("有点困了\n晚安")
    click("发送")
    expect(theirs.last).to_have_text("明天见 🌙")
    expect(p.locator(".typing")).to_have_count(0)
    before = records()
    draft.fill("未发出的草稿")
    edit(mine.last)
    expect(field).to_have_value("晚安")
    field.fill("  \n ")
    expect(save).to_be_disabled()
    field.fill("不该保存")
    click("取消")
    click("关闭")
    expect(mine.last).to_have_text("晚安")
    edit(mine.last)
    field.fill(" 晚安呀\n做个好梦！ ")
    click("保存修改")
    expect(p.get_by_role("dialog")).to_have_count(0)
    expect(draft).to_have_value("未发出的草稿")
    expect(mine.last).to_have_text("晚安呀\n做个好梦！")
    edit(theirs.nth(-2))
    field.fill("早点休息吧。")
    click("保存修改")
    expect(p.get_by_role("dialog")).to_have_count(0)
    expect(p.locator(".typing")).to_have_count(0)
    after = records()
    for i in [1, 2]:
        assert after[i].pop("editedAt") > 0
        assert after[i]["text"] == ["晚安呀\n做个好梦！", "早点休息吧。"][i-1]
        after[i]["text"] = before[i]["text"]
    assert before == after
    p.reload()
    expect(theirs.nth(-2)).to_have_text("早点休息吧。")
    expect(mine.last).to_have_text("晚安呀\n做个好梦！")
    expect(p.locator(".log .roleNote")).to_have_count(1)
    theirs.last.click()
    expect(p.locator(".modal .roleDescription")).to_contain_text(before[2]["roleNote"]["aside"])
    click("关闭")
    theirs.nth(-2).click()
    expect(p.locator(".messagePreview small")).to_contain_text("已编辑")
    click("关闭")
    print("Both authors, multiline edit, cancel, blank validation, draft, IDs, shared score and reload passed")

    # A competing tab owns the latest revision. A failed save must leave the draft editable.
    other = context.new_page()
    other.goto(URL)
    other.locator(".log .mine .bubble").last.click()
    other.get_by_role("button", name="编辑消息", exact=True).click()
    other.get_by_label("消息内容", exact=True).fill("另一个窗口的修改")
    other.get_by_role("button", name="保存修改", exact=True).click()
    expect(other.get_by_role("dialog")).to_have_count(0)
    edit(mine.last)
    field.fill("本页暂存的文字")
    click("保存修改")
    expect(p.locator(".messageEditor [role=alert]")).to_be_visible()
    expect(field).to_have_value("本页暂存的文字")
    expect(mine.last).to_have_text("晚安呀\n做个好梦！")
    assert records()[1]["text"] == "另一个窗口的修改"
    assert not errors, errors
    print("Stale edit rollback and draft recovery passed")
    browser.close()
