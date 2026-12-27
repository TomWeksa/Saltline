"""Sleep menu and one-shot bedside scene. Run in the next simulation phase."""
from play import Player, sync_playwright


def night(p):
    p.start()
    tea = p.js("""() => {
        opts.reduce = false;
        Object.assign(S, {t: 21*60, p:G.world.start-1, water:55, hunger:95, energy:40, beasts:[]});
        S.rules.peace = true;
        S.rules.live = false;
        const extra = Object.assign(G.create('tea','Tea tin',100,100,0,false),
            {dish:'Bramble tea',meal:'supplies'});
        if (!G.give(extra)) throw Error('Find room for the drink');
        const sky = {...G.climate(), temp:15, weather:'clear'};
        G.climate=()=>sky;
        play();
        return extra.n;
    }""")
    p.click("rest")
    p.mode("rest")
    assert "Bedtime now" in p.page.locator(".bed-window").text_content()
    p.page.locator("#bedTea").select_option(str(tea))
    assert "Keen eye" in p.page.locator(".bed-hint").text_content()
    assert p.js("n => !!G.item(n) && S.t===1260", tea)
    sleep = p.button("sleep:8")
    if p.touch:
        sleep.tap()
    else:
        sleep.click()
    p.mode("sleeping")
    assert p.page.locator("#nightfall canvas").is_visible()
    assert "Bramble tea" in p.page.locator(".night-caption").text_content()
    if p.touch:
        p.click("skipnight")
    else:
        p.key("Escape")
    p.mode("play")
    assert p.js("n => S.wellRested && S.meal==='supplies' && S.t===1740 && !G.item(n)", tea)
    assert not p.page.locator("#nightfall canvas").count()
    p.js("opts.reduce=true")
    p.click("rest")
    p.click("sleep:1")
    p.mode("play")
    assert p.js("!S.wellRested && !S.meal && S.t===1800")


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for touch in (False, True):
            player = Player(browser, touch)
            try:
                night(player)
            finally:
                player.page.context.close()
        browser.close()
