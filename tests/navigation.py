"""Check the three chat menus and direct shared memories entry on narrow screens."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as w:
    b = w.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = b.new_page(viewport={'width':320, 'height':660}, has_touch=True, is_mobile=True)
    p.set_default_timeout(6000)
    errors=[]
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.goto('http://127.0.0.1:3100/ESE.html')
    def button(name):
        return p.get_by_role('button', name=name, exact=True).first
    def tap(name):
        button(name).tap()
    def shot(key):
        if '--capture' in sys.argv:
            p.wait_for_timeout(350)
            p.screenshot(path='/tmp/nav-'+key+'.png')
    bar=p.locator('.writeField')
    expect(bar.locator('button')).to_have_count(4)
    assert bar.locator("button").evaluate_all("buttons => buttons.map(b=>b.title)")==['转账','收款','相册','表情']
    assert bar.locator("textarea").bounding_box()["width"]>=80
    shot('bar')
    bar.locator("textarea").fill("保留草稿")
    with p.expect_file_chooser() as choice:
        tap('相册')
    assert choice.value.element.get_attribute('capture') is None
    choice.value.set_files(Path(__file__).parents[1]/'public'/'small.png')
    expect(p.locator('.log .mine .photo img').last).to_be_visible()
    expect(bar.locator('textarea')).to_have_value('保留草稿')
    tap('表情')
    expect(button('颜文字')).to_be_visible()
    expect(button('共享表情包')).to_be_visible()
    tap('表情')
    top=p.locator('header.top button')
    expect(top.first).to_have_attribute('aria-label','角色中心')
    expect(top.last).to_have_attribute('aria-label','更多')
    tap('更多功能')
    shot('plus')
    expect(p.locator('.extraTools')).not_to_contain_text('他的视角')
    tap('共同回忆')
    expect(p.locator('.extraTools')).to_be_hidden()
    p.get_by_placeholder('写下我们的故事…').fill('约好去看花')
    tap('添加')
    tap('关闭')
    tap('更多功能')
    tap('情侣空间')
    expect(p.locator('.note').first).to_contain_text('约好去看花')
    tap('关闭')
    for name in ['世界书','成长与历史','生活与情绪','日记本']:
        tap('角色中心')
        if name=='世界书':
            shot('role')
            expect(button('他的视角')).to_be_visible()
            expect(button('角色人设')).to_be_visible()
            expect(p.locator('.profileEntry')).to_contain_text('角色资料')
        tap(name)
        expect(button(name)).to_have_attribute('aria-pressed','true')
        tap('关闭')
    tap('更多')
    shot('settings')
    expect(p.locator('.profileEntry')).to_contain_text('我的资料')
    expect(p.locator('.menu')).to_have_count(4)
    for name in ['他的视角','角色人设','情侣空间','QQ 空间','共同回忆']:
        expect(p.locator('.inside')).not_to_contain_text(name)
    assert not errors, errors
    print("Chat menus and linked memories passed")
