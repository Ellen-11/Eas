"""Blank chat taps dismiss bottom panels without changing drafts or scroll position."""
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as driver:
    browser = driver.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    page = browser.new_page(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True)
    page.set_default_timeout(10000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    url='http://localhost:3117/dismiss.html'
    page.route(url,lambda r:r.fulfill(path='dist/ESE-Preview.html',content_type='text/html; charset=utf-8'))
    page.context.set_offline(True)
    page.goto(url,timeout=60000)
    log=page.locator('article > .log')
    field=page.get_by_label('发消息',exact=True)
    tray=page.locator('.reactionTray')
    def tap(label):
        page.get_by_role('button',name=label,exact=True).last.tap()
    def bottom_gap():
        return log.evaluate('el=>el.scrollHeight-el.clientHeight-el.scrollTop')
    def tap_background():
        box=log.bounding_box()
        page.touchscreen.tap(box['x']+box['width']/2,box['y']+box['height']/2)
    field.fill('草稿')
    initial=log.bounding_box()
    tap('表情')
    expect(tray).to_be_visible()
    assert log.bounding_box()['height']<initial['height']
    page.locator('.kaomojiGrid button').first.tap()
    draft=field.input_value()
    assert draft.startswith('草稿') and draft!='草稿'
    tap_background()
    expect(tray).to_have_count(0)
    expect(field).to_have_value(draft)
    assert log.bounding_box()==initial
    tap('表情')
    tap('共享表情包')
    tap_background()
    expect(tray).to_have_count(0)
    expect(field).to_have_value(draft)
    tap('更多功能')
    expect(page.locator('.extraTools')).to_be_visible()
    tap_background()
    expect(page.locator('.extraTools')).to_be_hidden()
    expect(field).to_have_value(draft)
    expect(log.locator('.msg')).to_have_count(0)
    page.emulate_media(reduced_motion='reduce')
    page.set_viewport_size({'width':320,'height':568})
    tap('更多功能')
    expect(page.locator('.extraTools')).to_be_visible()
    tap_background()
    expect(page.locator('.extraTools')).to_be_hidden()
    expect(field).to_have_value(draft)
    page.set_viewport_size({'width':390,'height':844})
    page.emulate_media(reduced_motion='no-preference')
    for i in range(18):
        field.fill('消息'+str(i))
        field.press('Enter')
    field.fill('继续写')
    tap('表情')
    expect(tray).to_be_visible()
    page.wait_for_timeout(300)
    assert abs(bottom_gap())<=2
    # A tap on the unused part of a row is a background tap.
    row=log.locator('.msg').last
    row.tap(position={'x':12,'y':20})
    expect(tray).to_have_count(0)
    assert abs(bottom_gap())<=2
    log.evaluate('el=>el.scrollTop=60')
    page.emulate_media(reduced_motion='reduce')
    tap('表情')
    expect(tray).to_be_visible()
    page.wait_for_timeout(100)
    assert log.evaluate('el=>el.scrollTop')==60
    tap_background()
    expect(tray).to_have_count(0)
    assert log.evaluate('el=>el.scrollTop')==60
    tap('表情')
    log.locator('.bubble').nth(2).tap()
    expect(page.locator('.modal h3')).to_have_text('这条消息')
    expect(field).to_have_value('继续写')
    expect(log.locator('.msg')).to_have_count(18)
    assert not errors,errors
    print('Blank taps, panel dismissal, drafts, chat history, bottom anchoring and bubble actions passed')
