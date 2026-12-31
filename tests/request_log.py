"""Cross-panel request log, safe errors and clipboard on a narrow phone."""
from playwright.sync_api import sync_playwright,expect
import os
with sync_playwright() as w:
    b=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=b.new_page(viewport=dict(width=375,height=810),has_touch=True,is_mobile=True,reduced_motion='reduce')
    p.set_default_timeout(12000)
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.add_init_script("""Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>window.copied=t}});
    window.eseNative=async action=>{
        function send(detail){window.dispatchEvent(new CustomEvent('eseMessage',{detail}))}
        if(action==='restore') send('credentials:{}')
        if(action==='ready'){send('request:start:manifest');send('request:end:200:')}
    }""")
    url='http://localhost:3117/requests'
    p.route(url,lambda r:r.fulfill(path='dist/ESE-Preview.html',content_type='text/html; charset=utf-8'))
    def mock(r):
        headers={'Access-Control-Allow-Origin':'*'}
        if r.request.url.endswith('search'):
            r.fulfill(json={'results':[]},headers=headers)
        elif r.request.url.endswith('denied'):
            r.fulfill(status=401,body='secret-denied-message',headers=headers)
        else:
            r.fulfill(json={'jsonrpc':'2.0','id':1,'error':{'code':-32602,'message':'secret-text'}},headers=headers)
    p.route("https://service.invalid/**",mock)
    p.context.set_offline(True)
    p.goto(url,timeout=60000)
    def tap(n):
        p.get_by_role('button',name=n,exact=True).first.tap()
    tap('更多功能')
    tap('联网搜索')
    p.get_by_label('服务地址').fill('https://service.invalid/search')
    p.get_by_label('API 密钥').fill('secret-search-key')
    tap('保存')
    p.get_by_placeholder('搜索网页').fill('secret-search-text')
    tap('搜索网页')
    expect(p.locator('.networkTools [role=status]')).to_have_text('没有找到结果')
    tap('关闭')
    tap('更多功能')
    tap('MCP 设置')
    tap('添加 MCP 服务')
    p.get_by_label('鉴权方式').select_option('bearer')
    for path,result in [('denied','401'),('rpc','-32602')]:
        p.get_by_label('服务地址').fill('https://service.invalid/secret-url/'+path)
        p.get_by_label('访问令牌').fill('secret-credential')
        tap('测试连接')
        expect(p.locator('.networkTools [role=status]')).to_contain_text(result)
    tap('关闭')
    tap('打开侧边栏')
    tap('设置')
    tap('请求日志')
    log=p.locator('.requestLog')
    expect(log.locator('li')).to_have_count(4)
    for value in ['HTTP 401','JSON-RPC -32602','检查版本','搜索网页']:
        expect(log).to_contain_text(value)
    assert 'secret' not in log.inner_text() and 'service.invalid' not in log.inner_text()
    log.locator('.requestRow').first.tap()
    tap('复制日志')
    assert '-32602' in p.evaluate('window.copied') and 'secret' not in p.evaluate('window.copied')
    if os.getenv('LOG_SHOT'): p.screenshot(path=os.environ['LOG_SHOT'])
    tap('失败')
    expect(log.locator('li')).to_have_count(2)
    p.get_by_label('请求来源').select_option('联网搜索')
    expect(log).to_contain_text('暂无失败请求')
    tap('全部')
    expect(log.locator('li')).to_have_count(1)
    p.set_viewport_size(dict(width=320,height=640))
    assert log.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
    p.once('dialog',lambda d:d.accept())
    tap('清空')
    p.get_by_label('请求来源').select_option('')
    expect(log).to_contain_text('暂无请求')
    assert not errors,errors
    print('Cross-panel request log, copy, clear, filtering and privacy passed')
