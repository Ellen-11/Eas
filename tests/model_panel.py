"""Mobile standalone routing test. The only APIs in this test are browser mocks."""
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import os,json
out=Path(os.getenv("TIDE_SHOTS","/tmp"))
with sync_playwright() as w:
 b=w.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox"])
 p=b.new_page(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,locale="zh-CN")
 errors=[];requests=[]
 p.on("pageerror",lambda e:errors.append(str(e)))
 p.set_default_timeout(11000)
 def mock(route):
  req=route.request
  h={"Access-Control-Allow-Origin":"*"}
  if req.method=="GET":
   route.fulfill(json={"data":[{"id":m} for m in ["deepseek-chat","qwen-plus","gpt-4o-mini"]]},headers=h);return
  content=req.post_data_json
  item=content["model"]
  requests.append((item,req.headers.get("authorization"),content,req.headers))
  if content["messages"][0]["content"]=="请只回复 OK":text="OK"
  elif item=="deepseek-chat":
   route.fulfill(status=429,body="rate limit",headers=h);return
  elif item=="gpt-4o-mini":text="日记专用模型写下的梦"
  else:text='{"lines":["备用接住了这句话"]}'
  route.fulfill(json={"choices":[{"message":{"content":text}}]},headers=h)
 p.route("https://*.example/**",mock)
 p.goto("http://127.0.0.1:3100/ESE.html")
 a=lambda s:p.get_by_role("button",name=s,exact=True).last.click()
 def menu():
  a("打开侧边栏")
  a("更多");p.locator(".menu",has_text="API 与模型设置").click()
 def shot(name):
  p.wait_for_timeout(300)
  assert p.locator(".modBody").evaluate("(el)=>el.scrollWidth<=el.clientWidth+1")
  p.screenshot(path=out/("ESE-Models-"+name+".png"))
 def add(name,domain,secret):
  a("添加站点")
  p.get_by_label("站点名称").fill(name)
  p.get_by_label("API 地址",exact=True).fill("https://"+domain+".example/v1")
  p.get_by_label("密钥 1").fill(secret)
 menu();shot("Start");add("晚风主站","a","KEY_ONE")
 a("添加 Key");p.get_by_label("密钥 2",exact=True).fill("KEY_TWO")
 p.get_by_text("上下文窗口与自定义请求头",exact=True).click()
 p.locator(".modCard textarea").fill('{"X-ESE":"HEADER_VALUE"}')
 a("拉取模型")
 a("deepseek-chat");a("测试连接");expect(p.locator(".modBottom")).to_contain_text("连接成功")
 a("确认站点")
 add("海盐备用站","b","KEY_BACKUP")
 p.get_by_label("模型 ID",exact=True).fill("qwen-plus, gpt-4o-mini");a("确认站点")
 a("轮询链");a("加入链");a("加入链")
 p.get_by_label("每日上限").first.fill("8")
 a("上移");p.get_by_role("button",name="下移",exact=True).nth(1).click()
 a("功能分配")
 chat=p.get_by_role("group",name="日常聊天",exact=True)
 chat.get_by_role("button",name="gpt-4o-mini · 海盐备用站",exact=True).click()
 p.locator(".assignmentPicker").get_by_role("button",name="梦境",exact=True).click()
 expect(chat.locator(".taskModels button")).to_have_count(2)
 expect(p.get_by_role("group",name="梦境",exact=True).locator(".taskModels button")).to_have_accessible_name("gpt-4o-mini · 海盐备用站")
 shot("Roles");a("模型库");shot("Library");a("轮询链");shot("Chain")
 a("参数");p.get_by_label("温度",exact=True).fill("0.4");a("保存设置")
 p.get_by_placeholder("发消息…").fill("测试候选顺序");a("发送")
 expect(p.locator(".bubble",has_text="备用接住了")).to_be_visible(timeout=12000)
 assert [r[1] for r in requests]==["Bearer KEY_ONE","Bearer KEY_ONE","Bearer KEY_TWO","Bearer KEY_BACKUP"]
 assert requests[-1][2]["temperature"]==0.4 and requests[-2][3]["x-ese"]=="HEADER_VALUE" and "x-ese" not in requests[-1][3]
 menu();a("用量");shot("Usage");expect(p.locator(".modBody")).to_contain_text("失败 1")
 a("关闭");a("打开侧边栏");a("角色中心");a("人格与记忆");a("手账");a("写一篇");a("梦境");a("打开或整理梦境");a("让他重新写一篇")
 expect(p.get_by_label("手账正文")).to_have_value("日记专用模型写下的梦")
 assert requests[-1][0]=="gpt-4o-mini"
 raw=p.evaluate("""async()=>{const db=await new Promise(r=>{const q=indexedDB.open('keyval-store');q.onsuccess=()=>r(q.result)});return new Promise(r=>{const q=db.transaction('keyval').objectStore('keyval').get('tide-duet');q.onsuccess=()=>r(JSON.stringify(q.result.pool))})}""")
 assert "KEY_" not in raw and "HEADER_VALUE" not in raw
 p.reload();menu();expect(p.locator(".modRoot")).to_contain_text("请重新填写凭据")
 p.set_viewport_size({"width":320,"height":680})
 a("轮询链");shot("Small");a("模型库")
 p.locator(".modCard").last.get_by_text("编辑",exact=True).click()
 assert p.get_by_label("密钥 1").input_value()==""
 a("返回")
 p.on("dialog",lambda d:d.accept())
 p.locator(".modCard").last.get_by_text("删除",exact=True).click()
 a("轮询链");expect(p.locator("[data-lane]")).to_have_count(1)
 assert not errors,errors
 print("Model panel, fetching, testing, key and model fallback, separate dream, usage, secrets, reload and deletion passed")
