"""Exercise the offline sticker tray and the independent model's sticker allowlist."""
import base64
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as w:
    browser = w.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = browser.new_page(viewport={"width":375, "height":812}, is_mobile=True, has_touch=True, locale="zh-CN")
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.set_default_timeout(9000)
    url = 'http://localhost:3117/stickers.html'
    html = Path(os.getenv('ESE_HTML','dist/ESE.html'))
    p.route(url, lambda r: r.fulfill(path=html,content_type='text/html; charset=UTF-8'))
    p.goto(url,timeout=30000)
    def tap(label):
        p.get_by_role('button', name=label, exact=True).last.tap()
    def tray():
        tap('表情')
        tap('他的表情包')
    def say(text):
        p.get_by_placeholder('发消息…').fill(text)
        tap('发送')
    def shot(name):
        if root := os.getenv('ESE_SHOTS'):
            p.screenshot(path=str(Path(root)/name), animations='disabled')
    sent = p.locator('.log .reactionArt')
    switch = p.get_by_role('switch', name='允许他发表情包')
    tap('表情')
    tap('🥰')
    expect(p.get_by_placeholder('发消息…')).to_have_value('🥰')
    say('发个抱抱表情包')
    expect(sent).to_have_count(1, timeout=15000)
    expect(sent.first).to_have_attribute("aria-label","[表情包] 抱抱")
    tray()
    expect(p.locator('.reactionGrid button')).to_have_count(8)
    p.wait_for_timeout(320)
    box = sent.first.bounding_box()
    assert box['y']+box['height'] <= p.locator('.compose').bounding_box()['y']
    shot('ESE-Reactions.png')
    for width,height in [(320,568),(390,844),(375,812)]:
        p.set_viewport_size(dict(width=width,height=height))
        p.wait_for_timeout(120)
        assert p.locator('.reactionTray').evaluate('el => el.scrollWidth <= el.clientWidth')
        assert p.locator('.entry').bounding_box()['y'] < height
    tap('编辑表情包 晚安')
    p.get_by_label('允许他用', exact=True).uncheck()
    tap('保存')
    gif = base64.b64decode('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==')
    p.get_by_label("选择他的表情包").set_input_files({"name":"test.gif","mimeType":"image/gif","buffer":gif})
    field = p.get_by_label('表情名称',exact=True)
    field.fill('开心')
    tap('保存')
    expect(p.get_by_role('alert')).to_contain_text('用过')
    field.fill('摸摸头')
    tap('保存')
    expect(p.locator('.reactionGrid img')).to_have_count(1)
    p.reload(timeout=30000)
    tray()
    expect(p.locator('.reactionGrid img')).to_have_count(1)
    tap('表情')
    tap('更多')
    p.locator('.menu',has_text='API 与模型设置').tap()
    tap('添加站点')
    p.get_by_label('站点名称').fill('测试')
    p.get_by_label('API 地址',exact=True).fill('https://mock.test/v1')
    p.get_by_label('密钥 1').fill('test-key')
    p.get_by_label('模型 ID',exact=True).fill('chat')
    tap('确认站点')
    tap('保存设置')
    prompts = []
    def mock(route):
        body = route.request.post_data_json
        prompts.append(body['messages'][0]['content'])
        content = json.dumps({'lines':['回复'+str(len(prompts))], 'sticker':['摸摸头','晚安','抱抱'][len(prompts)-1]})
        route.fulfill(json={'choices':[{'message':{'content':content}}]}, headers={'Access-Control-Allow-Origin':'*'})
    p.route('https://mock.test/**',mock)
    say('今天过得怎么样')
    expect(sent).to_have_count(2)
    expect(sent.last).to_have_attribute('alt','[表情包] 摸摸头')
    assert '摸摸头' in prompts[0] and '晚安' not in prompts[0] and 'data:image' not in prompts[0]
    tray()
    tap('编辑表情包 摸摸头')
    p.once('dialog',lambda d:d.accept())
    tap('删除表情包')
    expect(p.locator('.reactionGrid img')).to_have_count(0)
    expect(sent.last).to_have_attribute('alt','[表情包] 摸摸头')
    say('第二次测试')
    expect(p.get_by_text('回复2',exact=True)).to_be_visible()
    expect(p.locator('.typing')).to_have_count(0)
    expect(sent).to_have_count(2)
    tray()
    switch.tap()
    say('第三次测试')
    expect(p.get_by_text('回复3',exact=True)).to_be_visible()
    expect(p.locator('.typing')).to_have_count(0)
    expect(sent).to_have_count(2)
    assert '可用表情包' not in prompts[2]
    p.reload(timeout=30000)
    tray()
    expect(switch).to_have_attribute('aria-checked','false')
    expect(sent).to_have_count(2)
    assert not errors, errors
    browser.close()
    print('Sticker tests passed')
