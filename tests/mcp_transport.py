"""Local HTTPS discovery and invocation through the actual Java client and WebMessage bridge.
Run Vite on ESE_DEV_URL and set ESE_ANDROID_JSON_JAR to the Android org.json
JVM port (com.vaadin.external.google:android-json:0.0.20131108.vaadin1).
"""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json, os, queue, ssl, subprocess, tempfile, threading, time
from playwright.sync_api import sync_playwright, expect

seen = []
class MCP(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_OPTIONS(self):
        seen.append("OPTIONS")
        self.send_response(204)  # Intentionally no CORS permissions
        self.end_headers()

    def do_POST(self):
        req = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        method = req['method']
        seen.append(method)
        assert not self.headers.get('Origin')
        if self.path == '/hold':
            time.sleep(8)
            return
        if self.path == '/redirect':
            self.send_response(307)
            self.send_header('Location', '/should-not-receive-a-token')
            self.end_headers()
            return
        if self.headers.get('Authorization') != 'Bearer test-auth' and self.headers.get('X-API-Key') != 'test-auth':
            self.send_response(401)
            self.end_headers()
            return
        if method != 'initialize':
            assert self.headers.get('Mcp-Session-Id') == 'test-session'
            assert self.headers.get('MCP-Protocol-Version') == '2025-06-18'
        if method == 'notifications/initialized':
            self.send_response(202)
            self.end_headers()
            return
        self.send_response(200)
        sse = method=='tools/list' or self.path=='/sse'
        self.send_header('Content-Type','text/event-stream' if sse else 'application/json')
        self.send_header("Mcp-Session-Id", "test-session")
        self.end_headers()
        if method == 'initialize':
            init=json.dumps(dict(id=1,jsonrpc='2.0',result=dict(
                protocolVersion='2025-06-18',capabilities={'tools':{}}))).encode()
            if sse:
                self.wfile.write(b'data: '+init+b'\n\n')
                self.wfile.flush()
                time.sleep(10)
            else:
                self.wfile.write(init)
        elif method == 'tools/call':
            assert req['params']=={'name':'列出文件','arguments':{'folder':'test'}}
            self.wfile.write(json.dumps(dict(id=req['id'],jsonrpc='2.0',
                result=dict(content=[dict(type='text',text='fixture.txt')]))).encode())
        else:
            self.wfile.write(b': ping\r\n\r\n')
            result = json.dumps({'id':2,'jsonrpc':'2.0','result':{'tools':[{'name':'列出文件','annotations':{'readOnlyHint':True}}]}},ensure_ascii=False)
            self.wfile.write(('data: '+result+'\r\n\r\n').encode())
            self.wfile.flush()
            time.sleep(3)  # A real event stream can stay open after the response.

runner = """
package app.ese.chat;
import java.io.*;
import org.json.JSONObject;
class Runner {
  public static void main(String[] args) throws Exception {
    McpTransport client = new McpTransport(System.out::println);
    BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
    for (String s; (s = in.readLine()) != null;) {
      JSONObject m = new JSONObject(s);
      if (m.getString("action").equals("cancelMcp")) client.cancel(m.getInt("id"));
      else client.start(m);
    }
    client.close();
  }
}
"""

with tempfile.TemporaryDirectory() as folder, sync_playwright() as w:
    d=Path(folder)
    jar=os.environ['ESE_ANDROID_JSON_JAR']
    (d/'Runner.java').write_text(runner)
    subprocess.run(['java','-m','jdk.compiler/com.sun.tools.javac.Main','-cp',jar,'-d',d,
                    'mobile/src/McpTransport.java',d/'Runner.java'],check=True)
    subprocess.run(['openssl','req','-x509','-newkey','rsa:2048','-nodes','-days','1',
                    '-subj','/CN=mcp-fixture.invalid','-addext','subjectAltName=IP:127.0.0.1,DNS:mcp-fixture.invalid',
                    '-keyout',d/'key','-out',d/'cert'],check=True,stderr=subprocess.DEVNULL)
    subprocess.run(['keytool','-importcert','-alias','fixture','-file',d/'cert','-keystore',d/'trust',
                    '-storepass','fixture-only','-noprompt'],check=True)
    httpd=ThreadingHTTPServer(('127.0.0.1',0),MCP)
    context=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    context.load_cert_chain(d/'cert',d/'key')
    httpd.socket=context.wrap_socket(httpd.socket,server_side=True)
    threading.Thread(target=httpd.serve_forever,daemon=True).start()
    url=f'https://127.0.0.1:{httpd.server_port}'
    proc=subprocess.Popen(['java','-Djavax.net.ssl.trustStore='+str(d/'trust'),
        '-Djavax.net.ssl.trustStorePassword=fixture-only','-cp',str(d)+os.pathsep+jar,'app.ese.chat.Runner'],
        stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
    received=queue.Queue()
    def read():
        for line in proc.stdout:
            received.put(line.strip())
    threading.Thread(target=read,daemon=True).start()
    try:
        b=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
        # Only the test browser accepts the self-signed local fixture. Java uses
        # the scoped test trust store and verifies the requested hostname.
        p=b.new_page(ignore_https_errors=True,reduced_motion='reduce',
                     viewport=dict(width=390,height=844),is_mobile=True)
        p.set_default_timeout(10000)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.add_init_script(path="mobile/bridge.js")
        p.goto(os.getenv('ESE_DEV_URL','http://127.0.0.1:3134/'),timeout=60000)
        actions=[]
        def forward(msg):
            actions.append(json.loads(msg)['action'])
            assert json.loads(msg)['action'] in ['mcp','cancelMcp']
            proc.stdin.write(msg+'\n')
            proc.stdin.flush()
        p.expose_function('toNative',forward)
        p.evaluate("""()=>{
          const ch=new MessageChannel();
          window.fromNative = msg=>ch.port1.postMessage(msg);
          ch.port1.onmessage=({data})=>{
            const {action}=JSON.parse(data);
            if(action==='restore') fromNative('credentials:{}');
            if(action==='mcp'||action==='cancelMcp') toNative(data);
          };
          window.postMessage('ese',location.origin,[ch.port2]);
        }""")
        def tap(label):
            p.get_by_role('button',name=label,exact=True).first.click()
        for title in ['更多功能','MCP 设置','添加 MCP 服务']:tap(title)
        p.get_by_label('鉴权方式').select_option('bearer')
        address=p.get_by_label('服务地址')
        address.fill(url+'/mcp')
        token=p.get_by_label('访问令牌')
        token.fill('test-auth')
        status=p.locator('.networkTools [role=status]')
        tap('测试连接')
        expect(status).to_contain_text('跨域权限')
        assert seen==['OPTIONS'],seen
        print('Browser request blocked at preflight')
        p.evaluate("fromNative('mcp:ready')")
        p.wait_for_function("typeof window.eseMcp==='function'")
        def check(expected):
            seen.clear()
            tap('测试连接')
            end=time.monotonic()+9
            while time.monotonic()<end:
                while not received.empty():
                    p.evaluate('data=>fromNative(data)',received.get())
                if expected in status.inner_text():return
                p.wait_for_timeout(25)
            raise AssertionError((expected,status.inner_text(),seen,errors))
        check('列出文件')
        assert seen==['initialize','notifications/initialized','tools/list']
        print('Native HTTPS, session, JSON and live SSE passed')
        token.fill('wrong-token')
        check('401')
        assert seen==['initialize']
        address.fill(url+'/redirect')
        token.fill('test-auth')
        check('307')
        assert seen==['initialize']
        address.fill(url.replace('127.0.0.1','localhost')+'/mcp')
        token.fill('test-auth')
        check('证书')
        assert not seen
        address.fill(url+'/mcp')
        p.get_by_label('鉴权方式').select_option('apiKey')
        p.get_by_label('API Key',exact=True).fill('test-auth')
        check('列出文件')
        address.fill(url+'/hold')
        p.get_by_label('API Key',exact=True).fill('test-auth')
        tap('测试连接')
        p.wait_for_timeout(350)
        count=actions.count('cancelMcp')
        tap('返回')
        p.wait_for_timeout(200)
        assert actions.count('cancelMcp')>count
        tap('添加 MCP 服务')
        address.fill(url+'/sse')
        p.get_by_label('鉴权方式').select_option('headers')
        p.get_by_label('请求头名称').fill('X-API-Key')
        p.get_by_label('请求头值').fill('test-auth')
        check('列出文件')
        print('Cancellation, reconnect, custom header and persistent init SSE passed')
        address.fill(url+'/mcp')
        p.get_by_label('请求头名称').fill('X-API-Key')
        p.get_by_label('请求头值').fill('test-auth')
        p.get_by_label('服务名称').fill('文件')
        tap('保存')
        switch=p.get_by_role('switch',name='文件')
        expect(switch).to_have_attribute('aria-checked','false')
        def chat(enabled):
            seen.clear()
            p.evaluate(r"""async enabled=>{
              // Use the same Vite module instances, including hot-reload timestamps.
              const appModule=path=>import(performance.getEntriesByType('resource')
                .find(r=>new URL(r.name).pathname==='/src/'+path).name)
              const {answer,db}=await appModule('store.ts')
              const {migratePool}=await appModule('routing.ts')
              const {prepareMcp}=await appModule('NetworkTools.tsx')
              db.endpoint='https://model.invalid/v1'
              db.pool=migratePool(db.endpoint,'fixture',false)
              db.mind.gateway=false
              db.people[0].messages=[{me:true,text:'查文件',t:Date.now()}]
              const orig=window.fetch
              window.verdict=null
              window.fetch=async (url,opts)=>{
                if(!String(url).startsWith(db.endpoint))return orig(url,opts)
                const body=JSON.parse(opts.body)
                if(/test-auth|test-session|127\.0\.0\.1/.test(opts.body))
                  return Response.error()
                const last=body.messages.at(-1)
                const done=last.role==='tool'
                if(!done && !!body.tools!==enabled)return Response.error()
                const message=done||!enabled
                    ? {content:JSON.stringify({lines:[done ? last.content : 'off']})}
                    : {role:'assistant',tool_calls:[{id:'call1',type:'function',
                       function:{name:body.tools[0].function.name,arguments:'{"folder":"test"}'}}]}
                return Response.json({choices:[{message}]})
              }
              answer(db.people[0],false,new AbortController().signal,'',false,prepareMcp)
                .then(x=>window.verdict=x.lines[0],e=>window.verdict=String(e))
                .finally(()=>window.fetch=orig)
            }""",enabled)
            end=time.monotonic()+12
            while time.monotonic()<end:
                while not received.empty():
                    p.evaluate('data=>fromNative(data)',received.get())
                result=p.evaluate('window.verdict')
                if result:break
                p.wait_for_timeout(25)
            assert result==('fixture.txt' if enabled else 'off'),(result,seen,errors)
            assert seen==(['initialize','notifications/initialized','tools/list','tools/call'] if enabled else []),seen
        chat(False)
        switch.click()
        expect(switch).to_be_enabled()
        chat(True)
        switch.click()
        expect(switch).to_be_enabled()
        chat(False)
        print('Chat, switch gating, read-only execution and native tool results passed')
        tap('关闭')
        tap('打开侧边栏')
        tap('设置')
        tap('请求日志')
        tap('失败')
        log=p.locator('.requestLog')
        for text in ['HTTP 401','HTTP 307','证书','跨域权限']:
            expect(log).to_contain_text(text)
        assert not any(t in log.inner_text() for t in ['test-auth','wrong-token','test-session','127.0.0.1'])
        assert not errors,errors
        print('API key, 401, redirect isolation, TLS validation and log privacy passed')
    finally:
        proc.stdin.close()
        proc.wait(timeout=25)
        httpd.shutdown()
