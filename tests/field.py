"""Offline regression scenarios for time, messaging, furniture and power.

Run with Python Playwright as in play.py. Set SALTLINE_CAPTURES to a directory
to keep screenshots for visual inspection, or SALTLINE_CASES to case names.
"""
import os
from pathlib import Path

from play import Player, sync_playwright


def capture(p, name):
    folder = os.getenv("SALTLINE_CAPTURES")
    if folder:
        clip = {"x":550,"y":275,"width":180,"height":170} if name.startswith("cart-") else None
        p.page.screenshot(path=Path(folder) / f"{name}.png", clip=clip)


def shift(p, target):
    p.js("""target => {
        S.p = Coast.neighbours(target).find(q => G.pass(q) && !G.beast(q));
        G.reveal(); play();
    }""", target)
    p.page.wait_for_function("cam.hero.p === S.p && !cam.hero.moving")


def live(p):
    page, js = p.page, p.js
    for day, device in enumerate(["watch", "radio"], 1):
        assert js("k=>G.give(G.create(k,'Fixture',100,100))", device)
        for boundary in [1170, 1200, 1440]:
            end = boundary + (day - 1) * 1440
            # Exercise the normal focus and animation loop, with nearly expired timers.
            js("n=>{ S.t=n-1; S.rules.live=true; play(); idleAt=tick+0.1 }", end)
            page.wait_for_function("n=>S.t>=n", arg=end)
            assert js("S.t") == end and js("G.timeSource()") == device
            assert js("G.day") == end // 1440 + 1
            current = f"{end // 60 % 24:02}:{end % 60:02}"
            assert current in page.locator("#env" if day == 1 else ".oled-clock").text_content()
            if boundary == 1170:
                assert js("G.timeReading().phase") == "Dusk"
            p.key("i")
            p.mode("pack")
            js("idleAt=tick-1")
            page.wait_for_timeout(220)
            assert js("S.t") == end
            p.key("Escape")
        store = js("G.near('store')[0]")
        shift(p, store)
        assert js("k=>G.stash(G.near('store')[0],G.tool(k))", device)
        js("play()")
        assert js("G.timeSource()==='estimate'") and "≈" in page.locator("#env").inner_text()


def last_charge(p):
    page, js, click = p.page, p.js, p.click
    assert js("['radio','watch','phone','cell'].every(k=>G.give(G.create(k,'Fixture',100,100)))")
    js("G.radio().battery=4; G.listen(false); play()")
    click("radio")
    click("radioTab:links")
    before = js("S.t")
    click("send:weather:0")
    assert js("G.radio().battery===0 && G.timeSource()==='watch' && G.unread().length>0")
    assert js("S.t") == before + 2
    click("close")
    hud = page.locator("#radio-hud")
    assert hud.is_hidden() and "07:32" in page.locator("#env").inner_text()
    # Recharging opens the newest packet. Any older unread mail must survive.
    js("G.remember({z:0,name:'Ivy',hop:1},'message','Another packet',null)")
    click("radio")
    click("charge")
    click("close")
    assert hud.is_visible() and js("G.radio().battery===100 && G.unread().length>0")
    assert js("G.unread()[0].copy") in hud.text_content()
    js("S.p=G.world.home[27]; G.radio().battery=4; G.reveal(); play()")
    assert js("G.timeSource()==='radio' && !G.links().some(n=>n.hop)")
    assert "07:37" in hud.text_content()
    assert not js("G.packet('weather',0)")
    assert js("G.radio().battery===4") and js("S.t") == before + 7


def legacy(p):
    js = p.js
    luggage = js("G.world.lots[9].tiles.find(q=>G.get(q)?.k==='suitcase')")
    shift(p, luggage)
    p.tile(luggage)
    p.mode("loot")
    assert js("G.get(lootP).items.some(o=>o.i==='watch')")
    js("""() => {
        const f=G.get(lootP); f.items=[]; G.change(lootP,f);
        G.remember({z:0,name:'Ivy',hop:1},'message','Old mail',null);
        delete S.messages[0].unread;
        for(const line of S.journal) delete line.estimated;
        save();
    }""")
    p.page.reload()
    p.click("continue")
    assert js("S.messages[0].copy==='Old mail' && G.unread().length===0")
    p.tile(luggage)
    assert js("p=>G.get(p).items.length===0", luggage)
    p.key("Escape")
    desk = js("""Object.values(G.world.lots).flatMap(l=>l.tiles)
        .find(q=>G.get(q)?.k==='desk' && G.get(q).pool && !G.get(q).lock &&
            Coast.hash(S.seed ^ q ^ 0x514d)%4===0)""")
    shift(p, desk)
    p.tile(desk)
    p.mode("loot")
    assert js("G.get(lootP).items.some(o=>o.i==='watch')")


def crowded(p):
    page, js = p.page, p.js
    assert js("G.give(G.create('radio','Fixture',100,100))")
    js("""() => {
        S.pin=G.world.home[27]; S.t=6600;
        for (let i=0; i<45; i++) G.remember(
          {z:0,name:'Ivy of the North Harbour Weather Observatory',hop:1},
          'message','Storm warning. High water expected on the east bank. '+i,S.pin);
        play();
    }""")
    assert js("G.unread().length===40 && G.conditions().rain")
    collisions = []
    for w, h in [(844,390),(667,375),(568,320),(390,844),(320,568),(1280,720)]:
        page.set_viewport_size({"width":w, "height":h})
        js("""() => {
           $('#notices').replaceChildren();
           note('New message from Ivy of the North Harbour Weather Observatory.');
           note('Rain is soaking your clothes.', 'warn');
           note('Low warmth. Find shelter.', 'warn');
        }""")
        page.wait_for_timeout(250)
        p.mode("play")
        capture(p, f"mail-{w}")
        collisions.extend(js("""() => {
            const names=['#radio-hud','#env','#hint','#locator','#status .bars','#toolbar','#action .use'];
            const panels = names.filter(s=>$(s)?.offsetWidth).map(s=>[s,$(s).getBoundingClientRect()]);
            const issues=[];
            for (const [s,a] of panels){
                if(a.right>innerWidth+1 || a.left<0 || a.top<0 || a.bottom>innerHeight+1) issues.push([innerWidth,s,'offscreen']);
                for (const [t,b] of [...panels,...[...$$('#notices > div')].map(d=>['notice',d.getBoundingClientRect()])]){
                    if(t!==s && a.left<b.right && a.right>b.left && a.top<b.bottom && a.bottom>b.top)
                        issues.push([innerWidth,s,t]);
                }
            }
            return issues;
        }"""))
    p.click("radio")
    assert js("S.messages.length===40")
    p.mode("radio")
    assert page.locator(".history .packet").count() == 40
    assert not collisions, collisions


def furniture(p):
    page, js, click, key = p.page, p.js, p.click, p.key
    js("S.beasts=[]; play()")
    key("g")
    p.mode("layout")
    key("g")
    click("build")
    click("layout")
    p.mode("layout")
    click("close")
    store = js("G.near('store')[0]")
    shift(p, store)
    p.tile(store)
    p.mode("loot")
    click(f"layout:{store}")
    p.mode("layout")
    assert p.button(f"haul:{store}").is_enabled()
    click("close")
    # Two pallets in the same room must select different spots on the plan.
    pallets = js("G.world.lots[8].tiles.filter(q=>G.get(q)?.k==='pallet')")
    assert len(pallets) == 2
    shift(p, pallets[0])
    click("base")
    click("layout")
    plans = []
    for q in pallets:
        click(f"layout:{q}")
        plans.append(js("$('#floor-plan').toDataURL()"))
    assert plans[0] != plans[1]
    click("close")
    target = js("G.world.lots[9].tiles.find(q=>G.get(q)?.k==='chair')")
    shift(p, js("G.world.lots[9].tiles.find(q=>G.get(q)?.k==='table')"))
    key("g")
    click(f"layout:{target}")
    click(f"walkfixture:{target}")
    page.wait_for_function("mode==='layout'")
    assert js("q=>Coast.range(q,S.p)===1", target)
    capture(p, "layout")
    click(f"stripfixture:{target}")
    p.mode("salvage")
    assert p.button(f"salvage:{target}").is_disabled()
    click(f"layout:{target}")
    click("close")
    p.tile(target)
    p.mode("layout")
    t = js("S.t")
    click(f"haul:{target}")
    assert js("S.t") == t + 6
    key("g")
    assert js("building==='relocate'")
    key("Escape")
    assert js("!building && !!S.haul")
    click("pause")
    file = p.export_save()
    page.reload()
    click("continue")
    assert js("q=>S.haul.source===q && !G.get(q)", target)
    click("pause")
    click("title")
    p.import_save(file, 2)
    # Take four real steps in an unobstructed square inside the loft.
    js("() => { const loft=G.world.lots[8]; S.p=Coast.id(loft.X+4,loft.Y+3); G.reveal(); play() }")
    for i, direction in enumerate(["w","d","s","a"]):
        key(direction)
        page.wait_for_function("!cam.hero.moving && cam.hero.p===S.p")
        assert js("S.dir") == i and js("S.t") == t + 8 + 2*i
        capture(p, "cart-" + direction)
    click("unload")
    invalid = js("S.p")
    with p.held_tile(invalid) as card:
        assert "Cannot place" in card.inner_text()
    page.wait_for_timeout(500)  # Begin a fresh pair of clicks on this tile.
    p.tile(invalid)
    assert js("building==='relocate' && !!S.haul && S.t") == t + 14
    pos = js("cam.buildTiles[0]")
    with p.held_tile(pos):
        page.wait_for_function("q=>cam.preview?.p===q", arg=pos)
        capture(p, "placing")
    assert js("!!S.haul && building==='relocate'")
    page.wait_for_timeout(500)
    p.tile(pos)
    assert js("S.t") == t + 20
    click("pause")
    placed = p.export_save()
    click("title")
    p.import_save(placed, 3)
    assert js("""([src,dst])=>!S.haul && !G.get(src) && G.get(dst).k==='chair'
        && G.get(dst).variant===Coast.hash(src)""", [target, pos])


def touch(p):
    page, js, click = p.page, p.js, p.click
    target = js("G.world.lots[9].tiles.find(q=>G.get(q)?.k==='chair')")
    js("S.beasts=[]; S.t=1320")
    shift(p, target)
    p.tile(target)
    p.mode("layout")
    for w, h in [(390,844),(320,568),(568,320)]:
        page.set_viewport_size({"width":w, "height":h})
        p.mode("layout")
        capture(p, f"layout-{w}")
        p.button(f"haul:{target}").tap(trial=True)
    click(f"haul:{target}")
    p.mode("play")
    click("unload")
    click("cancel")
    click("unload")
    dest = js("cam.buildTiles.find(q=>q===S.p+1 || q===S.p-1) ?? cam.buildTiles[0]")
    page.set_viewport_size({"width":390, "height":844})
    page.wait_for_timeout(240)
    x, y = js("""q => [(Coast.x(q)*32+16-cam.left)*innerWidth/cam.width,
                       (Coast.y(q)*32+16-cam.top)*innerHeight/cam.height]""", dest)
    cdp = page.context.new_cdp_session(page)
    cdp.send("Input.dispatchTouchEvent", {"type":"touchStart", "touchPoints":[{"x":x,"y":y}]})
    page.wait_for_function("q=>!$('#inspect').hidden && cam.preview?.p===q", arg=dest)
    capture(p, "night")
    cdp.send("Input.dispatchTouchEvent", {"type":"touchEnd","touchPoints":[]})
    assert js("!!S.haul && !G.get(S.p)")
    assert js("q=>TileInspector.focused()===q && $('#inspect').hidden && !$('#tileOrders').hidden",dest)
    click(f"tileOrder:{dest}:place")
    cdp.detach()
    assert js("q=>!S.haul && G.get(q).k==='chair'", dest)


def grid(p):
    page, js, click = p.page, p.js, p.click
    # Use an isolated strip so only the bank distance and state change.
    src, bank, nine, ten = js("""() => {
        S.beasts=[]; S.p=Coast.id(50,69);
        for(let dy=-2;dy<=2;dy++) for(let dx=-2;dx<=11;dx++){
            const q=S.p+dy*Coast.W+dx;
            G.world.ground[q]='g'; G.change(q,null);
        }
        for (const [q,k] of [[S.p-1,'mill'],[S.p+9,'battery']]){
            const f={k,built:true,action:k,items:[]}; G.change(q,f); G.service(q,f);
        }
        S.pin=S.p-1; G.reveal(); play();
        return [S.p-1,S.p+9,S.p+Coast.W,S.p-1];
    }""")
    for charge in [0,6]:
        js("n=>{G.get(S.p+9).charge=n; play()}", charge)
        p.tile(src)
        p.mode("structure")
        click(f"layout:{src}")
        p.mode("layout")
        click(f"haul:{src}")
        click("unload")
        for q in [ten,nine]:
            with p.held_tile(q) as card:
                page.wait_for_function("q=>cam.preview?.p===q",arg=q)
                result = js("cam.preview.grid")
                assert result["links"] == ([bank] if q==nine else [])
                assert result["online"] == (q==nine and charge>0)
                assert result["label"] in card.inner_text()
                if q == nine:
                    # Confirm the actual dotted cable is drawn in its advertised colour.
                    colour = [151,243,210] if charge else [255,186,102]
                    assert js("""rgb=>{
                        const pixels=cam.ctx.getImageData(0,0,world.width,world.height).data;
                        let matches=0;
                        for(let j=0;j<pixels.length;j+=4) if(pixels[j]===rgb[0] &&
                            pixels[j+1]===rgb[1] && pixels[j+2]===rgb[2]) matches++;
                        return matches;
                    }""", colour) > 15
                    capture(p, f"connection-{charge}")
        dest = nine if charge else ten
        assert js("!!S.haul && building==='relocate'")
        if dest == nine:
            page.wait_for_timeout(500)
        p.tile(dest)
        assert js("q=>S.pin===q && G.get(q).k==='mill'",dest)
    assert js("G.powered('Mill') && G.station('Mill')")
    assert js("['wood','wood'].every(k=>G.give(G.create(k,'Fixture',100,100)))")
    click("craft")
    recipe = js("projectId('plank')")
    click(f"choose:{recipe}")
    click(f"makeitem:{recipe}")
    assert js("G.tool('plank') && G.get(S.p+9).charge===2")
    click("close")
    click("book")
    click("tab:home")
    assert p.button(f"point:{nine}").count() and not p.button(f"point:{src}").count()
    click(f"point:{nine}")
    p.mode("map")
    capture(p,"relocated-chart")


def generator(p):
    js, click = p.js, p.click
    source = js("""() => {
        S.beasts=[];
        return Object.keys(G.world.objects).map(Number)
            .find(q=>G.get(q)?.k==='machinery' && G.canAlter(q) && !G.get(q).lock);
    }""")
    shift(p, source)
    p.tile(source)
    p.mode("loot")
    click(f"layout:{source}")
    assert p.button(f"accessfixture:{source}").is_enabled()
    assert p.button(f"haul:{source}").is_enabled()
    click(f"accessfixture:{source}")
    serials = js("G.get(lootP).items.map(o=>o.n)")
    assert serials
    click(f"layout:{source}")
    assert js("['parts','wire','wire','oil','charcoal'].every(i=>G.give(G.create(i,'Fixture',100,100)))")
    click(f"haul:{source}")
    # Place with a directional key, using a prepared empty bank for the live run.
    bank, target, direction = js("""() => {
        S.p=G.world.start;
        const pos=Coast.directions.map(d=>d+S.p).find(q=>G.canBuild(q));
        const q=G.buildSites().find(a=>a!==pos);
        const f={k:'battery',action:'battery',built:true,items:[]};
        G.change(q,f); G.service(q,f); play();
        return [q,pos,Coast.directions.indexOf(pos-S.p)];
    }""")
    p.key("g")
    p.key(["w","d","s","a"][direction])
    assert js("q=>!S.haul && G.get(q).action==='offline'", target)
    p.tile(target)
    p.mode("layout")
    t = js("S.t")
    click(f"restoregen:{target}")
    p.mode("structure")
    assert js("S.t") == t+30
    assert "Ready" in p.page.locator(".grid-readout").inner_text()
    capture(p, "running")
    click(f"generator:{target}")
    assert js("S.t") == t+45 and js("q=>G.get(q).charge", bank) == 6
    assert p.button(f"generator:{target}").is_disabled()
    click(f"station:{target}")
    p.mode("loot")
    assert js("G.get(lootP).items.map(o=>o.n)") == serials


def dragging(p):
    page, js = p.page, p.js
    start, end, serials, before = js("""() => {
        S.beasts=[]; S.p=Coast.id(50,69);
        for(let dx=-1;dx<=3;dx++){
            const q=S.p+dx;
            G.world.ground[q]='g'; G.change(q,null);
        }
        const pack=G.create('pack','Fixture'), meal=G.create('apple','Fixture');
        meal.bagId=pack.n;
        G.change(S.p-1,{k:'cupboard',action:'store',items:[pack,meal],nickname:'Pantry',built:true});
        G.reveal(); play();
        return [S.p-1,S.p+3,[pack.n,meal.n],S.t];
    }""")
    page.wait_for_function("cam.hero.p === S.p && !cam.hero.moving")
    page.mouse.move(*p.tile_centre(start))
    assert js("$('#inspect').hidden")
    page.mouse.down()
    page.mouse.move(*p.tile_centre(end))
    page.wait_for_function("q=>cam.preview?.p===q && building==='relocate'",arg=end)
    capture(p,"drag-in-progress")
    page.mouse.up()
    assert js("$('#inspect').hidden")
    page.wait_for_function("!route.length && !S.haul")
    p.mode("play")
    assert js("S.t") == before + 16
    assert js("""([start,end,serials])=>{
        const f=G.get(end);
        return !G.get(start) && f.nickname==='Pantry' && f.items.length===2 &&
               f.items[0].n===serials[0] && f.items[1].n===serials[1] &&
               f.items[1].bagId===serials[0] && Coast.range(S.p,end)===1;
    }""", [start,end,serials])


def work(p):
    page, js, click = p.page, p.js, p.click
    bench, cable, bandage, before = js("""() => {
        S.beasts=[]; opts.reduce=false; mix();
        const bag=G.create('sling','Fixture');
        const pieces=['wire','wire','rubber','cloth'].map(i=>G.create(i,'Fixture',125,100));
        for(const item of pieces) item.bagId=bag.n;
        G.change(S.p+1,{k:'cupboard',action:'store',items:[bag,...pieces],nickname:'Spares',built:true});
        G.change(S.p-1,{k:'bench',action:'bench',items:[]});
        G.reveal(); play();
        return [G.stationTile('Bench'),projectId('cable'),projectId('bandage'),S.t];
    }""")
    click("craft")
    click(f"choose:{cable}")
    assert "Spares" in page.locator(".supply-origin").first.text_content()
    p.button(f"makeitem:{cable}").click()
    p.mode("work")
    assert js("q=>cam.work.p===q && cam.work.kind==='weld' && cam.work.seconds>=2 && cam.work.seconds<=10",bench)
    page.wait_for_function("cam.work.progress>.22")
    capture(p,"work-weld")
    p.key("w")
    click("skipwork")
    p.mode("craft")
    assert js("[S.crafted,S.t,S.p,G.get(S.p+1).items.length]") == [1,before+14,js("G.world.start"),2]
    click(f"choose:{bandage}")
    p.button(f"makeitem:{bandage}").click()
    p.mode("craft")
    assert js("[S.crafted,S.t,G.get(S.p+1).items.length]") == [2,before+20,1]
    click("close")
    js("opts.reduce=true; mix()")
    p.key("f")
    p.button("dig").click()
    p.mode("work")
    assert js("cam.work.kind==='dig' && cam.work.seconds===2")
    p.wait_for_work()
    p.mode("shore")
    assert js("S.t") == before + 40


def audio(p):
    # Tap the output in the temporary test context without replacing any audio.
    p.click("pause")
    p.page.add_init_script("""{
        const connect=AudioNode.prototype.connect;
        AudioNode.prototype.connect=function(destination,...args) {
            if (destination === this.context.destination) {
                window.probe=this.context.createAnalyser();
                connect.call(this,window.probe);
            }
            return connect.call(this,destination,...args);
        };
        window.peak=()=>{
            const samples=new Float32Array(probe.fftSize);
            probe.getFloatTimeDomainData(samples);
            return Math.max(...samples.map(Math.abs));
        };
    }""")
    p.page.reload()
    p.click("continue")
    p.page.wait_for_function("window.probe && probe.context.state==='running' && peak()>0.0001")
    p.click("pause")
    p.click("settings")
    p.click("switch:mute")
    p.page.wait_for_function("opts.mute && peak()<0.00001")
    p.click("switch:mute")
    p.page.wait_for_function("!opts.mute && peak()>0.0001")


def run():
    cases = [live, last_charge, legacy, crowded, furniture, touch, grid, generator, dragging, work, audio]
    selected = os.getenv("SALTLINE_CASES", "").split()
    errors = []
    with sync_playwright() as engine:
        browser = engine.chromium.launch()
        for case in cases:
            name = case.__name__
            if selected and name not in selected:
                continue
            p = Player(browser, touch=name in ("crowded", "touch"))
            try:
                p.start()
                case(p)
                assert not p.errors, p.errors
                print("PASS", name, flush=True)
            except Exception:
                import traceback
                traceback.print_exc()
                errors.append((name, p.errors))
                capture(p, "error-" + name)
            finally:
                p.page.close()
        browser.close()
    assert not errors, errors


if __name__ == "__main__":
    run()
