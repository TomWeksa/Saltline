"""Play the bundled workshop using real mouse or single-touch controls.

Run python3 tests/workshop_save.py [dist/Saltline.html] in an offline profile.
"""
from time import monotonic

from play import Player, sync_playwright


def workshop(browser, touch):
    p = Player(browser, touch)
    p.page.on("pageerror", lambda err: print(err.stack, flush=True))
    page, js = p.page, p.js
    page.set_default_timeout(45000)  # Opening and restoring the 16,800-item locker.

    def click(action):
        started = monotonic()
        p.click(action)
        elapsed = monotonic() - started
        if elapsed > 0.7:
            print(f"{action} took {elapsed:.2f} s", flush=True)

    regular = """() => ['last','save1','save2','save3','info1','info2','info3']
        .map(k=>localStorage.getItem('saltline.1.'+k))"""
    counts = """() => {
        const items=G.get(S.home-Coast.W).items;
        const number=i=>items.filter(o=>o.i===i).length;
        return [number('water'),number('cord'),items.length,S.crafted];
    }"""
    try:
        assert p.button("testPlay").is_visible()
        click("worlds")
        assert p.button("testReset").is_enabled()
        click("close")
        p.mode("title")
        # Render uncoloured item art before any hand animation is cached.
        # The hand and tool grip brushes must not trample each other's pixels.
        missing = js("""() => {
            const canvas=document.createElement('canvas');
            canvas.width=canvas.height=32;
            const c=canvas.getContext('2d',{willReadFrequently:true});
            return Object.keys(defs).filter(i=>{
                c.clearRect(0,0,32,32);
                const url=Icons.url(i);
                Icons.draw(c,i,0,0);
                return !url.startsWith('data:image/png;base64,') ||
                    !c.getImageData(0,0,32,32).data.some((n,j)=>j%4===3 && n>0);
            });
        }""")
        assert not missing, missing
        p.start()
        assert js("!S.testKit && G.maxKg===20")
        click("pause")
        assert not p.button("testReset").count()
        click("title")
        p.mode("title")
        initial = js(regular)
        assert initial[0] == '1' and initial[1]
        click("testPlay")
        p.mode("play")
        assert js("S.testKit && S.p===S.home && G.baseAt() && G.visible(S.p-Coast.W)")
        types = js("Object.keys(defs).length")
        fresh = [100, 100, types * 100, 0]
        assert js(counts) == fresh
        assert js(regular) == initial
        print('Opened test slot', flush=True)

        # Direct fixture panels also work on a single touch point. Inserting
        # into the second bay first must leave the first bay free.
        charger = js("S.home-Coast.W+1")
        a, b = js("S.bag.filter(o=>o.i==='cell' && !o.cellCharge).map(o=>o.n)")
        p.tile(charger)
        p.mode("charger")
        assert page.locator(".cell-slot").count() == 2
        click(f"insertCell:{charger}:2-{a}")
        assert js("p=>G.get(p).items.map(o=>o.socket)", charger) == [2]
        click(f"insertCell:{charger}:1-{b}")
        assert page.locator(".cell-slot.charging").count() == 2
        assert p.button(f"dismantle:{charger}").is_disabled()
        click(f"removeCell:{charger}:2-{a}")
        click(f"removeCell:{charger}:1-{b}")
        assert js("ns=>ns.every(n=>G.item(n).bagId===S.kit.bag&&!G.item(n).socket)", [a,b])
        click("close")
        p.tile(js("S.home-Coast.W-1"))
        p.mode("clothes")
        hung = js("G.get(S.home-Coast.W-1).items[0].n")
        worn = js("S.kit.body")
        click(f"dressExchange:{hung}")
        assert js("S.kit.body") == hung
        click(f"dressExchange:{worn}")
        click(f"dressPack:{hung}")
        assert js("n=>G.item(n).bagId===S.kit.bag", hung)
        click(f"dressHang:{hung}")
        assert js("G.get(S.home-Coast.W-1).items[0].n") == hung
        click("close")
        assert js(counts) == fresh
        p.mode("play")

        # A named variant can be found separately from other servings.
        click("pack")
        p.mode("pack")
        query = page.locator('#supplyQuery')
        query.fill("bramble tea")
        assert page.locator('.item-list .movable').count() == 1
        assert js("G.item(selected).meal === 'supplies'")
        click("close")
        p.mode("play")

        # Work from the actual fixture beside the spawn. Each drink uses
        # one serial while keeping the filter, search and next bottle active.
        p.tile(js("S.home-Coast.W"))
        p.mode("loot")
        assert page.locator('.supply-count').count() == types
        click("invtab:Food")
        p.mode("loot")
        query.fill("Clean water")
        row = page.locator('.item-list .movable:has(.supply-count)')
        assert row.count() == 1 and row.locator('.supply-count').inner_text() == '×100'
        for remaining in [99, 98]:
            serial = js("selected")
            assert js("G.get(lootP).items.some(o=>o.n===selected && o.i==='water')")
            click(f"use:{serial}")
            page.wait_for_function("!ui.inert")
            p.mode("loot")
            assert js("selected") != serial
            assert query.input_value() == "Clean water"
            assert row.locator('.supply-count').inner_text() == f'×{remaining}'
            assert js(counts)[0] == remaining
        click("close")
        p.mode("play")

        # Cord normally comes from both the carried sample and test locker.
        # Confirm the component picker is still using genuine individual items.
        click("craft")
        p.mode("craft")
        page.locator("#recipeQuery").fill(js("defs.rope.name"))
        recipe = js("plans.findIndex(r=>r.i==='rope' && r.req.cord===2)")
        click(f"choose:{recipe}")
        click("ingredients")
        choices = page.locator('.parts-picker fieldset[data-kind="cord"] input')
        assert choices.count() == 101
        assert page.locator('.parts-picker input:checked').count() == 2
        if touch:
            page.locator(".parts-picker .square").tap()
        else:
            p.key("Escape")
        page.wait_for_function("!document.querySelector('.parts-picker')")
        before = js("S.t")
        click(f"makeitem:{recipe}")
        assert js("S.t") == before + js("i=>plans[i].time", recipe)
        assert js("G.item(S.lastCraft.ids[0]).i==='rope'")
        changed = [98, 99, types * 100 - 3, 1]
        assert js(counts) == changed
        click("close")
        p.mode("play")
        print('Drank two servings and crafted a hawser.', flush=True)

        click("pause")
        for cancel in ["pause", "close", "Escape", "Enter"]:
            click("testReset")
            p.mode("replace")
            if cancel in ["Escape", "Enter"]:
                p.key(cancel)
            else:
                click(cancel)
            p.mode("pause")
            assert js(counts) == changed
            assert js(regular) == initial
        with page.expect_download() as download:
            click("export")
        export = download.value
        assert export.suggested_filename.startswith("Saltline-test-")
        saved = {"name": export.suggested_filename, "mimeType": "application/json",
                 "buffer": export.path().read_bytes()}
        page.reload()
        p.mode("title")
        click("testPlay")
        p.mode("play")
        assert js(counts) == changed
        click("pause")
        click("title")
        js("localStorage.removeItem('saltline.1.infotest')")
        click("worlds")
        assert p.button("testReset").is_enabled()
        click("testReset")
        click("worlds")
        p.mode("worlds")
        click("testPlay")
        assert js(counts) == changed
        click("pause")
        click("title")
        click("worlds")
        click("testReset")
        click("testFresh")
        p.mode("play")
        assert js(counts) == fresh
        assert js(regular) == initial

        click("pause")
        click("title")
        click("worlds")
        with page.expect_file_chooser() as chooser:
            click("import")
        chooser.value.set_files(saved)
        click("restoreTest")
        p.mode("play")
        assert js(counts) == changed
        click("pause")
        click("testReset")
        click("testFresh")
        p.mode("play")
        assert js(counts) == fresh
        page.reload()
        p.mode("title")
        click("testPlay")
        assert js(counts) == fresh

        # The two extra bags come from real groups of 100. Their ribbon
        # meters must use all carried items, even with a filtered list.
        p.tile(js("S.home-Coast.W"))
        p.mode("loot")
        first = js("S.kit.bag")
        used = js("G.bagLoad(G.equipped('bag')).used")
        assert used > 0
        p.bag_meter(first, used)
        click("invtab:Bags")
        for kind in ["sling", "pack"]:
            n = js("i=>G.get(lootP).items.find(o=>o.i===i).n", kind)
            p.double_item(n)
            p.mode("loot")
            assert js("n=>G.containers().at(-1).n===n", n)
            p.bag_meter(n, 0)
            p.bag_meter(first, used)
        second, third = js("[S.kit.bag2,S.kit.bag3]")
        assert page.locator(".bag-rail .equipped").count() == 3
        assert "3 / 3" in p.button("openbag:0").text_content()
        fourth = js("G.get(lootP).items.find(o=>o.i==='pack').n")
        click(f"inspect:{fourth}")
        assert p.button(f"take:{fourth}").is_disabled()
        click(f"openbag:{second}")
        click("invtab:Food")
        query.fill("Clean water")
        water = js("G.get(lootP).items.find(o=>o.i==='water').n")
        p.double_item(water)
        assert js("n=>G.item(n).bagId", water) == second
        size = js("n=>Stock.volumeOf(G.item(n))", water)
        p.bag_meter(first, used)
        p.bag_meter(second, size)
        click("invtab:Tools")
        assert not p.button(f"inspect:{water}").count()
        p.bag_meter(second, size)
        click("close")
        click("pack")
        click(f"openbag:{second}")
        click(f"inspect:{water}")
        click(f"moveitem:{water}")
        click(f"moveto:{water}:{third}")
        p.bag_meter(second, 0)
        p.bag_meter(third, size)
        p.bag_meter(first, used)
        click("close")
        click("pause")
        click("title")
        assert js(regular) == initial
        click("continue")
        p.mode("play")
        assert js("!S.testKit && G.maxKg===20 && S.p===G.world.start")
        print("Workshop passed on " + ("touch" if touch else "desktop"), flush=True)
    except Exception:
        print("Mode", js("mode"), "errors", p.errors, flush=True)
        raise
    finally:
        page.context.close()


if __name__ == "__main__":
    start = monotonic()
    with sync_playwright() as pw:
        for touch in (False, True):
            # Release the previous browser's large save before the next run.
            browser = pw.chromium.launch()
            try:
                workshop(browser, touch)
            finally:
                browser.close()
    print(f"Workshop interaction checks passed in {monotonic()-start:.1f} s.")
