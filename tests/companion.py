"""Exercise AI listening using the actual bundle, an imported MP3 and a stub model."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

url = 'https://ese.invalid/ESE.html'
requests, errors = [], []

def model(route):
    body = route.request.post_data_json
    system = body['messages'][0]['content']
    action = 'analysis' if '只分析所提供' in system else 'care' if body['model'] == 'care' else 'chat'
    print(action, flush=True)
    requests.append((action, json.dumps(body, ensure_ascii=False)))
    text = {'analysis': '海风从思念转向释然', 'care': '{"say":"今晚一起去看海吗","note":"听到这里，想到那片海"}',
            'chat': '{"lines":["我听见了"],"memory":null}'}[action]
    route.fulfill(json={'choices':[{'message':{'content':text}}]}, headers={'Access-Control-Allow-Origin':'*'})

with sync_playwright() as w:
    browser = w.chromium.launch(executable_path='/usr/bin/chromium',
        args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
    page = browser.new_page(viewport={'width':390, 'height':844}, is_mobile=True,
        has_touch=True, locale='zh-CN', reduced_motion='reduce')
    page.set_default_timeout(12000)
    page.set_default_navigation_timeout(60000)
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.route(url, lambda r: r.fulfill(path='dist/ESE.html', content_type='text/html; charset=utf-8'))
    page.route('https://model.invalid/**', model)
    page.goto(url)

    def tap(name):
        page.get_by_role('button', name=name, exact=True).last.tap()
    def settings():
        tap('打开侧边栏')
        tap('设置')
        tap('AI 陪听设置')
    def switch(name):
        return page.get_by_role('switch', name=name, exact=True)
    def send(text):
        replies = page.locator('.log .bubble').filter(has_text='我听见了')
        current = replies.count()
        page.get_by_label('发消息', exact=True).fill(text)
        tap('发送')
        expect(replies).to_have_count(current+1)
    def saved():
        return page.evaluate("""async () => {
            const d=await new Promise(r=>{const a=indexedDB.open('keyval-store');a.onsuccess=()=>r(a.result)});
            return await new Promise(r=>{const q=d.transaction('keyval').objectStore('keyval').get('tide-duet');
            q.onsuccess=()=>r(q.result)})}""")
    settings()
    expect(switch('歌词感知')).to_have_attribute('aria-checked','false')
    expect(switch('夜间免打扰')).to_have_attribute('aria-checked','true')
    expect(page.get_by_label('互动频率',exact=True)).to_have_value('自然')
    expect(page.get_by_label('每首歌主动消息上限')).to_have_value('2')
    tap('一键开启')
    expect(page.get_by_role('switch', checked=True)).to_have_count(6)
    if path := os.getenv('COMPANION_SHOT'):
        page.screenshot(path=path)
    page.get_by_label('互动频率',exact=True).select_option('自定义')
    page.get_by_label('互动间隔',exact=True).select_option('15')
    page.get_by_label('每首歌主动消息上限').select_option('1')
    switch('夜间免打扰').tap()
    expect(switch('夜间免打扰')).to_be_enabled()
    page.evaluate("""async()=>{
        const d=await new Promise(r=>{const a=indexedDB.open('keyval-store');a.onsuccess=()=>r(a.result)})
        await new Promise(r=>{const t=d.transaction('keyval','readwrite'),s=t.objectStore('keyval'),q=s.get('tide-duet');
        q.onsuccess=()=>{
            const v=q.result, pool=v.pool;
            v.people[0].name='小夏';
            v.endpoint='https://model.invalid/v1'; v.model='chat'; pool.enabled=true;
            pool.sites=[{id:'t', name:'测试', models:['chat','care'], url:v.endpoint, protocol:'openai',window:0,requiresAuth:false}]
            pool.chain=['chat','care'].map(k=>({id:k,model:k,roles:[k],enabled:true,site:'t',limit:0}))
            s.put(v,'tide-duet')
        };t.oncomplete=r})
    }""")
    page.reload()
    tap('一起听歌')
    tap('播放列表')
    page.get_by_label('选择歌曲',exact=True).set_input_files({'name':'晴天 - 晚风.mp3','mimeType':'audio/mpeg','buffer':Path('src/song.mp3').read_bytes()})
    expect(page.locator('.listenPlayer')).to_have_attribute('data-playing','true')
    tap('听歌选项')
    with page.expect_file_chooser() as chooser:
        tap('导入 LRC 歌词')
    chooser.value.set_files({'name':'test.lrc','mimeType':'text/plain',
        'buffer':'[00:00.00]海岸\n[00:01.00]潮汐线\n[00:32.00]小船\n[00:37.00]归来'.encode()})
    expect(page.locator('.toast')).to_contain_text('歌词已保存')
    expect(page.locator('.lyricNote')).to_contain_text('听到这里',timeout=20000)
    tap('听歌选项')
    expect(page.locator('.songDetails')).to_contain_text('海风从思念转向释然')
    expect(page.locator('.songDetails')).to_contain_text('一起听过 1 次')
    tap('收起')
    tap('边听边聊')
    expect(page.get_by_text('今晚一起去看海吗',exact=True)).to_be_visible()
    send('这句歌词让我想到小时候')
    assert [k for k,_ in requests]==['analysis','care','chat'],requests
    assert '归来' in requests[0][1]
    assert all(x in requests[2][1] for x in ('潮汐线','海岸','小船','海风从思念转向释然','晴天','播放秒数'))
    assert '归来' not in requests[2][1]
    tap('暂停音乐')
    tap('继续播放')
    page.wait_for_timeout(15500)
    assert len(requests)==3, requests
    tap('暂停音乐')
    data=saved()
    assert data['companion']['seconds']==15 and data['companion']['limit']==1
    song=next(iter(data['listens'].values()))
    assert song['history']['count']==1 and len(song['history']['refs'])==3, song
    page.reload()
    tap('一起听歌')
    tap('播放或暂停')
    tap('查看歌词')
    expect(page.locator('.lyricNote')).to_contain_text('想到那片海')
    tap('听歌选项')
    expect(page.locator('.songDetails')).to_contain_text('一起听过 2 次')
    tap('收起')
    tap('边听边聊')
    send('还记得上次吗')
    assert '听歌时聊过' in requests[-1][1] and '小时候' in requests[-1][1]
    settings()
    tap('全部关闭')
    expect(page.get_by_role('switch',checked=True)).to_have_count(0)
    expect(switch('歌词感知')).to_be_enabled()
    tap('关闭')
    send('换个话题')
    expect(page.locator('.log .bubble').filter(has_text='我听见了')).to_have_count(3)
    assert '陪听资料' not in requests[-1][1] and '晚风' in requests[-1][1]
    assert [k for k,_ in requests].count('analysis')==1
    assert next(iter(saved()['listens'].values()))['history']['count']==2
    # At night the playback clock can advance without starting an interaction.
    page.evaluate("Date.prototype.getHours = () => 23")
    settings()
    switch('夜间免打扰').tap()
    switch('主动听歌互动').tap()
    expect(switch('主动听歌互动')).to_be_enabled()
    tap('关闭')
    before = len(requests)
    page.wait_for_timeout(9500)
    assert len(requests)==before
    # Hold the first daytime reply until the current song has been replaced.
    held = []
    page.route('https://model.invalid/**', lambda route: held.append(route))
    with page.expect_request('https://model.invalid/**'):
        page.evaluate("Date.prototype.getHours = () => 8")
    tap('下一曲')
    expect(page.locator('.listenMini')).to_contain_text('海风来信')
    assert held and '潮汐线' not in str(held[0].request.post_data_json)
    held[0].fulfill(json={'choices':[{'message':{'content':'{"say":"过期的消息"}'}}]},
        headers={'Access-Control-Allow-Origin':'*'})
    page.wait_for_timeout(650)
    expect(page.get_by_text('过期的消息', exact=True)).to_have_count(0)
    assert not errors, errors
    print('PASS: companion toggles, LRC, summary, note, chat, limit, pause, replay, memory, opt-out, quiet hours and track changes')
