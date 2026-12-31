"""Check both model settings entry points and existing gateway data offline."""
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as w:
    browser = w.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = browser.new_page(viewport=dict(width=390, height=844), has_touch=True,
                         is_mobile=True, reduced_motion='reduce')
    p.set_default_timeout(9000)
    p.set_default_navigation_timeout(60000)
    url = 'http://localhost:3117/params.html'
    p.route(url, lambda r: r.fulfill(path='dist/ESE-Preview.html', content_type='text/html; charset=utf-8'))
    p.context.set_offline(True)
    p.goto(url)

    def tap(name):
        p.get_by_role('button', name=name, exact=True).first.tap()

    def params():
        tap('参数')
        expect(p.get_by_text('恢复请求默认值', exact=True)).to_be_visible()
        expect(p.locator('.modBody')).not_to_contain_text('兼容旧版')
        expect(p.locator('.modBody')).not_to_contain_text('旧版网关连接')
        return p.get_by_label('温度', exact=True)

    tap('更多功能')
    tap('模型')
    params().fill('0.4')
    tap('保存设置')
    expect(p.locator('.modRoot')).to_have_count(0)
    p.reload()
    tap('打开侧边栏')
    tap('设置')
    tap('API 与模型设置')
    expect(params()).to_have_value('0.4')
    # Simulate an earlier installation without modifying the live user's storage.
    p.evaluate("""async () => {
      const db=await new Promise(r=>{const a=indexedDB.open('ese-swing-demo');a.onsuccess=()=>r(a.result)})
      await new Promise(r=>{const tx=db.transaction('keyval','readwrite'),s=tx.objectStore('keyval'),q=s.get('tide-duet');
        q.onsuccess=()=>{const d=q.result;d.mind.gateway=true;d.endpoint='https://mock.invalid/v1';
          d.model='old';s.put(d,'tide-duet')};tx.oncomplete=r})
      db.close()
    }""")
    p.reload()
    tap('更多功能')
    tap('模型')
    expect(p.locator('.modBody')).to_contain_text('当前仍使用旧版网关')
    expect(params()).to_have_value('0.4')
    dialogs = []
    def cancel(dialog):
        dialogs.append(dialog.message)
        dialog.dismiss()
    p.on('dialog', cancel)
    tap('保存设置')
    assert len(dialogs)==1 and '无法再切回' in dialogs[0]
    tap('模型库')
    expect(p.locator('.modBody')).to_contain_text('当前仍使用旧版网关')
    print('Model parameters, persistence and legacy cancellation passed')
