"""Check batch crafting and the pinned recipe controls with mouse and touch.

Run python3 tests/batch_crafting.py, optionally followed by a portable HTML path.
"""

import re

from choices import apply, box, replace
from play import Player, sync_playwright


def fixture(p):
    """Give the survivor an empty pack. The only ingredients are in nearby storage."""
    return p.js("""() => {
        opts.reduce = true;
        S.rules.live = false;
        S.beasts = [];
        S.bag = [];
        S.kit = {};
        const piece = i => G.create(i, 'Fixture', 100, 100, 0, false);
        if (!G.give(piece('pack'))) throw Error('Could not equip pack');
        for (const [q] of G.nearby(4)) G.change(q, null);
        const store = S.p + 1, fire = S.p + 1 - Coast.W, bench = S.p - 1;
        const spare = Object.assign(piece('meat'), {protected:true});
        G.change(store, {k:'chest', action:'store', items:[
            piece('meat'), piece('meat'), piece('meat'), spare, piece('scrap'), piece('scrap')
        ]});
        G.reveal();
        play();
        return {store, fire, bench, spare:spare.n, jerky:projectId('jerky'), nails:projectId('nails')};
    }""")


def choose(p, recipe):
    p.page.locator("#recipeQuery").fill(p.js("j => defs[plans[j].i].name", recipe))
    p.click(f"choose:{recipe}")
    p.mode("craft")
    assert p.js("selected") == recipe
    assert p.page.locator(".recipe-top .primary").get_attribute("data-a") == f"makeitem:{recipe}"


def check_no_duration(p):
    for selector in (".recipe-top", ".recipes .left .plan.sel"):
        label = p.page.locator(selector).inner_text()
        assert not re.search(r"\d+\s*(?:min(?:ute)?s?|sec(?:ond)?s?)\b", label, re.I), label


def check_header(p, station):
    """Measure the action before a Playwright click could scroll it into view."""
    p.mode("craft")
    check_no_duration(p)
    result = p.js("""station => {
        const pane = document.querySelector('.recipes .right');
        const detail = pane.querySelector(':scope > .scroll');
        const action = pane.querySelector('.recipe-top .primary');
        const requirement = pane.querySelector('.prerequisites');
        const materials = pane.querySelector('.recipe-counts');
        const bounds = pane.getBoundingClientRect();
        const visible = el => {
            const r = el.getBoundingClientRect();
            return r.width > 0 && r.height > 0 &&
                r.top >= Math.max(0, bounds.top) - 1 && r.bottom <= Math.min(innerHeight, bounds.bottom) + 1 &&
                r.left >= Math.max(0, bounds.left) - 1 && r.right <= Math.min(innerWidth, bounds.right) + 1;
        };
        const controls = [action, requirement, pane.querySelector('[data-a="batch:minus"]'),
            pane.querySelector('.craft-quantity output'), pane.querySelector('[data-a="batch:plus"]')];
        const top = action.getBoundingClientRect().top;
        const initial = controls.every(visible);
        const beforeMaterials = requirement.getBoundingClientRect().bottom <= materials.getBoundingClientRect().top + 1;
        const linked = !!requirement.querySelector('[data-a="facility:' + station + '"]');
        detail.scrollTop = detail.scrollHeight;
        pane.scrollTop = pane.scrollHeight;
        const readable = detail.clientHeight > 0 &&
            (detail.scrollHeight <= detail.clientHeight || detail.scrollTop > 0);
        const r = action.getBoundingClientRect();
        const pinned = visible(action) && Math.abs(top - r.top) < 1;
        const hit = action.disabled || action.contains(document.elementFromPoint(r.left+r.width/2, r.top+r.height/2));
        detail.scrollTop = pane.scrollTop = 0;
        return {initial, beforeMaterials, linked, readable, pinned, hit};
    }""", station)
    assert all(result.values()), (p.page.viewport_size, station, result)


def check_quantity(p, repetitions, available):
    count = p.page.locator(".craft-quantity output").text_content()
    assert int(re.search(r"\d+", count).group()) == repetitions, count
    materials = p.page.locator(".recipe-counts b").inner_text()
    assert materials.strip() == f"{available} / {repetitions}", materials
    assert p.button("batch:minus").is_disabled() == (repetitions == 1)
    assert p.button("batch:plus").is_disabled() == (repetitions == available)


def craft(p, recipe, yield_count):
    before, made = p.js("""() => {
        // Each scene mounts one caption, no matter how many tool strokes it plays.
        window.scenes = [];
        window.sceneCheck = new MutationObserver(records => {
            for (const record of records) for (const el of record.addedNodes)
                if (el.matches?.('.work-caption')) scenes.push({
                    title:el.querySelector('h2').textContent,
                    caption:el.querySelector('.work-note').textContent,
                    skip:!!el.querySelector('[data-a="skipwork"]')
                });
        });
        sceneCheck.observe(document.querySelector('#work'), {childList:true});
        return [S.t, S.crafted];
    }""")
    p.click(f"makeitem:{recipe}")
    p.mode("craft")
    scenes = p.js("() => { window.sceneCheck.disconnect(); return window.scenes; }")
    assert len(scenes) == 1 and scenes[0]["title"].endswith(f" × {yield_count}"), scenes
    assert scenes[0]["skip"] and not re.search(r"\d+\s*(?:min|sec)\b", scenes[0]["caption"], re.I), scenes
    assert p.js("[selected, S.lastCraft.key]") == [recipe, recipe]
    assert p.js("[S.t, S.crafted]") == [before, made + yield_count]
    ids = p.js("S.lastCraft.ids")
    assert len(ids) == len(set(ids)) == yield_count
    assert p.js("j => S.lastCraft.ids.every(n => G.item(n)?.i === plans[j].i)", recipe)
    assert f"{yield_count} carried" in p.page.locator(".craft-result").text_content()


def batches(p):
    p.start()
    setup = fixture(p)
    jerky, nails = setup["jerky"], setup["nails"]
    p.click("craft")
    for key, station in [(jerky, "fire"), (nails, "bench")]:
        choose(p, key)
        check_header(p, station)
        assert p.button(f"makeitem:{key}").is_disabled()
        p.click(f"facility:{station}")
        assert p.page.locator(".recipe-top .primary").get_attribute("data-a") == f"place:{station}"
        assert not p.page.locator(".craft-quantity").count()
        check_no_duration(p)
        p.click("craftBack")
        assert p.js("selected") == key
    p.click("close")
    p.js("""({fire, bench}) => {
        G.change(fire, {k:'fire', action:'fire', built:true, items:[], fireUntil:S.t + 1});
        G.change(bench, {k:'bench', action:'bench', built:true, items:[]});
        G.reveal();
        play();
    }""", setup)
    p.click("craft")
    for width, height in ([(320, 568), (568, 320), (390, 844)] if p.touch else [(1280, 720)]):
        p.page.set_viewport_size({"width": width, "height": height})
        choose(p, jerky)
        check_header(p, "fire")

    # Even one minute of fire is enough for all three portions.
    check_quantity(p, 1, 3)
    p.click("batch:plus")
    check_quantity(p, 2, 3)
    p.click("batch:plus")
    check_quantity(p, 3, 3)
    assert p.button(f"makeitem:{jerky}").is_enabled()
    p.click("batch:minus")
    check_quantity(p, 2, 3)
    check_header(p, "fire")
    p.click("ingredients")
    chosen = p.page.locator(".parts-picker input:checked")
    assert chosen.count() == 2
    assert not box(p, setup["spare"]).count()
    keep = int(chosen.first.input_value())
    swap = int(p.page.locator(".parts-picker input:not(:checked)").input_value())
    replace(p, keep, swap)
    apply(p)
    check_quantity(p, 2, 3)
    craft(p, jerky, 2)
    assert p.js("q => G.fireRemaining(q)", setup["fire"]) == 1
    left = p.js("q => G.get(q).items.filter(o => o.i === 'meat').map(o => o.n)", setup["store"])
    assert sorted(left) == sorted([keep, setup["spare"]])

    # Two bench operations turn two scraps into six outputs.
    choose(p, nails)
    check_quantity(p, 1, 2)
    p.click("batch:plus")
    check_quantity(p, 2, 2)
    check_header(p, "bench")
    craft(p, nails, 6)
    assert p.js("q => !G.get(q).items.some(o => o.i === 'scrap')", setup["store"])
    assert p.button(f"makeitem:{nails}").is_disabled()


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for touch in (False, True):
            player = Player(browser, touch)
            try:
                batches(player)
                print("PASS · batch crafting ·", "touch" if touch else "mouse", flush=True)
            finally:
                player.page.context.close()
        browser.close()
