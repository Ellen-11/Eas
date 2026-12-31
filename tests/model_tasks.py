"""Run the UI against a local throwaway registry with one mock model per purpose."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright,expect

with sync_playwright() as w:
 b=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':375,'height':810},is_mobile=True,has_touch=True)
 p.set_default_timeout(12000)
 tasks=['chat','voice','vision','memory','care','growth','summary','space','dream','diary','secret']
 log=[];errors=[];space_requests=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 def mock(route):
  body=route.request.post_data_json
  model=body["model"]
  log.append(model)

  if model=="vision":
   assert body["messages"][-1]["content"][1]["image_url"]["url"].startswith("data:image/")
  else:
   assert "data:image/" not in json.dumps(body)
  if model=="memory":
   assert len(body["messages"])==2
   content='null'
  else:content='收到-'+model
  message={"content":content}
  def tool(name, **args):
   return {"content":None,"tool_calls":[{"type":"function","function":{"name":name,"arguments":json.dumps(args)}}]}
  if "tools" in body:
   assert {t['function']['name'] for t in body["tools"]}=={"couple_post","couple_comment","couple_reply"}
   if model in ["care","chat"]:
    message=tool("couple_post",text="动态-"+model,lines=[content])
   elif model=="space":
    context=json.loads(body["messages"][-1]["content"])
    space_requests.append(context)
    post=context["动态"]
    event=context["本次更新"]
    if "commentId" in event:
     message=tool("couple_reply",text="好呀，周六见",postId=post["postId"],commentId=event["commentId"])
    elif post["text"]=="刚刚到家":
     message=tool("couple_comment",text="快去休息吧",postId=post["postId"])
    else:message={"content":"{}"}
   else:raise AssertionError(model)
  route.fulfill(json={"choices":[{"message":message}]},headers={"Access-Control-Allow-Origin":"*"})
 p.route('https://local.example/**',mock)
 p.goto("http://127.0.0.1:3100/ESE.html")
 def a(name):
  p.get_by_role("button",name=name,exact=True).last.click()
 def mind():
  a("打开侧边栏")
  a("角色中心");a("人格与记忆")
 def heard(model):
  expect(p.locator('.log .bubble').filter(has_text="收到-"+model).last).to_be_visible(timeout=14000)
 def refresh_with_fixture():
  p.evaluate("""async(tasks)=>{
    const d=await new Promise(r=>{let a=indexedDB.open('keyval-store');a.onsuccess=()=>r(a.result)})
    await new Promise(r=>{let t=d.transaction('keyval','readwrite'),s=t.objectStore('keyval'),q=s.get('tide-duet')
    q.onsuccess=()=>{let v=q.result, pool=v.pool;
    v.endpoint='https://local.example/v1';v.model='chat';pool.enabled=true;
    pool.sites=[{id:'t',name:'测试',models:tasks,url:v.endpoint,protocol:'openai',window:0,requiresAuth:false}]
    pool.chain=tasks.map(k=>({id:k,model:k,roles:[k],enabled:true,site:'t',limit:0}))
    v.people[0].messages=Array.from({length:100},(_,i)=>({t:Date.now()-100000+i*500,me:i%2===0,text:'昨晚的星星'+i}))
    s.put(v,'tide-duet')};t.oncomplete=r})}""",tasks)
  p.reload()
 a("打开侧边栏")
 a("更多");a("我的人设");a("保存")
 refresh_with_fixture()
 p.get_by_placeholder("发消息…").fill("你好");a("发送");heard("chat")
 p.locator(".writeField input[type=file]").set_input_files(Path(__file__).parents[1]/'public'/'icon.png')
 heard('vision')
 a("打开侧边栏")
 a("语音通话");p.get_by_placeholder("文字输入…").fill("你好呀");a("发送文字")
 expect(p.locator('.voiceCall')).to_contain_text('收到-voice')
 a("挂断")
 mind();a("成长与历史");a("整理本期画像")
 p.locator('.mindBody details summary').first.click();a("用模型整理画像")
 expect(p.get_by_label("整理结果")).to_have_value("收到-growth");a("采用结果")
 a("手账");a("分段摘要");p.locator('.mindBody details summary').first.click();a("用模型整理摘要")
 expect(p.get_by_label("整理结果")).to_have_value("收到-summary");a("采用结果")
 a("日记本")
 for kind,model in [('日记','diary'),('秘密日记','secret'),('梦境','dream')]:
  a(kind);a("打开或整理"+kind);a("让他重新写一篇")
  expect(p.get_by_label("手账正文")).to_have_value("收到-"+model)
  a("保存这篇")
 a("关闭")
 p.locator('.log .msg:not(.mine) .avatarButton').first.dblclick()
 p.locator(".profileRow",has_text="QQ 空间").click();a("让他写一条说说")
 expect(p.locator('.profileWindow textarea')).to_have_value("收到-space")
 a("关闭资料")
 a("更多功能");a("情侣空间")
 timeline=p.locator(".coupleFeed")
 post=timeline.locator(".couplePost").first
 expect(post).to_contain_text("动态-chat")
 expect(post.locator("strong").first).to_have_text("林屿")
 post.locator(".openComment").click()
 p.get_by_label("评论内容").fill("周六去看海吧")
 timeline.get_by_role('button',name='发送',exact=True).click()
 expect(post.locator(".coupleComment").last).to_contain_text("好呀，周六见")
 expect(post.locator(".coupleComment strong").last).to_have_text("林屿 回复 小满")
 a('编辑动态')
 p.get_by_label('动态内容').fill("刚刚到家")
 a('发布')
 expect(post.locator(".coupleComment")).to_contain_text("快去休息吧")
 post.get_by_role("button",name="回复",exact=True).click();p.get_by_label("回复内容").fill("一起去看海？")
 timeline.get_by_role('button',name='发送',exact=True).click()
 expect(post.locator(".coupleComment").last).to_contain_text("好呀，周六见")
 a("编辑动态")
 p.get_by_label("动态内容").fill("可以略过的动态")
 with p.expect_response(lambda r: r.url.startswith("https://local.example/") and r.request.post_data_json["model"]=="space"):
  a("发布")
 expect(timeline.get_by_role('status')).to_have_count(0)
 expect(post.locator(".coupleComment")).to_have_count(0)
 assert len(space_requests)==4 and all('情绪' in req and '角色' in req and '相关记忆' in req for req in space_requests)
 assert "周六去看海吧" not in str(space_requests[1]["动态"])
 a('关闭')
 p.clock.install()
 p.get_by_title("打开侧边栏",exact=True).click()
 p.get_by_title("角色中心",exact=True).click()
 p.get_by_text("角色人设",exact=True).click();p.locator('select').select_option('1');a('保存')
 p.clock.fast_forward(71000);p.clock.fast_forward(3000)
 heard("care")
 a("更多功能");a("情侣空间");expect(post).to_contain_text("动态-care")
 assert set(log)==set(tasks),log
 assert not errors,errors
 print("All 11 model assignments passed",log)
