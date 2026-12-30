"""Offline checks for the note picker, horizontal model rows and reassignment."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as w:
    browser = w.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p=browser.new_page(viewport=dict(width=390,height=844),has_touch=True,is_mobile=True,locale='zh-CN',reduced_motion="reduce")
    p.set_default_timeout(14000)
    p.set_default_navigation_timeout(60000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    url='http://localhost:3117/settings.html'
    p.route(url,lambda r:r.fulfill(path=Path(os.getenv('ESE_HTML','dist/ESE.html')),content_type='text/html; charset=utf-8'))
    p.context.set_offline(True)
    p.goto(url)
    def tap(name):
        p.get_by_role('button',name=name,exact=True).first.tap()
    def show():
        tap('打开侧边栏')
        tap('设置')
        tap('API 与模型设置')
        tap('功能分配')
    def row(task):
        return p.get_by_role('group',name=task,exact=True)
    def models(task):
        return row(task).locator('.taskModels button')
    def note(task):
        tap(task+'添加模型')
    def snap(name):
        if dest:=os.getenv('ASSIGN_SHOTS'):
            p.wait_for_timeout(220)
            p.screenshot(path=Path(dest)/(name+'.png'))
    def option(model):
        return p.locator('.assignmentOptions button',has_text=model)
    show()
    expect(p.locator('.taskNote')).to_have_count(11)
    anchors=[n.bounding_box() for n in p.locator('.taskAdd').all()]
    assert min(a['width'] for a in anchors)>=44 and min(a['height'] for a in anchors)>=44
    assert max(a['x'] for a in anchors)-min(a['x'] for a in anchors)>65
    gaps=[b['y']-a['y'] for a,b in zip(anchors,anchors[1:])]
    assert min(gaps)>=44 and max(gaps)-min(gaps)>24
    labels=[b.bounding_box() for b in p.locator('.taskLabel').all()]
    assert all(0<=b['x']-a['x']-a['width']<2 for a,b in zip(anchors,labels))
    snap('empty')
    note('日常聊天')
    tap('前往模型库添加模型')
    tap('添加站点')
    p.get_by_label('站点名称').fill('本机测试')
    p.get_by_label('API 地址',exact=True).fill('https://offline.invalid/v1')
    p.get_by_label('模型 ID',exact=True).fill('Qwen, DeepSeek, Kimi, GLM, long-model-name-for-overflow-check')
    tap('确认站点')
    tap('功能分配')
    note('日常聊天')
    option('DeepSeek').tap()
    option('Kimi').tap()
    snap('pick')
    tap('完成')
    expect(models('日常聊天')).to_have_count(3)
    assert len(set(round(el.bounding_box()['y']) for el in models('日常聊天').all()))==1
    expect(row('日常聊天')).to_have_text('日常聊天')
    assert all(b.bounding_box()['width']>=44 and b.bounding_box()['height']>=44 for b in models('日常聊天').all())
    assert anchors==[n.bounding_box() for n in p.locator('.taskAdd').all()]
    note('记忆提取')
    option('Kimi').tap()
    option('GLM').tap()
    tap('完成')
    note('语音通话')
    option('GLM').tap()
    tap('取消分配更改')
    note('语音通话')
    option('GLM').tap()
    p.keyboard.press('Escape')
    expect(p.locator('.assignmentPicker')).to_be_hidden()
    expect(row('语音通话')).to_be_visible()
    expect(models('语音通话')).to_have_count(0)
    snap('notes')
    models('日常聊天').last.tap()
    expect(p.locator('.assignmentPicker p')).to_have_text('Kimi · 本机测试')
    expect(option('记忆提取')).to_be_disabled()
    snap('move')
    option('语音通话').tap()
    expect(models('日常聊天')).to_have_count(2)
    expect(models('语音通话')).to_have_accessible_name('Kimi · 本机测试')
    expect(models('记忆提取')).to_have_count(2)
    snap('moved')
    models('记忆提取').last.tap()
    tap('移出记忆提取')
    expect(models('记忆提取')).to_have_accessible_name('Kimi · 本机测试')
    tap('保存设置')
    expect(p.locator('.modelModal')).to_be_hidden()
    p.reload()
    show()
    expect(models('语音通话')).to_have_accessible_name('Kimi · 本机测试')
    expect(models('记忆提取')).to_have_accessible_name('Kimi · 本机测试')
    assert [dot.get_attribute('aria-label') for dot in models('日常聊天').all()]==['Qwen · 本机测试','DeepSeek · 本机测试']
    p.set_viewport_size(dict(width=320,height=568))
    note('日常聊天')
    option('Kimi').tap()
    option('GLM').tap()
    option('long-model').tap()
    tap('完成')
    strip=row('日常聊天').locator('.taskModels')
    assert strip.evaluate('el=>el.scrollWidth>el.clientWidth')
    assert p.locator('.modBody').evaluate('el=>el.scrollWidth===el.clientWidth')
    models('日常聊天').last.tap()
    expect(p.locator('.assignmentPicker p')).to_contain_text('long-model-name-for-overflow-check')
    option('梦境').tap()
    expect(models('梦境')).to_have_count(1)
    p.set_viewport_size(dict(width=1280,height=850))
    snap('wide')
    assert not errors,errors
    print('Offline model assignment passed')
