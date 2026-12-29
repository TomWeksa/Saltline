"""Offline interaction checks. Run with Python Playwright and Chromium installed.

    python3 tests/play.py
    python3 tests/play.py dist/Saltline.html

Each invocation uses temporary browser profiles and a temporary local download.
No game saves, network services or external test fixtures are needed.
"""
import json
import re
import sys
from contextlib import contextmanager
from pathlib import Path
from time import monotonic

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
GAME = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT / "index.html"


class Player:
    def __init__(self, browser, touch=False):
        self.touch = touch
        self.errors = []
        self.page = browser.new_page(
            offline=True,
            accept_downloads=True,
            viewport={"width": 390, "height": 844} if touch else {"width": 1280, "height": 720},
            has_touch=touch,
            is_mobile=touch,
            reduced_motion="reduce",
        )
        self.page.set_default_timeout(15000)
        self.page.on("pageerror", lambda e: self.errors.append(str(e)))
        self.page.on("request", lambda r: self.errors.append(r.url) if r.url.startswith("http") else None)
        self.page.goto(GAME.as_uri())
        self.js = self.page.evaluate
        self.key = self.page.keyboard.press
        self.mode("title")

    def mode(self, value):
        assert not self.errors, self.errors
        actual = self.page.locator("body").get_attribute("data-mode")
        assert actual == value, f"Expected {value}, reached {actual}"
        assert self.js("document.documentElement.scrollWidth <= innerWidth + 1"), f"Overflow in {value}"

    def button(self, action):
        return self.page.locator(f'button[data-a="{action}"]:visible').first

    def click(self, action):
        button = self.button(action)
        if self.touch:
            button.tap()
        else:
            button.click()
        if action.split(":")[0] in {"sleep", "makeitem", "basework", "baseupgrade", "improve", "dig", "restoregen", "generator"}:
            self.wait_for_work()

    def wait_for_work(self):
        self.page.wait_for_function("mode !== 'work' && mode !== 'sleeping'")
        assert not self.errors, self.errors

    def tile_centre(self, target):
        # Derive the location of the rendered tile. The pointer goes through
        # the same HUD hit testing, zoom and camera as a normal click or tap.
        self.page.wait_for_function("cam.hero.p === S.p && !cam.hero.moving")
        return self.js(
            """p => {
                const rect=world.getBoundingClientRect();
                return [rect.left + (Coast.x(p)*32+16-cam.left)*rect.width/cam.width,
                        rect.top + (Coast.y(p)*32+16-cam.top)*rect.height/cam.height];
            }""",
            target,
        )

    @contextmanager
    def held_tile(self, target):
        mouse = self.page.mouse
        mouse.move(*self.tile_centre(target))
        assert self.js("$('#inspect').hidden"), "Hover opened the identification window"
        mouse.down()
        try:
            self.page.wait_for_function("q=>cam.aim===q && !$('#inspect').hidden", arg=target)
            yield self.page.locator("#inspect")
        finally:
            mouse.up()
        assert self.js("$('#inspect').hidden"), "Identification remained after release"

    def tile(self, target):
        # A directional key may have just confirmed a construction site.
        self.wait_for_work()
        x, y = self.tile_centre(target)
        if self.touch:
            # Use the normal double-tap shortcut. Single taps and the slower
            # explicit controls have separate cases in tiles.py.
            self.page.touchscreen.tap(x, y)
            self.page.touchscreen.tap(x, y)
        else:
            self.page.mouse.dblclick(x, y)
        self.wait_for_work()

    def start(self):
        self.click("new")
        self.mode("setup")
        # Use the in-game seed control for the same coast on desktop and touch.
        self.page.locator("#worldSeed").fill("3")
        self.click("begin")
        self.mode("intro")
        self.click("play")
        self.mode("play")
        assert self.js("S.seed === 3 && S.p === G.world.start && !S.steps && !S.searches")
        assert self.js("world.width > 160 && world.height > 100 && world.getContext('2d').getImageData(0,0,1,1).data[3]")

    def pack_individually(self, destination):
        self.mode("loot")
        assert not self.button("all").count()
        self.click(f"openbag:{destination}")
        count = self.js("G.get(lootP).items.length")
        for serial in self.js("G.get(lootP).items.map(o=>o.n)"):
            self.click(f"inspect:{serial}")
            take = self.button(f"take:{serial}")
            if take.is_disabled():
                continue
            self.click(f"take:{serial}")
            count -= 1
            assert self.js("G.get(lootP).items.length") == count
            assert self.js("n => G.item(n).bagId", serial) == destination

    def bag_meter(self, serial, expected):
        meter = self.page.locator(f'.bag-rail [data-a="openbag:{serial}"] i[data-used]')
        assert meter.is_visible()
        assert int(meter.get_attribute("data-used")) == expected
        capacity = int(meter.get_attribute("data-capacity"))
        width = meter.locator("u").evaluate("el=>parseFloat(el.style.width)")
        assert abs(width - expected * 100 / capacity) < 0.001

    def double_item(self, serial):
        row = self.page.locator(f'.left .entry[data-a="inspect:{serial}"]')
        if self.touch:
            row.scroll_into_view_if_needed()
            box = row.bounding_box()
            for _ in range(2):
                self.page.touchscreen.tap(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
        else:
            row.dblclick()

    def pack_materials(self):
        satchel = self.js("G.equipped('bag').n")
        for kind in ["cloth", "cloth", "cord", "leather"]:
            n = self.js("i=>G.get(lootP).items.find(o=>o.i===i).n", kind)
            self.double_item(n)
            self.mode("loot")
            assert self.js("n=>G.item(n).bagId", n) == satchel
        assert self.js("G.get(lootP).items.length > 0 && G.containers().length === 1")
        assert not self.page.locator('.bag-rail [data-a^="openbag:-"]').count()

    def finish_looting(self, pack):
        self.tile(self.js("G.world.start-Coast.W-1"))
        self.pack_individually(pack)
        assert self.js("!G.get(lootP).items.length && G.tool('wood') && !!G.tool('nails')")
        self.click("close")
        self.mode("play")

    def drag_item(self, serial, destination, cancel=False):
        # Use actual pointer hit testing, including scrolled rows and rail chips.
        source = self.page.locator(f'.left .entry[data-a="inspect:{serial}"]')
        if destination == "store":
            target = self.page.locator('[data-drop="store"]:visible').first
        else:
            target = self.page.locator(f'.bag-rail [data-a="openbag:{destination}"]')

        def centre(element):
            box = element.bounding_box()
            return box["x"] + box["width"] / 2, box["y"] + box["height"] / 2

        source.scroll_into_view_if_needed()
        target.scroll_into_view_if_needed()
        x, y = centre(source)
        end_x, end_y = centre(target)
        if self.touch:
            # Playwright's touchscreen only exposes tap. Chromium's raw touch
            # input exercises long press, pointer capture and native scrolling.
            session = self.page.context.new_cdp_session(self.page)

            def finger(event, points):
                session.send("Input.dispatchTouchEvent", {"type": event, "touchPoints": points})

            finger("touchStart", [{"x": x, "y": y}])
            self.page.wait_for_timeout(310)
            for step in range(1, 7):
                finger("touchMove", [{"x": x + (end_x - x) * step / 6, "y": y + (end_y - y) * step / 6}])
            finger("touchEnd", [])
            session.detach()
        else:
            self.page.mouse.move(x, y)
            self.page.mouse.down()
            self.page.mouse.move(end_x, end_y, steps=8)
            if cancel:
                assert "left" in self.page.locator(".packing-ghost").inner_text()
                delta, projected = self.js("""n => {
                    const list=G.get(lootP).items;
                    const item=list.find(o=>o.n===n);
                    const grams=G.grams(G.bundle(item,list));
                    return ['+'+grams/1000+' kg', (G.grams(S.bag)+grams)/1000+' / '+G.maxKg+' kg'];
                }""", serial)
                assert self.page.locator(".packing-ghost .carry-hint").text_content() == delta+" → "+projected
                assert self.page.locator(".inventory header .capacity b").text_content() == projected
                self.key("Escape")
                assert not self.page.locator(".packing-ghost").count()
            self.page.mouse.up()
        self.mode("loot")

    def export_save(self):
        self.mode("pause")
        with self.page.expect_download() as local:
            self.click("export")
        download = local.value
        assert download.suggested_filename.endswith(".json")
        blob = download.path().read_bytes()
        exported = json.loads(blob)
        assert exported["format"] == "saltline-1"
        assert exported["s"] == self.js("S")
        return {"name": download.suggested_filename, "mimeType": "application/json", "buffer": blob}

    def import_save(self, file, slot):
        self.mode("title")
        self.click("worlds")
        self.mode("worlds")
        with self.page.expect_file_chooser() as chooser:
            self.click("import")
        chooser.value.set_files(file)
        self.click(f"restore:{slot}")
        self.mode("play")
        assert self.js("slot") == slot
        assert self.js("S") == json.loads(file["buffer"])["s"], "Imported world did not round-trip"

    def craft_pack(self):
        self.mode("craft")
        self.click("crafttab:Ready")
        pack = self.js("Stock.plans.findIndex(p=>p.i==='pack')")
        self.click(f"choose:{pack}")
        self.click(f"makeitem:{pack}")
        assert self.js("S.crafted === 1 && !!G.tool('pack')?.from")
        return self.js("G.tool('pack').n")


def desktop(browser):
    p = Player(browser)
    page, js, key, click = p.page, p.js, p.key, p.click
    click("guide")
    p.mode("guide")
    key("Escape")
    p.mode("title")
    p.start()
    key("d")
    assert js("S.p===G.world.start+1")
    key("ArrowLeft")
    assert js("S.p===G.world.start && S.steps===2")
    key("Tab")
    p.tile(js("G.world.start - Coast.W - 1"))
    p.mode("loot")
    assert js("S.searches === 1")
    wire = js("G.get(lootP).items.find(o=>o.i==='wire').n")
    click(f"inspect:{wire}")
    before = js("G.get(lootP).items.length")
    key("t")
    p.mode("clothes")
    key("Escape")
    p.mode("loot")
    assert js("selected") == wire
    key("Space")
    assert js("G.get(lootP).items.length") == before
    p.double_item(wire)
    assert js("n => G.item(n)?.bagId === G.equipped('bag').n", wire)
    assert js("G.get(lootP).items.length") == before - 1
    p.pack_materials()
    sling = js("G.equipped('bag').n")
    bottle, other = js("G.contents(G.equipped('bag')).filter(o=>o.i==='water').map(o=>o.n)")
    key("Escape")
    key("c")
    number = p.craft_pack()
    key("Escape")
    key("i")
    p.mode("pack")
    click("invtab:Bags")
    click(f"inspect:{number}")
    assert "Components" in page.locator(".right").text_content()
    assert not p.button(f"equip:{number}").count()
    assert js("G.containers().map(o=>o.n)") == [sling, number]
    assert js("G.load().maxKg===20 && G.bagLoad(G.tool('pack')).capacity>=13000")
    before = js("G.bagLoad(G.tool('sling')).used")
    p.bag_meter(sling, before)
    p.bag_meter(number, 0)

    # Crafting adds an empty bag. Move just the chosen bottles into it.
    click(f"openbag:{sling}")
    for index, serial in enumerate((bottle, other), 1):
        assert js("n=>G.item(n).bagId", serial) == sling
        click(f"inspect:{serial}")
        click(f"moveitem:{serial}")
        click(f"moveto:{serial}:{number}")
        assert js("n=>G.item(n).bagId", serial) == number
        p.bag_meter(sling, before - index * 600)
        p.bag_meter(number, index * 600)
    click(f"openbag:{number}")
    for serial in (bottle, other):
        assert p.button(f"inspect:{serial}").count()
    click("openbag:0")
    key("Escape")
    p.finish_looting(number)
    key("b")
    p.mode("craft")
    assert js("currentTab==='Structures'")
    click("choose:fence")
    click("place:fence")
    p.mode("play")
    key("ArrowDown")
    assert js("S.built===1 && G.get(G.world.start+Coast.W)?.built && !G.pass(G.world.start+Coast.W)")
    p.tile(js("G.world.start+Coast.W"))
    p.mode("structure")
    key("Escape")
    p.tile(js("G.world.start-1"))
    page.wait_for_function("S.p===G.world.start-1")
    key("r")
    p.mode("rest")
    click("home")
    assert js("S.p===S.home")
    key("x")
    assert js("S.stealth")
    key("j")
    p.mode("book")
    click("tab:coast")
    assert not p.button("point:" + str(p.js("G.world.home[0]"))).count(), "Remote location visible before exploration"
    click("find:2")
    p.mode("map")
    click("pin")
    p.mode("play")
    assert js("S.pin===G.world.marks[2]")
    key("m")
    atlas = page.locator("#atlas")
    rect = atlas.bounding_box()
    atlas.click(position={"x": rect["width"] * .4, "y": rect["height"] * .6})
    new_pin = js("mapSpot")
    assert new_pin != js("S.pin")
    click("pin")
    assert js("S.pin") == new_pin
    key("Escape")
    p.mode("pause")
    paused_at = js("S.t")
    click("guide")
    p.mode("guide")
    key("Escape")
    p.mode("pause")
    click("settings")
    p.mode("settings")
    page.locator('input[data-opt="music"]').press("Home")
    assert js("opts.music===0")
    click("switch:markers")
    click("zoom")
    click("credits")
    p.mode("credits")
    key("Escape")
    key("Escape")
    p.mode("pause")
    assert js("S.t") == paused_at
    save = p.export_save()
    original = js("S")
    print("Looted, equipped a second bag, built a fence and exported a save.", flush=True)

    page.reload()
    p.mode("title")
    click("continue")
    p.mode("play")
    assert js("S") == original, "Reload changed the saved world"
    assert js("opts.music===0 && opts.markers && opts.zoom!==1")
    assert js("G.get(G.world.start+Coast.W)?.k==='fence' && G.get(G.world.start-Coast.W-1).items.length===0")
    key("p")
    click("title")
    p.import_save(save, 2)
    assert js("read('save1')") == original, "Import overwrote a different slot"
    key("i")
    click(f"openbag:{number}")
    assert js("G.containers().map(o=>o.n)") == [sling, number]
    for serial in (bottle, other):
        assert p.button(f"inspect:{serial}").count()
        assert js("n => G.item(n).bagId", serial) == number
    assert not p.errors, p.errors
    print("Continued the original slot and imported the same save into a second slot.", flush=True)
    page.close()


def bag_storage(browser):
    p = Player(browser)
    js, click = p.js, p.click
    p.start()
    sling, water = js("[G.tool('sling').n, G.tool('water').n]")
    p.tile(js("G.world.start-Coast.W-1"))
    p.pack_individually(sling)
    # Bulky timber stays outside even after taking the smaller supplies.
    used = js("G.bagLoad(G.tool('sling')).used")
    assert 3750 < used <= 5000
    assert js("G.get(lootP).items.some(o=>o.i==='wood')")
    log = js("G.get(lootP).items.find(o=>o.i==='wood').n")
    click(f"additems:{sling}")
    assert p.button(f"moveto:{log}:{sling}").is_disabled()
    click(f"inspect:{sling}")
    assert not p.button(f"strip:{sling}").count()
    click(f"store:{sling}")
    assert js("!G.tool('sling') && !G.tool('water') && !G.tool('wire')")
    click(f"openbag:{sling}")
    click(f"inspect:{water}")
    assert p.button(f"take:{water}").is_disabled()
    # A stored bag is still browsable, but loose supplies require an equipped bag.
    pack = js("""() => {
        const o=G.create('pack','Fixture',100,100);
        G.get(lootP).items.push(o);
        inventory(0,lootP);
        return o.n;
    }""")
    p.double_item(pack)
    assert js("G.equipped('bag').n") == pack
    click(f"openbag:{sling}")
    p.double_item(water)
    assert js("n=>G.item(n).bagId", water) == pack
    p.double_item(water)
    assert js("n=>G.get(lootP).items.find(o=>o.n===n).bagId", water) == sling
    click("openbag:0")
    p.double_item(sling)
    assert js("G.containers().map(o=>o.n)") == [pack, sling]
    p.bag_meter(sling, used)
    p.bag_meter(pack, 0)
    assert js("n=>G.item(n).bagId", water) == sling
    click(f"openbag:{pack}")
    click("invtab:Salvage")
    assert js("currentTab==='Salvage' && openBagId===S.kit.bag")
    p.double_item(log)
    assert js("n=>G.item(n).bagId", log) == pack
    p.bag_meter(sling, used)
    p.bag_meter(pack, 1250)
    click("invtab:Food")
    assert not p.button(f"inspect:{log}").count()
    p.bag_meter(pack, 1250)
    click("openbag:0")
    third, fourth = js("""() => {
        const bags=['drybag','frame'].map(i=>G.create(i,'Fixture',100,100));
        G.get(lootP).items.push(...bags);
        inventory(0,lootP);
        return bags.map(o=>o.n);
    }""")
    p.double_item(third)
    assert js("G.containers().map(o=>o.n)") == [pack, sling, third]
    click("openbag:0")
    p.drag_item(water, third)
    assert js("n=>G.item(n).bagId", water) == third
    p.bag_meter(third, 600)
    p.bag_meter(sling, used - 600)
    p.bag_meter(pack, 1250)
    before = js("[S.bag, S.kit, G.get(lootP).items]")
    p.double_item(fourth)
    assert js("[S.bag, S.kit, G.get(lootP).items]") == before, "A fourth bag changed inventory"
    assert p.button(f"take:{fourth}").is_disabled()
    assert not p.errors, p.errors
    print("Three separate bag meters, filtered looting and fourth-bag rejection passed.", flush=True)
    p.page.close()


def named_storage(browser):
    p = Player(browser, touch=True)
    p.start()
    page, click, js = p.page, p.click, p.js
    chest, sling = js("[G.world.start - Coast.W - 1, G.tool('sling').n]")
    p.tile(chest)

    def nickname(container, name, cancel=False):
        click(f"rename:{container}")
        page.locator("#containerName").fill(name)
        if cancel:
            p.key("Escape")
        else:
            page.get_by_role("button", name="Save name").tap()
        page.locator("dialog").wait_for(state="detached")
        p.mode("loot")

    nickname("store", "Pier stores")
    nickname("store", "Discard this", cancel=True)
    destination = page.locator('.packing-hint [data-drop="store"]')
    assert "Wooden chest · Pier stores" in destination.text_content()
    click(f"openbag:{sling}")
    nickname(sling, "Line & <bait>")
    head = page.locator(".left .container-top")
    assert "Canvas satchel · Line & <bait>" in head.text_content() and not page.locator('bait').count()
    before = head.bounding_box()["y"]
    js("document.querySelector('.item-list').scrollTop = 9000")
    assert js("document.querySelector('.item-list').scrollTop") > 50
    assert head.bounding_box()["y"] == before
    assert "Pier stores" in destination.text_content()
    click("openbag:0")
    p.drag_item(sling, "store")
    click(f"openbag:{sling}")
    assert "Line & <bait>" in head.text_content()
    nickname(sling, "Tackle")
    click("close")
    click("pause")
    page.reload()
    click("continue")
    p.tile(chest)
    assert "Wooden chest · Pier stores" in destination.text_content()
    assert "Tackle" in p.button(f"openbag:{sling}").text_content()
    click(f"openbag:{sling}")
    click(f"inspect:{sling}")
    click(f"take:{sling}")
    assert js("G.tool('sling').nickname") == "Tackle"
    nickname(sling, "")
    assert "Tackle" not in p.button(f"openbag:{sling}").text_content()
    print("Named storage, pinned contents, cancellation, transfers and save recovery passed.", flush=True)
    page.close()


def drag_loot(browser, touch=False):
    p = Player(browser, touch=touch)
    js, click, drag = p.js, p.click, p.drag_item
    p.start()
    p.tile(js("G.world.start-Coast.W-1"))
    p.mode("loot")
    sling, log, spare, first, second = js("""() => {
        const chest = G.get(lootP).items, extra = G.create('wood','Fixture',100,100);
        chest.push(extra);
        inventory(0,lootP);
        return [G.tool('sling').n, chest.find(o=>o.i==='wood').n, extra.n,
                ...chest.filter(o=>o.i==='cloth').slice(0,2).map(o=>o.n)];
    }""")
    start, count = js("[S.t, G.get(lootP).items.length]")
    if not touch:
        before = js("[S.bag, G.get(lootP).items, openBagId, selected]")
        drag(log, sling, cancel=True)
        assert js("[S.bag, G.get(lootP).items, openBagId, selected]") == before
    drag(log, sling)
    assert js("n=>G.item(n)?.bagId", log) == sling
    drag(spare, sling)
    assert js("G.get(lootP).items.length") == count - 2

    # Two logs leave too little room for a strip of canvas.
    inventory = "[S.bag, G.get(lootP).items]"
    before = js(inventory)
    drag(first, sling)
    assert js(inventory) == before, "Rejected drop changed either inventory"
    assert "ml more space." in p.page.locator("#notices").inner_text()
    click(f"inspect:{second}")
    assert js("selected") == second, "Dropping swallowed the next inspection"
    drag(log, "store")
    assert js("n=>!G.item(n) && G.get(lootP).items.some(o=>o.n===n && !o.bagId)", log)
    drag(first, sling)
    assert js("n=>G.item(n)?.bagId", first) == sling and js("n=>!G.item(n)", second)
    assert js("G.get(lootP).items.length") == count - 2

    # Return a single strip to the chest and retrieve it by double-click or double-tap.
    p.double_item(first)
    assert js("n=>!G.item(n) && G.get(lootP).items.some(o=>o.n===n && !o.bagId)", first)
    p.double_item(first)
    assert js("n=>G.item(n)?.bagId", first) == sling
    drag(sling, "store")
    assert js("n=>!G.item(n) && !G.tool('water')", sling)
    weight = js("G.load()")
    drag(second, sling)
    assert js("n=>G.get(lootP).items.find(o=>o.n===n)?.bagId", second) == sling
    assert js("G.load()") == weight, "Moving supplies within the chest changed carried weight"
    click(f"openbag:{sling}")
    click("openbag:0")
    p.double_item(sling)
    assert js("n=>G.item(n)?.bagId", second) == sling
    assert js("n=>G.item(n)?.bagId", first) == sling
    assert js("S.t") == start, "Moving supplies advanced time"
    assert not p.errors, p.errors
    print(f"{'Touch' if touch else 'Mouse'} drags, storage, nested bags and capacity rejection passed.", flush=True)
    p.page.close()


def furnishing(browser):
    p = Player(browser, touch=True)
    js, click = p.js, p.click
    p.start()
    assert js("G.give(G.create('frame','Fixture',100,100))")
    toolbar = p.page.locator('#toolbar [data-a="base"]')
    assert not toolbar.count()
    # No contents or plans until the first step through the doorway.
    js("""S.beasts=[]; S.p=Coast.neighbours(G.world.lots[9].gates[0]).find(q=>!G.lotAt(q)&&G.pass(q));
          G.reveal(); play()""")
    assert toolbar.is_visible() and not js("G.lotAt()")
    click("base")
    assert not p.button("baseplan:bed").count()
    assert not p.button("place:bed").count()
    click("enterbase")
    p.page.wait_for_function("mode==='base' && G.lotAt()?.key===9")
    click("baseplan:bed")
    assert p.button("place:bed").is_disabled()
    click("baseplan:claim")
    click("basework:claim")
    click("close")

    def supply(req):
        assert js("""req => Object.entries(req).every(([i,n]) =>
            Array.from({length:n},()=>G.give(G.create(i,'Fixture',100,100))).every(Boolean))""", js(req))

    # Furnish a clear floor tile and upgrade that particular bunk from the same list.
    js("""S.p=G.lotAt().tiles.find(q=>G.pass(q)&&Coast.neighbours(q).every(t=>G.lotAt(t)===G.lotAt()&&G.pass(t)));
          G.reveal(); play()""")
    supply("Stock.structures.bed[2]")
    click("base")
    for code in ("roof", "bed", "chest", "up-bed"):
        assert p.button(f"baseplan:{code}").count()
    click("basefilter:Ready")
    assert not p.button("baseplan:bed").locator("svg").count()
    click("baseplan:bed")
    click("place:bed")
    p.mode("play")
    target = js("Coast.neighbours(S.p).find(q=>G.canBuild(q,G.lotAt()))")
    p.tile(target)
    assert js("q=>G.get(q)?.built && G.get(q).k==='bed'", target)
    supply("Stock.improvements.bed[1]")
    click("base")
    assert "Installed" in p.button("baseplan:bed").text_content()
    assert p.button("baseplan:bed").locator("svg").count()
    click("baseplan:bed")
    assert not p.button("place:bed").count()
    click(f"baseplan:up-{target}")
    click(f"baseupgrade:{target}")
    p.mode("base")
    assert js("q=>G.get(q).up", target)
    assert "Installed" in p.button(f"baseplan:up-{target}").text_content()
    assert not p.button(f"baseupgrade:{target}").count()
    click("basefilter:Ready")
    assert not p.button("baseplan:bed").count()
    assert not p.button(f"baseplan:up-{target}").count()
    print("Doorway preview, unified building list, bunk placement and warm berth upgrade passed.", flush=True)
    p.page.close()


def base_building(browser):
    p = Player(browser, touch=True)
    js, click = p.js, p.click
    p.start()
    click("craft")
    p.mode("craft")
    click("crafttab:Structures")
    click("close")
    p.key("l")
    p.mode("base")
    assert not p.button("basework:claim").count()
    assert js("G.give(G.create('frame','Fixture',100,100))")
    # Walk into the cottage from the quay. Supply materials only, then do
    # each job through the touch interface and confirm it survives a reload.
    gate = js("G.world.lots[9].gates.find(q=>G.pass(q))")
    click(f"point:{gate}")
    p.mode("map")
    click("go")
    p.page.wait_for_function("q => S.p === q", arg=gate)
    assert js("G.lotAt().key===9 && G.lotAt().holes>0 && !G.baseAt()")

    def supply(op):
        assert js("""op => Object.entries(G.basePlans()[op].req).every(([i,n]) =>
            Array.from({length:n},()=>G.give(G.create(i,'Fixture',100,100))).every(Boolean))""", op)

    # The HUD must point straight at roof repair, even on an unclaimed building.
    holes = js("G.lotAt().holes")
    assert f"{holes} leak" in p.button("baseplan:roof").inner_text().lower()
    click("baseplan:roof")
    p.mode("base")
    assert p.page.locator("#floor-plan").is_visible()
    materials = p.page.locator(".roof-repair .need")
    assert materials.count() == js("Object.keys(G.basePlans().roof.req).length")
    assert materials.locator(".warn").count(), "Missing repair materials should be marked"
    supply("roof")
    click("basework:claim")
    assert js("!!G.baseAt()")
    assert materials.locator(".good").count() == materials.count() > 0
    click("basework:roof")
    assert js("G.baseAt().roof && G.lotAt().holes===0")
    click("close")
    p.mode("play")
    assert not p.button("baseplan:roof").count(), "Leak alert remained after sealing"
    click("base")
    for op in ("shutters", "insulation", "stove", "stoke"):
        supply(op)
        click(f"baseplan:{op}")
        click(f"basework:{op}")
        p.mode("base")
        if op != "stoke":
            assert "Complete" in p.button(f"baseplan:{op}").text_content()
            assert not p.button(f"basework:{op}").count()
        else:
            assert p.button("basework:stoke").count()
    assert js("G.protectedAt() && G.inside && G.conditions().hot && G.baseWarmth()===54")
    assert js("G.baseAt().heatUntil - S.t") > 600
    assert js("G.station('Fire')")
    click("close")
    click("weather")
    assert "Your base" in p.page.locator("main").text_content()
    click("base")
    click("close")
    click("book")
    click("tab:home")
    assert p.button(f"point:{gate}").count()
    click("close")
    click("pause")
    original = js("S.bases")
    p.page.reload()
    click("continue")
    assert js("S.bases") == original and js("G.lotAt().key===9 && G.protectedAt() && G.conditions().hot")
    js("S.p=G.world.lots[10].gates[0];play()")
    p.key("l")
    p.mode("base")
    assert js("!!G.lotAt().owner") and not p.button("basework:claim").count()
    assert not p.errors, p.errors
    print("Claiming a cottage, securing, sealing, insulating, heating, reloading and ownership passed.", flush=True)
    p.page.close()


def conditions(browser):
    p = Player(browser)
    page, js, key, click = p.page, p.js, p.key, p.click
    p.start()
    key("c")
    search = page.locator("#recipeQuery")
    search.press_sequentially("linen")
    assert "Field dressing" in page.locator(".left").text_content()
    assert "First aid kit" in page.locator(".left").text_content()
    search.fill("catapult")
    catapult = js("projectId('catapult')")
    click(f"choose:{catapult}")
    assert search.input_value() == "catapult"
    assert "Noise radius" in page.locator(".right").text_content()
    click("close")
    # Fresh worlds start in a worn oilskin. Patch the actual copy before
    # comparing a sound jacket with no rain gear below the broken roof.
    jacket, strip = js("[S.kit.body,G.tool('cloth').n]")
    assert js("G.conditions().leaky && !G.conditions().rainproof")
    click("pack")
    click(f"inspect:{jacket}")
    assert "Leaky seams" in page.locator(".right .itemWeather").text_content()
    assert "Canvas strip" in p.button(f"repair:{jacket}").text_content()
    click(f"repair:{jacket}")
    assert js("n=>!G.item(n) && G.conditions().rainproof && !G.conditions().leaky", strip)
    click("close")
    # The HUD reports this square's exposure separately from the building.
    js("""S.p=G.world.lots[9].tiles.find(q => G.roofGap(q) && G.pass(q)); G.reveal(); play()""")
    status = page.locator("#env")
    assert "Roof gap overhead" in status.text_content() and "No cover" in status.text_content()
    js("S.t=6600; S.heat=60; play()")
    assert js("G.conditions().rain && G.conditions().rainproof && !G.conditions().soak")
    assert "No cover" in status.text_content(), "A waterproof coat counted as a roof"
    assert js("G.equip(G.tool('coat'))")
    js("play()")
    assert js("!G.conditions().rainproof && G.conditions().soak > 0 && G.conditions().heatRate < 0")
    for label in ("Roof leaking here", "No cover", "Getting wet", "Cooling"):
        assert label in status.text_content(), status.text_content()
    key("q")
    weather = page.locator("main").text_content()
    for obsolete in ("Warmth per hour", "Water weight", "% waterproof", "% blocked", "% wet"):
        assert obsolete not in weather, weather
    assert "Cooling" in weather and "Not waterproof" in weather, weather
    assert "under a gap" in page.locator(".left").text_content()
    click("baseplan:roof")
    p.mode("base")
    assert page.locator(".roof-repair").is_visible()
    click("close")
    weight = js("G.load()")
    js("S.p=G.lotAt().tiles.find(q => G.pass(q) && !G.roofGap(q)); S.damp=55; play()")
    assert js("G.load()") == weight
    assert js("G.conditions().sheltered && !G.conditions().soak")
    assert "Under cover" in status.text_content() and "Drying" in status.text_content()
    assert "Getting wet" not in status.text_content() and "No cover" not in status.text_content()
    js("S.damp=0")
    assert js("G.load()") == weight
    assert not page.locator("#env.roof-gap").count() and p.button("baseplan:roof").count()
    assert js("G.equip(G.tool('coat'))")
    js("S.p=G.world.start; play()")
    # The oilskin protects Mae, and supplies in either bag remain dry.
    js("S.t=6600; S.hp=43; S.bleed=5; play()")
    dressing = js("G.tool('bandage').n")
    forecast = "['bandage','water'].map(i => G.itemWeather(G.tool(i)).wet)"
    key("q")
    p.mode("weather")
    assert "Rain" in page.locator(".forecast").text_content() and js("!G.conditions().soak")
    assert "Waterproof" in page.locator("main").text_content()
    assert "Spare clothes" in page.locator("main").text_content()
    assert not p.button(f"gear:{dressing}").count()
    click("close")
    assert js(forecast) == [0, 0]
    js("n => inventory(n)", dressing)
    p.mode("pack")
    info = page.locator(".right .itemWeather")
    assert "Getting wetter" not in info.text_content() and not info.locator(".item-moisture").count()
    click("close")
    assert js("G.give(G.create('drybag','Fixture',100,100))")
    assert js("G.moveItem(G.tool('bandage'), G.tool('drybag'))")
    assert js(forecast) == [0, 0]
    js("n => inventory(n)", dressing)
    assert "Roll-top bag" in info.text_content()
    assert "waterproof" not in info.text_content().lower()
    click("close")

    key("ArrowLeft")  # Bunk at the quay.
    page.locator("button.bars").click()
    p.mode("aid")
    assert "Stop bleeding" in page.locator("main").text_content()
    click(f"heal:{dressing}")
    p.mode("aid")
    assert js("n => !G.item(n) && S.hp>43 && !S.bleed", dressing)
    now, hp = js("[S.t, Math.round(S.hp)]")
    click("rest")
    p.mode("rest")
    assert js("S.t") == now
    gain = int(p.button("sleep:4").locator("span.good").text_content())
    click("sleep:4")
    p.mode("play")
    assert gain > 0 and js("[S.t, Math.round(S.hp)]") == [now + 240, hp + gain]
    print("Rain, dry supplies, first aid and the four-hour recovery preview passed.", flush=True)
    page.close()


def item_effects(browser):
    p = Player(browser, touch=True)
    page, js, click = p.page, p.js, p.click
    p.start()
    # At the quay fire, a damp jumper dries while stored in the pack.
    assert js("G.give(G.create('jumper','Fixture',100,100,80))")
    assert js("G.give(G.create('torch','Fixture',100,100))")
    jumper, torch, start = js("[G.tool('jumper').n,G.tool('torch').n,S.t]")
    click("pack")
    click(f"inspect:{jumper}")
    assert page.locator('.right [data-effect="drying"]').first.is_visible()
    assert not page.locator('.right [data-effect="rusting"]').count()
    click("effects")
    p.mode("effects")
    summary = p.button(f"gear:{jumper}").locator(".effect-flags").text_content().lower()
    assert "drying" in summary and "rusting" not in summary
    click(f"gear:{jumper}")
    p.mode("pack")
    assert js("n => selected===n && G.item(n).w===80", jumper)
    assert js("S.t") == start, "Viewing effects advanced the clock"

    click(f"inspect:{torch}")
    click(f"ignite:{torch}")
    p.mode("pack")
    burning = page.locator('.right [data-effect="burning"]')
    assert "burning" in burning.first.text_content().lower()
    lit_at, fuel = js("[S.t,G.burningTorch().fuel]")
    click("close")
    p.tile(js("G.world.start+1"))
    page.wait_for_function("S.p===G.world.start+1")
    elapsed = js("S.t") - lit_at
    assert elapsed > 0 and js("G.burningTorch().fuel") == fuel - elapsed
    assert js("G.tool('jumper').w < 80 && G.tool('jumper').d === 100")
    click("effectfilter:drying")
    p.mode("effects")
    assert p.button(f"gear:{jumper}").count()
    click("pack")
    click(f"inspect:{torch}")
    assert burning.first.is_visible()
    click(f"extinguish:{torch}")
    p.mode("pack")
    assert not burning.count() and js("!G.burningTorch()")
    assert not p.errors, p.errors
    print("Touch inspection, drying clothes, torch fuel and extinguishing passed.", flush=True)
    page.close()


def timekeeping(browser):
    p = Player(browser)
    page, js, click = p.page, p.js, p.click
    p.start()
    def check_estimate(panel="#hud"):
        phase = js("G.timeReading().phase")
        text = page.locator(panel).inner_text()
        assert phase and js("G.timeReading().source") == "estimate"
        assert phase.casefold() in text.casefold() and not re.search(r"\d{1,2}:\d\d", text), text

    check_estimate()
    for key, action in (("r", "rest"), ("q", "weather"), ("k", "effects")):
        p.key(key)
        p.mode(action)
        check_estimate("main")
        click("close")

    # Search the cottage luggage and take the watch into the satchel. Leaving
    # it in storage near Mae must not provide a clock.
    luggage = js("""() => {
        const target=G.world.lots[9].tiles.find(q=>G.get(q)?.k==='suitcase');
        S.beasts=[];
        S.p=Coast.neighbours(target).find(q=>G.pass(q));
        G.reveal(); play();
        return target;
    }""")
    p.tile(luggage)
    p.mode("loot")
    watch = js("G.get(lootP).items.find(o=>o.i==='watch').n")
    assert js("G.timeReading().source") == "estimate"
    p.double_item(watch)
    assert js("n=>G.item(n).bagId === G.equipped('bag').n", watch)
    click("close")
    assert js("G.timeReading().source") == "watch"
    minutes = js("S.t")
    assert f"{minutes // 60 % 24:02}:{minutes % 60:02}" in page.locator("#hud").inner_text()
    js("n => {G.item(n).d=0; play()}", watch)
    check_estimate()
    js("n => {G.item(n).d=100; play()}", watch)
    p.tile(luggage)
    p.double_item(watch)
    assert js("n=>G.get(lootP).items.some(o=>o.n===n)", watch)
    click("close")
    p.mode("play")
    check_estimate()
    print("Day phases, menu clocks and working, broken and stored watches passed.", flush=True)
    page.close()


def radio_hud(browser):
    p = Player(browser, touch=True)
    page, js, click = p.page, p.js, p.click
    p.start()
    hud = page.locator("#radio-hud")
    assert hud.is_hidden()
    assert js("G.give(G.create('radio','Fixture',100,100)) && !G.terminal()")
    js("G.radio().battery=0; play()")
    assert hud.is_hidden() and js("G.timeReading().source") == "estimate"
    js("G.radio().battery=80; play()")
    assert hud.is_visible() and js("G.timeReading().source") == "radio"
    assert "07:30" in hud.inner_text()

    # Receive a real local bulletin, then make the newest packet outgoing.
    # Previewing the inbox must neither mark it read nor display the sent copy.
    js("G.listen(false)")
    first = js("S.messages[0].copy")
    js("""() => {
        const peer = {name:'Ivy', z:0, hop:1, p:S.p};
        G.remember(peer, 'message', 'Jetty clear', peer.p);
        G.remember(peer, 'message', 'Copy that', peer.p, true);
        play();
    }""")
    preview = hud.inner_text().casefold()
    assert "ivy" in preview and "jetty clear" in preview and "copy that" not in preview
    assert "2 unread" in preview and js("G.unread().length") == 2
    hud.tap()
    p.mode("radio")
    assert "Jetty clear" in page.locator("#lcd").text_content()
    assert js("G.unread().map(m=>m.copy)") == [first]
    click("close")
    click("pause")
    page.reload()
    click("continue")
    p.mode("play")
    assert hud.is_visible() and js("G.unread().map(m=>m.copy)") == [first]
    assert "1 unread" in hud.inner_text().casefold()
    hud.tap()
    assert first in page.locator("#lcd").text_content()
    click("close")
    p.mode("play")
    assert hud.is_visible() and js("G.unread().length") == 0
    assert "0 unread" in hud.inner_text().casefold()
    js("G.radio().battery=0; play()")
    assert hud.is_hidden() and js("G.timeReading().source") == "estimate"
    print("Powered handset time, mobile unread previews, individual reads and reload passed.", flush=True)
    page.close()


def receive_only(p):
    p.mode("radio")
    assert "Receive only" in p.page.locator("main").text_content()
    assert p.js("!G.terminal()")
    assert p.js("S.messages[0].copy") in p.page.locator("#lcd").text_content()
    blocked = p.page.locator(
        "main button:is([data-a=reply],[data-a=transmit],[data-a^='compose:'],[data-a^='send:']):enabled"
    )
    assert not blocked.count()
    p.click("radioTab:links")
    assert not blocked.count()


def radio_mail(browser):
    p = Player(browser, touch=True)
    page, js, click = p.page, p.js, p.click
    p.start()
    assert js("['pack','radio','laptop'].every(i => G.give(G.create(i,'Fixture',100,100)))")
    laptop = js("G.terminal().n")
    click("radio")
    assert p.button("reply").is_enabled()

    def send(action, message):
        parent = js("S.messages[0].id") if action == "reply" else None
        click(action)
        p.mode("compose")
        editor = page.locator("#meshText")
        assert p.button("transmit").is_disabled()
        assert editor.get_attribute("maxlength") == "160"
        # Type real shortcuts, including v, to check the radio stays open during input.
        editor.press_sequentially(message)
        assert editor.input_value() == message
        click("transmit")
        p.mode("radio")
        assert js("!S.messages[0].out && S.messages[1].out")
        assert js("S.messages[0].parent===S.messages[1].id")
        assert js("S.messages[1].parent") == parent
        assert js("S.messages[0].copy") in page.locator("#lcd").text_content()
        click("older")
        assert message in page.locator("#lcd").text_content()

    send("reply", "Over. Mae's at the quay. How's the weather?")
    assert js("S.messages[0].channel==='weather'")
    click("radioTab:links")
    sent = """I've got spare wire & twine. Meet at "Shed <B>"?"""
    send("compose:0", sent)
    click("close")

    # Leave the laptop behind and prove the radio retains both directions after a reload.
    click("pack")
    click(f"inspect:{laptop}")
    click(f"drop:{laptop}")
    click("close")
    click("pause")
    save = p.export_save()
    page.reload()
    p.import_save(save, 2)
    click("radio")
    receive_only(p)
    click("close")
    click("radio")
    click("older")
    assert sent in page.locator("#lcd").text_content()
    assert js("G.radio().battery===92 && S.messages.length===5")
    p.mode("radio")
    print("Mobile replies, composing and importing handset history without a laptop passed.", flush=True)
    page.close()


def activities(browser):
    p = Player(browser)
    js, key, click = p.js, p.key, p.click
    p.start()
    key("v")
    p.mode("radio")
    assert "No handset" in p.page.locator("main").text_content()
    assert not p.page.locator('button[data-a^="send:"]').count()
    click("close")

    # Supply equipment only. Use the controls for movement, time and each activity.
    gear = ["frame", "radio", "wood", "wood", "nails", "seeds", "trap", "berries", "rod"]
    assert js("gear => gear.every(i => G.give(G.create(i,'Fixture',100,100)))", gear)
    start_clock = js("S.t")
    key("v")
    receive_only(p)
    assert js("S.messages.length===1 && S.messages[0].channel==='bulletin'")
    click("close")

    assert js("G.give(G.create('phone','Fixture',100,100))")
    key("v")
    assert p.button("reply").is_enabled()
    click("radioTab:links")
    click("send:report:0")
    click("radioTab:links")
    click("send:weather:0")
    assert js("S.messages.filter(m=>!m.out).slice(0,2).map(m=>m.channel)") == ["weather", "report"]
    assert js("G.radio().battery===92") and js("S.t") == start_clock + 4
    assert js("S.messages[0].copy") in p.page.locator("#lcd").text_content()
    click("close")

    def build(kind, direction, tile):
        key("b")
        click(f"choose:{kind}")
        click(f"place:{kind}")
        key(direction)
        p.tile(tile)
        p.mode("structure")

    plot, trap = js("[S.p+1, S.p-Coast.W]")
    build("garden", "ArrowRight", plot)
    click(f"sow:{plot}:kale")
    click(f"irrigate:{plot}")
    assert js("p => G.get(p).crop==='kale' && G.get(p).moist>95 && !G.tool('seeds')", plot)
    click("close")
    build("net", "ArrowUp", trap)
    click(f"bait:{trap}:berries")
    assert js("p => G.get(p).trap.i==='berries' && !G.tool('berries')", trap)
    assert not p.button(f"checktrap:{trap}").count()
    click("close")

    assert not p.page.locator('#toolbar [data-a="cast"], #toolbar [data-a="shore"]').count()
    for _ in range(4):
        key("ArrowDown")
    key("ArrowLeft")
    assert js("CoastLife.ready(G)")
    for attempt in range(8):
        assert p.page.locator('#action [data-a="cast"]').is_visible()
        if attempt:
            key("f")
        else:
            click("cast")
        if js("!!S.line"):
            break
    p.mode("line")
    for _ in range(40):
        if not js("S.line"):
            break
        pull = js("S.line.strain + S.line.force")
        click("reel:reel" if pull < 76 else "reel:ease")
    p.mode("play")
    assert js("!S.line && S.bag.some(o=>o.h.startsWith('Caught at '))")

    for _ in range(4):
        key("ArrowUp")
    for hours in (8, 4):
        key("r")
        click(f"sleep:{hours}")
    p.tile(trap)
    click(f"checktrap:{trap}")
    assert js("([a,b]) => !G.get(a).trap && G.get(b).growth>0", [trap, plot])
    click("close")
    p.mode("play")
    print("Radio, growing kale, baiting and checking a snare, casting and landing a catch passed.", flush=True)
    p.page.close()


def mobile(browser):
    p = Player(browser, touch=True)
    p.start()
    for panel in ("weather", "aid"):
        p.click(panel)
        p.mode(panel)
        p.click("close")
    p.tile(p.js("G.world.start-Coast.W-1"))
    p.mode("loot")
    p.pack_materials()
    p.click("close")
    p.click("craft")
    pack = p.craft_pack()
    p.click("close")
    p.finish_looting(pack)
    p.click("pack")
    p.mode("pack")
    dressing = p.js("G.tool('bandage').n")
    assert p.js("G.containers().map(o=>o.n)") == [p.js("G.tool('sling').n"), pack]
    source = p.js("G.tool('bandage').bagId")
    p.click(f"openbag:{source}")
    assert p.button(f"inspect:{dressing}").count()
    p.double_item(dressing)
    p.mode("pack")
    assert p.js("n=>!G.item(n) && G.get(S.p).items.some(o=>o.n===n && !o.bagId)", dressing)
    p.click("close")
    p.click("map")
    p.mode("map")
    p.click("find:2")
    p.click("pin")
    p.mode("play")
    assert p.js("S.pin===G.world.marks[2]")
    p.click("pause")
    p.mode("pause")
    p.click("play")
    p.tile(p.js("G.world.start+1"))
    p.page.wait_for_function("S.p===G.world.start+1")
    p.mode("play")
    print("Touch controls passed on a 390 × 844 emulated phone.", flush=True)
    p.page.close()


def chart_zoom(browser, touch=False):
    p = Player(browser, touch=touch)
    page, js = p.page, p.js
    p.start()
    # Scaling the walking view changes neither game time nor the chart scale.
    position = js("[S.p,S.t]")
    if touch:
        gesture = page.context.new_cdp_session(page)
        for event, radius in (("touchStart", 42), ("touchMove", 72), ("touchEnd", 0)):
            points = [{"x": 195 + sign * radius, "y": 425, "id": i}
                      for i, sign in enumerate((-1,1))] if radius else []
            gesture.send("Input.dispatchTouchEvent", {"type": event, "touchPoints": points})
        gesture.detach()
    else:
        p.key("=")
    page.wait_for_function("cam.zoom > 1")
    p.mode("play")
    assert js("[S.p,S.t]") == position and js("!route.length")
    p.key("-")
    p.key("0")
    assert js("cam.zoom") == 1
    survey = js("G.snapshot().seen")
    for _ in range(8):
        p.key("-")
    assert js("cam.zoom") == 0.15
    assert js("G.snapshot().seen") == survey
    assert js("[S.p,S.t]") == position
    p.key("0")
    p.click("map")
    p.mode("map")
    atlas = page.locator("#atlas")
    box = atlas.bounding_box()
    x = round(box["x"] + box["width"] * .43)
    y = round(box["y"] + box["height"] * .58)
    dx, dy = round(box["width"] / 10), -round(box["height"] / 8)
    select = page.touchscreen.tap if touch else page.mouse.click
    select(x, y)
    target = js("mapSpot")
    assert target != js("S.p")
    assert js("!G.seen[mapSpot] && !G.visible(mapSpot)")
    assert not p.button("go").count()

    # Zoom around a selected point, then drag from empty map space. Neither
    # gesture should move the selection. The same tile must follow the pan.
    if touch:
        session = page.context.new_cdp_session(page)

        def fingers(event, *points):
            session.send("Input.dispatchTouchEvent", {
                "type": event,
                "touchPoints": [{"x": a, "y": b, "id": i} for i, (a, b) in enumerate(points)],
            })

        radius = round(box["width"] / 14)
        fingers("touchStart", (x - radius, y), (x + radius, y))
        for r in (2 * radius, 3 * radius):
            fingers("touchMove", (x - r, y), (x + r, y))
        fingers("touchEnd")
    else:
        page.mouse.move(x, y)
        page.mouse.wheel(0, -300)
    page.wait_for_function("Number(document.querySelector('#atlas').dataset.zoom) > 1.5")
    assert js("mapSpot") == target

    if touch:
        fingers("touchStart", (x - dx, y))
        fingers("touchMove", (x, y + dy))
        fingers("touchEnd")
        session.detach()
    else:
        page.mouse.move(x - dx, y)
        page.mouse.down()
        page.mouse.move(x, y + dy, steps=5)
        page.mouse.up()
    assert js("mapSpot") == target
    select(x, y)
    assert js("mapSpot") != target
    select(x + dx, y + dy)
    assert js("mapSpot") == target
    fit = page.get_by_role("button", name="Fit", exact=True)
    fit.tap() if touch else fit.click()
    assert float(atlas.get_attribute("data-zoom")) == 1
    assert js("mapSpot") == target
    p.click("pin")
    p.mode("play")
    assert js("S.pin") == target
    assert js("G.snapshot().seen") == survey
    print(f"{'Touch' if touch else 'Mouse'} chart zoom, pan, fit and pin passed.", flush=True)
    chart_marks(p, target)
    assert js("G.snapshot().seen") == survey, "Making marks revealed terrain"
    assert js("[S.p,S.t]") == position, "Making marks moved the survivor or advanced time"
    page.close()


def chart_marks(p, target):
    # Start on the unsurveyed bearing pinned in chart_zoom. Drawing on empty
    # chart space must never reveal the destination or make it walkable.
    page, js = p.page, p.js
    atlas = page.locator("#atlas")
    dialog = page.locator("#ink-dialog")
    label = dialog.locator("#ink-label")

    def press(button):
        button.tap() if p.touch else button.click()

    def tool(name):
        press(page.locator(f'.ink-tools [data-ink="{name}"]:visible'))

    def save():
        press(dialog.locator('button[type="submit"]'))
        dialog.wait_for(state="hidden")
        p.mode("map")

    def jump():
        tool("list")
        entry = dialog.locator(f'[data-jump="{target}"]')
        assert name in entry.text_content() and not dialog.locator("pier").count()
        press(entry)
        assert js("mapSpot") == target and not p.button("go").count()
        assert js("""() => {
            const a = document.querySelector('#atlas');
            return Number(a.dataset.zoom) * Math.min(a.clientWidth/Coast.W, a.clientHeight/G.world.height);
        }""") >= 9.99

    p.click("map")
    zoom_in = page.locator('.chart-zoom [aria-label="Zoom in"]')
    for _ in range(20):
        if zoom_in.is_disabled():
            break
        press(zoom_in)
    assert float(atlas.get_attribute("data-zoom")) == 96 and zoom_in.is_disabled()
    assert js("mapSpot") == target
    tool("mark")
    label.fill("Cache")
    press(dialog.locator('[data-icon="5"]'))
    press(dialog.locator('[data-color="4"]'))
    save()
    assert js("S.chartInk.marks.length") == 1
    tool("mark")
    assert label.input_value() == "Cache"
    name = """Mae's <pier> "A&B" 10"""
    label.fill(name[:-1])
    label.press("0")
    label.press("ArrowLeft")
    assert label.input_value() == name and float(atlas.get_attribute("data-zoom")) == 96
    save()
    assert js("S.chartInk.marks.map(m => [m.p,m.label,m.icon,m.color])") == [[target, name, 5, 4]]
    tool("mark")
    label.fill("Discard this edit")
    label.press("Escape")
    dialog.wait_for(state="hidden")
    p.mode("map")
    assert js("S.chartInk.marks[0].label") == name
    p.click("unpin")
    assert js("S.pin == null && mapSpot === S.p")
    press(page.get_by_role("button", name="Fit", exact=True))
    jump()

    tool("draw")
    press(page.locator('.ink-tools [data-color="1"]'))
    r = atlas.bounding_box()
    x = round(r["x"] + r["width"] / 2)
    y = round(r["y"] + r["height"] / 2)

    def stroke(offset):
        points = [(x - 60, y + offset), (x, y + offset - 10), (x + 60, y + offset)]
        if p.touch:
            session = page.context.new_cdp_session(page)
            for i, (u, v) in enumerate(points):
                session.send("Input.dispatchTouchEvent", {
                    "type": "touchMove" if i else "touchStart",
                    "touchPoints": [{"x": u, "y": v, "id": 0}],
                })
            session.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
            session.detach()
        else:
            page.mouse.move(*points[0])
            page.mouse.down()
            for u, v in points[1:]:
                page.mouse.move(u, v, steps=5)
            page.mouse.up()
        assert js("mapSpot") == target

    stroke(-16)
    first = js("S.chartInk.strokes")
    assert len(first) == 1 and first[0]["color"] == 1 and len(first[0]["points"]) >= 4
    stroke(24)
    assert js("S.chartInk.strokes.length") == 2
    tool("undo")
    assert js("S.chartInk.strokes") == first
    stroke(24)
    tool("erase")
    tap = page.touchscreen.tap if p.touch else page.mouse.click
    tap(x + 60, y + 24)
    assert js("S.chartInk.strokes") == first, "Eraser missed the chosen stroke or removed both"
    tool("done")

    ink = js("S.chartInk")
    p.click("close")
    p.click("pause")
    file = p.export_save()
    page.reload()
    p.import_save(file, 2)
    assert js("S.chartInk") == ink
    p.click("map")
    jump()
    tool("mark")
    press(dialog.locator('[data-ink="remove"]'))
    press(dialog.locator('[data-ink="confirm"]'))
    assert js("!S.chartInk.marks.length && S.pin == null")
    assert js("S.chartInk.strokes") == first
    p.mode("map")
    print("Map detail, named marks, pencil, eraser and save import passed.", flush=True)


if __name__ == "__main__":
    start = monotonic()
    with sync_playwright() as pw:
        chromium = pw.chromium.launch()
        try:
            desktop(chromium)
            bag_storage(chromium)
            named_storage(chromium)
            drag_loot(chromium)
            drag_loot(chromium, touch=True)
            furnishing(chromium)
            base_building(chromium)
            conditions(chromium)
            item_effects(chromium)
            activities(chromium)
            mobile(chromium)
            timekeeping(chromium)
            radio_hud(chromium)
            radio_mail(chromium)
            chart_zoom(chromium)
            chart_zoom(chromium, touch=True)
        finally:
            chromium.close()
    print(f"Passed offline UI checks in {monotonic()-start:.1f} s.")
