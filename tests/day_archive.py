"""Check local-day grouping, reading, search, drafts, and navigation offline."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as w:
    browser = w.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=browser.new_page(viewport=dict(width=390,height=844),has_touch=True,is_mobile=True,
                       locale='zh-CN',timezone_id='Asia/Shanghai',reduced_motion="reduce")
    p.set_default_timeout(16000)
    p.set_default_navigation_timeout(60000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    url='http://localhost:3117/days.html'
    p.route(url,lambda r:r.fulfill(path=Path(os.getenv('ESE_HTML','dist/ESE.html')),content_type='text/html; charset=utf-8'))
    p.context.set_offline(True)
    p.goto(url)
    side=p.locator('.sideMenu')
    days=side.locator('.dayLink')
    log=p.locator('article .log')
    draft=p.get_by_placeholder('发消息…')
    def tap(name):
        p.get_by_role('button',name=name,exact=True).first.tap()
    def shot(name):
        if folder:=os.getenv('SHOTS'):
            p.wait_for_timeout(250)
            p.screenshot(path=Path(folder)/(name+'.png'))
    draft.fill('保留草稿')
    count=log.locator('.msg').count()
    tap('打开侧边栏')
    expect(side.locator('h3')).to_have_text('记忆存放')
    expect(side.locator('.settingsList')).to_have_count(0)
    expect(side.locator('.sidePair .face')).to_have_count(2)
    expect(side.locator('.sideShortcuts button')).to_have_count(3)
    expect(side.locator('.sideShared button')).to_have_count(4)
    shot('days')
    keys=days.locator('time').evaluate_all('nodes=>nodes.map(n=>n.dateTime)')
    assert keys==sorted(set(keys),reverse=True) and keys
    if os.getenv('ESE_HTML'):
        assert len(keys)>=5
    total=0
    for i,key in enumerate(keys):
        title=days.nth(i).get_attribute('aria-label')
        days.nth(i).tap()
        expect(p.locator('.archiveModal h3')).to_have_text(title)
        lines=p.locator('.dailyLog .msg')
        expect(lines.first).to_be_visible()
        total+=lines.count()
        expect(p.locator('.dailyLog .avatarButton')).to_have_count(lines.count())
        expect(p.locator('.dailyLog .messageTime')).to_have_count(lines.count())
        expect(draft).to_be_hidden()
        if i==0: shot('recent')
        if i==len(keys)-1:
            shot('oldest')
            if os.getenv('ESE_HTML'):
                expect(lines).to_have_count(3)
                expect(lines.first).to_contain_text('第 11 张')
                expect(lines.nth(1)).to_contain_text('追泡泡')
                expect(lines.last).to_contain_text('猜对啦')
        tap('返回侧边栏')
        expect(days).to_have_count(len(keys))
    assert total==count
    tap('搜索记忆')
    p.get_by_role('searchbox').fill('海')
    expect(p.locator('.record').first).to_be_visible()
    tap('关闭')
    expect(days).to_have_count(len(keys))
    tap('设置')
    expect(side.locator('.sidePair, .sideShortcuts, .sideShared')).to_have_count(0)
    shot('settings')
    tap('API 与模型设置')
    expect(p.locator('.modelModal')).to_be_visible()
    tap('返回侧边栏')
    tap('美化中心')
    expect(p.locator('.beauty')).to_be_visible()
    tap('返回侧边栏')
    tap('返回侧边栏首页')
    tap('关闭侧边栏')
    expect(draft).to_have_value('保留草稿')
    expect(log.locator('.msg')).to_have_count(count)
    p.set_viewport_size(dict(width=320,height=568))
    tap('打开侧边栏')
    assert side.locator('.dayIndex').evaluate('el=>el.scrollWidth<=el.clientWidth')
    days.first.tap()
    assert p.locator('.dailyLog').evaluate('el=>el.scrollWidth<=el.clientWidth')
    p.keyboard.press('Escape')
    expect(days.first).to_be_visible()
    tap('关闭侧边栏')
    p.set_viewport_size(dict(width=1280,height=860))
    days.last.tap()
    expect(days.last).to_have_attribute('aria-current','page')
    shot('desktop')
    days.first.tap()
    expect(days.first).to_have_attribute('aria-current','page')
    tap('关闭')
    expect(draft).to_have_value('保留草稿')
    assert not errors,errors
    print('Daily archive, search, settings, drafts, phone and desktop passed')
