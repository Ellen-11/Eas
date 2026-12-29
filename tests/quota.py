"""Simulate a failed IndexedDB write in a disposable browser profile."""
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as w:
    b=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=b.new_page(viewport={'width':375,'height':812},is_mobile=True)
    p.set_default_timeout(9000)
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.goto("http://127.0.0.1:3100/ESE.html")
    expect(p).to_have_title('ESE')
    expect(p.locator('header.top')).to_be_visible()
    p.evaluate("""() => {
   const put=IDBObjectStore.prototype.put;
   IDBObjectStore.prototype.put=function(value,key) {
    if (key==='tide-duet' && !window.allowSave) throw new DOMException('test','QuotaExceededError')
    return put.call(this,value,key)
   };
    }""")
    def send(text):
        p.get_by_placeholder("发消息…").fill(text)
        p.get_by_role('button',name="发送",exact=True).click()
    send('这条不能丢失')
    expect(p.get_by_role('alert')).to_contain_text("未能保存")
    p.evaluate('window.allowSave = true')
    send('再次保存')
    expect(p.get_by_role('alert')).to_have_count(0)
    expect(p.locator('.typing')).to_have_count(0)
    p.reload()
    expect(p.locator('.log')).to_contain_text('这条不能丢失')
    expect(p.locator('.log')).to_contain_text('再次保存')
    assert not errors,errors
    print('Standalone HTML, simulated quota failure and retry passed')
