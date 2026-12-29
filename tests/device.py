"""Isolated PWA client checks. No GitHub account, hosted model, or real mic."""
import base64
from playwright.sync_api import sync_playwright, expect

URL = "http://127.0.0.1:3100/ESE.html"
with sync_playwright() as w:
    browser = w.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    p = browser.new_page(viewport={"width": 375, "height": 812}, is_mobile=True, has_touch=True)
    p.set_default_timeout(12000)
    errors, uploads, voices, transcripts = [], [], [], []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("dialog", lambda d: d.accept())

    def github(route):
        r = route.request
        assert r.headers["authorization"] == "Bearer test-only"
        if r.method == "GET":
            repo = r.url.split("/repos/")[1]
            route.fulfill(json={"private": repo == "owner/private", "full_name": repo})
        else:
            assert "/repos/owner/private/contents/ese-backups/" in r.url
            assert r.method == "PUT"
            uploads.append(base64.b64decode(r.post_data_json["content"]))
            route.fulfill(status=201, json={"ok": True})

    def audio(route):
        r = route.request
        if r.url.endswith("/transcriptions"):
            assert r.headers["authorization"] == "Bearer test-input"
            assert b"whisper-1" in r.post_data_buffer and b"voice.webm" in r.post_data_buffer
            transcripts.append("ok")
            route.fulfill(json={"text": "今天有点累\n想聊聊"})
        else:
            assert r.url.endswith("/speech")
            assert r.headers["authorization"] == "Bearer test-output"
            voices.append(r.post_data_json)
            route.fulfill(content_type="audio/mpeg", body=b"mock")

    p.route("https://api.github.com/**", github)
    p.route("https://audio.example/**", audio)
    p.add_init_script("""
    window.notes=[];
    window.Notification=class {
      static permission='default';
      static async requestPermission(){return this.permission='granted'}
      constructor(name,o){window.notes.push(o.body)}
    };
    navigator.mediaDevices.getUserMedia=async()=>({getTracks:()=>[{stop(){window.released=true}}]});
    window.MediaRecorder=class{
      start(){this.state='recording';window.recording=true}
      stop(){this.state='inactive';this.ondataavailable({data:new Blob(['test'],{type:'audio/webm'})});this.onstop()}
    };
    window.Audio=class {
      constructor(url){this.url=url}
      pause(){}
      async play(){if(this.url){window.played=true;this.onplaying?.()}}
      addEventListener(){}
      removeEventListener(){}
      load(){}
    };
    """)
    def button(name):
        return p.get_by_role("button", name=name, exact=True).last
    def click(name):
        button(name).click()
    def panel(name):
        click("更多")
        click(name)
        assert p.locator(".device").evaluate("el=>el.scrollWidth<=el.clientWidth+1")
    def field(label):
        return p.get_by_label(label).last

    p.goto(URL)
    panel("语音设置")
    field("朗读方式").select_option("api")
    field("朗读基础地址").fill("https://audio.example/v1")
    field("朗读 API Key").fill("test-output")
    field("音色 ID").fill("my-voice")
    field("识别方式").select_option("api")
    field("转写基础地址").fill("https://audio.example/v1")
    field("转写 API Key").fill("test-input")
    click("保存语音设置")
    expect(p.get_by_role("status")).to_contain_text("已保存")
    click("关闭")
    click("语音通话")
    click("说话")
    p.wait_for_function("window.recording")
    click("结束")
    p.wait_for_function("window.played && window.released")
    assert transcripts and voices[0]["voice"]=="my-voice" and "我在听" in voices[0]["input"]
    click("挂断")
    print("Custom TTS and STT passed")
    def score_palette(reset=False):
        click("更多")
        click("美化中心")
        click("配色")
        for target, color in [("乐谱背景", "#ffe7ed"), ("字体与音符", "#94465f")]:
            click(target)
            if reset:
                click("恢复默认颜色")
            else:
                field("HEX 色号").fill(color)
            click("保存")
    score_palette()
    click("关闭")
    panel("数据备份")
    p.evaluate("""async()=>{
      const db=await new Promise(r=>{const req=indexedDB.open("keyval-store");req.onsuccess=()=>r(req.result)});
      const tx=db.transaction("keyval","readwrite"),s=tx.objectStore("keyval");
      s.put(new Uint8Array([1,2,3]).buffer,"TideFont_abc:demo.ttf");
      s.put({filename:"test.mp3",added:3,audio:new Blob(["abc"],{type:"audio/mpeg"})},'ese-audio:ese-disc:file:["test.mp3",3]');
      s.put("unrelated-data","other-app");
      await new Promise(r=>tx.oncomplete=r)
    }""")
    with p.expect_download() as exported:
        click("导出全部数据")
    raw=exported.value.path().read_bytes()
    assert raw.startswith(b"ESE1") and "今天有点累".encode() in raw
    assert all(x not in raw for x in [b"test-input",b"test-output",b"unrelated-data"])
    click("GitHub 备份")
    field("私有仓库").fill("owner/public")
    field("GitHub 令牌").fill("test-only")
    field("备份加密密码").fill("correct horse 675")
    click("立即备份一次")
    expect(p.locator(".deviceStatus")).to_contain_text("私有仓库")
    assert not uploads
    field("私有仓库").fill("owner/private")
    field("GitHub 令牌").fill("test-only")
    field("在此设备记住令牌和加密密码").check()
    click("启用或更新定时备份")
    expect(p.locator(".deviceNote")).to_contain_text("已保存到",timeout=18000)
    assert len(uploads)==1 and uploads[0][:4]==b"ESEX" and "今天有点累".encode() not in uploads[0]
    p.reload()
    panel("数据备份")
    click("GitHub 备份")
    expect(p.locator(".deviceNote")).to_contain_text("定时备份已开启")
    assert len(uploads)==1
    p.evaluate("localStorage.removeItem('ese:backup-status');window.dispatchEvent(new Event('online'))")
    expect(p.locator(".deviceNote")).to_contain_text("已保存到",timeout=18000)
    assert len(uploads)==2
    print("Private-only GitHub backup, device unlock and catch-up passed")
    click("关闭")
    score_palette(reset=True)
    click("关闭")
    panel("数据备份")
    click("本机文件")
    upload=field("选择备份文件")
    password=field("文件密码（留空导出明文）")
    file={"name":"cloud.ese","mimeType":"application/octet-stream","buffer":uploads[0]}
    upload.set_input_files({**file,"buffer":raw[:-2]})
    expect(p.locator(".deviceStatus")).to_contain_text("未改动")
    # A quota error after removing old media must roll back the entire IDB transaction.
    p.evaluate("""()=>{
      const put=IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put=function(v,k){
        if(k==="tide-duet:revision"){
          IDBObjectStore.prototype.put=put;
          throw new DOMException("no space","QuotaExceededError")
        }
        return put.apply(this,arguments)
      }
    }""")
    upload.set_input_files({**file,"buffer":raw})
    expect(p.locator(".deviceStatus")).to_contain_text("无法写入")
    assert p.evaluate("""async()=>{
      const d=await new Promise(r=>{let q=indexedDB.open("keyval-store");q.onsuccess=()=>r(q.result)});
      const t=d.transaction("keyval"),s=t.objectStore("keyval");
      const font=s.get("TideFont_abc:demo.ttf"),device=s.get("ese-github-device");
      await new Promise(r=>t.oncomplete=r);
      return font.result.byteLength===3 && !!device.result
    }""")
    password.fill("wrong")
    upload.set_input_files(file)
    expect(p.locator(".deviceStatus")).to_contain_text("密码不正确")
    password.fill("correct horse 675")
    p.evaluate("""async()=>{
      const d=await new Promise(r=>{let q=indexedDB.open("keyval-store");q.onsuccess=()=>r(q.result)});
      const t=d.transaction("keyval","readwrite");t.objectStore("keyval").delete("TideFont_abc:demo.ttf");
      await new Promise(r=>t.oncomplete=r)
    }""")
    with p.expect_navigation(timeout=18000):
        upload.set_input_files(file)
    expect(p.locator(".log .mine .bubble").last).to_have_text("想聊聊")
    assert p.locator(".log .mine .bubble").all_text_contents()[-2:] == ["今天有点累", "想聊聊"]
    assert p.evaluate("""async()=>{
      const d=await new Promise(r=>{let q=indexedDB.open("keyval-store");q.onsuccess=()=>r(q.result)});
      const s=d.transaction("keyval").objectStore("keyval");
      const get=k=>new Promise(r=>{const q=s.get(k);q.onsuccess=()=>r(q.result)});
      const [font,song,other,device]=await Promise.all(["TideFont_abc:demo.ttf",'ese-audio:ese-disc:file:["test.mp3",3]',"other-app","ese-github-device"].map(get));
      return font.byteLength===3 && await song.audio.text()==='abc' && other==='unrelated-data' && device===undefined
    }""")
    expect(p.locator(".roleNote")).to_have_count(1)
    p.locator(".roleNote summary").click()
    expect(p.locator(".roleDescription")).to_contain_text("本机演示")
    expect(p.locator(".roleNote")).to_have_css("background-color", "rgb(255, 231, 237)")
    expect(p.locator(".roleDescription p").first).to_have_css("color", "rgb(148, 70, 95)")
    print("Archive export, wrong password, role card and full media restore passed")
    panel("消息通知")
    click("开启系统通知")
    click("发送测试通知")
    p.wait_for_function("window.notes.length===1")
    click("设置主动消息间隔")
    p.get_by_role("radio", name="1 分钟", exact=True).check()
    click("保存")
    p.clock.install()
    p.reload()
    p.wait_for_selector(".log")
    p.evaluate("Notification.permission='granted';window.notes.push('initial')")
    p.clock.fast_forward(71000)
    p.clock.fast_forward(4000)
    p.wait_for_function("window.notes.length===2")
    assert p.evaluate("window.notes[1]")=="收到一条主动消息，点按查看"
    assert not errors,errors
    print("Test and private proactive notifications passed")
    browser.close()
