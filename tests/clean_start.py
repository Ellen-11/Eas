"""Exercise clean startup, isolated preview, manual role editing and optional upgrades offline."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

url = "http://localhost:3117/ESE.html"
transaction = """async ([name, edit]) => {
 const db=await new Promise((resolve, reject)=>{
   const r=indexedDB.open(name);
   r.onsuccess=()=>resolve(r.result);
   r.onerror=()=>reject(r.error);
 });
 try {
   return await new Promise((resolve,reject)=>{
     const tx=db.transaction("keyval",edit?"readwrite":"readonly");
     const store=tx.objectStore("keyval"), q=store.get("tide-duet");
     let out;
     tx.oncomplete=()=>resolve(out);
     tx.onabort=()=>reject(tx.error);
     q.onsuccess=()=>{
       const d=q.result, p=d.people[0], b=d.mind;
       if(edit){
         p.name='自定义名';
         p.face='data:image/png;base64,AA';
         d.me.name='本人';
         d.persona='我的资料';
         p.anniversary='2024-01-02';
         p.messages.push({text:"保留我写的内容",t:Date.now(),me:true});
         p.notes.push({...p.notes[0],text:"自己的笔记",t:Date.now()});
         d.cards[0]={signature:'签名',location:'',gender:'',tags:'',cover:'',photos:[],liked:false};
         d.posts.push({id:-1,t:Date.now(),text:'动态内容',comments:[],like:false});
         d.endpoint='https://example.invalid/test';
         d.look.radius=8;
         store.put(d,'tide-duet');
       }
       out={name:p.name,bio:p.bio,face:p.face,me:d.me.name,meFace:d.me.face,persona:d.persona,
         notes:p.notes.map(x=>x.text),chat:p.messages.map(x=>x.text),posts:d.posts.map(x=>x.text),
         couple:d.couplePosts.length,diary:b.entries.length,history:b.versions.length,
         anniversary:p.anniversary,signature:d.cards[0]?.signature,endpoint:d.endpoint,radius:d.look.radius};
     }
   });
 } finally {db.close()}
}"""
with sync_playwright() as w:
    browser=w.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox"])
    errors=[]
    def start():
        global page
        page=browser.new_page(viewport={'width':390,'height':844},reduced_motion='reduce')
        page.set_default_timeout(9000)
        page.on("pageerror", lambda e:errors.append(str(e)))
        page.context.set_offline(True)
    def load(file):
        page.unroute(url)
        page.route(url,lambda r:r.fulfill(path=file,content_type="text/html; charset=utf-8"))
        page.goto(url)
    def button(text):
        return page.get_by_role('button',name=text,exact=True).first
    def stored(edit=False):
        page.wait_for_timeout(300)
        return page.evaluate(transaction,[namespace,edit])
    def clean(d):
        assert all(not d[k] for k in ['notes','chat','posts','couple','diary','history','me','meFace','face','persona','anniversary']), d
    start()
    for preview in (False,True):
        namespace='ese-swing-demo' if preview else 'keyval-store'
        file='dist/ESE-Preview.html' if preview else 'dist/ESE.html'
        load(file)
        expect(page.get_by_placeholder('发消息…')).to_be_visible()
        expect(page.locator('article .log')).to_be_empty()
        for label in ('打开侧边栏','搜索聊天记录','语音通话','更多功能','发送'):
            expect(button(label)).to_be_visible()
        for label in ('创建角色','导入角色'):
            expect(button(label)).to_have_count(0)
        button("打开侧边栏").click()
        expect(button("当前聊天")).to_have_count(0)
        expect(button("角色中心")).to_have_count(0)
        expect(button("更多")).to_have_count(0)
        button("设置").click()
        expect(button("更多")).to_be_visible()
        button("角色中心").click()
        button("角色人设").click()
        expect(page.get_by_label('昵称',exact=True)).to_be_visible()
        expect(button("导入角色")).to_have_count(0)
        expect(page.locator('input[aria-label="导入 JSON 角色卡"]')).to_have_count(0)
        name = '预览角色' if preview else '林屿'
        page.get_by_label('昵称',exact=True).fill(name)
        page.get_by_label('角色设定',exact=True).fill('角色设定内容')
        button("保存").click()
        expect(page.get_by_placeholder("发消息…")).to_be_visible()
        d=stored()
        clean(d)
        assert d["bio"]=='角色设定内容'
        page.reload()
        expect(page.locator('.chatIdentity strong')).to_have_text(name)
        page.get_by_placeholder('发消息…').fill('手动发送')
        button('发送').click()
        page.wait_for_timeout(1400)
        assert stored()['chat']==['手动发送']
        assert stored()['history']==0
    page.close()
    for key,namespace,file in [('OLD_PREVIEW','ese-swing-demo','dist/ESE-Preview.html'),('OLD_RELEASE','keyval-store','dist/ESE.html')]:
        if not os.getenv(key): continue
        for edited in (False,True):
            start()
            load(os.environ[key])
            expect(page.get_by_placeholder('发消息…')).to_be_visible()
            button("设置对方昵称，林屿，把夏天拍下来，等冬天再看。").click()
            button('保存').click()
            stored(edited)
            load(file)
            if edited:
                expect(page.locator('.chatIdentity strong')).to_have_text('自定义名')
                d=stored()
                assert d["chat"]==["保留我写的内容"] and d["notes"]==["自己的笔记"] and d["posts"]==["动态内容"],d
                assert d["me"]=='本人' and d["persona"]=='我的资料' and d["signature"]=='签名' and d["face"].startswith('data:')
                assert d["anniversary"]=='2024-01-02' and d['radius']==8 and d['endpoint']=='https://example.invalid/test'
            else:
                expect(page.get_by_placeholder('发消息…')).to_be_visible()
                expect(page.locator('article .log')).to_be_empty()
                d=stored()
                clean(d)
                assert not d["name"] and not d["bio"]
            page.reload()
            expect(page.locator('.top')).to_be_visible()
            assert stored()==d
            page.close()
        print(key, "upgrade passed")
    assert not errors,errors
    browser.close()
    print("Clean startup, manual role editing, reload and namespace isolation passed")
