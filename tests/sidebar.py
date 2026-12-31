"""Exercise the mobile drawer and desktop dock in an isolated offline app."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as w:
    browser = w.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = browser.new_page(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True, locale='zh-CN')
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.set_default_timeout(8000)
    p.set_default_navigation_timeout(45000)
    html = Path(os.getenv('ESE_HTML','dist/ESE.html'))
    url = 'http://localhost:3117/sidebar.html'
    p.route(url, lambda r:r.fulfill(path=html,content_type='text/html; charset=UTF-8'))
    p.context.set_offline(True)
    p.goto(url,timeout=30000)
    side = p.locator('.sideMenu')
    draft = p.get_by_placeholder('发消息…')
    def button(name, container=p):
        return container.get_by_role('button',name=name,exact=True)
    def tap(name, container=p):
        button(name,container).tap()
    def show():
        tap('打开侧边栏')
        expect(side).to_be_visible()
    def fit():
        p.wait_for_timeout(260)
        assert p.locator('.sideList').evaluate('n=>n.scrollWidth<=n.clientWidth')
        assert side.evaluate('n=>n.scrollWidth<=n.clientWidth')
        if p.locator('.sideDrawer').count():
            expect(p.locator('article')).to_have_css('transform', 'none')
            expect(p.locator('.sideBackdrop')).to_be_visible()
        else:
            assert p.locator('article').evaluate('n=>n.getBoundingClientRect().right<=innerWidth+1')
    draft.fill('写到一半')
    show()
    expect(button('关闭侧边栏')).to_be_focused()
    expect(p.locator('article')).to_have_attribute('inert','')
    fit()
    p.keyboard.press('Escape')
    expect(side).to_have_count(0)
    expect(button('打开侧边栏')).to_be_focused()
    show()
    p.touchscreen.tap(380,400)
    expect(side).to_have_count(0)
    for item in ['情侣空间','QQ 空间','共同回忆','角色人设','人格与记忆','长期记忆','世界书','日记本','我的人设','美化中心','API 与模型设置']:
        show()
        if item not in ['情侣空间','QQ 空间','共同回忆']:
            tap('设置',side)
        tap(item,side)
        expect(side).to_have_count(0)
        expect(p.locator('.shade')).to_have_count(0)
        expect(button('返回侧边栏')).to_be_visible()
        expect(p.locator('.sideHost .modal > header h3')).to_have_text(item)
        if item == '世界书':
            expect(button('上传文件')).to_be_visible()
            tap('返回侧边栏')
            expect(side).to_be_visible()
            tap('世界书',side)
        tap('关闭')
        expect(draft).to_have_value('写到一半')
    tap('一起听歌')
    expect(p.locator('.listenPlayer')).to_be_visible()
    tap('关闭')
    expect(draft).to_have_value('写到一半')
    for name, owner in [('我的资料','我'),('角色资料','角色')]:
        show()
        tap(name,side)
        expect(p.locator('.sideHost .identity h2')).to_have_text(owner)
        tap('返回')
        tap('关闭侧边栏')
    expect(draft).to_have_value('写到一半')
    show()
    tap('设置',side)
    expect(button('换背景',side)).to_have_count(0)
    tap('美化中心',side)
    tap('背景')
    expect(button('聊天背景')).to_be_visible()
    expect(button('侧边栏背景')).to_be_visible()
    tap('返回侧边栏')
    tap('返回侧边栏首页',side)
    for width,height in [(320,568),(812,375),(960,740),(1280,860)]:
        p.set_viewport_size({'width':width,'height':height})
        expect(side).to_be_visible()
        fit()
        if width>=960:
            assert side.bounding_box()['x']+side.bounding_box()['width']<=p.locator('article').bounding_box()['x']+1
            expect(p.locator('article')).not_to_have_attribute('inert','')
    tap('收起侧边栏')
    expect(side).to_have_count(0)
    p.reload()
    expect(button('打开侧边栏')).to_be_visible()
    show()
    p.reload()
    expect(p.locator('.sideDock')).to_be_visible()
    tap('设置',side)
    tap('世界书',side)
    expect(button('上传文件')).to_be_visible()
    tap('日记本',side)
    expect(button('日记本',side)).to_have_attribute('aria-current','page')
    expect(p.locator('.sideHost .modal > header h3')).to_have_text('日记本')
    tap('返回侧边栏首页',side)
    tap('我的资料',side)
    expect(p.locator('.sideHost .identity h2')).to_have_text('我')
    expect(button('当前聊天',side)).to_have_count(0)
    tap('返回',p.locator('.sideHost .profileWindow'))
    expect(draft).to_be_visible()
    p.set_viewport_size({'width':375,'height':812})
    expect(side).to_have_count(0)
    assert not errors, errors
    print('Sidebar navigation, profiles, draft, focus, background navigation, resize and dock passed')
