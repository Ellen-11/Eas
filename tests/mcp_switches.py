"""Mobile checks against Vite, using an in-memory Android credential fixture."""
import os, json
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as w:
    browser = w.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = browser.new_page(viewport=dict(width=360, height=760), has_touch=True, is_mobile=True,
                         locale='zh-CN', reduced_motion='reduce')
    errors=[]
    p.on('pageerror', lambda error:errors.append(str(error)))
    p.set_default_timeout(9000)
    vault={}
    def store(data):
        vault.clear()
        vault.update(json.loads(data))
    p.expose_function('saveFixture',store)
    p.expose_function('getFixture',lambda:json.dumps(vault))
    p.add_init_script("""window.eseNative=async(action,args)=>{
        if(action==='restore')dispatchEvent(new CustomEvent('eseMessage',{detail:'credentials:'+await getFixture()}))
        if(action==='store')await saveFixture(args.value)
    }""")
    p.goto(os.getenv('ESE_DEV_URL','http://127.0.0.1:3133/'),timeout=60000)
    def tap(name):
        p.get_by_role('button', name=name, exact=True).first.tap()
    def show():
        tap('更多功能')
        tap('MCP 设置')
    def switch(name):
        return p.get_by_role('switch',name=name,exact=True)
    def state(name,on):
        expect(switch(name)).to_have_attribute('aria-checked',str(on).lower())
        expect(switch(name)).to_be_enabled()
    show()
    for name,slug in [('日历','calendar'),('笔记','notes')]:
        tap('添加 MCP 服务')
        p.get_by_label('服务名称').fill(name)
        p.get_by_label('服务地址').fill(f'https://{slug}.invalid/mcp')
        p.get_by_label('鉴权方式').select_option('bearer')
        p.get_by_label('访问令牌').fill('fixture-'+slug)
        tap('保存')
        state(name,False)
    switch('日历').tap()
    state('日历',True)
    state('笔记',False)
    assert p.locator('.networkTools fieldset').count()==0
    for name in ['日历','笔记']:
        bounds=switch(name).bounding_box()
        label=p.get_by_role('button',name=name,exact=True).bounding_box()
        assert bounds['width']>=44 and bounds['height']>=44
        assert bounds['x'] >= label['x']+label['width']
    if dest:=os.getenv('MCP_SHOT'):p.screenshot(path=dest)
    p.reload(timeout=60000)
    show()
    state('日历',True)
    state('笔记',False)
    tap('日历')
    expect(p.get_by_label('访问令牌')).to_have_value('fixture-calendar')
    p.get_by_label('服务名称').fill('行程')
    tap('保存')
    state('行程',True)
    expect(p.locator('.serviceRow')).to_have_text(['行程','笔记'])
    switch('行程').tap()
    state('行程',False)
    switch('笔记').tap()
    state('笔记',True)
    p.reload(timeout=60000)
    show()
    state('行程',False)
    state('笔记',True)
    tap('行程')
    expect(p.get_by_label('访问令牌')).to_have_value('fixture-calendar')
    expect(p.get_by_label('服务地址')).to_have_value('https://calendar.invalid/mcp')
    tap('返回')
    tap('笔记')
    expect(p.get_by_label('访问令牌')).to_have_value('fixture-notes')
    tap('返回')
    switch('行程').tap()
    state('行程',True)
    # Both servers are active. Cancelling the waiting calendar must not abort notes.
    p.evaluate("""async () => {
        const {prepareMcp}=await import(performance.getEntriesByType('resource')
          .find(r=>new URL(r.name).pathname==='/src/NetworkTools.tsx').name)
        const orig=window.fetch
        window.fixtureCalls=[]
        window.fetch=async (url,opts)=>{
            const host=new URL(url).hostname
            if(!host.endsWith('.invalid'))return orig(url,opts)
            const {id,method,params}=JSON.parse(opts.body)
            fixtureCalls.push([host,method,params?.cursor])
            if(host==='calendar.invalid')return new Promise((_,reject)=>{
                opts.signal.addEventListener('abort',()=>reject(opts.signal.reason),{once:true})
            })
            if(method==='notifications/initialized')return new Response(null,{status:202})
            const result=method==='initialize'
                ? {protocolVersion:'2025-06-18',capabilities:{tools:{}}}
                : params?.cursor ? {tools:[{name:'second'}]} : {tools:[{name:'first'}],nextCursor:'next'}
            return Response.json({id,result})
        }
        window.pendingTools=prepareMcp(new AbortController().signal)
            .then(turn=>turn.definitions.map(t=>t.name)).finally(()=>window.fetch=orig)
    }""")
    p.wait_for_function('fixtureCalls.length===5')
    switch('行程').tap()
    state('行程',False)
    assert p.evaluate('window.pendingTools')==['mcp_0_first','mcp_1_second']
    assert not errors,errors
    print('MCP switches: independent touch targets, edit, reload and credential retention passed')
