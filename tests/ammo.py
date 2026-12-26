"""Check the attack toolbar on desktop and touch with python3 tests/ammo.py."""

from playwright.sync_api import sync_playwright

from play import Player


def check(p):
    p.start()
    attack = p.page.locator('#toolbar [data-a="attack"]')
    badge = attack.locator(".ammo-count")
    assert not badge.count()
    p.js("""() => {
        for (const i of ['pack', 'bow', 'catapult', 'bolt', 'bolt', 'pellet', 'pellet']) {
            if (!G.give(G.create(i, 'Range', 100, 100, 0, false))) throw Error('No space for ' + i);
        }
        G.tool('bolt').d = 0;
        G.equip(G.tool('bow'));
        S.beasts = [{p: Coast.neighbours(S.p).find(q => G.visible(q) && G.pass(q)), type:'hare', hp:1}];
        play();
    }""")
    assert badge.is_visible() and badge.text_content() == "1"
    assert "Steel bolt × 1" in attack.get_attribute("aria-label")
    p.click("attack")
    p.mode("play")
    assert badge.text_content() == "0" and "empty" in badge.get_attribute("class")
    p.js("G.equip(G.tool('catapult')); play()")
    assert badge.text_content() == "2" and "empty" not in badge.get_attribute("class")
    p.js("G.equip(G.tool('knife')); play()")
    assert not badge.count()
    p.mode("play")


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            for touch in (False, True):
                check(Player(browser, touch=touch))
        finally:
            browser.close()
