"""Exercise browser CORS on real loopback origins without provider credentials."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys, threading
from playwright.sync_api import sync_playwright, expect

html = Path(sys.argv[1] if len(sys.argv) > 1 else 'dist/ESE-Preview.html').read_bytes()
seen = []

class API(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_OPTIONS(self):
        seen.append(self.headers.get('Access-Control-Request-Headers', ''))
        self.send_response(204)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Headers', 'authorization')
        self.send_header('Access-Control-Allow-Methods', 'GET')
        self.end_headers()

    def do_GET(self):
        if self.path == '/embed':
            self.send_response(200)
            self.send_header('Content-Type','text/html')
            self.end_headers()
            self.wfile.write(b'<iframe src="/blocked"></iframe>')
            return
        if self.path in ('/', '/blocked'):
            self.send_response(200)
            if self.path == '/blocked':
                self.send_header('Content-Security-Policy', "connect-src 'none'")
            self.send_header('Content-Type','text/html; charset=utf-8')
            self.end_headers()
            self.wfile.write(html)
            return
        seen.append(self.path)
        status = 200 if self.headers.get('Authorization') == 'Bearer fixture' else 401
        self.send_response(status)
        self.send_header('Access-Control-Allow-Origin','*')
        self.send_header('Content-Type','text/html' if self.path == '/web/models' else 'application/json')
        self.end_headers()
        self.wfile.write(b'<html>private detail</html>' if self.path == '/web/models' else b'{"data":[{"id":"fixture-model"}]}')

with ThreadingHTTPServer(('127.0.0.1',0),API) as web, ThreadingHTTPServer(('127.0.0.1',0),API) as api, sync_playwright() as w:
    for srv in (web,api):
        threading.Thread(target=srv.serve_forever,daemon=True).start()
    browser=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=browser.new_page(viewport=dict(width=390,height=844), reduced_motion='reduce')
    p.set_default_timeout(5000)
    p.goto(f'http://127.0.0.1:{web.server_port}/')
    def tap(name):
        p.get_by_role('button', name=name, exact=True).first.click()
    def pull(path):
        p.get_by_label('API 地址',exact=True).fill(f'http://127.0.0.1:{api.server_port}/'+path)
        p.get_by_label('密钥 1',exact=True).fill('fixture')
        tap('拉取模型')
        expect(p.get_by_role('button',name='拉取模型')).to_be_enabled()
        print(seen, p.locator('.modBottom').inner_text()[:100])
    tap('更多功能')
    tap('模型')
    if not p.get_by_role('button',name='添加站点',exact=True).count():
        tap('模型库')
    tap('添加站点')
    pull('v1')
    assert '/v1/models' in seen and 'authorization' in seen
    tap('fixture-model')
    pull('web')
    expect(p.locator('.modBottom')).to_contain_text('网页')
    expect(p.locator('.modBottom')).not_to_contain_text('private detail')
    p.goto(f'http://127.0.0.1:{web.server_port}/embed')
    p=p.frame_locator('iframe')
    tap('更多功能')
    tap('模型')
    if not p.get_by_role('button',name='添加站点',exact=True).count():
        tap('模型库')
    tap('添加站点')
    pull('v1')
    expect(p.locator('.modBottom')).to_contain_text('内嵌预览')
    browser.close()
