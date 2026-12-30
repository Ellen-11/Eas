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
        tap('共享表情包')
    def say(text):
        p.get_by_placeholder('发消息…').fill(text)
        tap('发送')
    def shot(name):
        if root := os.getenv('ESE_SHOTS'):
            p.screenshot(path=str(Path(root)/name), animations='disabled')
    sent = p.locator('.log .reactionArt')
    switch = p.get_by_role('switch', name='允许他发表情包')
    tap('表情')
    custom = '(｡•̀ᴗ-)✧'
    kaoswitch = p.get_by_role('switch',name='允许他使用颜文字')
    shot('kaomoji.png')
    tap('添加颜文字')
    field = p.get_by_label('颜文字内容')
    field.fill('(≧▽≦)')
    tap('保存')
    expect(p.get_by_role('alert')).to_be_visible()
    field.fill(custom)
    p.get_by_label('使用场景',exact=True).fill('俏皮眨眼')
    tap('保存')
    tap(custom)
    tap('(≧▽≦)')
    expect(p.get_by_placeholder('发消息…')).to_have_value(custom+'(≧▽≦)')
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
    tap('管理')
    tap('编辑表情包 晚安')
    p.get_by_label('允许他用', exact=True).uncheck()
    tap('保存')
    gif = base64.b64decode('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==')
    tap('完成')
    with p.expect_file_chooser() as upload:
        tap('上传表情包')
    upload.value.set_files({"name":"test.gif","mimeType":"image/gif","buffer":gif})
    field = p.get_by_label('表情名称',exact=True)
    field.fill('开心')
    tap('保存')
    expect(p.get_by_role('alert')).to_contain_text('用过')
    field.fill('摸摸头')
    desc = p.get_by_label('表情描述',exact=True)
    desc.fill('小猫轻轻摸头，安慰难过的朋友')
    shot('ESE-Editor.png')
    tap('保存')
    expect(p.locator('.reactionGrid img')).to_have_count(1)
    p.reload(timeout=30000)
    tray()
    expect(p.locator('.reactionGrid img')).to_have_count(1)
    tap('表情')
    tap('打开侧边栏')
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
    requests = []
    def mock(route):
        body = route.request.post_data_json
        prompts.append(body['messages'][0]['content'])
        requests.append(body)
        answer = {'lines':['回复'+str(len(prompts))]}
        if len(prompts)==1:
            answer['lines']=['给你打气 '+custom]
        selected = ['摸摸头',None,'晚安','抱抱'][len(prompts)-1]
        if selected:
            answer['sticker']=selected
        content = json.dumps(answer)
        route.fulfill(json={'choices':[{'message':{'content':content}}]}, headers={'Access-Control-Allow-Origin':'*'})
    p.route('https://mock.test/**',mock)
    say('今天过得怎么样')
    expect(sent).to_have_count(2)
    expect(sent.last).to_have_attribute('alt','[表情包] 摸摸头')
    assert custom in prompts[0] and '俏皮眨眼' in prompts[0]
    expect(p.locator('.log .bubble').last).to_have_text('给你打气 '+custom)
    tap('表情')
    tap('管理')
    tap('编辑颜文字 '+custom)
    p.get_by_label('使用场景',exact=True).fill('眨眼鼓励')
    tap('保存')
    tap('表情')
    assert '小猫轻轻摸头，安慰难过的朋友' in prompts[0]
    assert '摸摸头' in prompts[0] and '晚安' not in prompts[0] and 'data:image' not in prompts[0]
    tray()
    tap('管理')
    tap('编辑表情包 摸摸头')
    expect(desc).to_have_value('小猫轻轻摸头，安慰难过的朋友')
    desc.fill('适合温柔鼓励')
    tap('保存')
    tap('完成')
    tap('表情')
    p.get_by_placeholder('发消息…').fill('待发送的草稿')
    tray()
    tap('发送表情包 摸摸头')
    expect(p.locator('.log .mine .reactionArt')).to_have_attribute('alt','[表情包] 摸摸头')
    expect(p.get_by_placeholder('发消息…')).to_have_value('待发送的草稿')
    expect(p.get_by_text('回复2',exact=True)).to_be_visible()
    expect(p.locator('.typing')).to_have_count(0)
    expect(sent).to_have_count(3)
    assert '眨眼鼓励' in prompts[1] and '俏皮眨眼' not in prompts[1]
    assert '适合温柔鼓励' in prompts[1] and '安慰难过的朋友' not in prompts[1]
    assert 'data:image' not in json.dumps(requests[1]) and '[表情包] 摸摸头' in requests[1]['messages'][-1]['content']
    tray()
    tap('管理')
    tap('编辑表情包 摸摸头')
    p.once('dialog',lambda d:d.accept())
    tap('删除表情包')
    expect(p.locator('.reactionGrid img')).to_have_count(0)
    expect(sent.last).to_have_attribute('alt','[表情包] 摸摸头')
    tap('颜文字')
    kaoswitch.tap()
    say('测试禁用')
    expect(p.get_by_text('回复3',exact=True)).to_be_visible()
    expect(p.locator('.typing')).to_have_count(0)
    expect(sent).to_have_count(3)
    tray()
    switch.tap()
    tap('发送表情包 晚安')
    expect(p.get_by_text('回复4',exact=True)).to_be_visible()
    expect(p.locator('.typing')).to_have_count(0)
    expect(sent).to_have_count(4)
    assert '共享颜文字' not in prompts[2] and '可用表情包' in prompts[2]
    assert '可用表情包' not in prompts[3]
    p.reload(timeout=30000)
    tray()
    expect(switch).to_have_attribute('aria-checked','false')
    tap('颜文字')
    expect(kaoswitch).to_have_attribute('aria-checked','false')
    tap('管理')
    tap('编辑颜文字 '+custom)
    p.once('dialog',lambda d:d.accept())
    tap('删除颜文字')
    expect(p.locator('.kaomojiGrid')).not_to_contain_text(custom)
    expect(sent).to_have_count(4)
    assert not errors, errors
    browser.close()
    print('Sticker tests passed')
