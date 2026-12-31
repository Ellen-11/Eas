"""Verify the default layout, motion preferences, mobile links and message search."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as w:
    browser = w.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,locale='zh-CN')
    p.set_default_timeout(18000)
    errors=[]
    p.on('pageerror', lambda e: errors.append(str(e)))
    url = "http://localhost:3117/swing.html"
    preview = os.getenv("ESE_PREVIEW")
    p.route(url, lambda route: route.fulfill(path=Path(preview or "dist/ESE.html"),content_type="text/html; charset=utf-8"))
    p.context.set_offline(True)
    p.goto(url,timeout=60000)
    expect(p.locator('main.swing')).to_be_visible()
    def tap(name):
        p.get_by_role('button',name=name,exact=True).first.tap()
    def picture(name):
        if preview:
            p.wait_for_timeout(700)
            p.screenshot(path=str(Path(preview).with_name('ESE-'+name+'.png')))
    p.evaluate("document.fonts.ready")
    assert p.evaluate("document.fonts.check('350 18px \"Noto Serif SC\"', '聊天')")
    p.wait_for_timeout(700)
    assert p.locator('.log .msg').evaluate_all("""rows=>rows.every(row=>
        getComputedStyle(row).borderBottomWidth==='0px' && row.querySelector('time') &&
        getComputedStyle(row.querySelector('.face')).visibility==='visible')""")
    assert p.locator('.log .bubble').evaluate_all("""rows=>rows.every(row=>
        getComputedStyle(row,'::before').backgroundImage==='none' &&
        getComputedStyle(row,'::before').boxShadow==='none')""")
    animations = p.evaluate("document.getAnimations().map(a=>a.animationName)")
    assert 'mist-drift' in animations and 'slow-swing' not in animations, animations
    def check_composer():
        expect(p.locator('article [role="navigation"]')).to_have_count(0)
        expect(p.locator('article > .compose:last-child')).to_be_visible()
        assert p.locator('.compose').evaluate('el=>Math.abs(innerHeight-el.getBoundingClientRect().bottom)<2')
    check_composer()
    picture('Chat')
    tap("打开侧边栏")
    assert "slow-swing" in p.evaluate("document.getAnimations().map(a=>a.animationName)")
    tap("角色中心")
    expect(p.locator('.modal h3')).to_have_text('角色中心')
    tap('关闭')
    p.emulate_media(reduced_motion='reduce')
    p.wait_for_timeout(700)
    assert p.evaluate('document.getAnimations().length')==0
    tap('打开侧边栏')
    picture('Sidebar')
    tap('更多')
    expect(p.locator('.sideHost .modal h3')).to_have_text('聊天设置')
    tap('关闭')
    tap('搜索聊天记录')
    search=p.get_by_role('searchbox')
    expect(p.locator('.record')).to_have_count(0)
    search.fill("11" if preview else "今天的海")
    expect(p.locator('.record mark')).to_have_count(5 if preview else 1)
    picture('Search')
    p.locator('.record').last.tap()
    expect(p.locator('#msg-0' if preview else '#msg-1')).to_be_in_viewport()
    p.locator('.log').evaluate('el=>el.scrollTop=el.scrollHeight')
    tap('更多功能')
    expect(p.get_by_role('button',name="他的视角")).to_be_visible()
    picture('Plus')
    tap('收起聊天工具')
    for width,height in [(320,568),(1280,850)]:
        p.set_viewport_size(dict(width=width,height=height))
        p.wait_for_timeout(320)
        check_composer()
        if width>960: expect(p.locator('.dayIndex')).to_be_visible()
        assert p.locator('article').evaluate("el=>el.scrollWidth<=el.clientWidth")
        assert p.evaluate("""[...document.querySelectorAll('button')].every(b=>{
            const r=b.getBoundingClientRect();
            return b.closest('[inert]') || !r.width || (r.width>=44 && r.height>=44)
        })""")
        if width>960:
            picture('Desktop')
    assert not errors, errors
    print('Swing layout, links, animations, reduced motion, search and tap targets passed')
