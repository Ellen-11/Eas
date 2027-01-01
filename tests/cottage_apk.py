from playwright.sync_api import sync_playwright, expect
from zipfile import ZipFile
import json
with ZipFile("dist/unsigned/unsigned.apk") as z:
    assert z.testzip() is None
    html=z.read("assets/ESE.html")
    meta=json.loads(z.read("assets/release.json"))
    assert meta["name"]=="1.2.8" and meta["revision"]==13
    assert all(k in z.namelist() for k in ('classes.dex','assets/music.html','assets/music-notices.txt'))
with sync_playwright() as w:
    browser=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    p.set_default_timeout(12000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    url='https://appassets.androidplatform.net/ESE.html'
    p.route(url,lambda r:r.fulfill(body=html,content_type='text/html; charset=UTF-8'))
    p.context.set_offline(True)
    p.goto(url,timeout=30000)
    def tap(name):
        p.get_by_role('button',name=name,exact=True).tap()
    tap('打开侧边栏')
    tap('我们的小屋')
    art=p.locator('.cabinArt')
    expect(art).to_be_visible()
    tap('洗漱')
    expect(art).to_have_attribute('data-scene','洗漱')
    tap('加入')
    expect(art).to_have_attribute('data-joined','true')
    p.wait_for_timeout(1200)
    p.screenshot(path='/tmp/check128.png')
    p.evaluate("window.eseBack()")
    expect(art).not_to_have_attribute('data-scene','洗漱')
    p.evaluate("window.eseBack()")
    expect(art).to_be_hidden()
    expect(p.locator('.log')).to_contain_text('陪我一起洗漱吧')
    assert not errors,errors
    browser.close()
    print('APK assets, room, activity, join, Android back bridge and shared chat passed.')
