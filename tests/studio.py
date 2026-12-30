from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import json
with sync_playwright() as w:
 b=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':375,'height':812},has_touch=True,is_mobile=True)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.set_default_timeout(10000)
 p.goto('http://127.0.0.1:3100/ESE.html')
 a=lambda s:p.get_by_role('button',name=s,exact=True).first.click()
 def studio():
  a('打开侧边栏')
  a('更多');a('美化中心')
 expect(p.locator('nav,aside')).to_have_count(0)
 studio()
 a('紫藤来信')
 a('排版')
 p.get_by_label('连续消息共用头像').uncheck()
 a('界面')
 p.get_by_label('蕾丝花边').uncheck()
 a('素材')
 p.locator('.studioBody select').select_option('sticker')
 p.locator('.studioBody input[type=file]').set_input_files(Path(__file__).parents[1]/'public'/'small.png')
 expect(p.locator('.library img')).to_have_count(1)
 a('CSS')
 p.locator('.studioBody textarea').fill('.mine .bubble { color: #ff0055; }')
 expect(p.locator('.sample .mine .bubble')).to_have_css('color','rgb(255, 0, 85)')
 a('衣柜')
 p.get_by_placeholder('给搭配起个名字').fill('星星')
 a('保存')
 with p.expect_download() as download:a('导出当前')
 path=download.value.path()
 look=json.loads(path.read_text())
 assert look['trim']==False and look['sticker'].startswith('data:') and 'messages' not in look
 a('还原默认主题「秋千虚空」')
 p.locator('.studioBody input[type=file]').set_input_files({'name':'look.json','mimeType':'application/json','buffer':path.read_bytes()})
 expect(p.get_by_role('status')).to_contain_text('紫藤')
 a('关闭')
 p.reload()
 expect(p.locator('.mine .bubble')).to_have_css('color','rgb(255, 0, 85)')
 expect(p.locator('.follow')).to_have_count(0)
 entry = p.locator('.entry').bounding_box()
 a('更多功能')
 tools = p.locator('.extraTools')
 rows = tools.locator(':scope > *')
 expect(rows).to_have_text(['拍照','语音输入','他的视角','一起听歌','情侣空间','QQ 空间','共同回忆'])
 # Measure the final layout after the menu and its staggered rows settle.
 tools.evaluate("el => Promise.all(el.getAnimations({subtree:true}).map(a => a.finished))")
 box = tools.bounding_box()
 assert box['width'] <= 125 and box['height'] <= 285
 assert box['y'] + box['height'] <= entry['y']
 assert p.locator('.entry').bounding_box() == entry
 rects = [row.bounding_box() for row in rows.all()]
 for previous, current in zip(rects, rects[1:]):
  assert previous['x'] == current['x']
  assert abs(previous['y'] + previous['height'] - current['y']) <= 1
 p.locator('.log').tap(position={'x':5,'y':12})
 expect(tools).to_be_hidden()
 a('搜索聊天记录')
 p.get_by_placeholder('搜索聊天记录').fill('今天的海')
 expect(p.locator('.record')).to_have_count(1)
 p.locator('.record').click()
 p.evaluate("""async()=>{const d=await new Promise(r=>{let a=indexedDB.open('keyval-store');a.onsuccess=()=>r(a.result)})
 await new Promise(r=>{let t=d.transaction('keyval','readwrite'),s=t.objectStore('keyval'),q=s.get('tide-duet')
 q.onsuccess=()=>{let v=q.result;let second=structuredClone(v.people[0]);second.name='迁移测试';second.messages=[{me:true,text:'历史记录',t:Date.now()}];v.people.push(second);delete v.look;s.put(v,'tide-v1');s.delete('tide-duet')};t.oncomplete=r})}""")
 p.reload()
 a('打开侧边栏')
 a('角色中心')
 expect(p.locator('.profileEntry')).to_contain_text('迁移测试')
 a('关闭')
 expect(p.locator('.bubble')).to_have_text('历史记录')
 assert not errors,errors
 print('Studio and migration passed')
