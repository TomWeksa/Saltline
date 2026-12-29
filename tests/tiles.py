"""Coast travel and live inspection. Run with the same arguments as play.py."""
from play import Player, sync_playwright


def inspect_tile(u, p, *labels):
    with u.held_tile(p) as card:
        facts = card.text_content()
        for label in labels:
            assert label in facts, (label, facts)
        return facts


def coast(u):
    js, page = u.js, u.page
    # This pier section has no walkable flat beside the second deep tile.
    pier, w = js("[G.world.start+5*Coast.W+1,Coast.W]")
    for chart in (False, True):
        js("p=>{S.beasts=[]; S.steps=25; S.p=p; G.reveal(); play()}", pier)
        if chart:
            assert js("G.give(G.create('raft','Fixture',100,100))")
            js("G.tool('raft').d=0")
        time = js("S.t")
        for delta in (1, 2, 1 + 3*w):
            if chart:
                js("p=>map(p)", pier + delta)
                u.click("go")
            else:
                u.tile(pier + delta)
            page.wait_for_function("!route.length")
            u.mode("play")
            assert "coracle" in page.locator("#notices").text_content()
            if delta <= 2:
                assert js("[S.p,S.t]") == [pier, time], (chart, delta, pier, time, js("[S.p,S.t]"))
                u.key("ArrowRight")
                assert js("[S.p,S.t]") == [pier, time], (chart, delta, pier, time, js("[S.p,S.t]"))
                u.mode("play")
            else:
                assert js("p=>range(S.p,p)===1 && G.ground!=='w'", pier + delta)
                assert js("S.t") > time
    print("Water, banks and chart passed", "touch" if u.touch else "desktop")


def crossings(u):
    js, key = u.js, u.key
    before = js("S.t")
    key("f")
    u.mode("play")
    assert js("S.t") == before and not u.button("cast").count()
    key("r")
    u.mode("rest")
    u.click("fill")
    assert js("!!G.tool('brine')") and js("S.t") == before + 3
    key("r")
    u.mode("rest")
    key("Escape")
    js("""S.p=G.world.start-1; play()""")
    u.tile(js("S.p-1"))
    u.mode("rest")
    key("Escape")
    js("S.p=G.world.start+4*Coast.W+1; play()")
    u.tile(js("S.p+4*Coast.W"))
    key("Escape")
    u.mode("play")
    assert js("!route.length && goal===null")
    js("""G.change(S.p+1,{k:'bag',items:[G.create('wood','Fixture',100,100)]}); play()""")
    u.tile(js("S.p+1"))
    u.mode("loot")
    key("Escape")
    js("G.change(S.p+1,null); S.heat=60; play()")

    def step(minutes, *labels, penalty=0):
        p, start, heat, rain, coat, leaky, shallows, waders = js("""(()=>{
            const c=G.conditions('walk',G.climate(),undefined,S.p+1)
            return [S.p+1,S.t,S.heat,c.rain,c.rainproof,c.leaky,c.shallows,c.waders]
        })()""")
        facts = inspect_tile(u, p, f"{minutes} min / tile", *labels)
        for exposure, active, protected in (("Rain", rain, coat), ("Wading", shallows, waders)):
            label = exposure + " protection"
            if active:
                state = "Waterproof" if protected else "Not waterproof"
                if exposure == "Rain" and leaky:
                    state = "Leaky seams"
                assert label + state in facts, facts
            else:
                assert label not in facts, facts
        key("ArrowRight")
        assert js("[S.p,S.t]") == [p, start+minutes], facts
        change = js("S.heat") - heat + penalty
        trend = "Warming" if change > 0 else "Cooling" if change < 0 else "Steady"
        assert trend in facts and " / h" not in facts, (facts, change)

    js("S.p--; play()")
    step(1, "Walk")
    inspect_tile(u, js("S.p+1"), "Coracle required")
    js("S.bag.find(o=>o.i==='raft').d=100; play()")
    step(3, "Paddle")
    assert js("G.give(G.create('motor','Fixture',100,100))")
    js("play()")
    step(1, "Outboard")
    js("S.p=G.world.start+3*Coast.W+4; S.t=720; play()")
    step(1, "Low · Exposed")
    js("S.t=450; S.stealth=true; play()")
    step(4, "High · Flooded", "Wade")
    js("""S.stealth=false; S.p=G.world.marks[26];
          for(let i=1;i<=4;i++){G.change(S.p+i,null); G.world.ground[S.p+i]=i===3?'t':'u'}
          G.reveal(); play()""")
    step(3, "Cold water", "Chilling", penalty=6)
    assert js("G.give(G.create('waders','Fixture',100,100)) && G.equip(G.tool('waders'))")
    js("play()")
    step(1, "Wade")
    step(1, "Mist filtered")
    assert js("S.sick>0")
    js("for(let i=0;i<7;i++) S.bag.push(G.create('motor','Fixture',100,100)); play()")
    assert js("G.load().ratio>1")
    step(3, "Wade")
    js("S.bag.splice(-7)")
    print("Crossings, interactions and terrain costs passed")


def survey(u):
    page, js = u.page, u.js
    p, w = js("""S.t=6600; S.p=G.world.start; G.reveal()
        G.change(S.p-1,{k:'chest',pool:'timber',renew:true,opened:1,items:[],nickname:'Workshop'})
        G.change(S.p+1,{k:'garden',built:true,crop:'kale',growth:33,moist:90})
        G.change(S.p+Coast.W,{k:'net',built:true,trap:{due:S.t+61}})
        S.beasts=[{type:'dog',p:S.p+Coast.W+1,hp:6,max:10,anger:1}]
        // The earlier pier crossing permanently uncovered part of the east bank.
        G.change(S.p+24,{k:'chest',pool:'timber',nickname:'Hidden'})
        play(); clearTimeout(lazy); save(); setWorldScale(0.15); clearTimeout(zoomSave)
        window.before=JSON.stringify([S,localStorage]); [S.p,Coast.W]""")
    inspect_tile(u, p-w-1, "Unsearched")
    inspect_tile(u, p-1, "Workshop", "New salvage")
    inspect_tile(u, p+1, "33%", "90%")
    inspect_tile(u, p+w+1, "Alert", "6 / 10")
    assert js("!G.visible(S.p+24)")
    assert "Hidden" not in inspect_tile(u, p+24, "Survey radius")
    with u.held_tile(p+w) as card:
        assert "2 h left" in card.text_content()
        assert js("before===JSON.stringify([S,localStorage]) && !G.get(S.p-Coast.W-1).items")
        js("S.t++")
        page.wait_for_function("!$('#inspect').hidden && $('#inspect').textContent.includes('1 h left')")
    u.key("0")
    js("S.beasts=[]; S.t=6600; S.p=G.world.lots[9].tiles.find(p=>G.roofGap(p)&&G.pass(p)); G.reveal(); play()")
    hole = js("S.p")
    inspect_tile(u, hole, "Roof leaking here", "Rain protection", "Leaky seams")
    inspect_tile(u, js("G.lotAt().tiles.find(p=>!G.roofGap(p)&&G.pass(p)&&G.visible(p))"), "Under cover")
    for job in ("claim", "roof", "stove", "stoke"):
        assert js("""job=>{
            for (const [i,n] of Object.entries(G.basePlans()[job].req))
                for(let j=0;j<n;j++) G.give(G.create(i,'Fixture',100,100))
            return G.fitBase(job)
        }""", job), job
        js("play()")
        if job == "roof":
            assert "Rain protection" not in inspect_tile(u, hole, "Under cover")
    js("S.heat=42; S.damp=60; play()")
    inspect_tile(u, hole, "Warmth · heated", "Warming")
    for label in ("Under cover", "Warming", "Drying"):
        assert label in page.locator("#env").text_content()
    print("Inspection, sight, live updates and shelter passed")


def pointer(u):
    page, js = u.page, u.js
    p, t = js("S.p=G.world.start+4*Coast.W; G.reveal(); play(); [S.p,S.t]")
    with u.held_tile(p+1):
        assert js("!route.length && !$('#inspect').hidden")
    assert js("[S.p,S.t]") == [p,t]
    assert js("mode==='play' && !route.length && goal===null && $('#tileOrders').hidden")
    # Hover still aims a furniture move or placement, without opening any details.
    page.mouse.move(805, 360)
    assert js("$('#inspect').hidden")
    u.key("ArrowDown")
    u.tile_centre(js("S.p"))
    assert js("cam.aim===cam.coord(805,360)")
    u.key("=")
    assert js("cam.aim===cam.coord(805,360)")
    u.key("0")
    # At the same aspect ratio the canvas backing resolution stays constant.
    page.set_viewport_size({"width": 1024, "height": 576})
    js("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))")
    assert js("cam.aim===cam.coord(805,360)"), js("[cam.aim,cam.coord(805,360)]")
    assert js("$('#inspect').hidden")
    page.mouse.move(2, 285)
    page.mouse.down()
    for x in (2, 1021):
        page.mouse.move(x, 285)
        assert js("""x=>{const r=$('#inspect').getBoundingClientRect();
                return cam.aim===cam.coord(x,285) && r.width && r.left>=0 && r.right<=innerWidth &&
                       r.top>=0 && r.bottom<=innerHeight}""", x)
    page.mouse.up()
    assert js("$('#inspect').hidden && !route.length && !S.haul")
    js("building='garden'; play()")
    inspect_tile(u, js("S.p"), "Cannot place")
    u.key("Escape")
    print("Stationary focus, zoom, resize, edges and placement passed")


def gestures(u):
    js, page = u.js, u.page
    p, t = js("""S.p=G.world.start; S.beasts=[]; S.t=450; G.reveal(); play(); [S.p,S.t]""")
    tap = page.touchscreen.tap
    cdp = page.context.new_cdp_session(page)

    def gesture(event, *points):
        cdp.send("Input.dispatchTouchEvent", {"type": event, "touchPoints": [
            {"x": x, "y": y, "id": i} for i,(x,y) in enumerate(points)]})

    # Releasing one finger leaves just the available actions. A slow pair
    # of taps, changing targets and comparing tiles should incur no cost.
    tap(*u.tile_centre(p-1))
    page.wait_for_timeout(520)
    assert js("TileInspector.focused()===S.p-1 && !route.length && $('#inspect').hidden")
    assert js("!$('#tileOrders').hidden")
    tap(*u.tile_centre(p-1))
    tap(*u.tile_centre(p+1))
    assert js("[S.p,S.t]") == [p,t]
    u.click("unfocus")
    gesture("touchStart", u.tile_centre(p+1))
    page.wait_for_function("cam.aim===S.p+1 && !$('#inspect').hidden")
    gesture("touchMove", u.tile_centre(p-1))
    page.wait_for_function("cam.aim===S.p-1 && !$('#inspect').hidden")
    gesture("touchEnd")
    assert js("TileInspector.focused()===S.p-1 && !route.length && $('#inspect').hidden")
    assert js("!$('#tileOrders').hidden")
    assert js("[S.p,S.t]") == [p,t]
    u.click(f"tileOrder:{p-1}:walk")
    page.wait_for_function("p=>S.p===p",arg=p-1)
    u.tile(p)
    page.wait_for_function("p=>S.p===p",arg=p)

    # No automatic touch attacks, even on a quick pair of taps.
    js("S.beasts=[{type:'dog',p:S.p+1,hp:6,max:10,anger:0}]; play()")
    stamp = js("S.t")
    u.tile(p+1)
    assert js("S.t") == stamp and js("S.beasts[0].hp===6 && !route.length && $('#inspect').hidden")
    assert u.button(f"tileOrder:{p+1}:attack").count()
    u.click("unfocus")
    js("S.beasts=[]")

    # A bag on the ground is both a container and a place to stand.
    js("G.change(S.p+1,{k:'pile',items:[G.create('glass','Fixture')]});play()")
    tap(*u.tile_centre(p+1))
    assert u.button(f"tileOrder:{p+1}:use").count()
    u.click(f"tileOrder:{p+1}:walk")
    page.wait_for_function("p=>S.p===p+1",arg=p)
    u.mode("play")
    u.click("viewTools")
    u.click("viewZoom:-1")
    assert js("cam.zoom<1")
    u.click("viewZoom:1")
    u.click("viewZoom:0")
    assert js("cam.zoom") == 1
    u.click("viewToggle:walkPad")
    page.locator('#walkPad [data-step="3"]').tap()
    page.wait_for_function("p=>S.p===p",arg=p)
    u.click("viewToggle:walkPad")
    assert js("!route.length && !opts.walkPad")
    u.tile_centre(p)
    gesture("touchStart",u.tile_centre(p+1))
    gesture("touchCancel")
    assert js("$('#inspect').hidden && $('#tileOrders').hidden && !route.length")
    for event, r in (("touchStart", 42), ("touchMove", 72)):
        gesture(event, (195-r,425), (195+r,425))
    gesture("touchEnd")
    assert js("cam.zoom>1 && !route.length && $('#inspect').hidden")
    cdp.detach()
    print("Hold to inspect, separate actions, double tap, walk pad, one-finger zoom and pinch passed")


def run(browser, touch):
    u = Player(browser, touch=touch)
    u.page.set_default_timeout(45000)
    u.start()
    coast(u)
    if not touch:
        crossings(u)
        survey(u)
        pointer(u)
    else:
        gestures(u)
    u.mode("play")
    u.page.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        chromium = pw.chromium.launch()
        try:
            run(chromium, False)
            run(chromium, True)
        finally:
            chromium.close()
