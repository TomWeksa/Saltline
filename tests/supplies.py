"""Offline supply previews, feedback, controls and packing in one seeded game.

    python3 tests/supplies.py [path/to/Saltline.html]
"""
from playwright.sync_api import sync_playwright

from play import Player


def sample(p, item, *, quality=100, condition=100, wet=0, **stats):
    """Isolate the supply from other hazards while keeping the actual two-minute tick."""
    return p.js("""([id,q,d,w,stats])=>{
        Object.assign(S,{water:32,hp:40,energy:31,hunger:22,heat:45,bleed:0,sick:0,
                         beasts:[], random:1},stats);
        const o=G.create(id,'Supply test',q,d,w);
        if(!G.give(o)) throw Error('No room for '+id);
        inventory(o.n);
        return o.n;
    }""", [item, quality, condition, wet, stats])


def preview(control, expected):
    meters = control.evaluate("""button => Object.fromEntries([...button.querySelectorAll('.use-meter')]
        .map(row=>{
            const key=row.dataset.vital, now=round(S[key]);
            const after=Number(row.querySelector('strong').textContent);
            if(row.style.getPropertyValue('--now')!==now+'%' ||
               row.style.getPropertyValue('--after')!==after+'%' ||
               Number(row.querySelector('.use-values span').textContent)!==now)
                throw Error('Wrong meter for '+key);
            return [key,after];
        }))""")
    assert meters == expected, (meters, expected)


def use(p, n, expected, *, mode="pack", risk=None, action="click", stored=False):
    button = p.button(("heal:" if mode == "aid" else "use:") + str(n))
    preview(button, expected)
    if risk is not None:
        assert "60%" in button.locator(".use-risk").inner_text()
    # Observe the actual rendered numbers through the last animation frame.
    # Retaining the button also works after it leaves the document.
    before = button.evaluate("""button=>{
        window.framesSeen=[];
        window.observer=new MutationObserver(()=>{
            const frame={};
            for(const row of button.querySelectorAll('.use-meter')) {
                const number=Number(row.querySelector('strong').textContent);
                frame[row.dataset.vital]=[number,parseFloat(row.style.getPropertyValue('--now'))];
            }
            framesSeen.push(frame);
            window.riskText=button.querySelector('.use-risk')?.textContent;
        });
        observer.observe(button,{childList:true,subtree:true});
        return [S.t,S.bag.length];
    }""")
    if action == "drag":
        # Attempt a real transfer while the animation owns the inventory.
        def centre(element):
            box = element.bounding_box()
            return (box["x"]+box["width"]/2, box["y"]+box["height"]/2)

        item, dest = p.js("[G.equipped('hand').n, G.equipped('bag').n]")
        source = p.button(f"inspect:{item}")
        source.scroll_into_view_if_needed()
        start, end = centre(source), centre(p.button(f"openbag:{dest}"))
        parent = p.js("n=>G.item(n).bagId", item)
        assert parent != dest
        button.click()
        p.page.mouse.move(*start)
        p.page.mouse.down()
        p.page.mouse.move(*end, steps=2)
        assert p.js("ui.inert && !ui.querySelector('.dragging')")
        p.page.mouse.up()
        assert p.js("n=>G.item(n).bagId", item) == parent
    elif action == "hold":
        button.focus()
        p.page.keyboard.down("Enter")
        p.page.keyboard.down("Enter")
        p.page.keyboard.up("Enter")
    elif action == "double":
        button.dblclick()
    else:
        button.click()
    p.page.wait_for_function("!ui.inert")
    p.mode(mode)
    state = p.js("""n=>{
        observer.disconnect();
        const frame=framesSeen.at(-1);
        return [S.t,S.bag.length,!!G.item(n),frame,
            Object.fromEntries(Object.keys(frame).map(k=>[k,round(S[k])])),
            framesSeen.length,!!opts.reduce];
    }""", n)
    t, count, remains, frame, actual, length, reduce = state
    assert [t, count, remains] == [before[0]+2, before[1]-(0 if stored else 1), False], state
    assert (length == 1) == reduce, state
    keys = set(expected)
    if risk:
        keys.add("sick")
        assert actual["sick"] == 36
    elif risk is False:
        assert p.js("S.sick===0 && riskText==='No increase in illness'")
    assert keys == set(frame), frame
    for key in keys:
        assert frame[key] == [actual[key]] * 2, state
        if key in expected:
            # The forecast is direct effect only. Exposure/metabolism still run.
            assert abs(actual[key] - expected[key]) <= 1, state
    if mode == "pack":
        # Return to the field explicitly, then compare the visible HUD.
        assert p.js("n=>selected!==n && !G.item(n)", n)
        p.click("close")
        p.mode("play")
        assert p.js("""bars.every(([k],i)=>+document.querySelectorAll('#status .bar span')[i].textContent
                        ===round(S[k]))""")
    elif mode == "aid":
        assert p.js("+ui.querySelector('.bar span').textContent===round(S.hp)")
    return actual


def hydration(p):
    for water, expected, action in [(1, 49, "hold"), (96, 100, "double"), (100, 100, "click")]:
        n = sample(p, "water", water=water)
        p.js("inventory()")
        p.click(f"inspect:{n}")
        assert use(p, n, {"water": expected}, action=action)["water"] == expected
    print("Clean water at three levels, keyboard repeat, double click and HUD passed.", flush=True)


def meals(p):
    n = sample(p, "tins")
    assert p.page.locator('.harmful[data-vital="water"]').count() == 1
    use(p, n, dict(water=28, hunger=61, energy=37))
    p.js("opts.reduce=false; mix()")
    n = sample(p, "tea")
    use(p, n, dict(hp=44, water=66, energy=53, hunger=25, heat=70), action='drag')
    p.js("opts.reduce=true; mix()")
    for quality, wet, forecast in [
        (100, 0, dict(hp=56, hunger=84, water=56, energy=45, heat=70)),
        (50, 0, dict(hp=51, hunger=64, water=48, energy=41, heat=70)),
        (50, 100, dict(hp=51, hunger=64, water=48, energy=41, heat=70)),
    ]:
        n = sample(p, "stew", quality=quality, wet=wet)
        for width, height in [(320, 568), (568, 320), (1280, 720)]:
            p.page.set_viewport_size({"width": width, "height": height})
            p.mode("pack")
            button = p.button(f"use:{n}")
            button.scroll_into_view_if_needed()
            preview(button, forecast)
            issues = button.evaluate("""button=>[...button.querySelectorAll('.use-track,.use-values,.use-meter>span:nth-child(2)')]
                .filter(el=>{
                    const r=el.getBoundingClientRect();
                    return r.width<10 || el.scrollWidth>el.clientWidth+1 ||
                           r.height>parseFloat(getComputedStyle(el).lineHeight)*1.5 ||
                           !button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
                }).map(el=>[el.className,el.getBoundingClientRect().toJSON(),el.scrollWidth])""")
            assert not issues, (width, issues)
        use(p, n, forecast)
    print("Sprats, tea, chowder quality and legacy moisture and five-meter phone layouts passed.", flush=True)


def risks(p):
    for seed, sick in [(1, True), (1300, False)]:
        n = sample(p, "brine", random=seed)
        use(p, n, dict(water=60), risk=sick)
    n = sample(p, "apple", condition=0)
    before = p.js("[S.t,S.water,S.hunger,S.hp,S.sick,S.bag.length]")
    assert not p.button(f"use:{n}").count()
    p.click(f"destroySpoiled:{n}")
    p.mode("pack")
    assert p.js("n=>!G.item(n)", n)
    assert p.js("[S.t,S.water,S.hunger,S.hp,S.sick,S.bag.length+1]") == before
    p.click("close")
    print("Both ditch water outcomes and discarding a spoiled item passed.", flush=True)


def aid(p):
    n = sample(p, "bandage", bleed=18)
    use(p, n, dict(hp=52, bleed=0))
    n = sample(p, "pills", sick=80)
    p.js("aidPanel()")
    use(p, n, dict(hp=45, sick=5), mode="aid")
    n = sample(p, "firstaid", bleed=44, sick=52)
    p.js("aidPanel()")
    use(p, n, dict(hp=88, bleed=6, sick=18), mode="aid")
    n = sample(p, "bandage", condition=0)
    assert p.button(f"use:{n}").is_disabled()
    fresh = p.js("()=>{S.hp=100; const o=G.tool('bandage'); inventory(o.n); return o.n}")
    assert p.button(f"use:{fresh}").is_disabled()
    assert "No need" in p.button(f"use:{fresh}").text_content()
    p.js("aidPanel()")
    assert not p.button(f"heal:{n}").count()
    assert p.page.locator(".treatment:enabled").count() == 0
    assert "No need" in p.page.locator(".treatment").first.inner_text()
    n = sample(p, "flare")
    assert not p.page.locator(".use-meter").count()
    before = p.js("S.beasts=[{type:'hound',p:S.p,hp:10,anger:4}]; S.t")
    p.click(f"use:{n}")
    p.mode("pack")
    assert p.js("n=>!G.item(n)&&S.beasts[0].scared>0&&!S.beasts[0].anger", n)
    assert p.js("S.t") == before+2
    print("Treatments, broken and unneeded aid, flare passed.", flush=True)


def packing(p):
    n, bag, outer, bad, wood, order = p.js("""()=>{
        const [water,outer,bad,wood,wire]=['water','drybag','apple','wood','wire']
            .map(i=>G.create(i,'Supply test',100,i==='apple'?0:100));
        S.water=25; S.beasts=[];
        const place=G.spill([water,outer,bad,wood,wire]);
        inventory(water.n,place);
        return [water.n,G.equipped('bag').n,outer.n,bad.n,wood.n,G.get(place).items.map(o=>o.n)];
    }""")
    for method, first in [('weight',wood), ('volume',wood), ('spoil',bad)]:
        p.page.locator('#inventorySort').select_option(method)
        assert p.js("selected") == first
        assert p.js("G.get(lootP).items.map(o=>o.n)") == order
    assert not p.button(f"use:{bad}").count()
    p.click(f"destroySpoiled:{bad}")
    assert p.js("G.get(lootP).items.map(o=>o.n)") == [x for x in order if x != bad]
    p.page.locator('#inventorySort').select_option('default')
    signature = """n=>[S.t,S.random,JSON.stringify(G.item(n)||G.get(lootP).items.find(o=>o.n===n))]"""
    before = p.js(signature, n)
    row = p.button(f"inspect:{n}")
    row.focus()
    p.key("Shift+Tab")
    p.key("Tab")
    assert p.js("selected") == n
    preview(p.button(f"use:{n}"), dict(water=73))
    assert p.js(signature, n) == before
    title = p.page.locator(".right .drag-title")
    title.drag_to(p.button(f"openbag:{bag}"))
    assert p.js("n=>G.item(n).bagId", n) == bag
    p.click(f"openbag:{bag}")
    before = p.js(signature, n)
    p.click(f"inspect:{n}")
    preview(p.button(f"use:{n}"), dict(water=73))
    assert p.js(signature, n) == before
    assert p.js("n=>G.parents(G.item(n),S.bag).map(o=>o.n)", n) == [bag]
    p.click(f"moveitem:{n}")
    p.click(f"moveto:{n}:{outer}")
    p.click(f"openbag:{outer}")
    p.double_item(n)
    assert p.js("n=>G.item(n).bagId", n) == bag
    p.double_item(n)
    assert p.js("n=>G.get(lootP).items.find(o=>o.n===n).bagId", n) == outer
    p.click(f"inspect:{n}")
    preview(p.button(f"use:{n}"), dict(water=73))
    p.click(f"take:{n}")
    p.click(f"inspect:{n}")
    use(p, n, dict(water=73), mode="loot")
    print("Sort, discard, tab, drag, Move and double-click to and from a stored bag passed.", flush=True)


def stored_supplies(p):
    outer, inner, drink, dressing, load = p.js("""()=>{
        Object.assign(S,{water:20,hp:45,bleed:5,sick:0,beasts:[]});
        const [outer,inner,drink,dressing]=['pack','drybag','water','bandage']
            .map(i=>G.create(i,'Storage test',100,100));
        inner.bagId=outer.n;
        drink.bagId=dressing.bagId=inner.n;
        const place=G.spill([outer,inner,drink,dressing]);
        inventory(outer.n,place);
        return [outer.n,inner.n,drink.n,dressing.n,G.load().kg];
    }""")
    p.click(f"openbag:{outer}")
    p.click(f"openbag:{inner}")
    use(p, drink, {"water":68}, mode="loot", stored=True)
    assert p.js("[openBagId,selected,G.load().kg]") == [inner,dressing,load]
    hp = p.js("round(S.hp+12)")
    use(p, dressing, {"hp":hp,"bleed":0}, mode="loot", stored=True)
    assert p.js("[openBagId,selected,G.load().kg]") == [inner,inner,load]
    assert p.js("ids=>G.get(lootP).items.every(o=>!ids.includes(o.n))", [drink, dressing])
    p.click("close")
    print("Direct storage use, nested selection, animated previews and unchanged carried load passed.", flush=True)


def repeat_servings(p):
    bag, first, last, before = p.js("""()=>{
        S.beasts=[]; S.water=1;
        const bag=G.equipped('bag');
        for (const o of G.contents(bag)) if(!G.drop(o)) throw Error('Cannot clear bag');
        const a=G.create('water','Test'), b=G.create('water','Test');
        if (!G.give(a) || !G.give(b)) throw Error('Failed to pack drinks');
        inventory(a.n,-1,'Food',false,bag.n);
        return [bag.n,a.n,b.n,S.t];
    }""")
    for serial, focused in [(first,last),(last,bag)]:
        p.click(f"use:{serial}")
        p.page.wait_for_function("!ui.inert")
        p.mode("pack")
        assert p.js("[openBagId,selected,currentTab]") == [bag,focused,"Food"]
    assert p.js("S.t") == before+4
    assert p.js("n=>!G.contents(G.item(n)).length",bag)
    p.click("close")


def touch_reload(p):
    n = sample(p, "water", water=2)
    p.page.set_viewport_size({"width": 390, "height": 844})
    session = p.page.context.new_cdp_session(p.page)
    session.send("Emulation.setTouchEmulationEnabled", {"enabled": True})

    def tap(button, times=1):
        button.scroll_into_view_if_needed()
        box = button.bounding_box()
        point = {"x": box["x"]+box["width"]/2, "y": box["y"]+box["height"]/2}
        for _ in range(times):
            session.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [point]})
            session.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})

    p.js("opts.reduce=false; mix(); inventory()")
    tap(p.button(f"inspect:{n}"))
    button = p.button(f"use:{n}")
    preview(button, dict(water=50))
    before, count = p.js("[S.t,S.bag.length]")
    tap(button, 2)
    assert p.js("ui.inert")
    p.key("Escape")
    assert p.js("mode==='pack' && ui.inert")
    session.detach()
    p.page.reload()
    p.click("continue")
    p.mode("play")
    assert p.js("n=>[S.t,S.bag.length,!!G.item(n),round(S.water)]", n) == [before+2,count-1,False,50]
    p.page.set_viewport_size({"width": 1280, "height": 720})
    print("Touch selection, double tap and reload during feedback passed.", flush=True)


def collapse(p):
    n = sample(p, "water", hp=0.1, bleed=30)
    start, falls = p.js("[S.t,S.falls]")
    p.click(f"use:{n}")
    p.mode("collapse")
    assert p.js("n=>[S.t,S.falls,!!G.item(n),ui.inert]", n) == [start+482,falls+1,False,False]
    p.click("play")
    p.mode("play")
    print("Collapse and recovery during use passed.", flush=True)


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            player = Player(browser)
            player.page.set_default_timeout(45000)
            player.start()
            hydration(player)
            meals(player)
            risks(player)
            aid(player)
            packing(player)
            stored_supplies(player)
            repeat_servings(player)
            touch_reload(player)
            collapse(player)
        finally:
            browser.close()
