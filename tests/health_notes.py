"""Run in the next browser simulation phase with python3 tests/health_notes.py."""

from playwright.sync_api import sync_playwright

from play import Player


def check(p):
    p.start()
    warning = p.page.locator("#status .health-loss")
    down = p.page.locator('#status [data-stat="hp"] [data-trend="down"]')

    def set_state(**values):
        p.js("""values => {
            Object.assign(S, {hp:80, bleed:0, sick:0, hunger:80, water:80, heat:80, energy:80}, values);
            paintHud();
        }""", values)

    set_state(hp=35, sick=36)
    assert not warning.count() and not down.count()
    assert p.page.locator("#status .fever").is_visible()
    set_state(hp=40.05, sick=36)
    assert "Illness" in warning.text_content()
    p.js("G.advance(1); paintHud()")
    assert p.js("S.hp === 40 && S.sick > 0")
    assert not warning.count() and not down.count()
    set_state(hp=40, sick=36, bleed=1)
    assert "Bleeding" in warning.text_content() and "Illness" not in warning.text_content()
    for key, cause in (("water", "Dehydration"), ("energy", "Exhaustion"),
                       ("hunger", "Starvation"), ("heat", "Freezing")):
        set_state(**{key: 0})
        assert cause in warning.text_content() and down.is_visible()
    set_state(sick=36, bleed=1, hunger=0, water=0, heat=0, energy=0)
    for cause in ("Bleeding", "Illness", "Starvation", "Dehydration", "Freezing", "Exhaustion"):
        assert cause in warning.text_content() and down.is_visible()
    assert warning.evaluate("el => el.scrollWidth <= el.clientWidth + 1")
    if p.touch:
        warning.tap()
    else:
        warning.click()
    p.mode("aid")
    p.click("close")
    p.mode("play")
    set_state(hp=50)
    assert not warning.count() and not down.count()


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            for touch in (False, True):
                check(Player(browser, touch=touch))
        finally:
            browser.close()
