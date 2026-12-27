"""Seller introduction, task sources, map links and saves on desktop and touch."""

from play import Player, sync_playwright


def tasks(p):
    p.start()
    p.click("book")
    p.click("tab:tasks")
    p.mode("book")
    page = p.page.locator("#task-pages")
    rows = page.locator(".task-row")
    assert "No tasks yet" in page.inner_text() and not rows.count()
    p.click("close")

    def visit(z):
        p.js("""z => {
            const seller = G.world.marks[z * 4 + 2];
            S.p = seller + Coast.W;
            S.beasts = [];
            S.rules.live = false;
            G.reveal();
            play();
            interact(seller);
        }""", z)
        p.mode("trade")

    visit(0)
    advice = p.page.locator(".seller-advice")
    assert advice.evaluate("el => el.open")
    copy = advice.inner_text().lower()
    for phrase in ["claim building", "seal the roof", "catch a cold", "energy"]:
        assert phrase in copy
    p.click("tab:tasks")
    p.mode("book")
    assert rows.count() == 3
    assert "Josie Finch" in page.inner_text()
    assert page.evaluate("el => el.scrollWidth <= el.clientWidth + 1")
    p.click("close")
    visit(0)
    assert not advice.evaluate("el => el.open")
    p.click("close")
    visit(1)
    p.click("close")
    p.click("book")
    p.click("tab:tasks")
    assert rows.count() == 4 and "Len Firth" in page.inner_text()
    p.click("point:" + str(p.js("G.world.marks[6]")))
    p.mode("map")
    p.click("close")
    p.click("pause")
    p.page.reload()
    p.click("continue")
    p.click("book")
    p.click("tab:tasks")
    p.mode("book")
    assert rows.count() == 4 and "Josie Finch" in page.inner_text()


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for touch in (False, True):
            player = Player(browser, touch)
            try:
                tasks(player)
                print("PASS · task journal ·", "touch" if touch else "mouse", flush=True)
            finally:
                player.page.context.close()
        browser.close()
