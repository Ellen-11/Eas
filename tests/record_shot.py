from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import os
out=Path(os.getenv("SHOT_OUTPUT","/tmp"))
with sync_playwright() as w:
 b=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,locale='zh-CN')
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:print(m.text[:130]) if m.type=='error' else None)
 p.set_default_timeout(12000)
 p.goto('http://127.0.0.1:3100/ESE.html')
 def a(label):
  p.get_by_role('button',name=label,exact=True).last.click()
 def capture(label):
  p.wait_for_timeout(350)
  p.screenshot(path=out/('view-'+label+'.png'))
  a('生成长截图')
  expect(p.locator('.shotResult')).to_be_visible(timeout=18000)
  p.wait_for_function("document.querySelector('.shotResult').naturalWidth>0")
  with p.expect_download() as download:
   p.get_by_text('保存图片',exact=True).click()
  file=out/('ESE-'+label+'.png')
  download.value.save_as(file)
  assert file.read_bytes().startswith(b'\x89PNG') and file.stat().st_size>10000
  print(label,file.stat().st_size,flush=True)
 a("更多功能");a("他的视角")
 expect(p.locator('.shotCanvas .who strong')).to_have_text('小满')
 expect(p.locator('.shotCanvas .msg.mine .bubble').first).to_have_text('刚刚骑车路过海边')
 expect(p.locator('.shotCanvas .msg:not(.mine) .bubble').first).to_contain_text('好漂亮')
 expect(p.locator('.shotCanvas .msg')).to_have_count(7)
 capture('HisChat')
 a("返回预览");a("选择记录");a('清空')
 p.locator('.shotSelect label').last.click()
 a("预览所选记录");expect(p.locator('.shotCanvas .msg')).to_have_count(1)
 a("通话记录");expect(p.locator('.shotEmpty')).to_contain_text('还没有通话记录')
 a("关闭");p.locator('.log .msg.mine .bubble').first.click();a("从这里截取他的视角")
 expect(p.locator('.shotCanvas .msg')).to_have_count(4)
 a("关闭");a('打开侧边栏');a('语音通话')
 p.wait_for_timeout(2500);a('挂断');p.wait_for_timeout(300);p.reload()
 a('更多功能');a('他的视角');a('通话记录')
 expect(p.locator('.callRow')).to_have_count(1)
 expect(p.locator('.callRow strong')).to_have_text("来电")
 assert p.locator('.callRow time').inner_text() in ['00:02','00:03','00:04']
 capture('HisCalls')
 a("关闭")
 expect(p.locator('.log .msg.mine .bubble').first).to_contain_text('好漂亮')
 assert not errors, errors
 print("Chat and call screenshots, selection, download, perspective and persistence passed")
