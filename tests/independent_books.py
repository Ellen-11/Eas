"""Exercise local worldbook and journal flows without any external services."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as w:
    browser = w.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = browser.new_page(viewport={'width': 360, 'height': 760}, is_mobile=True,
                         has_touch=True, locale='zh-CN', reduced_motion='reduce')
    p.set_default_timeout(5000)
    errors, requests = [], []
    p.on('pageerror', lambda e: errors.append(str(e)))
    url = 'http://localhost:3117/books.html'
    p.route(url, lambda route: route.fulfill(path=Path(os.getenv('ESE_HTML','dist/ESE-Preview.html')),
            content_type='text/html; charset=utf-8'))
    p.on('request',lambda r: requests.append(r.url) if r.url!=url else None)
    p.context.set_offline(True)
    p.goto(url)
    def tap(text):
        p.get_by_role('button', name=text, exact=True).last.tap()
    def enter(title):
        tap('打开侧边栏')
        tap('设置')
        tap(title)
    def shot(name):
        p.wait_for_timeout(220)
        if folder:=os.getenv('SHOTS'):
            p.screenshot(path=Path(folder)/(name+'.png'))
        assert p.locator('.mindBody').evaluate('el=>el.scrollWidth<=el.clientWidth')
    field=p.get_by_label('发消息',exact=True)
    field.fill('走过海边的旧书店，买了一张明信片。')
    field.press('Enter')
    enter('世界书')
    tap('新增条目')
    p.get_by_label('条目名称').fill('旧书店')
    p.get_by_role('combobox',name='分类').select_option('lore')
    p.get_by_label('生效模式').select_option('molly')
    p.get_by_label('设定内容').fill('书店外的绣球花是蓝色的。')
    shot('worldform')
    tap('添加条目')
    tap('人物')
    expect(p.locator('.bookItem')).to_have_count(0)
    tap('设定')
    p.locator('.bookRow button').tap()
    expect(p.locator('.bookDetail')).to_contain_text('绣球花')
    shot('world')
    tap('关闭')
    enter('日记本')
    shot('snowblank')
    tap('写一篇')
    shot('snowwrite')
    tap('打开或整理日记')
    text=p.get_by_label('手账正文')
    assert '明信片' in text.input_value()
    text.fill('经过旧书店的时候，正好赶上一场小雨。\n\n我们在屋檐下等了一会儿。')
    tap('保存这篇')
    p.locator('.snowProse').evaluate('''el=>{
       const r=document.createRange();r.setStart(el.firstChild,2);r.setEnd(el.firstChild,5)
       document.getSelection().removeAllRanges();document.getSelection().addRange(r)
    }''')
    tap('划线')
    expect(p.locator('.snowProse mark')).to_have_text('旧书店')
    tap('写得真')
    shot('snowread')
    tap('返回目录')
    tap('写一篇')
    tap('秘密日记')
    tap('打开或整理秘密日记')
    text.fill('一封没有寄出的信')
    tap('保存这篇')
    p.reload()
    enter('日记本')
    shot('snow')
    tap('展开日历')
    shot('snowcal')
    p.get_by_label('类型筛选').select_option(label='日记')
    expect(p.locator('.snowScraps button')).to_have_count(1)
    p.locator('.snowGrid button[aria-current=date]').tap()
    expect(p.locator('.snowProse mark')).to_have_text('旧书店')
    expect(p.get_by_role('button',name='写得真')).to_have_attribute('aria-pressed','true')
    p.locator('.snowMarks summary').tap()
    tap('取消划线')
    expect(p.locator('.snowProse mark')).to_have_count(0)
    tap('编辑')
    text.fill('不会保存的修改')
    tap('取消')
    expect(p.locator('.snowProse')).to_contain_text('小雨')
    assert not errors and not requests,(errors,requests)
    print('Local worldbook categories, journal writing, reading, marks, feedback, calendar, reload and isolation passed')

    p.evaluate("""async () => {
        const db = await new Promise(resolve => {
            const r = indexedDB.open('ese-swing-demo');
            r.onsuccess = () => resolve(r.result);
        });
        await new Promise((resolve, reject) => {
            const tx = db.transaction('keyval','readwrite'), store = tx.objectStore('keyval');
            const read = store.get('tide-duet');
            read.onsuccess = () => {
                const d = read.result;
                d.endpoint = 'https://model.invalid/v1';
                d.model = 'chat';
                d.pool.enabled = true;
                d.pool.history = 1;
                d.shareLocalTime = false;
                d.pool.sites = [{id:'s', name:'test', url:d.endpoint, protocol:'openai',
                    models:['chat'], window:0, requiresAuth:false}];
                d.pool.chain = [{id:'test', site:'s', model:'chat', roles:['chat','diary','dream','secret'], limit:0, enabled:true}];
                store.put(d,'tide-duet');
            };
            tx.oncomplete = resolve;
            tx.onabort = () => reject(tx.error);
        });
        db.close();
    }""")

    p.reload()
    enter('日记本')
    p.locator('.snowScraps button',has_text='小雨').tap()
    payloads=[]
    def reply(route):
        payloads.append(route.request.post_data_json)
        if len(payloads)==1:
            route.fulfill(json={"choices":[{"message":{"content":"新的草稿"}}]},headers={'Access-Control-Allow-Origin':'*'})
        else:
            route.fulfill(status=400,json={"error":{"message":"mock failure"}},headers={'Access-Control-Allow-Origin':'*'})
    p.route('https://model.invalid/**',reply)
    tap('让他重新写一篇')
    expect(text).to_have_value('新的草稿')
    tap('取消')
    expect(p.locator('.snowProse')).to_contain_text('小雨')
    tap('让他重新写一篇')
    expect(p.locator('.snowReader [role=alert]')).to_contain_text('原稿已保留',timeout=12000)
    expect(p.locator('.snowProse')).to_contain_text('小雨')
    assert '小雨' not in str(payloads) and '没有寄出的信' not in str(payloads)
    assert '明信片' in str(payloads)
    assert not errors and all(u.startswith('https://model.invalid/') for u in requests)
    print('Draft cancellation, model errors and original text isolation passed')
