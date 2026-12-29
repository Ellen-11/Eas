"""Exercise proactive calls without network services, real microphones or OS popups."""
from playwright.sync_api import sync_playwright, expect
import os, json

with sync_playwright() as w:
    b = w.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = b.new_page(viewport={"width":375,"height":812}, is_mobile=True, has_touch=True, timezone_id="UTC")
    p.set_default_timeout(10000)
    errors, requests = [], []
    p.on("pageerror", lambda e:errors.append(str(e)))
    def respond(route):
        body=route.request.post_data_json
        requests.append(body)
        reply = {"lines": ["很想你，想给你打个电话。"],
                 "roleNote": {"mood": "期待", "aside": "想听听你的声音。", "intent": "问候对方。"}}
        route.fulfill(json={'choices':[{'message':{'content':json.dumps(reply)}}]})
    p.route("https://calls.example/**",respond)
    p.add_init_script("""
      localStorage.setItem('ese:care-notices','yes')
      window.notices=[]; window.closedNotices=0; window.spoken=[]; window.mics=0;
      window.Notification=class{
        static permission="granted";
        constructor(title,o){notices.push(o.body)}
        close(){closedNotices++}
      }
      window.SpeechRecognition=class{start(){mics++}}
      speechSynthesis.speak=u=>{spoken.push(u.text);u.onstart?.();u.onend?.()}
    """)
    p.clock.install()
    p.goto("http://127.0.0.1:3100/ESE.html")
    def click(label):
        p.get_by_role("button",name=label,exact=True).last.click()
    def settings():
        click("更多")
        click("语音设置")
    def snapshot(mode="read"):
        return p.evaluate("""async mode=>{
          const d=await new Promise(r=>{const q=indexedDB.open("keyval-store");q.onsuccess=()=>r(q.result)})
          const t=d.transaction("keyval","readwrite"),s=t.objectStore("keyval")
          const v=await new Promise(r=>{const q=s.get('tide-duet');q.onsuccess=()=>r(q.result)})
          if (mode==='model') {
            v.endpoint="https://calls.example/v1";v.pool.enabled=true;
            v.pool.sites=[{id:"a",name:"call",url:v.endpoint,protocol:"openai",models:["phone","text"],window:0,requiresAuth:false}]
            v.pool.chain=["voice","chat"].map((role,i)=>({id:role,site:"a",model:i?"text":"phone",roles:[role],limit:0,enabled:true}))
          }
          if (mode==="quiet"||mode==="wake"){
            v.mind.quiet=mode==="quiet"
            v.people[0].nextCall=Date.now()-1
          }
          if(mode!=="read")s.put(v,'tide-duet')
          await new Promise(r=>t.oncomplete=r)
          d.close()
          return v.people[0]
        }""",mode)
    settings()
    selector=p.get_by_role("group",name="AI 主动来电",exact=True)
    expect(selector.get_by_role("radio",name="关闭")).to_be_checked()
    selector.get_by_role("radio",name="1 分钟",exact=True).check()
    click("关闭")
    assert snapshot("model")["callInterval"]==1
    p.reload()
    p.wait_for_selector(".log")
    p.clock.fast_forward(71000)
    ring=p.get_by_role("dialog",name="语音来电")
    expect(ring).to_be_visible()
    if os.getenv("ESE_SHOTS"):
        p.screenshot(path=os.environ["ESE_SHOTS"]+"/incoming.png",animations="disabled")
    # The notification is created after an async service worker lookup.
    p.wait_for_function("notices.length > 0")
    assert not requests and p.evaluate("mics===0 && notices.length===1")
    for width,height in [(320,568),(844,390),(390,844)]:
        p.set_viewport_size({"width":width,"height":height})
        for name in ["拒接","接听","静音"]:
            expect(p.get_by_role("button",name=name,exact=True)).to_be_in_viewport(ratio=.98)
    click("静音")
    click("拒接")
    expect(ring).not_to_be_visible()
    p.clock.fast_forward(130000)
    assert snapshot()["calls"][0]["outcome"]=="declined"
    assert p.evaluate("mics===0 && notices.length===1 && closedNotices===1")
    assert not requests
    print("Idle trigger, quiet ring, decline, layout, notification cleanup passed")
    settings()
    click("体验来电")
    expect(ring).to_be_visible()
    p.clock.fast_forward(32000)
    expect(ring).not_to_be_visible()
    assert snapshot()["calls"][0]["outcome"]=="missed"
    assert not requests
    settings()
    click("体验来电")
    click("接听")
    p.clock.fast_forward(1000)
    expect(p.locator(".callCaption")).to_contain_text("很想你")
    assert len(requests)==1 and requests[0]["model"]=="phone" and "tools" not in requests[0]
    assert "主动拨出" in requests[0]["messages"][-1]["content"]
    assert p.evaluate("spoken.length===1 && mics===0 && notices.length===3")
    assert p.evaluate("spoken[0]") == "很想你，想给你打个电话。"
    p.get_by_label("通话文字").fill("我也想你")
    click("发送文字")
    p.clock.fast_forward(1000)
    p.wait_for_function("spoken.length===2")
    p.clock.fast_forward(80000)
    assert len(requests)==2
    click("挂断")
    expect(p.locator(".voiceCall")).to_have_count(0)
    data=snapshot()
    assert data["calls"][0]["fromMe"]==False and data["calls"][0]["seconds"]>=80
    assert data["nextCall"]>0
    print("Missed call, voice model opening, no hot mic, direction and follow-up passed")
    p.clock.set_fixed_time("2026-12-29T23:30:00Z")
    snapshot("quiet")
    p.reload()
    p.wait_for_selector(".log")
    p.clock.fast_forward(25000)
    expect(ring).not_to_be_visible()
    snapshot("wake")
    p.reload()
    p.wait_for_selector(".log")
    p.clock.fast_forward(11000)
    expect(ring).to_be_visible()
    # Keep the opening request in flight until hang-up, independent of machine speed.
    p.evaluate("""()=>{
      const send=window.fetch
      window.fetch=(url,opts)=>{
        if (!String(url).startsWith('https://calls.example/'))return send(url,opts)
        window.started=true
        return new Promise((resolve,reject)=>{
          opts.signal.addEventListener("abort",()=>{window.cancelled=true;reject(opts.signal.reason)})
        })
      }
    }""")
    click("接听")
    p.clock.fast_forward(1000)
    p.wait_for_function("window.started")
    click("挂断")
    p.wait_for_function("window.cancelled")
    count = len(requests)
    p.clock.fast_forward(120000)
    assert len(requests)==count and not p.evaluate("spoken.length")
    assert not errors, errors
    print("Do not disturb and hang-up cancellation passed")
    b.close()
