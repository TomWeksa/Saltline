"""Bedside framing, tea, fading light and wake-up. Run in the next simulation phase."""
from play import Player, sync_playwright


def camera(p):
    return p.js("[opts.zoom, cam.zoom, cam.width, cam.height, cam.left, cam.top, S.p]")


def observe_drinks(p):
    # Sound is frozen. A non-pausing Chromium logpoint leaves the live audio intact.
    p.js("window.bedSipCalls = []")
    session = p.page.context.new_cdp_session(p.page)
    session.send("Debugger.enable")
    play = session.send("Runtime.evaluate", {"expression": "Sound.play"})["result"]
    session.send("Debugger.setBreakpointOnFunctionCall", {
        "objectId": play["objectId"],
        "condition": """arguments[0] === 'drink' &&
            (window.bedSipCalls.push({mode, lift:cam.night?.cup?.lift, tip:cam.night?.cup?.tip}), false)""",
    })
    return session


def select_tea(p, tea):
    picker = p.page.locator("#bedTea")
    steam = p.page.locator(".bed-drink.steaming")
    assert not steam.count()
    picker.select_option(str(tea))
    assert steam.is_visible()
    picker.select_option("")
    assert not steam.count()
    picker.select_option(str(tea))
    assert steam.is_visible()
    assert "Keen eye" in p.page.locator(".bed-hint").text_content()
    assert p.js("n => !!G.item(n) && !bedSipCalls.length", tea)


def turn_in(p, hours, target):
    """Use the live camera and the coordinates of the fixture, independent of scene state."""
    before = camera(p)
    p.js("""q => {
        const canvas = document.getElementById('world');
        const x = Coast.x(q)*32 + 16, y = Coast.y(q)*32 + 16;
        const frames = window.sleepFrames = [];
        window.sleepDuration = null;
        let start;
        function sample() {
            if (mode === 'sleeping') {
                const dx = x - cam.left - cam.width / 2;
                const dy = y - cam.top - cam.height / 2;
                const {cup, dim, black, waking, view, focus} = cam.night;
                start ??= cam.night.start;
                frames.push({
                    elapsed:performance.now()/1000 - start, dim, black, waking, focus,
                    width:cam.width, height:cam.height, dx, dy,
                    world:cam.el === canvas && canvas.isConnected && !canvas.hidden,
                    zoom:opts.zoom,
                    fire:view.lights.get(G.world.start + 1 - Coast.W)?.fireUntil > view.minute,
                    cup:cup ? [cup.lift, cup.tip, cup.set] : null,
                });
            } else if (frames.length || mode !== 'rest') {
                if (frames.length) window.sleepDuration = performance.now()/1000 - start;
                return;
            }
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
    # The Home Quay bunk is a full tile west of Mae. The camera should
    # settle near the bunk while keeping a broad view of the surroundings.
    p.page.wait_for_function("""width => sleepFrames.some(f =>
        f.focus > 0.98 && f.width < width && Math.abs(f.dx) <= 16 && Math.abs(f.dy) <= f.height * 0.15
    )""", arg=before[2])
    return before


def woke(p, before, reduced=False, tea=False, skipped=False):
    p.page.wait_for_function("mode === 'play' && sleepDuration !== null", timeout=22000)
    p.mode("play")
    assert p.page.locator("#nightfall").is_hidden()
    assert camera(p) == before
    frames = p.js("window.sleepFrames")
    assert all(f["world"] and f["zoom"] == before[0] for f in frames)
    assert min(max(f["width"], f["height"]) for f in frames) >= 5 * 32
    duration = p.js("window.sleepDuration")
    expected = 1.25 if reduced else 15.06 if tea else 10.14
    if skipped:
        assert duration < expected - 1
    else:
        assert expected - 0.1 <= duration < expected + 1.5, duration
        if not reduced:
            # The light fades gradually before blackout, then the new
            # world time is visible as the camera returns to walking view.
            fade = [f["elapsed"] for f in frames if not f["waking"] and 0 < f["dim"] < 1]
            assert fade and fade[-1] - fade[0] > 1
            assert any(f["black"] > 0.95 for f in frames)
            assert any(f["waking"] and 0.05 < f["black"] < 0.95 for f in frames)
            assert frames[-1]["waking"] and frames[-1]["black"] < 0.1
    sizes = {(f["width"], f["height"]) for f in frames}
    if reduced:
        assert len(sizes) == 1
        assert len({(f["dx"], f["dy"]) for f in frames}) == 1
    else:
        assert len(sizes) > 2, "Expected a gradual approach to the bed"
    cups = [f["cup"] for f in frames]
    sounds = p.js("window.bedSipCalls.splice(0)")
    if not tea:
        assert all(cup is None for cup in cups) and not sounds
        return
    assert len(sounds) == 1 and sounds[0]["mode"] == "sleeping", sounds
    assert sounds[0]["lift"] > 0.8 and sounds[0]["tip"] > 0, sounds
    if reduced:
        assert len({tuple(cup) for cup in cups}) == 1
        lift, tip, settled = cups[0]
        assert lift > 0.9 and tip > 0.9 and settled == 0
        return
    # Compare actual poses in order, without assuming a particular frame rate.
    assert cups[0] == [0, 0, 0]
    lifted = next(i for i, cup in enumerate(cups) if cup[0] > 0.5 and cup[1] == 0)
    sip = next(i for i, cup in enumerate(cups) if cup[1] > 0.9)
    down = next(i for i, cup in enumerate(cups) if cup[2] > 0.98)
    assert lifted < sip < down
    assert cups[sip][0] > 0.9 and cups[down][:2] == [0, 0]
    assert frames[sip]["elapsed"] >= 4 and frames[down]["elapsed"] >= 6.5
    assert all(f["fire"] for f in frames if not f["waking"])


def night(p):
    p.start()
    sound_log = observe_drinks(p)
    tea, bed = p.js("""() => {
        opts.reduce = false;
        Object.assign(S, {t: 21*60, p:G.world.start-1, water:55, hunger:95, energy:40, beasts:[]});
        S.rules.peace = true;
        S.rules.live = false;
        const fire = G.world.start + 1 - Coast.W;
        G.change(fire, {...G.get(fire), fireUntil:S.t + 25});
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
    select_tea(p, tea)
    assert p.js("n => !!G.item(n) && S.t===1260", tea)
    before = turn_in(p, 8, bed)
    assert "Bramble tea" in p.page.locator(".night-caption").text_content()
    if p.touch:
        p.page.wait_for_function("sleepFrames.some(f => f.cup?.[2] > 0.98)")
        p.click("skipnight")
    woke(p, before, tea=True, skipped=p.touch)
    assert p.js("n => S.wellRested && S.meal==='supplies' && S.t===1740 && !G.item(n)", tea)
    assert p.js("G.get(G.world.start + 1 - Coast.W).fireUntil <= S.t")

    p.js("opts.reduce=true")
    p.click("rest")
    before = turn_in(p, 1, bed)
    woke(p, before, reduced=True)
    assert p.js("!S.wellRested && !S.meal && S.t===1800")

    # The tent takes precedence over the adjacent bed. Try both keyboard
    # cancellation and a full unskipped sequence without a drink.
    tent = p.js("""() => {
        opts.reduce = false;
        G.change(S.p, {k:'tent', action:'tent', roll:G.create('tent','Camp',100,100,0,false)});
        play();
        return S.p;
    }""")
    assert p.js("G.restMode() === 'bivvy' && !!G.near('bed', 1)")
    p.click("rest")
    before = turn_in(p, 1, tent)
    if not p.touch:
        p.key("Escape")
    woke(p, before, skipped=not p.touch)
    assert p.js("S.t === 1860 && G.campAt()?.roll.d > 0")

    # Reduced motion keeps one still sip in the tent and consumes one serving.
    extra = p.js("""() => {
        opts.reduce = true;
        Object.assign(S, {water:85, hunger:95, energy:40});
        const tea = Object.assign(G.create('tea','Tea tin',100,100,0,false), {meal:'supplies'});
        if (!G.give(tea)) throw Error('No room for the second drink');
        return tea.n;
    }""")
    p.click("rest")
    select_tea(p, extra)
    before = turn_in(p, 8, tent)
    woke(p, before, reduced=True, tea=True)
    assert p.js("n => !G.item(n) && S.meal==='supplies' && S.t===2340", extra)
    sound_log.detach()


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
