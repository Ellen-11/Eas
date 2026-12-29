"""Check per-person settings, preview, saved styles, and one-time pairing."""
import json
import sys
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as w:
    b = w.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = b.new_page(viewport={'width':390,'height':844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    errors = []
    p.on('pageerror', lambda e:errors.append(str(e)))
    p.set_default_timeout(12000)
    p.goto('http://127.0.0.1:3100/ESE.html')
    def click(name):
        p.get_by_role('button',name=name,exact=True).first.click()
    def shot(name):
        if '--capture' in sys.argv:
            p.wait_for_timeout(250)
            p.screenshot(path='../ESE-'+name+'.png')
    def gallery():
        click('更多')
        click('美化中心')
        click('气泡')
    def save_theme():
        with p.expect_download() as dl:
            click('导出当前')
        return json.loads(dl.value.path().read_text())
    def load_theme(theme):
        p.locator('.studioBody input[type=file]').set_input_files({
            'name':'look.json','mimeType':'application/json','buffer':json.dumps(theme).encode()
        })
    gallery()
    opacity = p.get_by_role('slider',name='气泡不透明度')
    click('星雪微光')
    opacity.fill('0')
    click('他的气泡')
    click('趴趴白猫')
    opacity.fill('100')
    expect(p.locator('.sample .mine .frost .milkArt')).to_have_css('opacity','0')
    expect(p.locator('.sample .msg:not(.mine) .doze .milkArt')).to_have_css('opacity','1')
    click('我的气泡')
    expect(opacity).to_have_value('0')
    click('兔兔糖纸')
    click('他的气泡')
    click('动态')
    click('绒帽小猫')
    shot('Animated')
    click('我的气泡')
    shot('Bubbles')
    click('软糖')
    click('柔桃兔耳')
    p.locator('.bonOptions select').first.select_option('wink')
    click('成对使用')
    click('他的气泡')
    expect(p.locator('.bonOptions select').first).to_have_value('wink')
    p.locator('.bonOptions select').first.select_option('shy')
    p.locator('.bonOptions select').last.select_option('face')
    for side,face,trim in [('mine','wink','all'),('msg:not(.mine)','shy','face')]:
        el = p.locator('.sample .'+side+' .jelly')
        expect(el).to_have_attribute('data-face',face)
        expect(el).to_have_attribute('data-trim',trim)
    click('材质')
    click('奶霜')
    click('我的气泡')
    click('材质')
    click('奶霜')
    click('配色')
    p.get_by_label('角色材质色卡').select_option('mint')
    p.get_by_label('我的材质色卡').select_option('sea')
    click('关闭')
    p.reload()
    expect(p.locator('.log .mine bonbon-bubble').first).to_have_attribute('palette','sea')
    expect(p.locator('.log .msg:not(.mine) bonbon-bubble').first).to_have_attribute('palette','mint')
    gallery()
    click('切回原气泡')
    click('自定义')
    p.get_by_role('slider',name='圆角').fill('4')
    p.get_by_label('细边框').uncheck()
    click('他的气泡')
    click('切回原气泡')
    click('自定义')
    p.get_by_role('slider',name='圆角').fill('22')
    expect(opacity).to_have_value('100')
    click('配色')
    click('角色消息')
    p.get_by_label('HEX 色号').fill('#551122')
    click('保存')
    click('气泡')
    click('他的气泡')
    me = p.locator('.sample .mine .bubble')
    him = p.locator('.sample .msg:not(.mine) .bubble')
    expect(me).to_have_css('border-bottom-left-radius','4px')
    expect(him).to_have_css('border-bottom-left-radius','22px')
    expect(him).to_have_css('color','rgb(85, 17, 34)')
    expect(opacity).to_have_value('100')
    for bubble, alpha in [(me,'0'), (him,'1')]:
        assert bubble.evaluate("el=>getComputedStyle(el,'::before').opacity")==alpha
        expect(bubble).to_have_css('opacity','1')
    expect(me).to_have_css('border-top-width','0px')
    expect(him).to_have_css('border-top-width','1px')
    click('衣柜')
    data = save_theme()
    assert data['transparent']==0 and data['hisTransparent']==100
    assert data['bonFace']=='wink' and data['hisFace']=='shy'
    assert data['hisRadius']==22 and data['radius']==4
    old = {k:v for k,v in data.items() if not k.startswith('his')}
    old['bonMotion']=False
    load_theme(old)
    expect(him).to_have_css('border-bottom-left-radius','4px')
    migrated = save_theme()
    assert migrated['hisTransparent']==0
    assert migrated['hisMotion']==False and migrated['hisFace']=='wink' and not migrated['hisOutline']
    load_theme(data)
    expect(him).to_have_css('border-bottom-left-radius','22px')
    assert not errors,errors
    print('Independent settings, pairing, persistence, original styles and old theme upgrade passed')
