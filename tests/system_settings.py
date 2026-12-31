"""Check the time preference against a throwaway browser profile and a mock model."""
import os
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as w:
    browser = w.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    page = browser.new_page(viewport=dict(width=375, height=758), locale='zh-CN',
                            timezone_id='Asia/Kathmandu', is_mobile=True, has_touch=True, reduced_motion='reduce')
    page.set_default_timeout(9000)
    sent, errors = [], []
    page.on('pageerror', lambda error: errors.append(str(error)))

    def mock(route):
        sent.append(route.request.post_data_json['messages'])
        message = {'content': '回复' + str(len(sent))}
        route.fulfill(json={'choices': [{'message': message}]}, headers={'Access-Control-Allow-Origin': '*'})

    page.route('https://model.invalid/**', mock)
    page.goto(os.getenv('ESE_DEV_URL', 'http://127.0.0.1:3133/'), timeout=60000)

    def tap(name):
        page.get_by_role('button', name=name, exact=True).first.tap()

    switch = page.get_by_role('switch', name='本机时间感知', exact=True)

    def show(enabled):
        tap('打开侧边栏')
        tap('设置')
        tap('系统设置')
        expect(switch).to_have_attribute('aria-checked', str(enabled).lower())
        expect(page.get_by_role('switch')).to_have_count(1)
        assert switch.bounding_box()['height'] >= 44

    def toggle(enabled):
        switch.tap()
        expect(switch).to_have_attribute('aria-checked', str(enabled).lower())
        expect(switch).to_be_enabled()

    def send(text, enabled):
        page.get_by_label('发消息', exact=True).fill(text)
        reply = '回复' + str(len(sent) + 1)
        tap('发送')
        expect(page.get_by_text(reply, exact=True)).to_be_visible(timeout=15000)
        payload = sent[-1]
        assert '当地时间' not in str(payload)
        assert str(payload).count('[当前时间：') == int(enabled)
        if enabled:
            assert payload[-1]['content'].endswith('UTC+5:45]')
        else:
            assert payload[-1]['content'].endswith(text)
            assert 'UTC+5:45' not in str(payload)
        expect(page.get_by_text(text, exact=True)).to_be_visible()

    tap('更多功能')
    tap('模型')
    if not page.get_by_role('button', name='添加站点', exact=True).count():
        tap('模型库')
    tap('添加站点')
    page.get_by_label('站点名称').fill('模拟')
    page.get_by_label('API 地址', exact=True).fill('https://model.invalid/v1')
    page.get_by_label('模型 ID', exact=True).fill('mock')
    tap('确认站点')
    tap('保存设置')
    show(True)
    if path := os.getenv('SYSTEM_SHOT'):
        page.screenshot(path=path)
    toggle(False)
    tap('返回侧边栏')
    expect(page.get_by_role('button', name='系统设置', exact=True)).to_be_visible()
    page.reload(timeout=60000)
    show(False)
    tap('关闭')
    send('第一句', False)
    show(False)
    toggle(True)
    page.reload(timeout=60000)
    show(True)
    tap('关闭')
    send('第二句', True)
    show(True)
    toggle(False)
    tap('关闭')
    send('第三句', False)
    assert not errors, errors
    print('System time setting, navigation, persistence and captured chat requests passed')
