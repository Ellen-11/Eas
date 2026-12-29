"""Run the Android frontend against a mock of Capacitor's Java bridge on port 3101."""
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as w:
    b = w.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    p = b.new_page(viewport={"width": 360, "height": 780}, is_mobile=True, has_touch=True)
    p.set_default_timeout(15000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("dialog", lambda d: d.accept())
    p.add_init_script("""
        window.androidBridge = {};
        window.calls = []; window.listeners = {};
        const plugins = {
          App: ['addListener','removeListener','minimizeApp'],
          Filesystem: ['writeFile','appendFile','deleteFile','readdir'],
          BackupDocument: ['save'],
          TextToSpeech: ['getSupportedVoices','speak','stop'],
          SpeechRecognition: ['available','requestPermissions','start','stop'],
          LocalNotifications: ['checkPermissions','requestPermissions','createChannel',
              'schedule','removeDeliveredNotificationsById']
        };
        window.Capacitor = {
          PluginHeaders: Object.entries(plugins).map(([name,methods])=>({name,
            methods:methods.map(name=>({name,rtype:name==='addListener'?'callback':'promise'}))})),
          nativeCallback(plugin, method, args, fn) {
            listeners[args.eventName] = fn;
            return '1';
          },
          async nativePromise(plugin, method, args) {
            calls.push({plugin,method,args});
            if (plugin==='LocalNotifications') return {display:'granted'};
            if (method==='getSupportedVoices')
              return {voices:[{voiceURI:'voice1',name:'清风',lang:'zh-CN'}]};
            if (method==='available') return {available:true};
            if (method==='requestPermissions') return {speechRecognition:'granted'};
            if (method==='start') return {matches:['今天有点累']};
            if (method==='readdir') return {files:[]};
            if (method==='writeFile') window.exported=atob(args.data);
            if (method==='appendFile') window.exported+=atob(args.data);
            return {};
          }
        };
    """)
    p.goto("http://127.0.0.1:3101/")
    def click(name):
        p.get_by_role("button", name=name, exact=True).last.click()
    def open_panel(name):
        click("更多")
        click(name)
    # Send touch sequences through Chromium rather than calling the navigation
    # handler directly. Also exercise OS takeover (touchcancel + backButton).
    session = p.context.new_cdp_session(p)
    def touch(kind, points):
        session.send("Input.dispatchTouchEvent", {
            "type": "touch" + kind,
            "touchPoints": [{"x": x, "y": y, "id": i} for i, (x, y) in enumerate(points)]
        })
    def swipe(x, dx, dy=0, cancel=False):
        touch("Start", [(x, 355)])
        for i in range(1, 5):
            touch("Move", [(x + dx*i/4, 355 + dy*i/4)])
        touch("Cancel" if cancel else "End", [])
    def left():
        swipe(4, 118)
    def right():
        swipe(356, -118)
    def native():
        p.evaluate("listeners.backButton()")
    def active(name):
        expect(p.get_by_role("button", name=name, exact=True).last).to_have_attribute("aria-pressed","true")

    p.wait_for_function("!!listeners.backButton")
    draft = p.get_by_placeholder("发消息…")
    draft.fill("没写完")
    original = p.locator(".log .mine .bubble").last
    text = original.inner_text()
    original.click()
    click("编辑消息")
    p.get_by_label("消息内容", exact=True).fill("临时修改")
    left()
    expect(p.get_by_role("button", name="编辑消息", exact=True)).to_be_visible()
    expect(p.locator(".messagePreview p")).to_have_text(text)
    right()
    expect(p.get_by_role("dialog")).to_have_count(0)
    expect(original).to_have_text(text)
    expect(draft).to_have_value("没写完")
    open_panel("美化中心")
    click("气泡")
    swipe(180, 115)  # middle
    swipe(4, 30)  # short
    swipe(356, -90, -180)  # vertical
    swipe(4, 125, cancel=True)
    touch("Start", [(4, 400), (80, 400)])
    touch("Move", [(120, 400), (220, 400)])
    touch("End", [])
    active("气泡")
    left()
    native()  # A late callback must not pop the next layer.
    active("主题")
    right()
    expect(p.get_by_role("dialog")).to_have_count(0)
    expect(draft).to_have_value("没写完")
    left()
    right()
    p.wait_for_timeout(300)
    native()
    expect(draft).to_have_value("没写完")
    assert not p.evaluate("calls.some(c => c.method === 'minimizeApp' || c.method === 'exitApp')")

    click("更多功能")
    swipe(5, 110, cancel=True)
    expect(p.locator(".addTool")).to_have_attribute("aria-expanded", "true")
    left()
    expect(p.locator(".addTool")).to_have_attribute("aria-expanded", "false")
    click("角色中心")
    click("人格与记忆")
    click("记忆")
    click("待核实")
    right()
    active("记忆库")
    left()
    active("双方设定")
    right()
    expect(p.get_by_role("dialog")).to_have_count(0)

    click("打开侧边栏")
    click("换背景")
    left()
    expect(p.get_by_role("button", name="换背景")).to_be_visible()
    click("角色资料")
    click("编辑资料")
    right()
    expect(p.get_by_role("button", name="编辑资料")).to_be_visible()
    click("查看封面")
    left()
    expect(p.locator(".zoom")).to_have_count(0)
    expect(p.locator(".profileWindow")).to_be_visible()
    right()
    expect(p.locator(".sideDrawer")).to_be_visible()
    click("聊天记录")
    search = p.get_by_placeholder("搜索聊天记录")
    search.fill("海")
    click("他的视角 · 记录截图")
    click("选择记录")
    left()
    expect(p.get_by_role("button", name="选择记录")).to_be_visible()
    right()
    expect(search).to_have_value("海")
    left()
    expect(p.locator(".sideDrawer")).to_be_visible()
    right()
    expect(p.locator(".sideDrawer")).to_have_count(0)
    expect(draft).to_have_value("没写完")
    draft.fill("")

    click("更多")
    p.locator(".menu", has_text="API 与模型设置").click()
    click("添加站点")
    swipe(356, -120, cancel=True)
    native()
    expect(p.get_by_role("button", name="添加站点")).to_be_visible()
    click("缓存监控")
    click("请求留档")
    right()
    active("模型用量")
    left()
    active("模型库")
    click("参数")
    p.get_by_text("兼容旧版", exact=True).click()
    click("旧版网关连接")
    left()
    active("参数")
    right()
    active("模型库")
    right()
    expect(p.get_by_role("dialog")).to_have_count(0)

    p.locator(".song").tap()
    p.locator(".listenName").tap()
    click("播放列表")
    right()
    expect(p.locator(".listenSheet")).to_have_count(0)
    expect(p.locator(".lyricView")).to_be_visible()
    left()
    expect(p.locator(".turntable")).to_be_visible()
    right()
    expect(p.locator(".listenPlayer")).to_have_count(0)
    click("结束一起听")
    click("表情")
    click("添加颜文字")
    left()
    expect(p.locator(".kaomojiEditor")).to_have_count(0)
    expect(p.locator(".reactionTray")).to_be_visible()
    right()
    expect(p.locator(".reactionTray")).to_have_count(0)
    print("Both edges, cancelled gestures, layering, drafts and root passed")

    open_panel("消息通知")
    click("设置主动消息间隔")
    left()
    expect(p.get_by_role("button",name="开启系统通知")).to_be_visible()
    click("开启系统通知")
    click("发送测试通知")
    p.wait_for_function("calls.some(x => x.method==='schedule' && x.args.notifications[0].body==='通知已开启')")
    p.evaluate("listeners.backButton()")
    expect(p.get_by_role("dialog")).to_have_count(0)
    open_panel("语音设置")
    p.get_by_label("系统音色").select_option("voice1")
    click("保存语音设置")
    click("关闭")
    assert not p.evaluate("calls.some(x=>x.method==='start')")
    click("语音通话")
    click("通话说明")
    left()
    expect(p.get_by_role("note")).to_have_count(0)
    right()
    expect(p.get_by_role("button", name="挂断")).to_be_visible()
    assert not p.evaluate("calls.some(c => c.method === 'minimizeApp')")
    click("说话")
    p.wait_for_function("calls.some(x=>x.method==='speak' && x.args.voice===0 && x.args.text.includes('辛苦啦'))")
    assert p.evaluate("calls.filter(x=>x.method==='start').length===1")
    click("挂断")
    open_panel("数据备份")
    click("导出全部数据")
    expect(p.locator(".deviceStatus")).to_contain_text("备份已保存")
    assert p.evaluate("""exported.startsWith('ESE1') &&
       calls.some(x=>x.plugin==='BackupDocument' && x.args.name.endsWith('.ese')) &&
       calls.some(x=>x.method==='deleteFile')""")
    assert not p.evaluate("navigator.serviceWorker.controller")
    assert not errors,errors
    print("Android bridge simulation: notifications, back, speech, file export and cleanup passed")
    b.close()
