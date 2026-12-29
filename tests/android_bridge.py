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
    open_panel("消息通知")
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
