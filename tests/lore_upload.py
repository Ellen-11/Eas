"""Check local multi-file world book uploads against the single-file build."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as w:
    browser = w.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = browser.new_page(viewport={'width': 360, 'height': 740}, is_mobile=True, has_touch=True)
    errors, network = [], []
    p.on('pageerror', lambda e: errors.append(str(e)))
    url = 'http://localhost:3117/lore.html'
    html = Path(os.getenv('ESE_HTML', 'dist/ESE.html'))
    p.route(url, lambda r: r.fulfill(path=html, content_type='text/html; charset=UTF-8'))
    p.on('request', lambda r: network.append(r.url) if r.url != url else None)
    p.goto(url)
    def tap(name):
        p.get_by_role('button', name=name, exact=True).last.tap()
    def enter():
        tap('打开侧边栏')
        tap('设置')
        tap('世界书')
        expect(p.locator('.loreUpload')).to_have_count(0)
        expect(p.locator('.loreAdd')).to_be_visible()
        expect(p.locator('.loreUpload > small, .mindBody > p:not([role])')).to_have_count(0)
    def upload(files):
        with p.expect_file_chooser() as choice:
            tap('上传文件')
        assert choice.value.is_multiple()
        choice.value.set_files(files)
    def book(name, data):
        return {'name': name+'.json','mimeType':'application/json','buffer':json.dumps(data,ensure_ascii=False).encode('utf-8-sig')}
    enter()
    tap('新增条目')
    p.get_by_label('条目名称').fill('原有条目')
    p.get_by_label('设定内容').fill('保留我')
    tap('添加条目')
    data = book('小海豚',{'entries':{
        '0':{'key':['灯塔','海岛'],'comment':'小岛','content':'白色灯塔就在岛上。','disable':False},
        '1':{'key':['海风'],'comment':'四季','content':'四季如春。','constant':True},
        '2':{'key':['鱼'],'comment':'旧档','content':'鱼群','disable':True},
        '3':{'key':['没有正文']}}})
    status = p.locator('.loreUpload [role=status]')
    alert = p.locator('.loreUpload [role=alert]')
    tap('新增条目')
    expect(p.locator('.loreOptions > :last-child button')).to_have_text('上传文件')
    upload([data])
    expect(status).to_have_text('已导入 3 条')
    expect(alert).to_contain_text('1 条无效')
    p.locator('.loreEditor').get_by_role('button',name='关闭',exact=True).tap()
    expect(p.get_by_label('旧档',exact=True)).not_to_be_checked()
    def expand(name):
        p.locator('.bookRow',has_text=name).locator('button').tap()
    for name in ['四季','小岛','原有条目']:
        expand(name)
    expect(p.locator('.bookItem', has_text='四季如春')).to_contain_text('常驻')
    expect(p.locator('.bookItem', has_text='白色灯塔')).to_contain_text('灯塔，海岛')
    expect(p.locator('.mindBody')).to_contain_text('保留我')
    assert p.locator('.mindBody').evaluate('x=>x.scrollWidth<=x.clientWidth')
    if root := os.getenv('ESE_SHOTS'):
        p.screenshot(path=str(Path(root)/'lore.png'), animations='disabled')
    p.locator('.bookItem',has_text='原有条目').get_by_text('编辑条目').tap()
    p.get_by_label('设定内容').fill('还没保存的草稿')
    p.get_by_label('生效模式').select_option('app')
    upload([data])
    expect(status).to_contain_text('跳过 3 条重复')
    card = book('角色',{'data':{'character_book':{'entries':[{'name':'秘密基地','keys':['blue ocean'],'content':'无人岛','enabled':False}]}}})
    content = '风'*1700
    upload([card, {'name':'大海.txt','mimeType':'text/plain','buffer':content.encode('gb18030')},
            {'name':'夜晚.md','mimeType':'text/markdown','buffer':'# 晚安'.encode()},
            {'name':'坏文件.json','mimeType':'application/json','buffer':b'{broken'}])
    expect(status).to_have_text('已导入 3 条')
    expect(alert).to_contain_text('坏文件.json')
    expect(p.get_by_label('设定内容')).to_have_value('还没保存的草稿')
    expect(p.get_by_label('生效模式')).to_have_value('app')
    tap('取消')
    expect(p.locator('.bookItem',has_text='原有条目')).to_contain_text('保留我')
    expect(p.get_by_label('秘密基地',exact=True)).not_to_be_checked()
    expand('大海')
    p.locator('.bookItem',has_text='大海').get_by_text('编辑条目').tap()
    text=p.get_by_label('设定内容')
    expect(text).to_have_value(content)
    text.fill(content+'从远方吹来')
    p.get_by_label('触发词',exact=True).fill('海风')
    tap('保存条目')
    p.reload()
    enter()
    expect(p.locator('.worldbook > .mindActions')).to_contain_text('共 7 条设定')
    expand('大海')
    expand('夜晚')
    expect(p.locator('.bookItem',has_text='大海')).to_contain_text('从远方吹来')
    expect(p.locator('.mindBody')).to_contain_text('# 晚安')
    expect(p.get_by_label('旧档',exact=True)).not_to_be_checked()
    assert not errors and not network, (errors, network)
    print('World book picker, local import, duplicate handling, file errors, long edits and reload passed')
