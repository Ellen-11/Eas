"""Exercise the single-file call screen without using real microphone or speech services."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as w:
    b = w.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    p = b.new_page(viewport={"width":390, "height":844}, is_mobile=True, has_touch=True)
    p.set_default_timeout(20000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.add_init_script("""
    window.SpeechRecognition = class {
      start(){ window.testMic=this; }
      stop(){ this.onresult({results:[[{transcript:'今天有点累'}]]}); this.onend(); }
      abort(){ window.wasAborted=true; }
    };
    window.spoken=[];
    speechSynthesis.speak=u=>{window.spoken.push(u.text);u.onstart?.();};
    speechSynthesis.cancel=()=>{};
    """)
    url = "http://localhost:3117/ESE.html"
    p.route(url,lambda r:r.fulfill(path=Path(os.getenv("ESE_HTML","dist/ESE.html")),content_type="text/html; charset=UTF-8"))
    p.goto(url,timeout=45000)
    def button(name):
        return p.get_by_role("button",name=name,exact=True)
    def tap(name):
        button(name).tap()
    def shot(name):
        if out:=os.getenv("ESE_SHOTS"):
            p.screenshot(path=str(Path(out)/name),animations="disabled")
    tap("打开侧边栏")
    tap("语音通话")
    caption=p.locator(".callCaption")
    expect(caption).not_to_contain_text("海风来信")
    expect(p.locator(".callClock time")).not_to_have_text("00:00")
    shot("ESE-Voice.png")
    tap("通话说明")
    expect(p.get_by_role("note")).to_contain_text("识别结果会自动发送")
    tap("通话说明")
    tap("说话")
    expect(caption).to_contain_text("正在听你说")
    tap("结束")
    expect(caption).to_contain_text("我在听")
    expect(p.locator(".callIdentity")).to_have_attribute("data-active","true")
    shot("ESE-Voice-Reply.png")
    tap("切换朗读")
    expect(button("切换朗读")).to_have_attribute("aria-pressed","false")
    for width,height in [(320,568),(844,390),(390,335)]:
        p.set_viewport_size({"width":width,"height":height})
        p.wait_for_function("() => Math.abs(document.querySelector('.voiceCall').clientHeight-innerHeight)<2")
        for name in ["说话","挂断","切换朗读","发送文字"]:
            expect(button(name)).to_be_in_viewport(ratio=.98)
        assert p.locator(".callLayout").evaluate("el=>el.scrollWidth<=el.clientWidth+1")
    p.get_by_placeholder("文字输入…").fill("你好")
    tap("发送文字")
    expect(caption).to_contain_text("在呢，小满")
    assert len(p.evaluate("window.spoken"))==1
    tap("说话")
    tap("挂断")
    assert p.evaluate("window.wasAborted")
    expect(p.locator(".voiceCall")).to_have_count(0)
    p.evaluate("() => { window.SpeechRecognition=window.webkitSpeechRecognition=undefined; }")
    tap("打开侧边栏")
    tap("语音通话")
    expect(button("说话")).to_be_disabled()
    expect(caption).to_contain_text("不支持语音识别")
    p.get_by_placeholder("文字输入…").fill("晚安")
    p.get_by_placeholder("文字输入…").press("Enter")
    expect(caption).to_contain_text("明天见")
    tap("挂断")
    assert not errors,errors
    b.close()
    print("Call layout, captions, mocked recognition, mute, hangup and fallback passed")
