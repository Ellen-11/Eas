"""Check the bundled, offline listening UI with Chromium and the included track."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as w:
    browser = w.chromium.launch(executable_path="/usr/bin/chromium",args=['--no-sandbox'])
    p = browser.new_page(viewport={"width":375,"height":812},is_mobile=True,has_touch=True,locale="zh-CN")
    errors = []
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.set_default_timeout(7000)
    p.set_default_navigation_timeout(30000)
    url = "http://localhost:3117/listen.html"
    p.route(url,lambda r:r.fulfill(path=Path("dist/ESE.html"),content_type='text/html; charset=UTF-8'))
    p.goto(url)
    def tap(name):
        p.get_by_role('button',name=name,exact=True).last.tap()
    def total_seconds():
        value=0
        for part in p.locator(".duetTime time").inner_text().split(":"):
            value=60*value+int(part)
        return value
    def double_tap():
        box=p.locator('.turntable').bounding_box()
        for _ in range(2):
            p.touchscreen.tap(box['x']+box['width']/2,box['y']+box['height']/2)
    def playing(status):
        expect(p.locator(".listenPlayer")).to_have_attribute("data-playing",str(status).lower())
        expect(p.locator(".turntable svg, .discChange, .soundBridge")).to_have_count(0)
        link=p.locator(".heartLink")
        expect(link).to_be_visible()
        expect(link.locator(".pulseHeart")).to_have_css("opacity", "0.3")
        animations=link.evaluate("el=>el.getAnimations({subtree:true}).map(a=>a.animationName).sort()")
        motion=p.evaluate("matchMedia('(prefers-reduced-motion: no-preference)').matches")
        assert animations==(["pulseBreathe","pulseSweep","traceHeart"] if motion and status else []),animations
        expect(p.locator(".duetTime")).to_contain_text("累计")
        assert p.locator(".duet").evaluate("el=>getComputedStyle(el,'::after').content") == "none"
    def upload(label, name, data, mimetype):
        p.get_by_label(label,exact=True).set_input_files({"name": name, "mimeType": mimetype, "buffer":data})
    p.locator('.song').tap()
    playing(True)
    # Compare only the outer waves. Asymmetric hearts can hide a mirrored
    # ECG if the test only checks the total length of each stroke.
    def check_shape(name):
        link = p.locator(".heartLink")
        expect(link).to_have_attribute("data-heart", name)
        paths = link.locator(".pulseLight path").evaluate_all("""paths=>paths.map(path=>{
          const length=path.getTotalLength()
          const point=d=>path.getPointAtLength(d).matrixTransform(path.getCTM())
          const wave=Array.from({length:80},(_,d)=>path.getPointAtLength(d)).filter(p=>Math.abs(p.x-77)>22).map(p=>p.y)
          return [point(0).x,point(length).x,point(length).y,path.pathLength.baseVal,wave]
        })""")
        left,right=paths
        assert left[0]<left[1]<right[0]
        # The light continues from the end of each wave along its own half of the heart.
        assert left[1] < right[1] < right[0]
        assert link.evaluate("""svg=>{
          const arms=svg.querySelectorAll(".heartGlow path")
          const waves=svg.querySelectorAll(".pulseLight path")
          const base=svg.querySelectorAll(".pulseHeart path")
          return arms.length===base.length &&
            [...arms].every((arm,i)=>arm.getAttribute("d")===base[i].getAttribute("d")) &&
            [...waves].every((path,i)=>{
              const end=path.getPointAtLength(path.getTotalLength())
              const start=arms[i].getPointAtLength(0)
              return Math.hypot(end.x-start.x,end.y-start.y)<.01
            })
        }""")
        assert left[3]==right[3]==50
        assert sum(abs(a-b)>3 for a,b in zip(left[4],right[4])) >= 10, name
    check_shape("偏心")
    def check_overlap():
        # Seek both animations on one timeline, including a full cycle boundary.
        samples=p.locator(".heartLink").evaluate("""svg=>{
          const glow=svg.querySelector(".heartGlow"), light=svg.querySelector(".pulseLight")
          const animations=[glow,light].map(el=>el.getAnimations()[0])
          const times=animations.map(a=>a.currentTime)
          const duration=animations[1].effect.getTiming().duration
          const samples=[0,.64,.8,.99,1,1.08,1.32,1.55,1.64,1.8,2].map(f=>{
            animations.forEach(a=>a.currentTime=duration*f)
            return [glow,light].flatMap(el=>{
              const css=getComputedStyle(el)
              return [Number(css.opacity),parseFloat(css.strokeDashoffset)]
            })
          })
          animations.forEach((a,i)=>a.currentTime=times[i])
          return samples
        }""")
        start,arrival,drawing,full,peak,early,mid,late,next_tip,redraw,repeat=samples
        assert start[0]==0 and arrival[2]>0 and abs(arrival[3]+39)<.05
        assert 0<drawing[1]<50 and full[1]==peak[1]==0 and .55<peak[0]<.8
        assert peak[0]>early[0]>mid[0]>late[0]>next_tip[0]
        assert min(early[2],mid[2],late[2],next_tip[2])>.4
        assert early[3]>mid[3]>late[3]>next_tip[3]
        assert abs(next_tip[3]+39)<.05 and next_tip[0]<.01
        assert abs(redraw[1]-drawing[1])<.01 and abs(repeat[0]-peak[0])<.01
    tap("心动连线")
    choices = p.locator(".heartStyles button")
    expect(choices).to_have_count(6)
    for i,name in enumerate(["偏心","云朵","绕指","落款","心叠心","丝带"]):
        choices.nth(i).tap()
        check_shape(name)
        check_overlap()
        expect(choices.nth(i)).to_have_attribute("aria-pressed","true")
        expect(p.locator(".listenPlayer")).to_have_attribute("data-playing","true")
    tap("取消")
    check_shape("偏心")
    tap("听歌选项")
    tap("心动连线")
    choices.nth(2).tap()
    tap("完成")
    check_shape("绕指")
    expect(p.locator('.duetTime time')).not_to_have_text("00:00")
    tap("播放或暂停")
    playing(False)
    elapsed = p.locator('.duetTime time').inner_text()
    initial_total=total_seconds()
    p.get_by_label("播放进度").fill("28")
    expect(p.locator('.listenProgress small')).to_have_text("00:28")
    p.wait_for_timeout(1150)
    expect(p.locator('.duetTime time')).to_have_text(elapsed)
    heart = p.locator(".listenInfo .listenHeart")
    expect(heart).to_have_attribute("aria-hidden", "true")
    expect(heart.locator('svg[fill="none"]')).to_be_visible()
    expect(heart.locator("svg")).to_have_css("stroke", "rgb(255, 250, 247)")
    expect(p.locator(".listenInfo button")).to_have_count(2)
    heart.tap()
    expect(p.locator(".toast")).to_have_count(0)
    expect(p.locator(".listenPlayer")).to_be_visible()
    tap("顺序播放")
    tap("列表循环")
    tap("单曲循环")
    tap("随机播放")
    tap("播放或暂停")
    playing(True)
    tap("关闭")
    tap("暂停音乐")
    tap("继续播放")
    tap("展开一起听")
    playing(True)
    assert int(p.locator(".listenProgress small").inner_text()[-2:]) >= 28
    tap("播放列表")
    upload("选择歌曲","ESE - 试听测试.mp3",Path('src/song.mp3').read_bytes(),"audio/mpeg")
    expect(p.locator(".listenName strong")).to_have_text("试听测试")
    playing(True)
    tap("上一曲")
    expect(p.locator(".listenName strong")).to_have_text("海风来信")
    tap("下一曲")
    expect(p.locator(".listenName strong")).to_have_text("试听测试")
    tap("听歌选项")
    with p.expect_file_chooser() as chooser:
        tap("自定义唱片图片")
    chooser.value.set_files("src/cat.webp")
    expect(p.locator(".cropCanvas")).to_be_visible()
    tap("铺满唱片")
    p.get_by_label("图片缩放").fill("1.3")
    tap("完成")
    expect(p.locator('.labelArt img')).to_be_visible()
    expect(p.locator('.wax')).to_have_attribute("data-full","true")
    custom=p.locator('.labelArt img').get_attribute('src')
    tap("上一曲")
    expect(p.locator('.labelArt span.listenCover')).to_be_visible()
    with p.expect_file_chooser() as chooser:
        double_tap()
    chooser.value.set_files("src/sea.webp")
    tap("保留黑胶")
    tap("完成")
    first=p.locator('.labelArt img').get_attribute('src')
    assert first != custom
    expect(p.locator('.wax')).to_have_attribute("data-full","false")
    tap("下一曲")
    expect(p.locator('.labelArt img')).to_have_attribute("src",custom)
    dim = p.locator(".labelArt").bounding_box()
    assert abs(dim['width']-dim['height']) < 1
    expect(p.locator(".lyricView")).to_have_count(0)
    tap("查看歌词")
    expect(p.locator(".lyricView")).to_be_visible()
    upload("选择歌词","test.lrc","[00:00.00]第一行\n[00:18.20]第二行\n[00:36.00]第三行".encode(),"text/plain")
    expect(p.locator('.lyricView [aria-current="true"]')).to_have_text("第一行")
    p.get_by_role("button", name="第二行").tap()
    expect(p.locator('.lyricView [aria-current="true"]')).to_have_text("第二行")
    tap("返回唱片")
    before_end=total_seconds()
    assert before_end>=initial_total
    tap("边听边聊")
    expect(p.locator('.listenMini')).to_contain_text("试听测试")
    expect(p.locator('.listenMini img')).to_have_attribute("src",custom)
    tap("结束一起听")
    expect(p.locator('.listenMini')).to_have_count(0)
    p.set_viewport_size({'width':320,'height':568})
    p.emulate_media(reduced_motion="reduce")
    tap("更多功能")
    tap("一起听歌")
    playing(False)
    assert total_seconds()>=before_end
    tap("播放或暂停")
    playing(True)
    assert p.locator(".labelArt").evaluate("el=>el.getAnimations().length") == 0
    for width, height in [(320,568),(375,667),(390,844),(430,932),(844,390),(1280,850)]:
        p.set_viewport_size(dict(width=width,height=height))
        p.wait_for_timeout(160)
        for css in ['.listenControls','.duetFaces','.wax','.listenProgress','.listenInfo']:
            box = p.locator(css).bounding_box()
            assert min(box['x'],box['y'])>=0 and box["x"]+box["width"]<=width+1 and box["y"]+box["height"]<=height+1, (width,height,css,box)
        faces = p.locator('.duetFaces .face')
        expect(faces).to_have_count(2)
        for face in faces.all():
            box = face.bounding_box()
            assert box['width'] >= (42 if height <= 510 else 46)
            assert box['y'] + box['height'] < p.locator('.wax').bounding_box()['y']
        caption = p.locator('.duetTime').bounding_box()
        disc = p.locator('.wax').bounding_box()
        deck = p.locator('.deck').bounding_box()
        trace=p.locator(".heartLink").bounding_box()
        assert trace['width'] >= 90 and trace['height'] <= faces.first.bounding_box()['height']
        left, right = (face.bounding_box() for face in faces.all())
        assert left['x']+left['width']<=trace['x'] and trace['x']+trace['width']<=right['x']
        assert abs(disc['width']-min(deck['width']*.74,deck['height']*.77)) < 1
        assert caption['y'] + caption['height'] < disc['y']
        for axis, side in [('x','width'),('y','height')]:
            assert abs(disc[axis]+disc[side]/2-deck[axis]-deck[side]/2)<1
    tap("播放或暂停")
    playing(False)
    final_total=total_seconds()
    assert final_total>before_end
    tap("听歌选项")
    tap("结束一起听")
    expect(p.locator('.listenPlayer')).to_have_count(0)
    expect(p.locator('.listenMini')).to_have_count(0)
    p.reload()
    tap("更多功能")
    tap("一起听歌")
    check_shape("绕指")
    assert total_seconds()==final_total
    expect(p.locator(".listenName strong")).to_have_text("试听测试")
    expect(p.locator(".labelArt img")).to_have_attribute("src",custom)
    playing(False)
    tap("播放或暂停")
    playing(True)
    tap("查看歌词")
    expect(p.get_by_role("button", name="第二行")).to_be_visible()
    tap("返回唱片")
    tap("上一曲")
    expect(p.locator('.labelArt img')).to_have_attribute("src",first)
    tap("播放列表")
    upload("选择歌曲","ESE - 试听测试.mp3",Path('src/song.mp3').read_bytes(),"audio/mpeg")
    expect(p.locator('.labelArt img')).to_have_attribute("src",custom)
    tap("播放列表")
    expect(p.locator(".queueTrack")).to_have_count(2)
    tap("收起")
    with p.expect_file_chooser() as chooser:
        p.locator(".turntable").dblclick()
    chooser.value.set_files("src/sea.webp")
    tap("保留黑胶")
    tap("取消")
    expect(p.locator('.wax')).to_have_attribute("data-full","true")
    tap("听歌选项")
    tap("恢复默认唱片")
    expect(p.locator('.labelArt span.listenCover')).to_be_visible()
    assert not errors, errors
    print("Passed listening session, playback & seek, queue, decorative heart, cover, lyrics, mini controls, reduced motion and 6 sizes.")
