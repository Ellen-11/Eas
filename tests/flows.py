from playwright.sync_api import sync_playwright,expect
import json
with sync_playwright() as w:
 b=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':390,'height':844})
 errors=[]
 p.on('pageerror',lambda e: errors.append(str(e)))
 p.set_default_timeout(7000)
 requests=[]
 def handler(route):
  requests.append(route.request.post_data_json)
  assert route.request.headers['authorization']=='Bearer test-key'
  route.fulfill(json={'choices':[{'message':{'content':json.dumps({'lines':['一条测试','又一条测试'],'memory':'测试记忆'})}}]},headers={'Access-Control-Allow-Origin':'*'})
 p.route('https://mock.test/**',handler)
 p.goto('http://127.0.0.1:3100/')
 t=lambda s:p.get_by_text(s,exact=True).filter(visible=True).last
 c=lambda s:t(s).click()
 a=lambda s:p.get_by_role("button",name=s,exact=True).first.click()
 fill=lambda s,v:p.get_by_placeholder(s,exact=True).fill(v)
 def send(v):
  fill('发消息…',v);a('发送')
 close=lambda:a('关闭')
 send('我喜欢夏天')
 expect(t('嗯嗯，记下来啦')).to_be_visible()
 a('打开侧边栏')
 a('角色中心');c('长期记忆')
 expect(p.locator('.note')).to_contain_text('夏天')
 close()
 a('更多功能');c('情侣空间')
 p.locator('[type=date]').fill('2025-10-30')
 fill('写下我们的故事…','看海');c('添加')
 close()
 a('更多功能');c('QQ 空间');fill('说点什么吧…','你好，世界');c('发布')
 c('点赞');c('评论');fill('写评论…','早！');c('提交')
 close()
 p.locator('.song').click()
 p.wait_for_timeout(1450)
 expect(p.locator('.duetTime time')).not_to_have_text('00:00')
 ctime=p.locator('.duetTime time').inner_text()
 print('player',ctime)
 assert not ctime.startswith('00:00')
 a('播放或暂停');close()
 a('打开侧边栏')
 a('语音通话');fill('文字输入…','你好');a('发送文字')
 expect(p.locator('.callCaption')).to_contain_text('在呢，小满')
 a('挂断')
 a('打开侧边栏')
 a('更多');p.locator('.menu',has_text='API 与模型设置').click()
 a('添加站点');fill('例如 · 我的主站','测试接口');fill('https://api.example.com/v1','https://mock.test/v1')
 fill('本机服务可留空','test-key');p.get_by_label('模型 ID',exact=True).fill('deepseek-chat');a('确认站点');a('参数')
 p.locator('[type=range]').fill('750')
 c('保存设置')
 send('一');send('二')
 expect(t('又一条测试')).to_be_visible()
 send('记得吗')
 expect(p.locator('.bubble',has_text='又一条测试')).to_have_count(2)
 # Unverified suggestions stay in live context, outside the stable prefix.
 assert '测试记忆' not in requests[-1]['messages'][0]['content']
 assert '测试记忆' in requests[-1]['messages'][-2]['content']
 assert requests[-1]['messages'][-1]['role']=='user'
 assert requests[-1]['messages'][-1]['content'].startswith('记得吗\n\n[当前时间：')
 print('model calls',len(requests),requests[0]['model']);assert len(requests)==2 and requests[0]['model']=='deepseek-chat'
 p.reload()
 a('更多功能');c('情侣空间');assert p.locator('[type=date]').input_value()=='2025-10-30'
 expect(t('看海')).to_be_visible()
 close();a('更多功能');c('QQ 空间');expect(t('小满：早！')).to_be_visible();close()
 a('打开侧边栏')
 a('更多');p.locator('.menu',has_text='API 与模型设置').click();a('编辑');assert p.locator('[type=password]').input_value()==''
 print('passed',errors)
 assert not errors
