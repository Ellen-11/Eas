"""Mobile single-file test with synthetic native Claude responses only."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as w:
    b=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,locale="zh-CN")
    p.set_default_timeout(15000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    page='http://localhost:3117/ESE.html'
    p.route(page,lambda r:r.fulfill(path=Path(os.getenv('ESE_HTML','dist/ESE.html')),content_type='text/html; charset=UTF-8'))
    payloads=[]
    def mock(r):
        payloads.append(r.request.post_data_json)
        i=len(payloads)
        response={'content':[{'type':'text','text':'测试回复'+str(i)}]}
        if i<3:
            response.update(usage={'input_tokens':600,'output_tokens':193,'cache_read_input_tokens':14800,
                'cache_creation_input_tokens':600,'cache_creation':{'ephemeral_5m_input_tokens':600,'ephemeral_1h_input_tokens':0}})
        r.fulfill(json=response,headers={'Access-Control-Allow-Origin':'*'})
    p.route('https://cache.example/**',mock)
    p.goto(page,timeout=30000)
    def tap(label):
        p.get_by_role('button',name=label,exact=True).last.tap()
    def menu():
        tap('打开侧边栏')
        tap('更多')
        p.locator('.menu',has_text='API 与模型设置').tap()
    def monitor():
        menu()
        tap('缓存监控')
    def send(text):
        p.get_by_placeholder('发消息…').fill(text)
        tap('发送')
        expect(p.locator('.log .bubble',has_text='测试回复'+str(len(payloads)+1))).to_be_visible()
    def shot(name):
        if out:=os.getenv("ESE_SHOTS"):
            p.screenshot(path=str(Path(out)/name),animations="disabled")
    menu()
    tap('添加站点')
    p.get_by_label('站点名称').fill('测试站点')
    p.get_by_label('接口协议').select_option('anthropic')
    p.get_by_label('API 地址',exact=True).fill('https://cache.example/v1')
    p.get_by_label('模型 ID',exact=True).fill('Claude · 模拟数据')
    tap('确认站点')
    tap('缓存监控')
    expect(p.locator('.cacheHero')).to_contain_text('暂无模型回复')
    tap('请求留档')
    p.get_by_label('在本页预览后续请求正文').check()
    tap('模型用量')
    p.locator('.cacheSetup summary').tap()
    for k,v in [('普通输入','15'),('缓存读取','1.5'),('写入 / 5 分钟','18.75')]:
        p.get_by_label(k,exact=True).fill(v)
    tap('保存设置')
    send('在吗？')
    send('今天过得怎么样？')
    assert payloads[0]['system']==payloads[1]['system']
    assert payloads[0]['system'][0]['cache_control']=={'type':'ephemeral'}
    assert '当地时间' not in str(payloads[1]['system'])
    assert '当地时间' not in payloads[1]['messages'][-1]['content']
    assert '今天过得怎么样？\n\n[当前时间：' in payloads[1]['messages'][-1]['content']
    assert payloads[1]['messages'][-2]['content'][0]['text']=='测试回复1'
    monitor()
    expect(p.locator('.cacheDial')).to_have_text('92.5%')
    expect(p.locator('.cacheCost')).to_contain_text('0.3951')
    expect(p.locator('.cacheSummary')).to_contain_text('32,000')
    shot('ESE-Cache.png')
    tap('请求留档')
    first=p.locator('.cacheRow').first
    first.locator(':scope > summary').tap()
    expect(first).to_contain_text('固定前缀和摘要相同')
    expect(first).to_contain_text('对话历史 · 5m')
    expect(first.locator('pre')).to_contain_text('今天过得怎么样')
    p.locator('.modBody').evaluate('el=>el.scrollTop=130')
    shot('ESE-Archive.png')
    for width in (320,375,430):
        p.set_viewport_size({'width':width,'height':724})
        assert p.locator('.modBody').evaluate('e=>e.scrollWidth <= e.clientWidth+1')
        assert p.locator('.modNav').evaluate('e=>e.scrollWidth <= e.clientWidth+1')
    tap('本机上下文')
    expect(p.locator('.layerEntry')).to_have_count(7)
    expect(p.locator('.layerEntry').first).to_contain_text('1 次复用')
    shot('ESE-Layers.png')
    tap('清空临时缓存')
    expect(p.locator('.layerEntry').first).to_contain_text('0 次复用')
    tap('模型用量')
    tap('近 7 天')
    p.locator('.cacheSetup summary').tap()
    p.get_by_label('Claude 原生接口').select_option('1h')
    tap('保存设置')
    send('第三轮')
    assert payloads[2]['system'][0]['cache_control']['ttl']=='1h'
    assert payloads[2]['messages'][-2]['content'][0]['cache_control']=={'type':'ephemeral'}
    p.reload(timeout=30000)
    monitor()
    expect(p.locator('.cacheHero')).to_contain_text('已上报 2 / 3')
    expect(p.locator('.cacheDial')).to_have_text('92.5%')
    expect(p.locator('.cacheRow').first).to_contain_text('未上报')
    expect(p.locator('.cacheCost')).to_contain_text('0.3951')
    tap('请求留档')
    expect(p.locator('.cacheRow')).to_have_count(3)
    expect(p.locator('.cacheRow pre')).to_have_count(0)
    expect(p.get_by_label('在本页预览后续请求正文')).not_to_be_checked()
    assert not errors,errors
    b.close()
    print("Mobile cache statistics, pricing, prompt ordering, missing usage and persistence passed")
