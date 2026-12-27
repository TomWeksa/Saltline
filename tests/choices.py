"""Exercise ingredient selection, build placement and clothing with mouse and one finger.

Run python3 tests/choices.py or supply a path to the portable HTML. All fixture
stock is created in a temporary offline world, using the model's real serials.
"""

import os
from pathlib import Path

from play import Player, sync_playwright


def press(p, locator):
    if p.touch:
        locator.tap()
    else:
        locator.click()


def check_fit(p, selector):
    """Scrolling for long lists is fine. The controls must stay inside the panel."""
    panel = p.page.locator(selector)
    assert panel.is_visible(), selector
    fit = panel.evaluate("""el => {
        const r=el.getBoundingClientRect();
        return [r.left, r.top, innerWidth-r.right, innerHeight-r.bottom, el.clientWidth-el.scrollWidth];
    }""")
    assert min(fit) >= -1, (selector, fit)
    assert not p.errors, p.errors


def check_materials(p):
    check_fit(p, ".recipe-materials")
    assert p.js("""() => {
        const req = Object.hasOwn(structures, selected) ? structures[selected][2] : plans[selected].req;
        const area = $('.recipes .right').getBoundingClientRect();
        const rows = $$('.recipe-counts > *');
        return rows.length === Object.keys(req).length && rows.every((row,index) => {
            const bounds = row.getBoundingClientRect(), id = Object.keys(req)[index];
            return bounds.top >= area.top && bounds.bottom <= area.bottom &&
                row.clientWidth + 1 >= row.scrollWidth &&
                row.textContent.includes(defs[id].name) &&
                row.querySelector('b').textContent.endsWith('/ ' + req[id]);
        });
    }""")


def fixture(p):
    return p.js("""() => {
        opts.reduce=true;
        S.rules.live=false;
        S.beasts=[];
        for (const o of S.bag) delete o.traits;
        const part=(i,...traits)=>Object.assign(G.create(i,'Fixture',100,100,0,false),{traits});
        const [a,b,soft,second,spare]=[part('wool'),part('wool'),part('wool','fluffy'),
            part('wool','fluffy'),part('wool','warm')];
        a.colour='oat';
        b.colour='pine';
        soft.colour='heather';
        second.colour='rust';
        spare.protected=true;
        const bag=part('pack'),hidden=part('wool','fine');
        bag.protected=true;
        hidden.bagId=bag.n;
        const [x,y,z]=[part('wood'),part('wood'),part('wood','straight')];
        const store=S.p+1;
        G.change(store,{k:'chest',action:'store',items:[a,b,soft,second,spare,bag,hidden,x,y,z,
            part('nails'),part('socks'),part('hood'),part('boots')],nickname:'Needle & thread'});
        G.reveal();
        play();
        return {store, yarn:[a,b,soft,second,spare,hidden].map(o=>o.n),timber:[x.n,y.n,z.n],
                coat:S.kit.body, hand:S.kit.hand};
    }""")


def box(p, serial):
    return p.page.locator(f'.parts-picker input[value="{serial}"]')


def replace(p, old, new):
    target = box(p, new)
    assert box(p, old).is_checked() and not target.is_checked()
    assert target.is_disabled()
    press(p, box(p, old))
    assert p.page.locator(".parts-actions .primary").is_disabled()
    press(p, target)
    assert target.is_checked() and p.page.locator(".parts-actions .primary").is_enabled()


def apply(p):
    press(p, p.page.locator(".parts-actions .primary"))
    p.page.wait_for_function("!document.querySelector('.parts-picker')")
    assert "Review selection" in p.button("ingredients").inner_text()


def craft(p, stock):
    a, b, soft, second, spare, hidden = stock["yarn"]
    page, js, click = p.page, p.js, p.click
    now = js("S.t")
    click("craft")
    p.mode("craft")
    page.locator("#recipeQuery").fill("cardigan")
    plan = js("plans.findIndex(r=>r.i==='cardigan')")
    click(f"choose:{plan}")
    click("ingredients")
    check_fit(p, ".parts-picker")
    assert box(p, a).is_checked() and box(p, b).is_checked()
    assert not box(p, spare).count() and not box(p, hidden).count()
    assert "Needle & thread" in box(p, soft).locator("..").inner_text()
    replace(p, a, soft)
    if p.touch:
        press(p, page.locator(".parts-picker .square"))
    else:
        p.key("Escape")
    page.wait_for_function("!document.querySelector('.parts-picker')")
    p.mode("craft")
    click("ingredients")
    assert box(p, a).is_checked() and not box(p, soft).is_checked()
    replace(p, a, soft)
    replace(p, b, second)
    result = page.locator(".parts-preview").inner_text()
    assert "+6 insulation" in result and "count once" in result, result
    press(p, page.locator(".parts-actions button").first)
    assert box(p, a).is_checked() and box(p, b).is_checked()
    replace(p, a, soft)
    check_fit(p, ".dye-options")
    press(p, page.locator(f'.dye-options [data-pigment="{soft}"]'))
    assert "Heather" in page.locator(".parts-preview").inner_text()
    assert js("document.querySelector('.parts-picker header .pixel').src === Icons.url('cardigan','heather')")
    apply(p)
    assert "Heather" in p.button("ingredients").inner_text()
    assert page.locator("#recipeQuery").input_value() == "cardigan"
    assert f"#{soft}" in page.locator(".right").inner_text()
    assert js("S.t") == now
    # A piece becoming unavailable cannot cause silent substitution.
    js("([s,n])=>G.get(s).items.find(o=>o.n===n).protected=true", [stock["store"], soft])
    click(f"makeitem:{plan}")
    assert js("S.t") == now and js("S.crafted") == 0
    js("([s,n])=>G.get(s).items.find(o=>o.n===n).protected=false", [stock["store"], soft])
    click(f"makeitem:{plan}")
    assert js("S.crafted") == 1
    out = js("G.tool('cardigan')")
    assert out["colour"] == "heather" and out["colourFrom"] == soft
    assert "Heather" in page.locator(".craft-result").inner_text()
    assert out["bonuses"]["warm"] == 6 and f"#{soft}" in out["from"] and f"#{b}" in out["from"]
    assert set(js("q=>G.get(q).items.filter(o=>o.i==='wool').map(o=>o.n)", stock["store"])) == {
        a,
        second,
        spare,
        hidden,
    }
    assert (
        "Standard materials" in p.button("ingredients").inner_text()
        or "Choose components" in p.button("ingredients").inner_text()
    )
    click("close")
    click("pack")
    click(f"inspect:{out['n']}")
    assert "+6 insulation" in page.locator(".material-qualities").inner_text()
    click("close")
    print("PASS · components, reservations, stale choice and crafted bonus", flush=True)
    return out["n"]


def build(p, stock):
    x, _, z = stock["timber"]
    page, js, click = p.page, p.js, p.click
    click("build")
    click("choose:clothesRack")
    check_materials(p)
    click("ingredients")
    check_fit(p, ".parts-picker")
    replace(p, x, z)
    assert "20%" in page.locator(".parts-preview").inner_text()
    apply(p)
    click("place:clothesRack")
    pos = js("S.p+Coast.W")
    assert js("p=>cam.buildTiles.includes(p)", pos)
    p.tile(pos)
    assert js("q=>G.get(q).bonuses.rackAir", pos) == 20
    assert js("q=>G.get(q).items.filter(o=>o.i==='wood').map(o=>o.n)", stock["store"]) == [x]
    print("PASS · choosing construction parts through placement", flush=True)
    return pos


def sprite(p, pos):
    # Draw the very same four slots as the world renderer, without the
    # shifting weather, sun and shadows contaminating the pixel comparison.
    return p.js(
        """q=>{
        const c=document.createElement('canvas'); c.width=64; c.height=88;
        const f=G.get(q);
        Props.draw(c.getContext('2d'),f.k,32,64,0,false,f.items);
        return c.toDataURL();
    }""",
        pos,
    )


def clothing(p, stock, pos, knit):
    page, js, click = p.page, p.js, p.click
    empty = sprite(p, pos)
    p.tile(pos)
    p.mode("clothes")
    assert p.button(f"layout:{pos}").is_enabled()
    assert p.button(f"dismantle:{pos}").is_enabled()
    assert not page.locator(".choosing-clothes").count()
    click("dressRename")
    page.locator("#containerName").fill("In by the fire")
    press(p, page.locator(".nameplate .primary"))
    page.wait_for_function("!document.querySelector('.nameplate')")
    check_fit(p, ".wardrobe")
    others = js(
        "q=>G.get(q).items.filter(o=>['socks','hood','boots'].includes(o.i)).map(o=>o.n)", stock["store"]
    )
    assert js("n=>G.item(n).bagId===G.equipped('bag').n", knit)
    assert page.locator(".rack-bag .item-drop").count()
    assert not p.button(f"dressHang:{stock['coat']}").count()
    click(f"dressHang:{knit}")
    p.mode("clothes")
    assert not page.locator(".choosing-clothes").count()
    assert p.button(f"dismantle:{pos}").is_disabled()
    assert "Swap" in p.button(f"dressExchange:{knit}").inner_text()
    assert js("q=>G.get(q).items.map(o=>o.n)", pos) == [knit]
    click(f"dressPack:{knit}")
    assert js("n=>G.item(n).bagId===G.equipped('bag').n", knit)
    click(f"dressHang:{knit}")
    for n in others:
        click("dressSlot:hang")
        click(f"dressPick:{n}")
    assert p.button("dressSlot:hang").is_disabled()
    assert page.locator(".hanging").count() == 4
    assert "Wear" in p.button(f"dressExchange:{others[0]}").inner_text()
    assert page.locator(".hanging").first.locator(".rack-piece .item-drop").count() == 2
    loaded = sprite(p, pos)
    assert loaded != empty
    if p.touch:
        page.set_viewport_size({"width": 740, "height": 360})
        check_fit(p, ".wardrobe")
    assert "In by the fire" in page.locator(".rack-list").inner_text()
    assert page.locator(".hanging .item-drop").count() >= 4
    assert page.locator(".hanging .item-condition").count() >= 4
    assert page.locator('[data-a="dressWear"]').count() == 0
    click(f"dressExchange:{knit}")
    p.mode("clothes")
    assert page.locator(".hanging").count() == 4
    check_fit(p, ".wardrobe")
    assert js("S.kit.body") == knit and js("S.kit.hand") == stock["hand"]
    final = [stock["coat"], *others]
    assert js("p=>G.get(p).items.map(o=>o.n)", pos) == final
    assert sprite(p, pos) not in (empty, loaded)
    click("close")
    if p.touch:
        page.set_viewport_size({"width": 360, "height": 740})
    click("pack")
    click("clothes")
    p.mode("clothes")
    check_fit(p, ".wardrobe")
    assert not p.button("dressWear").is_enabled()
    click("dressTab:rack")
    click(f"dressPack:{stock['coat']}")
    assert js("n=>!!G.item(n).bagId", stock["coat"])
    assert p.button(f"dressHang:{stock['coat']}").is_enabled()
    click("close")
    p.mode("pack")
    click("close")
    js("save()")
    page.reload()
    click("continue")
    assert js("S.kit.body") == knit and js("G.equipped('body').bonuses.warm") == 6
    assert js("q=>G.get(q).items.map(o=>o.n)", pos) == others
    assert js("q=>G.get(q).nickname", pos) == "In by the fire"
    print("PASS · rack appearance, rename, hang, full swap, pack and reload", flush=True)


def craft_results(p):
    page, js, click = p.page, p.js, p.click
    old, bandages, club, phone = js("""() => {
        S.beasts = [];
        S.rules.live = false;
        S.hp = 40;
        S.bag = [];
        S.kit = {};
        const older = G.create('bandage', 'Existing supply', 100, 100, 0, false);
        for (const o of [G.create('pack', 'Fixture'), older, G.create('linen', 'Fixture'), G.create('wood', 'Fixture')])
            if (!G.give(o)) throw Error('Craft result fixture needs room');
        play();
        return [older.n, plans.findIndex(r => r.i === 'bandage' && r.req.linen),
            projectId('club'), projectId('phone')];
    }""")
    click("craft")
    for width, height in ([(320, 568), (568, 320), (360, 740)] if p.touch else [(1280, 720)]):
        page.set_viewport_size({"width": width, "height": height})
        click(f"choose:{phone}")
        check_materials(p)
        assert page.locator(".recipe-counts > *").count() == 5
    click("crafttab:Ready")
    page.locator("#recipeQuery").fill("linen")
    click(f"choose:{bandages}")
    click(f"makeitem:{bandages}")
    first, second, third = js("S.lastCraft.ids")
    assert js("selected") == bandages and page.locator("#recipeQuery").input_value() == "linen"
    assert p.button(f"makeitem:{bandages}").is_disabled()
    assert page.locator(".craft-result .use-meter[data-vital='hp']").is_visible()
    hp = js("S.hp")
    click(f"craftresult:{first}:use")
    page.wait_for_function("!ui.inert")
    p.mode("craft")
    assert js("S.hp") > hp and js("selected") == bandages
    assert js("ids => ids.map(n => !!G.item(n))", [old, first, second, third]) == [True, False, True, True]
    assert p.button(f"craftresult:{second}:use").is_visible()
    click("crafttab:All")
    click(f"choose:{club}")
    click(f"makeitem:{club}")
    weapon = js("S.lastCraft.ids[0]")
    click(f"craftresult:{weapon}:equip")
    p.mode("craft")
    assert js("S.kit.hand") == weapon and js("selected") == club
    assert p.button(f"craftresult:{weapon}:equip").is_disabled()
    click("close")
    print("PASS · material visibility, exact servings, Ready filter and equipping after work", flush=True)


def run():
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for touch in (False, True):
            name = "touch" if touch else "desktop"
            print(name, flush=True)
            p = Player(browser, touch=touch)
            try:
                if touch:
                    p.page.set_viewport_size({"width": 360, "height": 740})
                p.start()
                stock = fixture(p)
                knit = craft(p, stock)
                pos = build(p, stock)
                clothing(p, stock, pos, knit)
                craft_results(p)
                assert not p.errors, p.errors
            except Exception:
                if os.getenv("SALTLINE_CAPTURES"):
                    p.page.screenshot(path=Path(os.environ["SALTLINE_CAPTURES"]) / f"choices-{name}.png")
                print(p.errors, flush=True)
                raise
            finally:
                p.page.close()
        browser.close()


if __name__ == "__main__":
    run()
