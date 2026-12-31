"""Exercise local wallpaper selection, editing and independent reset offline."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as w:
    browser = w.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = browser.new_page(viewport=dict(width=390,height=844),has_touch=True,
                         is_mobile=True,reduced_motion='reduce')
    p.set_default_timeout(8000)
    p.set_default_navigation_timeout(60000)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    url = 'http://localhost:3117/backgrounds.html'
    p.route(url,lambda r:r.fulfill(path='dist/ESE-Preview.html',content_type='text/html; charset=utf-8'))
    p.context.set_offline(True)
    p.goto(url)
    editor = p.locator('.backgroundEditor')
    actual = p.locator('article > .paper')
    side = p.locator('.sideMenu > .sidePhoto')
    def tap(name):
        p.get_by_role('button',name=name,exact=True).first.tap()
    def shot(label):
        if folder:=os.getenv("SHOTS"):
            p.screenshot(path=Path(folder)/('bg-'+label+'.png'))
    def enter(drawer=False):
        if not drawer: tap('打开侧边栏')
        tap('设置')
        expect(p.get_by_role('button',name='换背景')).to_have_count(0)
        tap('美化中心')
        tap('背景')
        expect(editor).to_be_visible()
    def pick(file):
        with p.expect_file_chooser() as chooser:
            tap('选择图片')
        chooser.value.set_files(file)
    def save():
        tap('保存')
        expect(editor.get_by_role('button',name='保存')).to_have_count(0)
        tap('关闭')
        expect(editor).to_have_count(0)
    enter()
    for width,height in [(320,568),(1280,860),(390,844)]:
        p.set_viewport_size(dict(width=width,height=height))
        expect(editor).to_be_visible()
        assert editor.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
        shot(str(width))
    pick({'name':'bad.jpg','mimeType':'image/jpeg','buffer':b'invalid'})
    expect(editor.get_by_role('alert')).to_contain_text('图片加载失败')
    pick('src/sea.webp')
    expect(editor.locator('.paper.custom')).to_have_count(1)
    editor.get_by_label('背景模糊',exact=True).fill('2')
    editor.get_by_label('柔光遮罩',exact=True).fill('42')
    tap('侧边栏背景')
    pick('src/side-sea.webp')
    expect(editor.locator('img')).to_be_visible()
    editor.get_by_label('背景浓淡',exact=True).fill('66')
    editor.get_by_label('背景位置',exact=True).fill('27')
    shot('both')
    expect(actual).to_have_class('paper swingScene')
    save()
    expect(actual).to_have_class('paper custom')
    expect(actual).to_have_css('filter','blur(2px)')
    image=actual.evaluate('el=>getComputedStyle(el).backgroundImage')
    assert image.startswith('url("data:image/')
    p.reload()
    expect(actual).to_have_class('paper custom')
    assert actual.evaluate('el=>getComputedStyle(el).backgroundImage')==image
    shot('chat')
    tap('打开侧边栏')
    expect(side).to_have_css('opacity','0.66')
    expect(side).to_have_css('object-position','27% 27%')
    assert side.get_attribute('src') not in image
    shot('side')
    enter(True)
    tap('侧边栏背景')
    tap('恢复默认')
    tap('取消')
    expect(editor.locator('img')).to_be_visible()
    tap('聊天背景')
    tap('恢复默认')
    save()
    expect(actual).to_have_class('paper swingScene')
    tap('打开侧边栏')
    expect(side).to_have_css('opacity','0.66')
    enter(True)
    tap('侧边栏背景')
    tap('恢复默认')
    save()
    p.reload()
    expect(actual).to_have_class('paper swingScene')
    tap('打开侧边栏')
    expect(p.locator('.sideMenu')).to_be_visible()
    expect(side).to_have_count(0)
    assert not errors,errors
    print('Both backgrounds: previews, images, errors, adjustments, persistence, cancel and reset passed')
