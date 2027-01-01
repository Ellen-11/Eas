"""Check the bottom sheet against the standalone, offline chat preview."""
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as w:
    browser = w.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = browser.new_page(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.set_default_timeout(7000)
    url = 'http://localhost:3117/chat-tools.html'
    p.route(url,lambda r:r.fulfill(path='ESE-Motion.html',content_type='text/html; charset=utf-8'))
    p.context.set_offline(True)
    p.goto(url, timeout=60000)
    sheet = p.locator('dialog.extraTools')
    composer = p.locator('.entry')
    plus = p.locator('.addTool')
    draft = composer.locator('textarea')
    draft.fill('保留草稿')
    initial = composer.bounding_box()
    chat = p.locator('.log').bounding_box()

    def show():
        plus.tap()
        expect(sheet).to_be_visible()
        sheet.evaluate('el=>Promise.all(el.getAnimations().map(a=>a.finished))')
        assert sheet.evaluate("el=>el.matches(':modal') && getComputedStyle(el,'::backdrop').opacity==='1'")

    def closed():
        expect(sheet).to_be_hidden()
        expect(draft).to_have_value('保留草稿')
        expect(plus).to_have_attribute('aria-expanded','false')

    show()
    box = sheet.bounding_box()
    assert 0.23 < box['height']/844 < 0.29
    assert box['width']==390 and abs(box['y']+box['height']-844)<1
    assert composer.bounding_box()==initial and p.locator('.log').bounding_box()==chat
    expect(sheet.locator('.toolShortcuts button')).to_have_text(['联网搜索','MCP 设置','模型','他的视角'])
    expect(sheet.locator('.toolActions > button')).to_have_text(['情侣空间'])
    assert len(set(b.bounding_box()['y'] for b in sheet.locator('.toolShortcuts button').all())) == 1
    p.touchscreen.tap(180,130)
    closed()
    show()
    p.keyboard.press('Escape')
    closed()
    expect(plus).to_be_focused()

    cdp = p.context.new_cdp_session(p)
    def drag(distance):
        y = int(box['y'])+13
        def touch(kind, offset):
            cdp.send('Input.dispatchTouchEvent', {'type':kind, 'touchPoints':
                [] if kind=='touchEnd' else [{'x':190,'y':y+offset}]})
        touch('touchStart',0)
        touch('touchMove',distance//2)
        touch('touchMove',distance)
        p.wait_for_function("y => document.querySelector('.extraTools').getBoundingClientRect().top >= y",arg=y+distance-16)
        touch('touchEnd',distance)
    show()
    drag(36)
    expect(sheet).to_be_visible()
    p.wait_for_function("y=>Math.abs(document.querySelector('.extraTools').getBoundingClientRect().top-y)<1",arg=box['y'])
    drag(115)
    closed()

    p.emulate_media(reduced_motion='reduce')
    p.set_viewport_size({'width':320,'height':568})
    # Chromium can suppress the next click after a synthetic flick plus a resize.
    # Start this independent compact-layout scenario once the gesture has ended.
    p.wait_for_timeout(650)
    show()
    assert sheet.evaluate('el=>!el.getAnimations().length')
    assert sheet.locator('.toolActions').evaluate('el=>el.scrollWidth<=el.clientWidth')
    sheet.get_by_text('他的视角').tap()
    closed()
    expect(p.locator('.modal h3')).to_have_text('他的视角')
    p.get_by_role('button',name='关闭',exact=True).first.tap()
    p.set_viewport_size({'width':640,'height':320})
    show()
    sheet.get_by_text('情侣空间').tap()
    closed()
    expect(p.locator('.modal h3')).to_have_text('情侣空间')
    assert not errors,errors
    print('Chat tool sheet, dismissal, draft, shortcuts and compact layouts passed')
