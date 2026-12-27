"""Bedside zoom, tea, skipping and wake-up. Run in the next simulation phase."""
from play import Player, sync_playwright


def camera(p):
    return p.js("[opts.zoom, cam.zoom, cam.width, cam.height, cam.left, cam.top, S.p]")


def turn_in(p, hours, target):
    """Use the live camera and the coordinates of the fixture, independent of scene state."""
    before = camera(p)
    p.js("""q => {
        const canvas = document.getElementById('world');
        const x = Coast.x(q)*32 + 16, y = Coast.y(q)*32 + 16;
        const frames = window.sleepFrames = [];
        function sample() {
            if (mode === 'sleeping') {
                const dx = x - cam.left - cam.width / 2;
                const dy = y - cam.top - cam.height / 2;
                frames.push({
                    width:cam.width, height:cam.height, dx, dy,
                    world:cam.el === canvas && canvas.isConnected && !canvas.hidden,
                    zoom:opts.zoom,
                });
            } else if (frames.length || mode !== 'rest') return;
            requestAnimationFrame(sample);
        }
        sample();
    }""", target)
    button = p.button(f"sleep:{hours}")
    if p.touch:
        button.tap()
    else:
        button.click()
    p.mode("sleeping")
    assert p.page.locator("#world").is_visible()
    assert not p.page.locator("#nightfall canvas").count()
    # The Home Quay bunk is one full tile west of the survivor. A zoom
    # centred on Mae instead of the bed must fail even in widescreen.
    p.page.wait_for_function("""width => sleepFrames.some(f =>
        f.width < width * 0.6 && Math.abs(f.dx) <= 16 && Math.abs(f.dy) <= f.height * 0.15
    )""", arg=before[2])
    return before


def woke(p, before, reduced=False):
    p.page.wait_for_function("mode === 'play'")
    p.mode("play")
    assert p.page.locator("#nightfall").is_hidden()
    assert camera(p) == before
    frames = p.js("window.sleepFrames")
    assert all(f["world"] and f["zoom"] == before[0] for f in frames)
    sizes = {(f["width"], f["height"]) for f in frames}
    if reduced:
        assert len(sizes) == 1
        assert len({(f["dx"], f["dy"]) for f in frames}) == 1
    else:
        assert len(sizes) > 2, "Expected a gradual approach to the bed"


def night(p):
    p.start()
    tea, bed = p.js("""() => {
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
        setWorldScale(0.6);
        return [extra.n, G.near('bed', 1)[0]];
    }""")
    p.page.wait_for_function("cam.hero.p === S.p && !cam.hero.moving")
    assert p.js("q => q === S.p - 1 && G.get(q).k === 'bed'", bed)
    p.click("rest")
    p.mode("rest")
    assert "Bedtime now" in p.page.locator(".bed-window").text_content()
    p.page.locator("#bedTea").select_option(str(tea))
    assert "Keen eye" in p.page.locator(".bed-hint").text_content()
    assert p.js("n => !!G.item(n) && S.t===1260", tea)
    before = turn_in(p, 8, bed)
    assert "Bramble tea" in p.page.locator(".night-caption").text_content()
    if p.touch:
        p.click("skipnight")
    else:
        p.key("Escape")
    woke(p, before)
    assert p.js("n => S.wellRested && S.meal==='supplies' && S.t===1740 && !G.item(n)", tea)

    p.js("opts.reduce=true")
    p.click("rest")
    before = turn_in(p, 1, bed)
    woke(p, before, reduced=True)
    assert p.js("!S.wellRested && !S.meal && S.t===1800")

    # The tent takes precedence over the adjacent bed. Let the whole
    # sequence play through to check the return to the walking camera.
    tent = p.js("""() => {
        opts.reduce = false;
        G.change(S.p, {k:'tent', action:'tent', roll:G.create('tent','Camp',100,100,0,false)});
        play();
        return S.p;
    }""")
    assert p.js("G.restMode() === 'bivvy' && !!G.near('bed', 1)")
    p.click("rest")
    before = turn_in(p, 1, tent)
    woke(p, before)
    assert p.js("S.t === 1860 && G.campAt()?.roll.d > 0")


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
