"""Run against dist on port 3100. No network services required."""
import json
from playwright.sync_api import sync_playwright, expect


def check(browser, mobile):
    p = browser.new_page(viewport={"width": 320 if mobile else 1024, "height": 740},
                         is_mobile=mobile, has_touch=mobile)
    errors, requests = [], []
    p.set_default_timeout(8000)
    p.on("pageerror", lambda e: errors.append(str(e)))

    def respond(route):
        requests.append(route.request.post_data_json)
        reply = {"lines": ["收到第一行\r\n收到第二行", "\n   ", "收到第三行", "第四行\n第五行"]}
        route.fulfill(json={"choices": [{"message": {"content": json.dumps(reply)}}]})

    def click(label):
        p.get_by_role("button", name=label, exact=True).last.click()

    p.route("https://bubbles.example/**", respond)
    p.goto("http://127.0.0.1:3100/" + ("ESE.html" if mobile else ""))
    click("更多")
    click("我的人设")
    click("保存")
    p.evaluate("""async () => {
      const db=await new Promise(ok=>{const q=indexedDB.open("keyval-store");q.onsuccess=()=>ok(q.result)})
      const t=db.transaction("keyval","readwrite"), store=t.objectStore("keyval")
      const d=await new Promise(ok=>{const q=store.get("tide-duet");q.onsuccess=()=>ok(q.result)})
      d.endpoint="https://bubbles.example/v1"; d.delay=0;
      d.pool.enabled=true; d.pool.history=1
      d.pool.sites=[{id:"a",name:"test",url:d.endpoint,protocol:"openai",models:["chat"],window:0,requiresAuth:false}]
      d.pool.chain=[{id:"a",site:"a",model:"chat",roles:["chat"],limit:0,enabled:true}]
      store.put(d,"tide-duet")
      await new Promise(ok=>t.oncomplete=ok)
      db.close()
    }""")
    p.reload()
    field = p.get_by_placeholder("发消息…", exact=True)
    mine = p.locator(".log .mine .bubble")
    theirs = p.locator(".log .msg:not(.mine) .bubble")
    expect(field).to_be_visible()
    before = (mine.count(), theirs.count())
    user = ["第一行文字", "第二行文字", "第三行文字，这句即使在窄屏自动折行也只有一个气泡。"]
    ai = ["收到第一行", "收到第二行", "收到第三行", "第四行", "第五行"]
    field.fill(" \n \n")
    click("发送")
    field.fill(user[0])
    field.press("Enter" if mobile else "Shift+Enter")
    expect(field).to_have_value(user[0] + "\n")
    p.keyboard.insert_text("  \n" + user[1] + "  \r\n" + user[2])
    expect(p.get_by_text("将分成 3 个气泡发送")).to_be_visible()
    expect(mine).to_have_count(before[0])
    expect(p.get_by_role("button", name="发送", exact=True)).to_be_in_viewport()
    if mobile:
        click("发送")
    else:
        field.press("Enter")
    expect(field).to_have_value("")
    expect(mine).to_have_count(before[0] + 3)
    expect(theirs).to_have_count(before[1] + 5, timeout=10000)
    assert len(requests) == 1
    assert requests[0]["messages"][-1]["content"].endswith("\n".join(user))
    p.reload()
    expect(mine).to_have_count(before[0] + 3)
    assert mine.all_text_contents()[-3:] == user
    assert theirs.all_text_contents()[-5:] == ai
    mine.filter(has_text=user[1]).click()
    click("删除消息")
    expect(mine).to_have_count(before[0] + 2)
    assert mine.all_text_contents()[-2:] == [user[0], user[2]]
    assert not errors, errors
    p.close()
    print("Phone" if mobile else "Desktop", "multiline send, one request, split replies and reload passed")


with sync_playwright() as w:
    browser = w.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    check(browser, True)
    check(browser, False)
    browser.close()
