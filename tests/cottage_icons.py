"""Check that a solo visit never sends a chat or steals taps on the toolbar."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as w:
    browser=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.add_init_script("""const NativeDate=Date, start=Date.now(), base=new Date().setHours(22,0,0,0);
    window.offset=0; window.Date=class extends NativeDate{
      constructor(...args){super(...(args.length?args:[Date.now()]))}
      static now(){return base+window.offset}
    }""")
    url='http://localhost:3117/cottage_icons.html'
    p.route(url,lambda r:r.fulfill(path=Path('dist/ESE.html'),content_type='text/html; charset=UTF-8'))
    p.context.set_offline(True)
    p.goto(url)
    def tap(label):
        p.get_by_role('button',name=label,exact=True).tap()
    tap('打开侧边栏')
    tap('我们的小屋')
    count=p.locator('.log .msg').count()
    visitor=p.locator('.cabinVisitor')
    art=p.locator('.cabinArt')
    def advance(ms):
        p.evaluate('ms=>window.offset+=ms',ms)
        p.wait_for_timeout(250)
    advance(5600)
    for label,shot in [('洗漱','brush'),('沐浴','bath')]:
        advance(700)
        target=p.locator('[data-stop="'+label+'"]')
        expect(target).to_have_attribute('data-visiting','true',timeout=12000)
        expect(art).to_have_attribute('data-scene',label)
        expect(art).to_have_attribute('data-joined','false')
        advance(11000)
        if label=='洗漱':
            tap('加入')
            expect(art).to_have_attribute('data-joined','true')
        expect(p.locator('.cabinCompanion')).to_be_hidden()
        pos=visitor.bounding_box()
        icon=target.bounding_box()
        assert abs(pos['x']+pos['width']/2-icon['x']-icon['width']/2)<2
        assert icon['y']<pos['y']+30<icon['y']+icon['height']
        p.screenshot(path='/tmp/ese-'+shot+'.png')
        advance(13100)
    advance(700)
    expect(visitor).to_be_hidden(timeout=7000)
    expect(p.locator('.cabinCompanion')).to_be_visible()
    assert p.locator('.log .msg').count()==count
    tap('返回聊天')
    tap('打开侧边栏')
    tap('我们的小屋')
    advance(5600)
    advance(700)
    expect(p.locator('[data-stop="洗漱"]')).to_have_attribute('data-visiting','true',timeout=12000)
    tap('洗漱')
    expect(visitor).to_be_hidden()
    expect(p.locator('.log')).to_contain_text('陪我一起洗漱吧')
    expect(art).to_have_attribute('data-scene','洗漱')
    tap('回小屋')
    expect(art).not_to_have_attribute('data-scene','洗漱')
    assert not errors,errors
    browser.close()
    print('Toolbar visits, alignment, return and manual invitation passed.')
