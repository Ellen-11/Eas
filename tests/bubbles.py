"""Check every chat-bonbon option in the standalone mobile app."""
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as w:
    b=w.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox"])
    p=b.new_page(viewport={"width":320,"height":690},has_touch=True,is_mobile=True)
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.set_default_timeout(8000)
    p.goto("http://127.0.0.1:3100/ESE.html")
    def click(name):
        p.get_by_role('button',name=name,exact=True).first.click()
    def gallery():
        click('打开侧边栏')
        click('更多')
        click('美化中心')
        click('气泡')
    gallery()
    click('兔兔糖纸')
    click('关闭')
    # Seed short and multiline messages on each side.
    p.evaluate("""async () => {
      const db=await new Promise(r=>{const a=indexedDB.open('keyval-store');a.onsuccess=()=>r(a.result)});
      await new Promise(r=>{
        const t=db.transaction('keyval','readwrite'),s=t.objectStore('keyval'),q=s.get('tide-duet');
        q.onsuccess=()=>{const v=q.result;
          v.people[0].messages=[false,true].flatMap(me=>['嗯','晚安，今天也辛苦啦！\\n'+'abcXYZ'.repeat(11)].map(text=>({me,text,t:Date.now()})));
          s.put(v,'tide-duet')
        };t.oncomplete=r
      })
    }""")
    p.reload()
    gallery()
    opacity = p.get_by_role('slider',name='气泡不透明度')
    opacity.fill('27')
    click('他的气泡')
    opacity.fill('78')
    click('我的气泡')
    # Sidebar pages hide the chat. Keep it laid out behind the gallery
    # for geometry checks on all four chat messages at the actual phone width.
    layout = p.add_style_tag(content="main > article[inert] { display:flex !important; position:absolute; visibility:hidden }")
    result=p.evaluate("""async () => {
       const frame=()=>new Promise(requestAnimationFrame);
       const all=s=>Array.from(document.querySelectorAll(s));
       const failures=[],ids=[];
       for(const tab of all('.bonTabs button')){
         tab.click(); await frame();
         for(const b of all('.bonItem')){
           b.click();await frame();
           document.querySelector('.bonGallery .bonReset').click();await frame();
           const id=b.dataset.id;
           ids.push(id);
           const bubbles=all('.log .bonWrap');
           if(bubbles.length!==4||all('.sample .bonWrap').length!==2)failures.push([id,'count']);
           for(const row of bubbles){
             const el=row.firstElementChild;
             const box=el.shadowRoot?.querySelector('.bubble')||el;
             const art=el.shadowRoot?.querySelector('.bubble > svg.cat, .bubble > svg.ice, .body > .bubble') || el.querySelector('.milkArt');
             const alpha=getComputedStyle(art||el,art?null:'::before').opacity;
             const words=el.shadowRoot?.querySelector('.words')||el;
             if(alpha!==(row.closest('.mine')?'0.27':'0.78') || getComputedStyle(words).opacity!=='1')
               failures.push([id,'opacity',alpha]);
             const r=box.getBoundingClientRect();
             // Measure text itself. The CSS ears and paws intentionally extend beyond the box.
             const range=document.createRange();
             range.selectNodeContents(el.firstChild);
             const overflow=Array.from(range.getClientRects()).some(t=>t.left<r.left-1 || t.right>r.right+1);
             if(row.dataset.skin!==id||r.left<0||r.right>320||r.width<40||r.height<20||overflow||
               (row.textContent==='嗯'?r.height>65:r.height<80)){
                 failures.push([id,r.left,r.right,r.width,r.height,box.scrollWidth,box.clientWidth])
             }
           }
         }
       }
       return {failures,ids}
    }""")
    layout.evaluate('node => node.remove()')
    print(len(result['ids']),"options tested",result['failures'][:8],flush=True)
    assert len(set(result["ids"]))==50
    assert {'dew','mist'} <= set(result['ids'])
    assert not result["failures"],result["failures"][:15]
    click('我的气泡')
    click('成品')
    click('兔兔糖纸')
    click('他的气泡')
    click('动态')
    click('绒帽小猫')
    cat=p.locator('.sample tide-animal').first
    pose=lambda:cat.evaluate("e=>e.shadowRoot.querySelector('.head').getAttribute('transform')")
    before=pose()
    p.wait_for_timeout(230)
    assert before!=pose()
    p.get_by_label('播放动画').uncheck()
    before=pose()
    p.wait_for_timeout(240)
    assert before==pose()
    click('关闭')
    p.reload()
    expect(p.locator('.log .mine .bonWrap[data-skin="bunny"]')).to_have_count(2)
    expect(p.locator('.log tide-animal[paused]')).to_have_count(2)
    p.locator('.log .bonWrap').first.click()
    expect(p.get_by_text('这条消息',exact=True)).to_be_visible()
    click('关闭')
    gallery()
    click('切回原气泡')
    expect(p.locator('.sample .msg > .bubble')).to_have_count(1)
    expect(p.locator('.sample tide-animal[paused]')).to_have_count(1)
    click('他的气泡')
    click('切回原气泡')
    expect(p.locator('.sample .msg > .bubble')).to_have_count(2)
    assert not errors,errors
    print("Split selection, animation, persistence, message menu and reset OK")
    click('头像')
    for title, frame in [('天使乐章','angel'), ('像素猫咪','neko')]:
        click(title)
        avatar = p.locator('main.'+frame+' .sample .avatarButton').first
        expect(avatar).to_be_visible()
        assert avatar.evaluate("el=>getComputedStyle(el,'::after').backgroundImage.includes('data:image/svg')")
    click('关闭')
    p.reload()
    expect(p.locator('main.neko')).to_be_visible()
    print("Avatar presets and persistence OK")
