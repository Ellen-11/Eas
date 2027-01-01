import json
from playwright.sync_api import sync_playwright,expect
with sync_playwright() as w:
 b=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':360,'height':740},is_mobile=True,has_touch=True)
 p.set_default_timeout(6000)
 errors=[]; req=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 def handle(route):
  req.append((route.request.url,route.request.post_data_json,route.request.headers.get("authorization")))
  route.fulfill(json={'choices':[{'message':{'content':'收到第'+str(len(req))+'轮'}}]},headers={'Access-Control-Allow-Origin':'*'})
 p.route('https://mock.test/**',handle)
 p.goto('http://127.0.0.1:3100/ESE.html')
 a=lambda s:p.get_by_role("button",name=s,exact=True).last.click()
 def send(s):
  p.get_by_placeholder('发消息…').fill(s);a('发送')
 def mind():
  a('打开侧边栏')
  a('角色中心');a('人格与记忆')
 def settings(gateway):
  a('打开侧边栏')
  a('更多');p.locator('.menu',has_text='API 与模型设置').click()
  if gateway:
   a('参数');p.get_by_text('兼容旧版',exact=True).click();a('旧版网关连接')
  else:
   a('添加站点');p.get_by_label('站点名称').fill('主站')
  p.get_by_placeholder("https://api.example.com/v1").fill('https://mock.test' if gateway else 'https://mock.test/v1')
  p.locator('[type=password]').fill('fake')
  if gateway:p.get_by_text("deepseek-chat",exact=True).first.click()
  else:p.get_by_label("模型 ID",exact=True).fill("deepseek-chat");a("确认站点")
  a('保存设置')
 def check_reply(i):
  expect(p.locator('.bubble',has_text='收到第'+str(i)+'轮')).to_be_visible()
 send('我喜欢脆柿');send('明天去面试');send('我希望明年去海边')
 mind();p.get_by_label('基础人格').fill('住在海边的画家');a('保存人格')
 a('成长与历史');a('整理本期画像')
 expect(p.locator('.mindBody')).to_contain_text('历史版本 · 1 / 20')
 a('记忆');p.locator('details.source summary').first.click()
 expect(p.locator('details.source p').first).to_contain_text('脆柿')
 p.locator('.mindCard',has_text='脆柿').get_by_text("遗忘",exact=True).click()
 a('归档');expect(p.locator('.mindBody')).to_contain_text('已遗忘')
 a('记忆库');a('＋ 添加记忆');p.get_by_label('内容',exact=True).fill('喜欢猫咪')
 p.get_by_label('记忆层级').select_option('core');a('保存记忆')
 a('牵挂');a('未完话题');a('记录结果');p.get_by_label('实际结果').fill("面试很顺利");a('已解决')
 a('期盼');expect(p.locator('.mindBody')).to_contain_text('明年去海边')
 a('手账');a('写一篇');a('秘密日记');a('打开或整理秘密日记');p.get_by_label('手账正文').fill('私人日记禁止发送');a('保存这篇')
 p.reload();mind();expect(p.get_by_label('基础人格')).to_have_value('住在海边的画家')
 a('记忆');a('核心');expect(p.locator('.mindBody')).to_contain_text('喜欢猫咪')
 assert p.locator('.mindBody').evaluate('(el)=>el.scrollWidth<=el.clientWidth')
 a('关闭');settings(False);send("你还记得吗");check_reply(1)
 body=json.dumps(req[-1][1],ensure_ascii=False)
 assert '脆柿' not in body and '私人日记禁止发送' not in body and '喜欢猫咪' in body and '住在海边的画家' in body
 mind();a("手账");a("写一篇");a("梦境");a("打开或整理梦境");a("让他重新写一篇")
 expect(p.get_by_label('手账正文')).to_have_value("收到第2轮")
 a("保存这篇");a('关闭')
 settings(True);send('跨平台第一句');send('接着第二句');check_reply(3)
 assert len(req[-1][1]['messages'])==1 and req[-1][1]['messages'][0]['role']=='user'
 assert req[-1][1]['messages'][0]['content'].startswith('跨平台第一句\n接着第二句\n\n[当前时间：')
 assert req[-1][0]=='https://mock.test/v1/chat/completions' and req[-1][2]=='Bearer fake'
 p.reload();a("打开侧边栏");a("更多");p.locator('.menu',has_text='API 与模型设置').click()
 expect(p.locator('.modBody')).to_contain_text("当前仍使用旧版网关")
 a("参数");p.get_by_text('兼容旧版',exact=True).click();a("旧版网关连接")
 assert p.locator('[type=password]').input_value()==''
 assert not errors,errors
 print("Mobile persistence, memory archive, thread outcome, diary isolation, model writing and gateway body passed")
