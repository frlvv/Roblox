"""Run with Playwright and Chromium against the served dist directory."""
import os
from playwright.sync_api import sync_playwright, expect

URL = os.environ.get("TEST_URL", "http://127.0.0.1:8765")
BROWSER = os.environ.get("CHROMIUM")
errors = []

def open_app(page, label):
    page.locator("#page .apps").get_by_role("button", name=label, exact=True).click()

def reset_phone(page):
    page.locator("#indicator").click()
    expect(page.locator("#page")).to_have_attribute("data-view", "home")

def map_button(page, label):
    return page.locator("#page").get_by_role("button", name=label, exact=True)

def assert_assets(page, selector):
    page.locator(selector).evaluate_all("(nodes) => Promise.all(nodes.map(n => n.decode()))")
    assert page.locator(selector).evaluate_all("(nodes) => nodes.every(n => n.naturalWidth > 0)")

def setup(page):
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None)
    page.goto(URL)
    expect(page.locator("#page")).to_have_attribute("data-view", "home")

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=BROWSER, args=["--no-sandbox"])
    page = browser.new_page(viewport={"width": 1000, "height": 900}, reduced_motion="reduce")
    setup(page)
    hud = page.locator("#gameplay-minimap")
    distance = hud.locator(".hud-distance")
    open_app(page, "Карта")
    map_button(page, "Магазин одежды").click()
    map_button(page, "Построить маршрут").click()
    expect(page.locator(".route-distance")).to_have_text("900 м")
    map_button(page, "Убрать телефон").click()
    expect(page.locator("#stage")).to_be_hidden()
    expect(distance).to_have_text("900 м")
    assert_assets(page, "#gameplay img")
    expect(hud.get_by_role("button", name="Магазин одежды")).to_have_attribute("aria-current", "location")
    if os.environ.get("SCREENSHOT_DIR"):
        page.locator("#gameplay").screenshot(path=os.path.join(os.environ["SCREENSHOT_DIR"], "hud-shirt.png"))
    hud.get_by_role("button", name="Магазин одежды").click()
    expect(page.locator("#gameplay")).to_be_hidden()
    expect(map_button(page, "Отменить")).to_be_visible()
    map_button(page, "Отменить").click()
    page.get_by_role("button", name="Игра", exact=True).click()
    expect(hud).to_be_visible()
    expect(distance).to_have_count(0)
    expect(hud.locator("[aria-current]")).to_have_count(0)
    hud.get_by_role("button", name="Мэрия", exact=True).click()
    map_button(page, "Построить маршрут").click()
    expect(page.locator(".route-distance")).to_have_text("420 м")
    map_button(page, "Убрать телефон").click()
    expect(distance).to_have_text("420 м")
    assert_assets(page, "#gameplay img")
    page.keyboard.press("Escape")
    expect(map_button(page, "Отменить")).to_be_visible()
    map_button(page, "Отменить").click()
    for name, meters in [("Больница", "430 м"), ("АЗС", "450 м"), ("Активное задание", "900 м")]:
        map_button(page, name).click()
        map_button(page, "Построить маршрут").click()
        map_button(page, "Убрать телефон").click()
        expect(distance).to_have_text(meters)
        assert_assets(page, "#gameplay img")
        page.get_by_role("button", name="Телефон", exact=True).click()
        map_button(page, "Отменить").click()

    reset_phone(page)
    open_app(page, "Сообщения")
    expect(page.get_by_text("Alex_Gamer", exact=True)).to_be_visible()
    page.get_by_text("Alex_Gamer", exact=True).click()
    expect(page.locator("#page")).to_have_attribute("data-view", "chat")
    for label, view in [("Контакты", "contacts"), ("Задания", "tasks"), ("Гараж", "garage"),
                        ("Маркет", "market"), ("Почта", "mail"), ("Недвижимость", "estate"), ("Камера", "camera")]:
        reset_phone(page)
        open_app(page, label)
        expect(page.locator("#page")).to_have_attribute("data-view", view)
        assert_assets(page, "#page img")
    reset_phone(page)
    open_app(page, "Карта")
    map_button(page, "Магазин одежды").click()
    map_button(page, "Построить маршрут").click()
    page.get_by_role("button", name="Геймпад", exact=True).click()
    map_button(page, "Убрать телефон").click()
    expect(hud.locator(".game-focus")).to_have_attribute("aria-label", "Магазин одежды")
    page.locator("body").press("Enter")
    expect(map_button(page, "Отменить")).to_be_visible()
    expect(page.get_by_role("button", name="Геймпад", exact=True)).to_have_attribute("aria-pressed", "true")

    phone = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, reduced_motion="reduce")
    setup(phone)
    phone.get_by_role("button", name="Игра", exact=True).tap()
    expect(phone.locator("#gameplay")).to_be_visible()
    box = phone.locator("#gameplay").bounding_box()
    assert box["x"] >= 0 and box["x"] + box["width"] <= 390
    phone.locator("#gameplay-minimap").get_by_role("button", name="Магазин одежды").tap()
    expect(map_button(phone, "Построить маршрут")).to_be_visible()
    phone.set_viewport_size({"width": 844, "height": 390})
    map_button(phone, "Построить маршрут").tap()
    map_button(phone, "Убрать телефон").tap()
    expect(phone.locator(".hud-distance")).to_have_text("900 м")
    assert_assets(phone, "#gameplay img")
    animated = browser.new_page(viewport={"width": 1000, "height": 900})
    animated.add_init_script("""
        window.padButtons = Array.from({length: 17}, () => ({pressed: false}));
        Object.defineProperty(navigator, "getGamepads", {
          value: () => [{buttons: window.padButtons, axes: [0, 0, 0, 0]}]
        });
    """)
    setup(animated)
    open_app(animated, "Карта")
    map_button(animated, "Магазин одежды").click()
    map_button(animated, "Построить маршрут").click()
    animated.get_by_role("button", name="Геймпад", exact=True).click()
    map_button(animated, "Убрать телефон").click()
    animated.evaluate("window.padButtons[0].pressed = true")
    expect(animated.locator("#gameplay")).to_be_hidden()
    animated.evaluate("window.padButtons[0].pressed = false")
    expect(map_button(animated, "Отменить")).to_be_visible()
    map_button(animated, "Убрать телефон").click()
    animated.evaluate("window.padButtons[1].pressed = true")
    expect(animated.locator("#gameplay")).to_be_hidden()
    animated.evaluate("window.padButtons[1].pressed = false")
    expect(map_button(animated, "Отменить")).to_be_visible()
    map_button(animated, "Отменить").click()
    animated.get_by_role("button", name="Игра", exact=True).click()
    expect(animated.locator(".hud-distance")).to_have_count(0)
    browser.close()

assert not errors, errors
print("OK: 5 route scenes, route retention when closing the phone and explicit cancellation, gamepad focus, touch, app navigation and asset loading.")
