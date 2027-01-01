"""Post multiple chat bubbles without invoking the model until the arrow is tapped."""
import json
import sys
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright, expect

file = Path(sys.argv[1] if len(sys.argv) > 1 else 'dist/ESE.html')
apk = file.suffix == '.apk'
html = ZipFile(file).read('assets/ESE.html') if apk else file.read_bytes()
url = 'https://appassets.androidplatform.net/ESE.html'
with sync_playwright() as w:
    browser = w.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    page = browser.new_page(viewport={'width':390, 'height':844}, has_touch=True,
                            is_mobile=True, reduced_motion='reduce')
    page.set_default_timeout(7500)
    errors, requests = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    def serve(r):
        if r.request.url == url:
            return r.fulfill(body=html,content_type='text/html; charset=utf-8')
        if r.request.url.startswith('https://mock.invalid/'):
            requests.append(json.dumps(r.request.post_data_json,ensure_ascii=False))
            body = json.dumps({'lines':['已收到第%d轮' % len(requests)],'memory':None},ensure_ascii=False)
            return r.fulfill(json={'choices':[{'message':{'content':body}}]},headers={'Access-Control-Allow-Origin':'*'})
        r.abort()
    page.route('**/*',serve)
    page.goto(url,timeout=45000)
    if apk:
        page.evaluate("""() => {
          const chan=new MessageChannel();
          chan.port1.onmessage=({data})=>{
            if(JSON.parse(data).action==='restore')chan.port1.postMessage('credentials:{}');
          };
          window.postMessage('ese',location.origin,[chan.port2]);
        }""")
    def tap(label):
        page.get_by_role('button',name=label,exact=True).first.tap()
    tap('更多功能')
    tap('模型')
    if not page.get_by_role('button',name='添加站点',exact=True).count():
        tap('模型库')
    tap('添加站点')
    page.get_by_label('站点名称').fill('测试')
    page.get_by_label('API 地址',exact=True).fill('https://mock.invalid/v1')
    page.get_by_label('模型 ID',exact=True).fill('demo')
    tap('确认站点')
    tap('保存设置')
    field=page.get_by_placeholder('发消息…')
    log=page.locator('.log')
    for index in [1,2]:
        if index==2:
            tap('打开侧边栏')
            tap('我们的小屋')
        one, two = f'第{index}轮第一条',f'第{index}轮第二条'
        field.fill(one)
        field.evaluate("""el => el.dispatchEvent(new KeyboardEvent('keydown',
          {key:'Enter',bubbles:true,cancelable:true,isComposing:true}))""")
        expect(field).to_have_value(one)
        field.press('Enter')
        expect(field).to_have_value('')
        expect(log).to_contain_text(one)
        field.fill(two)
        field.evaluate("""el => el.dispatchEvent(new InputEvent('beforeinput',
          {inputType:'insertLineBreak',cancelable:true,bubbles:true}))""")
        expect(field).to_have_value('')
        expect(log).to_contain_text(two)
        field.press('Enter')
        page.wait_for_timeout(1700)
        assert len(requests)==index-1, requests
        tap('发送')
        tap('发送')
        expect(log).to_contain_text(f'已收到第{index}轮')
        assert len(requests)==index and one in requests[-1] and two in requests[-1]
        assert log.inner_text().count(one)==1 and log.inner_text().count(two)==1
    field.fill('保留换行')
    field.press('Shift+Enter')
    field.press_sequentially('abc')
    expect(field).to_have_value('保留换行\nabc')
    tap('发送')
    expect(log).to_contain_text('已收到第3轮')
    assert len(requests)==3 and '保留换行\\nabc' in requests[-1]
    assert not errors, errors
    print(file, 'passed: IME, Enter, mobile line break, no early requests, arrow, Shift+Enter, chat and cottage')
    browser.close()
