"""Run both packaged pages. Replace the Android port's storage and HTTPS with offline fixtures."""
import base64
import json
import zipfile
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect

music = 'https://music.ese.invalid/music.html'
app = 'https://appassets.androidplatform.net/ESE.html'
record = {'id': 123, 'mid': 'abcd1234', 'name': '风吹过', 'ar': [{'name':'小晴'}]}
qq_song = {**record, 'name':'海边', 'singer':record['ar'], 'file':{'size_320mp3':123456}}
qq_data = dict(map_userinfo={'123':{'nick':'小岛'}}, v_playlist=[dict(tid=66666,dirId=201,songNum=1)],
               songlist=[qq_song], dirinfo={'id':66666,'title':'我喜欢'}, total_song_num=1,
               body={'song':{'list':[qq_song]}}, tracks=[qq_song], midurlinfo=[{'purl':'test.mp3'}],
               lyric='[00:00.00]海边的歌词', retCode=0)
qq_response = json.dumps(dict(code=0, req_0=dict(code=0,data=qq_data))).encode()
mask = bytes.fromhex('7a3f8c1d5e9b2f0a6c4d7e8b1f3a5c9d0e2b6f4a81')
qq_fixture = bytes(x ^ mask[i % len(mask)] for i,x in enumerate(qq_response))
http = {
    '/eapi/login/qrcode/unikey':dict(unikey='fixture-login-key'),
    '/eapi/login/qrcode/client/login':dict(code=803),
    '/weapi/nuser/account/get':dict(profile={'userId':123,'nickname':'小晴'}),
    '/eapi/user/playlist':dict(playlist=[{'id':777,'name':'我的收藏','userId':123,'trackCount':1}]),
    '/api/v6/playlist/detail':dict(playlist={'id':777,'name':'我的收藏','tracks':[record]}),
    '/eapi/song/like/get':dict(ids=[]),
    '/eapi/song/like':{},
    '/weapi/logout':{},
    '/weapi/v3/discovery/recommend/songs':dict(data={'dailySongs':[record]}),
    '/eapi/cloudsearch/pc':dict(result={'songs':[record],'songCount':1}),
    '/eapi/song/enhance/player/url/v1':dict(data=[{'id':123,'url':'https://m7.music.126.net/test.mp3'}]),
    '/eapi/song/chorus':{},
    '/eapi/song/lyric/v1':dict(lrc={'lyric':'[00:00.00]微风轻轻'}),
    '/cgi-bin/xlogin':b'', '/ssl/ptqrshow':Path("public/icon.png").read_bytes(),
    '/ssl/ptqrlogin':b"ptuiCB('0','','https://ptlogin2.qq.com/check_sig')",
    '/check_sig':b'', '/oauth2.0/show':b'', '/oauth2.0/authorize':b'',
    '/cgi-bin/musicu.fcg':dict(code=0,req={'code':0,'data':dict(musicid=123,musickey='secret-qq')}),
    '/cgi-bin/musics.fcg':qq_fixture
}
errors=[]
def fixture(url):
    path=urlparse(url).path
    if path not in http:
        errors.append(path)
        return {'error':'missing fixture'}
    obj=http[path]
    body=obj if isinstance(obj,bytes) else json.dumps({'code':200,**obj}).encode()
    reply=dict(body=base64.b64encode(body).decode(),status=200,cookies=[])
    if path.endswith('/client/login'): reply['cookies']=['MUSIC_U=secret-ncm; Path=/']
    if path.endswith('/ptqrshow'): reply['cookies']=['qrsig=demo; Domain=ptlogin2.qq.com']
    if path.endswith('/authorize'): reply.update(status=302,location='https://y.qq.com/?code=test')
    return reply

with zipfile.ZipFile('dist/test-channel/ESE.apk') as apk, sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
    p=browser.new_page(viewport={'width':375,'height':812},is_mobile=True,has_touch=True,reduced_motion='reduce')
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.set_default_timeout(15000)
    policy = Path('mobile/src/MainActivity.java').read_text().split('String POLICY = "')[1].split('"')[0]
    p.expose_function("fixture",fixture)
    prompts = []
    def routes(r):
        url=r.request.url
        if url in (app,music):
            # Only the test harness uses a frame to stand in for the second WebView.
            csp = policy+'; frame-src https://music.ese.invalid' if url==app else "default-src 'none'; script-src 'unsafe-inline'; base-uri 'none'"
            r.fulfill(body=apk.read('assets/'+url.split('/')[-1]),content_type='text/html; charset=utf-8',
                      headers={'Content-Security-Policy':csp})
        elif url.startswith('https://model.invalid/'):
            prompts.append(json.dumps(r.request.post_data_json, ensure_ascii=False))
            message = {'content': '收到歌词' + str(len(prompts))}
            r.fulfill(json={'choices':[{'message':message}]}, headers={'Access-Control-Allow-Origin':'*'})
        elif url.endswith('test.mp3'):
            r.fulfill(path='src/song.mp3',content_type='audio/mpeg')
        else:r.abort()
    p.route('**/*',routes)
    p.goto(app,wait_until='domcontentloaded',timeout=60000)
    p.evaluate("""async url=>{
        const app=new MessageChannel(),service=new MessageChannel();
        const frame=document.createElement("iframe");
        frame.hidden=true;
        const loaded=new Promise(r=>frame.onload=r);
        frame.src=url; document.body.append(frame);await loaded;
        window.results=[];window.store='{}';
        service.port1.onmessage=async({data})=>{
          const m=JSON.parse(data);
          if(m.op==='result'){
            results.push(data);app.port1.postMessage('music:'+data);return;
          }
          if(m.op==='ready')return;
          const reply={id:m.id};
          if(m.op==='write')store=m.body;
          if(m.op==='read')reply.body=store;
          if(m.op==='http')Object.assign(reply,await fixture(m.url));
          service.port1.postMessage(JSON.stringify(reply));
        };
        app.port1.onmessage=({data})=>{
          const m=JSON.parse(data);
          if(m.action==='restore')app.port1.postMessage('credentials:{}');
          if(m.action==='music')service.port1.postMessage(JSON.stringify({command:m.value}));
        };
        frame.contentWindow.postMessage('music',new URL(url).origin,[service.port2]);
        window.postMessage('ese',location.origin,[app.port2]);
    }""",music)
    def tap(label):
        p.get_by_role('button',name=label,exact=True).last.tap()
    def online():
        tap('播放列表');tap('在线音乐')
    def check_lyrics(expected, excluded):
        tap('边听边聊')
        reply = '收到歌词' + str(len(prompts)+1)
        p.get_by_label('发消息',exact=True).fill('这句唱的是什么？')
        tap('发送')
        expect(p.get_by_text(reply,exact=True)).to_be_visible()
        assert expected in prompts[-1] and excluded not in prompts[-1]
        assert 'secret-' not in prompts[-1] and 'test.mp3' not in prompts[-1]
    try:
        tap('更多功能');tap('模型')
        if not p.get_by_role('button', name='添加站点', exact=True).count():
            tap('模型库')
        tap('添加站点')
        p.get_by_label('站点名称').fill('模拟')
        p.get_by_label('API 地址', exact=True).fill('https://model.invalid/v1')
        p.get_by_label('模型 ID', exact=True).fill('mock')
        tap('确认站点');tap('保存设置')
        tap('打开侧边栏');tap('设置');tap('AI 陪听设置')
        control=p.get_by_role('switch',name='歌词感知',exact=True)
        control.tap()
        expect(control).to_be_enabled()
        tap('关闭')
        tap("一起听歌");online()
        p.get_by_text('扫码登录',exact=True).wait_for()
        expect(p.get_by_text('每日推荐',exact=True)).to_be_in_viewport()
        p.screenshot(path='/tmp/ese-library.png')
        tap('扫码登录')
        expect(p.get_by_alt_text('登录二维码')).to_be_visible()
        expect(p.get_by_text("我的收藏",exact=True)).to_be_visible()
        p.screenshot(path='/tmp/ese-account.png')
        tap('每日推荐')
        tap('喜欢 风吹过')
        expect(p.get_by_role('button',name='取消喜欢 风吹过')).to_be_visible()
        tap('加入播放列表 风吹过')
        tap('QQ 音乐');tap('扫码登录')
        expect(p.get_by_text("小岛",exact=True)).to_be_visible()
        p.get_by_label("搜索歌名、歌手").fill("海")
        p.locator('.catalogSearch button').tap()
        expect(p.get_by_text("海边",exact=True)).to_be_visible()
        p.screenshot(path='/tmp/ese-songs.png')
        p.locator('.onlineSheet .queueTrack').first.tap()
        expect(p.locator(".listenPlayer")).to_have_attribute("data-playing","true")
        tap('查看歌词')
        expect(p.get_by_text("海边的歌词",exact=True)).to_be_visible()
        tap("返回唱片")
        check_lyrics('海边的歌词', '微风轻轻')
        tap('展开一起听');tap('上一曲')
        expect(p.locator(".listenName")).to_contain_text("风吹过")
        expect(p.locator(".listenPlayer")).to_have_attribute("data-playing","true")
        tap('查看歌词')
        expect(p.get_by_text("微风轻轻",exact=True)).to_be_visible()
        check_lyrics('微风轻轻', '海边的歌词')
        expect(p.locator(".listenMini")).to_contain_text("风吹过")
        tap('展开一起听');online()
        p.get_by_text("我的收藏",exact=True).tap()
        expect(p.get_by_text("风吹过",exact=True).last).to_be_visible()
        tap('返回曲库')
        p.once("dialog",lambda d:d.accept())
        tap('退出登录')
        expect(p.get_by_text('扫码登录',exact=True)).to_be_visible()
        assert p.evaluate("Object.keys(JSON.parse(store).sessions)") == ['qq']
        assert not p.evaluate("results.some(x=>x.includes('secret-'))")
        tap('QQ 音乐')
        expect(p.get_by_text('小岛',exact=True)).to_be_visible()
        tap('收起')
        tap('播放列表')
        expect(p.locator('.queueTrack strong')).to_have_text(['海风来信','海边'])
        tap('收起')
        tap('下一曲')
        expect(p.locator('.listenName')).to_contain_text('海边')
        expect(p.locator('.listenPlayer')).to_have_attribute('data-playing','true')
        assert not errors,errors
        print("Both packaged CoCo providers, lyric prompts and ESE player passed offline fixtures")
    except Exception:
        print(errors,p.locator('body').inner_text()[-450:])
        print(p.evaluate("results?.map(r=>{const x=JSON.parse(r);return x.error||x.serial})"))
        p.screenshot(path='/tmp/ese-test-error.png')
        raise
    finally: browser.close()
