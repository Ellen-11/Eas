"""Verify the shared call/player heart on the light theme without using a microphone."""
from pathlib import Path
from heart_motion import check_pulse
from playwright.sync_api import sync_playwright, expect
import sys

with sync_playwright() as w:
    browser = w.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = browser.new_page(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.set_default_timeout(5000)
    p.set_default_navigation_timeout(60000)
    p.add_init_script("""window.SpeechRecognition = class {
      start() {}
      stop() { this.onend(); }
      abort() { window.callAborted = true; }
    }""")
    url = "http://127.0.0.1:3100/ESE.html"
    p.route(url, lambda r: r.fulfill(path=Path(__file__).parents[1]/'ESE-Motion.html',
                                      content_type='text/html; charset=utf-8'))
    p.goto(url)
    link = p.locator('.heartLink')
    picker = p.locator('.heartSheet')

    def tap(name):
        p.get_by_role('button', name=name, exact=True).first.tap()

    def shot(name):
        if '--capture' in sys.argv:
            p.wait_for_timeout(600)
            p.screenshot(path='/tmp/heart-'+name+'.png')

    def check_art(selector):
        for shape in p.locator(selector).all():
            for cls in ['.pulseTrace', '.pulseHeart']:
                expect(shape.locator(cls)).to_be_visible()
                expect(shape.locator(cls)).to_have_css('opacity', '1')
                assert shape.locator(cls).evaluate(r"""el => {
                  const rgb = getComputedStyle(el).stroke.match(/^rgb\((\d+), (\d+), (\d+)\)$/);
                  if (!rgb) return false;
                  const [r,g,b] = rgb.slice(1).map(x => ((x / 255 + .055) / 1.055) ** 2.4);
                  return (.945 + .05) / (r * .2126 + g * .7152 + b * .0722 + .05) >= 3;
                }""")

    tap("语音通话")
    expect(p.locator('.callIdentity .face')).to_have_count(2)
    expect(link).to_have_attribute('data-heart', '偏心')
    check_pulse(link)
    tap('心动连线')
    expect(p.locator('.heartSample')).to_have_count(6)
    check_art('.heartSample')
    for name in ['偏心','云朵','绕指','落款','心叠心','丝带']:
        tap(name)
        expect(link).to_have_attribute('data-heart', name)
        expect(picker.locator('[aria-pressed=true]')).to_contain_text(name)
        check_pulse(link)
    tap('取消')
    expect(link).to_have_attribute('data-heart', '偏心')
    tap('心动连线')
    tap('云朵')
    shot('options')
    tap('完成')
    expect(link).to_have_attribute('data-heart', '云朵')
    expect(p.locator('.callClock time')).not_to_have_text('00:00')
    shot('voice')
    tap('说话')
    expect(p.locator('.callIdentity')).to_have_attribute('data-active', 'true')
    animations = lambda: link.evaluate('el=>el.getAnimations({subtree:true}).map(a=>a.animationName).sort()')
    assert animations() == ['disperseHeart','driftMist','pulseSweep','traceHeart'], animations()
    p.emulate_media(reduced_motion='reduce')
    assert animations() == []
    for layer in ['.heartMist', '.pulseMist']:
        expect(link.locator(layer)).to_have_css("opacity", "0")
    check_art('.heartLink')
    tap('结束')
    p.emulate_media(reduced_motion='no-preference')
    for width, height in [(320,568),(844,390),(390,335),(320,335)]:
        p.set_viewport_size({'width':width, 'height':height})
        p.wait_for_function("() => Math.abs(document.querySelector('.voiceCall').clientHeight-innerHeight)<2")
        shot(str(width)+'x'+str(height))
        assert p.locator('.callLayout').evaluate('el=>el.scrollWidth<=el.clientWidth+1'), (width,height)
        for name in ['说话','挂断','切换朗读','发送文字']:
            expect(p.get_by_role('button',name=name,exact=True)).to_be_in_viewport(ratio=.98)
        tap('心动连线')
        p.keyboard.press('Escape')
        expect(picker).not_to_be_visible()
    tap('说话')
    tap('挂断')
    assert p.evaluate('window.callAborted')
    p.set_viewport_size({'width':390,'height':844})
    tap('一起听歌')
    expect(link).to_have_attribute('data-heart', '云朵')
    check_pulse(link)
    shot('music')
    tap('心动连线')
    check_art('.heartSample')
    shot('music-picker')
    tap('心叠心')
    tap('完成')
    p.reload()
    tap('语音通话')
    expect(link).to_have_attribute('data-heart', '心叠心')
    assert not errors, errors
    print('Passed six heart styles, contrast, cancel, motion, compact calls, cross-screen sync and reload')
