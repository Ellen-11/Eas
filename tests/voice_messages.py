"""Touch recording on a browser-generated mic stream. No live API or user data."""
from playwright.sync_api import sync_playwright, expect
import os, base64
with sync_playwright() as w:
    browser=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
    p=browser.new_page(viewport=dict(width=390,height=844),has_touch=True,is_mobile=True,reduced_motion='reduce')
    p.set_default_timeout(10000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    url='http://localhost:3117/voice.html'
    p.route(url,lambda r:r.fulfill(path='dist/ESE-Preview.html',content_type='text/html; charset=utf-8'))
    p.context.set_offline(True)
    p.goto(url,timeout=60000)
    session=p.context.new_cdp_session(p)
    draft=p.locator('article .entry textarea')
    def tap(name):
        p.get_by_role('button',name=name,exact=True).first.tap()
    def touch(kind,up=0):
        r=draft.bounding_box()
        session.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[] if kind in ('touchEnd','touchCancel') else [{'x':r['x']+25,'y':r['y']+22-up}]})
    def shot(name):
        if dest:=os.getenv('ESE_SHOTS'):
            p.screenshot(path=f'{dest}/ESE-{name}.png')
    expect(draft).to_be_visible()
    p.evaluate("document.fonts.ready")
    for width in (320,360,390):
        p.set_viewport_size(dict(width=width,height=844))
        bounds=[b.bounding_box() for b in p.locator('article > .top > :is(button, .chatIdentity)').all()]
        print(width,bounds)
        assert len(bounds)==5 and all(b["width"]>=44 for b in bounds)
        assert all(a['x']+a['width']<=b['x']+0.5 for a,b in zip(bounds,bounds[1:]))
    shot('Chat')
    tap('更多功能')
    shot('Plus')
    tap('模型')
    expect(p.locator('.modelModal')).to_be_visible()
    tap('关闭')
    tap('一起听歌')
    expect(p.locator('.listenPlayer')).to_be_visible()
    tap('关闭')
    draft.tap()
    expect(draft).to_be_focused()
    draft.fill('测试草稿')
    draft.blur()
    clip=p.locator('article .voiceMessage')
    hint=p.locator('.recordingHint')
    for how in ('cancel','interrupt','send'):
        touch('touchStart')
        expect(hint).to_contain_text('松开发送')
        p.wait_for_timeout(750)
        if how=='cancel':
            touch('touchMove',95)
            expect(hint).to_contain_text('松开取消')
        touch('touchCancel' if how=='interrupt' else 'touchEnd')
        expect(hint).to_be_hidden()
        p.wait_for_timeout(250)
        expect(clip).to_have_count(int(how=='send'))
        expect(draft).to_have_value('测试草稿')
        print(how,'passed')
    p.reload(timeout=60000)
    expect(clip).to_have_count(1)
    clip.tap()
    expect(clip).to_have_attribute('aria-label',__import__('re').compile('暂停语音'))
    tap('打开侧边栏')
    p.locator('.dayLink').first.tap()
    expect(p.locator('.dailyLog .voiceMessage')).to_have_count(1)
    tap('关闭')
    p.evaluate("""async () => {
        const db=await new Promise(r=>{const a=indexedDB.open('ese-swing-demo');a.onsuccess=()=>r(a.result)})
        await new Promise(r=>{let t=db.transaction('keyval','readwrite'),s=t.objectStore('keyval'),q=s.get('tide-duet');
        q.onsuccess=()=>{let d=q.result;d.endpoint='https://model.invalid/v1';
          d.model='audio'; d.pool.enabled=true;
          d.pool.sites=[{id:'one',name:'test',url:d.endpoint,protocol:'openai',models:['audio'],window:0,requiresAuth:false}];
          d.pool.chain=[{id:'1',site:'one',model:'audio',roles:['chat'],limit:0,enabled:true}];
          s.put(d,'tide-duet')};t.oncomplete=r})
        db.close()
    }""")
    requests=[]
    def mock(route):
        requests.append(route.request.post_data_json)
        route.fulfill(json={'choices':[{'message':{'content':'{"lines":["收到"],"memory":null}'}}]},headers={'Access-Control-Allow-Origin':'*'})
    p.route('https://model.invalid/**',mock)
    p.reload(timeout=60000)
    expect(clip).to_have_count(1)
    touch('touchStart')
    expect(hint).to_contain_text('松开发送')
    p.wait_for_timeout(700)
    touch('touchEnd')
    expect(clip).to_have_count(2)
    assert not requests
    tap('发送')
    expect(p.locator('article .log')).to_contain_text('收到')
    data=requests[0]['messages'][-1]['content'][-1]['input_audio']
    assert data['format']=='wav' and base64.b64decode(data['data'])[:4]==b'RIFF'
    assert 'input_audio' not in str(requests[0]['messages'][:-1])
    assert not errors,errors
    print('Reload, playback, daily archive and voice delivery passed')
