"""Test the actual settings and chat UI with an isolated, simulated tool server."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as w:
    browser = w.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = browser.new_page(viewport=dict(width=390,height=812),has_touch=True,is_mobile=True,
                         reduced_motion='reduce',locale='zh-CN')
    p.set_default_timeout(10000)
    errors, requests, calls, dialogs = [], [], [], []
    p.on('pageerror', lambda e:errors.append(str(e)))
    tools = [
        dict(name=name, annotations={'readOnlyHint': name!='apply_migration'},
             description='按关键词检索文档。' if name=='search_docs' else '',
             inputSchema={'type':'object','properties':{'query':{'type':'string','description':'搜索关键词'}},'required':['query']})
        for name in ['search_docs','list_tables','list_extensions','list_migrations','apply_migration',
                     'get_advisors','get_project_url','get_publishable_keys','generate_typescript_types']
    ]
    def tap(name):
        p.get_by_role('button', name=name, exact=True).first.tap()
    def switch(name):
        return p.get_by_role('switch',name=name,exact=True)
    def check(name,value):
        expect(switch(name)).to_have_attribute('aria-checked',str(value).lower())
    def open_mcp():
        tap('更多功能')
        tap('MCP 设置')
    def serve(route):
        req=route.request
        body=req.post_data_json
        headers={'Access-Control-Allow-Origin':'*'}
        if 'mcp.invalid' in req.url:
            method = body['method']
            calls.append(method)
            if method=='notifications/initialized':
                return route.fulfill(status=202,headers=headers)
            if method=='initialize':
                result={'protocolVersion':'2025-06-18','capabilities':{'tools':{}}}
            elif method=='tools/list':
                result={'tools':tools}
            else:
                result={'content':[{'type':'text','text':'已查到'}]}
            return route.fulfill(json={'jsonrpc':'2.0','id':body['id'],'result':result},headers=headers)
        requests.append(body)
        if body['messages'][-1]['role']=='tool':
            reply = '返回成功' if '已查到' in body['messages'][-1]['content'] else '已取消操作'
            msg={'role':'assistant','content':json.dumps({'lines':[reply]})}
        else:
            target = '_apply_migration' if '测试自动执行' in body['messages'][-1]['content'] else '_search_docs'
            fn=next(t['function']['name'] for t in body['tools'] if t['function']['name'].endswith(target))
            msg={'role':'assistant','tool_calls':[{'id':'abc','type':'function',
                  'function':{'name':fn,'arguments':'{"query":"test"}'}}]}
        route.fulfill(json={'choices':[{'message':msg}]},headers=headers)
    p.route("https://*.invalid/**",serve)
    p.on('dialog',lambda d:(dialogs.append(d.message),d.dismiss()))
    p.goto(os.getenv('ESE_DEV_URL','http://127.0.0.1:3133/'),timeout=60000)
    tap('更多功能')
    tap('模型')
    if not p.get_by_role('button',name='添加站点',exact=True).count():tap('模型库')
    tap('添加站点')
    p.get_by_label('站点名称').fill('模拟')
    p.get_by_label('API 地址',exact=True).fill('https://model.invalid/v1')
    p.get_by_label('模型 ID',exact=True).fill('mock')
    tap('确认站点')
    tap('保存设置')
    open_mcp()
    tap('添加 MCP 服务')
    p.get_by_label('服务名称').fill('资料库')
    p.get_by_label('服务地址').fill('https://mcp.invalid/mcp')
    tap('测试连接')
    expect(p.locator('.networkTools [role=status]')).to_contain_text('连接成功')
    tap('工具')
    expect(p.locator('.mcpToolRow')).to_have_count(len(tools))
    assert calls.count('tools/list')==1
    check('search_docs 需要审批',False)
    check('apply_migration 需要审批',True)
    check('list_tables 启用',True)
    def shot(name):
        if dest:=os.getenv('ESE_SHOTS'):
            p.screenshot(path=str(Path(dest)/('ESE-'+name+'.png')))
    shot('MCP-Tools')
    tap('search_docs')
    expect(p.locator('.mcpDetails')).to_contain_text('搜索关键词')
    shot('MCP-Tool-Details')
    tap('search_docs')
    for width in (320,360,375,430):
        p.set_viewport_size(dict(width=width,height=710))
        assert p.locator('.mcpToolList').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
        assert p.locator('.mcpToolName').first.bounding_box()['width']>=44
        assert switch('list_tables 启用').bounding_box()['height']>=44
        if width==320:shot('ToolSmall')
    p.set_viewport_size(dict(width=390,height=812))
    switch('search_docs 需要审批').tap()
    switch('list_tables 启用').tap()
    switch('apply_migration 需要审批').tap()
    check('apply_migration 需要审批',False)
    tap('基础设置')
    tap('工具')
    check('list_tables 启用',False)
    tap('刷新工具')
    expect(switch('search_docs 需要审批')).to_be_enabled()
    check('search_docs 需要审批',True)
    assert calls.count('tools/list')==2
    tap('保存')
    switch('资料库').tap()
    expect(switch('资料库')).to_be_enabled()
    p.reload(timeout=60000)
    open_mcp()
    tap('资料库')
    tap('工具')
    check('search_docs 需要审批',True)
    check('list_tables 启用',False)
    check('apply_migration 需要审批',False)
    tap('关闭')
    field=p.get_by_label('发消息',exact=True)
    field.fill('第一行')
    field.press('Enter')
    expect(field).to_have_value('')
    expect(p.locator('.log')).to_contain_text('第一行')
    field.fill('第二条')
    field.press('Shift+Enter')
    field.press_sequentially('abc')
    expect(field).to_have_value('第二条\nabc')
    assert not requests
    tap('发送')
    expect(p.get_by_text('已取消操作',exact=True)).to_be_visible(timeout=14000)
    assert len(requests)==2 and '第二条\nabc' in requests[0]['messages'][-1]['content']
    assert any('第一行' in m['content'] for m in requests[0]['messages'])
    assert not any(t['function']['name'].endswith('_list_tables') for t in requests[0]['tools'])
    assert 'tools/call' not in calls and len(dialogs)==1 and 'search_docs' in dialogs[0]
    field.fill('测试自动执行')
    tap('发送')
    expect(p.get_by_text('返回成功',exact=True)).to_be_visible(timeout=14000)
    assert calls.count('tools/call')==1 and len(dialogs)==1
    open_mcp()
    tap('资料库')
    p.get_by_label('服务地址').fill('https://mcp.invalid/other')
    tap('工具')
    check('apply_migration 需要审批',True)
    check('list_tables 启用',True)
    check('search_docs 需要审批',False)
    tap('返回')
    assert not errors,errors
    print('Live tools, toggles, refresh, persistence, disabled tool filtering, approval and multiline chat passed')
