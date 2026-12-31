"""Private test endpoints for web search, MCP JSON-RPC and settings."""
from playwright.sync_api import sync_playwright,expect
import json
with sync_playwright() as w:
    browser=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=browser.new_page(viewport=dict(width=375,height=812),has_touch=True,is_mobile=True,reduced_motion='reduce')
    p.set_default_timeout(10000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    url='http://localhost:3117/network.html'
    p.route(url,lambda r:r.fulfill(path='dist/ESE-Preview.html',content_type='text/html; charset=utf-8'))
    p.context.set_offline(True)
    p.goto(url,timeout=60000)
    calls=[]
    def test_api(route):
        req=route.request
        body=req.post_data_json
        calls.append((req.url,body,req.headers))
        headers={'Access-Control-Allow-Origin':'*','Access-Control-Expose-Headers':'Mcp-Session-Id'}
        if req.url.endswith(('/401','/403')):
            route.fulfill(status=int(req.url[-3:]),body='private-server-detail',headers=headers)
        elif req.url.endswith('/search'):
            route.fulfill(json={'results':[{'title':'标题','url':'https://web.invalid','content':'网页摘要'}]},headers=headers)
        elif body['method']=='initialize':
            headers['Mcp-Session-Id']='abc'
            route.fulfill(json={'jsonrpc':'2.0','id':1,'result':{'protocolVersion':'2025-06-18','capabilities':{'tools':{}}}},headers=headers)
        elif body['method']=='notifications/initialized':
            route.fulfill(status=202,headers=headers)
        else:
            route.fulfill(body='event: message\r\ndata: '+json.dumps({'id':2,'jsonrpc':'2.0','result':{'tools':[{'name':'list_items'}]}})+'\r\n\r\n',content_type='text/event-stream',headers=headers)
    p.route("https://service.invalid/**",test_api)
    def tap(name):
        p.get_by_role('button',name=name,exact=True).first.tap()
    tap('更多功能')
    tap('联网搜索')
    p.get_by_label('服务地址').fill('https://service.invalid/search')
    p.get_by_label('API 密钥').fill('fake-search')
    tap('保存')
    p.get_by_placeholder('搜索网页').fill('白云')
    tap('搜索网页')
    expect(p.locator('.networkTools p')).to_have_text('网页摘要')
    assert calls[0][1]=={'query':'白云'} and calls[0][2]['authorization']=='Bearer fake-search'
    tap('关闭')
    tap('更多功能')
    tap('MCP 设置')
    tap('添加 MCP 服务')
    p.get_by_label('服务名称').fill('测试')
    p.get_by_label('服务地址').fill('https://service.invalid/mcp')
    p.get_by_label('鉴权方式').select_option('bearer')
    p.get_by_label('访问令牌',exact=False).fill('fake-mcp')
    tap('测试连接')
    expect(p.locator('.networkTools [role=status]')).to_contain_text('list_items')
    assert calls[-1][2]['mcp-session-id']=='abc'
    assert all(h['authorization']=='Bearer fake-mcp' for _,_,h in calls[1:])
    tap('保存')
    tap('测试')
    expect(p.get_by_label('访问令牌',exact=False)).to_have_value('fake-mcp')
    p.get_by_label('服务地址').fill('https://other.invalid/mcp')
    expect(p.get_by_label('访问令牌',exact=False)).to_have_value('')
    p.reload(timeout=60000)
    tap('更多功能')
    tap('MCP 设置')
    tap('测试')
    expect(p.get_by_label('服务地址')).to_have_value('https://service.invalid/mcp')
    expect(p.get_by_label('访问令牌',exact=False)).to_have_value('')
    assert len(calls)==4 and not errors,errors
    print('Offline search, MCP handshake, stream, editing and key isolation passed')

    mode=p.get_by_label('鉴权方式')
    status=p.locator('.networkTools [role=status]')
    address=p.get_by_label('服务地址')
    names=p.get_by_label('请求头名称')
    values=p.get_by_label('请求头值')
    def handshake(expected):
        start=len(calls)
        tap('测试连接')
        expect(status).to_contain_text('list_items')
        assert [b['method'] for _,b,_ in calls[start:]]==['initialize','notifications/initialized','tools/list']
        for _,_,h in calls[start:]:
            assert {k:v for k,v in h.items() if k in {'authorization','x-api-key','x-tenant','x-service-key'}}==expected
    mode.select_option('none')
    handshake({})
    mode.select_option('apiKey')
    expect(names).to_have_value('X-API-Key')
    p.get_by_label('API Key',exact=True).fill('api-secret')
    handshake({'x-api-key':'api-secret'})
    names.fill('X-Service-Key')
    handshake({'x-service-key':'api-secret'})
    mode.select_option('headers')
    expect(values).to_have_value('')
    names.fill('Authorization')
    values.fill('Token custom-secret')
    tap('添加请求头')
    names.last.fill('X-Tenant')
    values.last.fill('custom-tenant')
    handshake({'authorization':'Token custom-secret','x-tenant':'custom-tenant'})
    before=len(calls)
    for name,problem in [('authorization','重复'),('Mcp-Session-Id','请求头名称'),('Host','请求头名称'),('Bad Name','请求头名称')]:
        names.last.fill(name)
        tap('测试连接')
        expect(status).to_contain_text(problem)
    assert len(calls)==before
    tap('移除请求头')
    expect(values).to_have_value('custom-tenant')
    for code in [401,403]:
        address.fill(f'https://service.invalid/{code}')
        expect(values).to_have_value('')
        names.fill('X-Tenant')
        values.fill('custom-tenant')
        tap('测试连接')
        expect(status).to_contain_text(str(code))
        expect(status).not_to_contain_text('private-server-detail')
    print('Anonymous, API key, custom headers, validation and auth errors passed')

    # Simulate the Android bridge using a private in-memory fixture. Verify the
    # ordinary archive only contains connection metadata, including on upgrade.
    def archive(legacy=False):
        return p.evaluate("""legacy=>new Promise((resolve,reject)=>{
          const req=indexedDB.open('ese-swing-demo')
          req.onsuccess=()=>{
            const storage=req.result.transaction('keyval','readwrite').objectStore('keyval')
            const read=storage.get('tide-duet')
            read.onsuccess=()=>{
              const data=read.result
              if(legacy){delete data.mcpServices[0].auth;storage.put(data,'tide-duet')}
              storage.transaction.oncomplete=()=>resolve(data.mcpServices)
            }
          }
          req.onerror=reject
        })""",legacy)
    old=archive(True)[0]
    vault={'tools':[[old['id'],old['url'],'legacy-token']]}
    def store(value):
        vault.clear()
        vault.update(json.loads(value))
    p.expose_function('saveFixture',store)
    p.expose_function('getFixture',lambda:json.dumps(vault))
    p.add_init_script("""window.eseNative=async(action,args)=>{
        if(action==='restore')dispatchEvent(new CustomEvent('eseMessage',{detail:'credentials:'+await getFixture()}))
        if(action==='store')await saveFixture(args.value)
    }""")
    def reopen():
        p.reload(timeout=60000)
        tap('更多功能')
        tap('MCP 设置')
        tap('测试')
    reopen()
    expect(mode).to_have_value('bearer')
    handshake({'authorization':'Bearer legacy-token'})
    mode.select_option('headers')
    names.fill('X-Tenant')
    values.fill('custom-tenant')
    tap('添加请求头')
    names.last.fill('Authorization')
    values.last.fill('Token custom-secret')
    tap('保存')
    expect(p.locator('.serviceRow')).to_be_visible()
    assert archive()==[{**old,'auth':'headers'}]
    assert 'legacy-token' not in str(vault) and 'custom-secret' in str(vault)
    reopen()
    handshake({'authorization':'Token custom-secret','x-tenant':'custom-tenant'})
    mode.select_option('none')
    tap('保存')
    expect(p.locator('.serviceRow')).to_be_visible()
    assert not vault.get('mcp') and not vault.get('tools')
    reopen()
    handshake({})
    mode.select_option('apiKey')
    p.get_by_label('API Key',exact=True).fill('api-secret')
    tap('保存')
    expect(p.locator('.serviceRow')).to_be_visible()
    reopen()
    handshake({'x-api-key':'api-secret'})
    p.once("dialog",lambda dialog:dialog.accept())
    tap('移除')
    expect(p.get_by_role('button',name='添加 MCP 服务')).to_be_visible()
    assert not vault.get('mcp') and archive()==[]
    assert not errors, errors
    print('Legacy Bearer, Android bridge, credential restore, disabling and deletion passed')
