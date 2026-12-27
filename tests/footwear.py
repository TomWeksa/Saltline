"""Run with python3 tests/footwear.py [dist/Saltline.html] during a simulation phase."""

from play import Player, sync_playwright


def footwear(p):
    p.start()
    js, click = p.js, p.click
    bag, first, second, socks = js("""() => {
        const bag = G.create('pack', 'Boot test', 100, 100);
        if (!G.give(bag)) throw Error('Fixture pack did not fit');
        const add = (i) => {
            const o = G.create(i, 'Boot test', 100, 100);
            if (!G.give(o) || !G.moveItem(o, bag)) throw Error('Fixture clothing did not fit');
            return o.n;
        };
        return [bag.n, add('boots'), add('boots'), add('socks')];
    }""")
    click("pack")
    click(f"openbag:{bag}")
    for pair, spare in ((first, second), (second, first)):
        click(f"inspect:{pair}")
        click(f"equip:{pair}")
        p.mode("pack")
        assert js("selected") == pair and js("openBagId") == bag
        assert js("G.equipped('feet').n") == pair
        assert js("n => !G.item(n).bagId && Stock.hardSoles(G.item(n))", pair)
        assert js("n => G.containers().some(b=>b.n===G.item(n).bagId)", spare)
        assert "Work boots" in p.page.locator(".wearing-now .sel").text_content()
        assert "Remove" in p.button(f"equip:{pair}").text_content()
    click("invtab:Wear")
    assert p.page.locator(f'.wearing-now [data-a="inspect:{second}"]').count() == 1
    assert p.page.locator(f'.wearing-now [data-a="inspect:{first}"]').count() == 0
    # Only the worn pair is damaged and soaked. The spare has the same name.
    js("n => Object.assign(G.item(n), {d: 23.65, w: 80})", second)
    click("close")
    p.mode("play")
    assert p.page.locator('#body-icon [data-footwear="boots"]').is_visible()
    icon = p.page.locator('#body-icon [data-slot="feet"]')
    assert "Work boots" in icon.locator("title").first.text_content()
    assert icon.locator("image").first.is_visible()
    assert icon.locator('[data-channel="condition"]').get_attribute("data-value") == "24"
    assert icon.locator('[data-channel="wetness"]').is_visible()
    if p.touch:
        click("bodyView")
    else:
        p.key("q")
    p.mode("weather")
    feet = p.page.locator('button.body-slot[data-slot="feet"]')
    assert "Work boots" in feet.text_content()
    assert feet.locator('[data-channel="condition"]').get_attribute("data-value") == "24"
    assert "Damaged" in feet.locator(".item-condition").text_content()
    assert "Soaked" in feet.locator(".item-moisture").text_content()
    assert feet.evaluate("el => el.scrollWidth <= el.clientWidth + 1")
    if p.touch:
        feet.tap()
    else:
        feet.click()
    p.mode("pack")
    assert js("selected") == second
    click("close")
    click("weather")
    click("clothes")
    click("dressSlot:feet")
    click(f"dressPick:{socks}")
    assert js("S.kit.feet") == second
    assert "Preview" in p.page.locator(".change-note").text_content()
    click("dressWear")
    assert js("S.kit.feet") == socks
    assert p.page.locator('.wardrobe [data-footwear="socks"]').is_visible()
    assert "Wool socks" in p.page.locator('.layer.current[data-a="dressSlot:feet"]').text_content()
    click("close")
    p.mode("weather")
    assert "Wool socks" in feet.text_content()
    assert feet.locator('[data-channel="condition"]').get_attribute("data-value") == "100"
    assert feet.locator('[data-channel="warmth"]').is_visible()
    assert "Dry" in feet.locator(".item-moisture").text_content()
    click("close")
    p.mode("play")
    assert p.page.locator('#body-icon [data-footwear="socks"]').is_visible()
    assert "Wool socks" in icon.locator("title").first.text_content()
    assert icon.locator('[data-channel="condition"]').get_attribute("data-value") == "100"
    assert icon.locator('[data-channel="wetness"]').count() == 0
    click("pack")
    click(f"inspect:{socks}")
    click(f"equip:{socks}")
    click("close")
    assert js("!G.equipped('feet')")
    assert p.page.locator("#body-icon [data-footwear]").count() == 0
    assert icon.count() == 0
    assert not p.errors, p.errors


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for touch in (False, True):
            player = Player(browser, touch=touch)
            try:
                footwear(player)
            finally:
                player.page.close()
        browser.close()
