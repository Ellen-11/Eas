"""Exercise real canvas hit testing, position persistence and passive interactions."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as w:
    b = w.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p = b.new_page(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True)
    errors=[]
    p.on('pageerror', lambda e: errors.append(str(e)))
    url='http://localhost:3117/controls.html'
    p.route(url,lambda r:r.fulfill(path=Path('dist/ESE.html'),content_type='text/html; charset=UTF-8'))
    p.context.set_offline(True)
    p.goto(url,timeout=30000)
    def tap(label):
        p.get_by_role("button",name=label,exact=True).tap()
    art=p.locator('.cabinArt')
    def enter():
        tap("打开侧边栏")
        tap("我们的小屋")
        expect(art).to_be_visible()
    def player_x():
        return art.evaluate('''c=>{
          const pixels=c.getContext("2d").getImageData(0,50,c.width,78).data;
          const xs=[];
          for(let i=0;i<pixels.length;i+=4)
            if(pixels[i]===66 && pixels[i+1]===190 && pixels[i+2]===252)xs.push((i/4)%c.width);
          return (Math.min(...xs)+Math.max(...xs)+1)/2;
        }''')
    enter()
    p.wait_for_timeout(3200)
    assert abs(player_x()-177)<3
    count=p.locator('.log .msg').count()
    tap("和黑红史莱姆互动")
    expect(p.locator('.cabinTouch')).to_be_visible()
    tap("抱抱")
    expect(p.locator('.cabinStatus')).to_contain_text('抱抱')
    p.wait_for_timeout(950)
    p.screenshot(path='/tmp/ese-hug.png')
    assert abs(player_x()-177)<3
    art.tap(position={'x':54,'y':64})
    p.wait_for_timeout(3800)
    assert abs(player_x()-39)<3,player_x()
    tap('打开互动选项')
    tap('贴贴')
    p.wait_for_timeout(3100)
    assert abs(player_x()-39)<3
    assert p.locator('.log .msg').count()==count
    p.screenshot(path='/tmp/ese-touch.png')
    tap('返回聊天')
    p.reload()
    enter()
    p.wait_for_timeout(3500)
    assert abs(player_x()-39)<3
    art.tap(position={'x':350,'y':65})
    p.wait_for_timeout(780)
    tap('返回聊天')
    enter()
    p.wait_for_timeout(3500)
    stopped=player_x()
    assert 42<stopped<187,stopped
    p.wait_for_timeout(1800)
    assert abs(player_x()-stopped)<3
    assert not errors,errors
    print('Mobile taps, no auto-movement, interactions, reload and interrupted movement passed')
    b.close()
