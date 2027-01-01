"""Exercise Enter and mobile line breaks with a local model stub, including reload."""
import json
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as driver:
    browser = driver.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    page = browser.new_page(viewport=dict(width=390, height=844), is_mobile=True,
                            has_touch=True, reduced_motion="reduce")
    page.set_default_timeout(18000)
    page.set_default_navigation_timeout(60000)
    errors, requests = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    url = "http://localhost:3117/turn.html"
    page.route(url, lambda route: route.fulfill(path="dist/ESE-Preview.html",
               content_type="text/html; charset=utf-8"))
    page.context.set_offline(True)
    page.goto(url)
    field = page.get_by_label("发消息", exact=True)
    arrow = page.locator(".entry .send")
    mine = page.locator(".log .mine .bubble")
    replies = page.locator(".log .msg:not(.mine) .bubble")

    def model(route):
        requests.append(route.request.post_data_json["messages"])
        content = json.dumps({"lines": ["已回复" + str(len(requests))]})
        route.fulfill(json={"choices": [{"message": {"content": content}}]},
                      headers={"Access-Control-Allow-Origin": "*"})

    page.route("https://model.invalid/**", model)
    field.fill("第一条")
    field.press("Enter")
    expect(mine).to_have_count(1)
    expect(field).to_be_focused()
    expect(field).to_have_value("")
    expect(page.locator(".toast")).to_have_count(0)
    # Change only this isolated preview's settings. Keep the history window tiny.
    page.evaluate("""async () => {
        const db = await new Promise(resolve => {
            const r = indexedDB.open('ese-swing-demo');
            r.onsuccess = () => resolve(r.result);
        });
        await new Promise((resolve, reject) => {
            const tx = db.transaction('keyval','readwrite'), store = tx.objectStore('keyval');
            const read = store.get('tide-duet');
            read.onsuccess = () => {
                const d = read.result;
                d.endpoint = 'https://model.invalid/v1';
                d.model = 'chat';
                d.pool.enabled = true;
                d.pool.history = 1;
                d.shareLocalTime = false;
                d.pool.sites = [{id:'s', name:'test', url:d.endpoint, protocol:'openai',
                    models:['chat'], window:0, requiresAuth:false}];
                d.pool.chain = [{id:'test', site:'s', model:'chat', roles:['chat','vision'], limit:0, enabled:true}];
                store.put(d,'tide-duet');
            };
            tx.oncomplete = resolve;
            tx.onabort = () => reject(tx.error);
        });
        db.close();
    }""")
    page.reload()
    field.fill("选词")
    field.dispatch_event("keydown", {"key":"Enter", "isComposing":True, "keyCode":229})
    expect(field).to_have_value("选词")
    expect(mine).to_have_count(1)
    field.fill("第二条")
    field.press("Enter")
    field.press("Enter")
    field.fill("第三条")
    # Some software keyboards produce an input event without a useful keydown.
    field.evaluate("""e => {
        const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set;
        set.call(e, e.value + '\\n');
        e.dispatchEvent(new InputEvent('input', {bubbles:true, inputType:'insertLineBreak'}));
    }""")
    expect(field).to_have_value("")
    expect(mine).to_have_text(["第一条", "第二条", "第三条"])
    page.wait_for_timeout(1300)
    assert not requests
    expect(page.locator(".typing, .score.waiting")).to_have_count(0)
    arrow.tap()
    arrow.tap()
    expect(replies).to_have_count(1)
    assert len(requests) == 1
    assert requests[0][-1]["content"].endswith("第一条\n第二条\n第三条")
    assert all("第二条" not in row["content"] for row in requests[0][:-1])
    arrow.tap()
    page.wait_for_timeout(1100)
    assert len(requests) == 1
    field.fill("第四条")
    field.press("Enter")
    field.fill("第五条")
    arrow.tap()
    expect(replies).to_have_count(2)
    expect(mine).to_have_count(5)
    expect(field).to_have_value("")
    assert len(requests) == 2
    assert requests[-1][-1]["content"].endswith("第四条\n第五条")
    assert "第三条" not in requests[-1][-1]["content"]
    # A transfer, photo or sticker must not ask for a reply between lines.
    field.fill("看下这张图")
    field.press("Enter")
    page.locator(".entry input[type=file]").set_input_files("public/small.png")
    expect(page.locator(".log .photo img")).to_have_count(1)
    page.wait_for_timeout(1100)
    assert len(requests) == 2
    field.fill("好看吗")
    arrow.tap()
    expect(replies).to_have_count(3)
    parts = requests[-1][-1]["content"]
    assert parts[0]["text"].endswith("看下这张图\n[图片]\n好看吗")
    assert parts[1]["type"] == "image_url"
    # The first reply is still pending while the user starts a second turn.
    field.fill("第一个问题")
    arrow.click()
    field.fill("第二个问题")
    field.press("Enter")
    arrow.click()
    arrow.click()
    field.fill("先别回复这一句")
    field.press("Enter")
    expect(replies).to_have_count(5)
    page.wait_for_timeout(1100)
    assert len(requests) == 5
    assert requests[3][-1]["content"].endswith("第一个问题")
    assert requests[4][-1]["content"].endswith("第二个问题")
    assert "先别回复这一句" not in str(requests)
    arrow.tap()
    expect(replies).to_have_count(6)
    assert requests[5][-1]["content"].endswith("先别回复这一句")
    assert not errors, errors
    print("Passed: Enter, IME, software keyboard, reload, context limit, empty and double arrow")
    browser.close()
