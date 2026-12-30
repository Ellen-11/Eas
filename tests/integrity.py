"""Use isolated Chromium profiles and stubbed requests. No provider or real keys."""
import json
from datetime import datetime, timezone, timedelta
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

URL = "http://127.0.0.1:3100/ESE.html"
# Always wait for IDB transaction completion, not just request success.
TRANSACTION = """async (op) => {
 const db=await new Promise((resolve,reject)=>{
   const req=indexedDB.open("keyval-store");
   req.onsuccess=()=>resolve(req.result);
   req.onerror=()=>reject(req.error);
 });
 try {
   return await new Promise((resolve,reject)=>{
     const t=db.transaction("keyval","readwrite"), s=t.objectStore("keyval");
     let result;
     t.oncomplete=()=>resolve(result);
     t.onabort=()=>reject(t.error);
     const q=s.get("tide-duet");
     q.onsuccess=()=>{
       const v=q.result;
       if(op==="corrupt") {
         s.put({people:[],testMarker:"do not overwrite"},"tide-duet");
       } else if(op==="configure") {
         v.endpoint="https://mock.example/v1";
         v.model="chat";
         v.pool.enabled=true;
         const models=["chat","vision","voice"];
         v.pool.sites=[{id:"s",url:v.endpoint,name:"mock",models,requiresAuth:false,protocol:"openai",window:0}];
         v.pool.chain=models.map(model=>({id:model,model,site:"s",roles:[model],enabled:true,limit:0}));
         s.put(v,"tide-duet");
       } else result=v;
     };
   });
 } finally {db.close();}
}"""


def button(p, name):
    p.get_by_role("button", name=name, exact=True).last.click()


def send(p, text):
    p.get_by_placeholder("发消息…").fill(text)
    button(p, "发送")


with sync_playwright() as w:
    browser = w.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    context = browser.new_context(viewport={"width": 390, "height": 844})
    errors, calls = [], []

    def mock(route):
        data = route.request.post_data_json
        calls.append(data)
        if data["model"] == "vision":
            return route.fulfill(status=503, body="unavailable", headers={"Access-Control-Allow-Origin":"*"})
        reply = json.dumps({"lines":["回复第一条", "这条回复不应出现"]})
        route.fulfill(json={"choices":[{"message":{"content":reply}}]}, headers={"Access-Control-Allow-Origin":"*"})

    def page():
        p = context.new_page()
        p.set_default_timeout(9000)
        p.on("pageerror", lambda error: errors.append(str(error)))
        p.route("https://mock.example/**", mock)
        p.goto(URL)
        expect(p.locator("header.top")).to_be_visible()
        return p

    p = page()
    send(p, "我喜欢春风")
    expect(p.locator(".typing, .score.waiting")).to_have_count(0)
    p.evaluate(TRANSACTION,"configure")
    p.reload()
    stale = page()
    p.locator(".writeField input[type=file]").set_input_files(Path(__file__).parents[1]/"public"/"icon.png")
    expect(p.get_by_role("button",name="重试")).to_be_visible()
    start = datetime.now(timezone.utc)
    p.clock.install(time=start)
    p.clock.pause_at(start + timedelta(seconds=5))
    send(p, "一条纯文字")
    p.clock.fast_forward(1000)
    expect(p.locator(".log .bubble", has_text="回复第一条")).to_be_visible()
    assert [d["model"] for d in calls] == ["vision","chat"]
    assert "data:image/" not in json.dumps(calls[1])
    p.locator(".log .bubble", has_text="一条纯文字").click()
    button(p, "删除消息")
    p.clock.fast_forward(5000)
    p.clock.resume()
    expect(p.locator(".typing, .score.waiting")).to_have_count(0)
    send(stale, "旧页面的新消息")
    expect(stale.get_by_role("alert")).to_contain_text("其他页面")
    expect(stale.locator(".typing, .score.waiting")).to_have_count(0)
    assert len(calls) == 2, "a stale tab sent a model request"
    expect(p.locator(".log .bubble",has_text="这条回复不应出现")).to_have_count(0)
    data=p.evaluate(TRANSACTION, "read")
    assert "一条纯文字" not in str(data) and "旧页面的新消息" not in str(data)
    assert "回复第一条" in str(data)
    stale.close()
    send(p,"下一轮普通消息")
    expect(p.locator(".typing, .score.waiting")).to_have_count(0)
    assert len(calls)==3 and "回复第一条" not in str(calls[-1])
    # A message uses the task selected at send time. Opening or closing a
    # call while waiting must never send the text to a different provider.
    start = datetime.now(timezone.utc)
    p.clock.set_fixed_time(start)
    p.clock.pause_at(start + timedelta(seconds=30))
    button(p, "打开侧边栏")
    button(p, "语音通话")
    p.get_by_placeholder("文字输入…").fill("挂断前发言")
    button(p,"发送文字")
    button(p,"挂断")
    p.clock.fast_forward(2000)
    expect(p.locator(".typing, .score.waiting")).to_have_count(0)
    assert len(calls)==3
    send(p,"普通消息即将接通")
    button(p,"打开侧边栏")
    button(p,"语音通话")
    p.clock.fast_forward(1000)
    p.clock.resume()
    expect(p.locator(".typing, .score.waiting")).to_have_count(0)
    assert len(calls)==4 and calls[-1]["model"]=="chat"
    button(p,"挂断")
    p.evaluate(TRANSACTION,"corrupt")
    p.reload()
    expect(p.get_by_role("alert")).to_contain_text("暂停写入")
    send(p,"不应该覆盖任何存档")
    expect(p.locator(".typing, .score.waiting")).to_have_count(0)
    assert p.evaluate(TRANSACTION, "read") == {"people":[],"testMarker":"do not overwrite"}
    assert not errors, errors
    print("Failed vision, deleted turn, late bubbles, stale-tab and unreadable archive tests passed")
