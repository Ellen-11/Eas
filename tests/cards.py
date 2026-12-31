from playwright.sync_api import sync_playwright, expect
from pathlib import Path

url = "http://127.0.0.1:3100/"
with sync_playwright() as w:
    b = w.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox"])
    errors = []
    p = b.new_page(viewport={"width":390,"height":844}, is_mobile=True, has_touch=True)
    p.on("pageerror",lambda e: errors.append(str(e)))
    p.goto(url)
    p.set_default_timeout(7000)
    images = Path(__file__).parents[1]/"public"
    choices = []
    p.on("filechooser", lambda fc: choices.append(fc))
    def tap_twice(locator, filename=None):
        before=len(choices)
        with p.expect_file_chooser() as fc:
            locator.tap()
            locator.tap()
        fc.value.set_files(images/filename if filename else [])
        p.wait_for_timeout(150)
        assert len(choices)==before+1
    def face(locator):
        return locator.locator('.face').evaluate('el=>el.style.backgroundImage')
    def card(title):
        p.locator('.profileEntry').get_by_text(title,exact=True).click()
        expect(p.locator(".identity")).to_be_visible()
    def do(title):
        p.get_by_label(title, exact=True).first.click()
    mine = p.locator(".msg.mine .avatarButton").first
    mine.tap()
    p.wait_for_timeout(500)
    expect(p.locator(".identity")).to_have_count(0)
    assert not choices
    expect(p.locator("header.top .who strong")).to_have_text("林屿")
    expect(p.locator("header.top").get_by_role("button")).to_have_count(3)
    expect(p.get_by_role("button",name="打开侧边栏")).to_be_visible()
    his = p.locator(".log .msg:not(.mine) .avatarButton").first
    def open_profile(locator, name):
        before = len(choices)
        locator.tap()
        locator.tap()
        expect(p.locator(".identity h2")).to_have_text(name)
        expect(p.locator(".profileRow",has_text="QQ 空间")).to_be_visible()
        assert len(choices)==before
    open_profile(his,"林屿")
    p.locator(".profileRow",has_text="QQ 空间").click()
    expect(p.locator(".post")).to_contain_text("海风")
    do("关闭资料")
    open_profile(mine,"小满")
    assert not choices
    do("资料点赞")
    do("更换封面")
    expect(p.locator(".coverOption")).to_have_count(0)
    p.locator(".profileWindow .upload input").set_input_files(images/"small.png")
    expect(p.locator(".bannerImage img")).to_be_visible()
    tap_twice(p.locator(".identity .plainAvatar"),"icon.png")
    assert "data:image/" in face(mine) and not face(his)
    expect(p.locator(".identity")).to_be_visible()
    do("编辑资料")
    expect(p.locator('.faces, .picked')).to_have_count(0)
    with p.expect_file_chooser() as fc:
        p.locator(".profileWindow .avatarField .soft").click()
    previous=face(mine)
    fc.value.set_files(images/"small.png")
    expect(p.locator(".avatarField .face")).not_to_have_css("background-image",previous)
    my_picture=face(mine)
    assert "data:image/" in my_picture and not face(his)
    expect(p.locator(".avatarField .face")).to_have_css("background-image",my_picture)
    p.get_by_label("个性签名").fill("今天的测试签名")
    p.locator(".profileWindow .primary").click()
    p.get_by_text("精选照片", exact=False).first.click()
    p.locator(".pictureGrid input").set_input_files(Path(__file__).parents[1]/"public"/"small.png")
    expect(p.locator(".pictureCell")).to_have_count(4)
    do("返回资料")
    p.locator(".profileRow",has_text="QQ 空间").click()
    expect(p.locator(".post")).to_have_count(0)
    p.get_by_placeholder("说点什么吧…").fill("测试动态")
    p.get_by_text("发布",exact=True).click()
    expect(p.locator(".post")).to_have_count(1)
    do("关闭资料")
    p.reload()
    expect(mine.locator(".face")).to_have_css("background-image",my_picture)
    do("打开侧边栏")
    do("更多")
    card("我的资料")
    expect(p.locator(".identity")).to_contain_text("今天的测试签名")
    expect(p.locator(".likeCard")).to_have_attribute("aria-pressed","true")
    do("返回")
    do("关闭")
    do("打开侧边栏")
    do("角色中心")
    card("角色资料")
    expect(p.locator(".identity h2")).to_have_text("林屿")
    p.locator(".profileRow",has_text="QQ 空间").click()
    expect(p.locator(".post")).to_have_count(1)
    expect(p.locator(".post")).to_contain_text("海风")
    do("关闭资料")
    d=b.new_page(viewport={"width":1366,"height":850})
    d.on("pageerror",lambda e: errors.append(str(e)))
    d.goto(url+"ESE.html")
    desktop_choices=[]
    d.on("filechooser",lambda f:desktop_choices.append(f))
    for selector,name in [(".log .msg:not(.mine)","林屿"),(".msg.mine","小满")]:
        d.locator(selector+" .avatarButton").first.dblclick()
        expect(d.locator(".identity h2")).to_have_text(name)
        d.get_by_label("返回",exact=True).click()
    assert not desktop_choices
    d.get_by_title("更多",exact=True).click()
    d.locator(".modal").get_by_text("美化中心",exact=True).click()
    with d.expect_file_chooser() as fc:
        d.locator(".sample .msg:not(.mine) .avatarButton").first.dblclick()
    fc.value.set_files(images/"small.png")
    expect(d.locator(".sample .msg:not(.mine) .face")).to_have_css("background-image",my_picture)
    assert not errors, errors
    print("Profile checks passed")
