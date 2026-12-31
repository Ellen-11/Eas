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
        if req.url.endswith('/search'):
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
