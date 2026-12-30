from playwright.sync_api import sync_playwright, expect
import sys
from pathlib import Path

with sync_playwright() as w:
    b = w.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    p = b.new_page(viewport={"width":390,"height":844})
    p.set_default_timeout(8000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.goto("http://127.0.0.1:3100/" + ("ESE.html" if "--single" in sys.argv else ""))
    def theme():
        p.get_by_title("打开侧边栏",exact=True).click()
        p.get_by_title("更多",exact=True).click()
        p.get_by_text("美化中心",exact=True).click()
        p.get_by_text("字体",exact=True).click()
    theme()
    picker=p.locator(".fontPicker input")
    select=p.locator("#chatFont")
    choices=[]
    for file in [s for s in sys.argv[1:] if not s.startswith("--")] or ["/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"]:
        with p.expect_file_chooser() as chooser:
            p.get_by_text("导入字体",exact=True).click()
        chooser.value.set_files(file)
        expect(select.locator("option:checked")).to_have_text(Path(file).name)
        choices.append(select.input_value())
        assert choices[-1].startswith("TideFont_")
    if "--capture" in sys.argv:
        p.wait_for_timeout(300)
        p.screenshot(path="../scratch/font-test.png")
    picker.set_input_files({"name":"bad.ttf","mimeType":"font/ttf","buffer":b"invalid"})
    expect(p.get_by_role("alert")).to_contain_text("原字体已保留")
    expect(select).to_have_value(choices[-1])
    select.select_option("serif")
    expect(select).to_have_value("serif")
    for family in choices:
        select.select_option(family)
        expect(select).to_have_value(family)
    p.reload()
    expect(p.locator(".entry textarea")).to_have_css("font-family",choices[-1])
    expect(p.locator(".bubble").first).to_have_css("font-family",choices[-1])
    assert p.evaluate("id=>[...document.fonts].some(f=>f.family===id&&f.status==='loaded')",choices[-1])
    theme()
    p.get_by_title("移除字体").click()
    p.get_by_text("确认移除").click()
    expect(select).to_have_value("sans-serif")
    p.reload()
    theme()
    expect(select.locator("optgroup option")).to_have_count(len(choices)-1)
    assert not errors,errors
    print("Font test passed",len(choices))
