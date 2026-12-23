# Saltline · Rolling checks

Add new checks here during development. Wait for the player to request a simulation check phase before running gameplay simulations or browser tests. Reuse completed results while the relevant code is unchanged.

## Pending

### Life on the Wash

- [ ] Run the [coast and fishing](COAST.md), [household and collections](DOMESTIC.md) and [marine workshop and shortwave](RESTORATION.md) checks. These cover features added after the December report.
- [ ] Import a pre-expansion save, revisit a claimed room and an emptied cupboard, then export and reload twice. Check serials, seen tiles, carried furniture, power, fish, active jobs, mail and weather. Include quotes, angle brackets and apostrophes in a nickname, pocket label, inscription, note and boat name.
- [ ] Read both copies of a photograph. Compare the negative, household, date and caption across changes in search order, moving furniture and reloading. Verify supplies match the household. Try a numbered key at the right and wrong lockers.
- [ ] Follow the Jubilee Row and White Marsh accounts. Examine both heirlooms, copy the markings, repair the upright, play it and move it. Check that emptying, moving or salvaging it never duplicates a keepsake.
- [ ] Protect one part, a nested bag and a display. Check recipe previews, repair, barter, bait and fuel against inventory and storage. Compare personal notes before and after moving an object to a shelf or vessel.
- [ ] Photograph a room, the shore, dry land and a night scene. Try development with a leaking roof, at noon, at a bench and with a toolkit. Try a full bag, interruption and protection. Compare the resulting print after moving the photographed furniture. Check old film and scrapbook entries persist.
- [ ] Complete all three market upgrades with one and two banks, including at the nine-tile limit. Check first light, standing, pennant, 40-tile radio gain, night use, solar reserve and a visit after days away. Compare repeated short steps with one long rest.

### Sight, radio and navigation

- [ ] Check the world at 30%, 100% and 200% and the chart at Fit and 12×, with mouse, keyboard, touch and pinch. Compare the explored bitset before and after panning, hover, work animation, drag preview, pins and attempted routes. All must leave it unchanged.
- [ ] Put distinct animals, storage, a roof gap, a tide parcel and a work site behind walls and solid diagonal corners. Check the main view, tile inspector, highlights, minimap, atlas, journal and furniture preview at day, night, dawn, dusk and in fog. Check compass, sextant, lantern, headlamp, restored light and local power.
- [ ] Step out of view and alter a remembered fixture, tide or animal. Only the charted landscape should remain. Test an unknown gap and a stale route. The player must learn about an obstruction only once within sight. Confirm no rest popup at deep water.
- [ ] Pick up a powered mesh transceiver. All seven stations should give distances and chart bearings, including beyond range. Test pinning, moving, discharge and reloading. Terrain stays dark around a remote station. Send, reply, receive tide forecasts, check the unread OLED and compare a shortwave recording. Surveying must never overwrite a radio packet.

### Inventory and storage

- [ ] Use two matching drinks in a filtered nested bag, then consume the last item. Keep the same bag, tab and scroll position. Repeat in a pocket, loot, First aid and a narrow touch layout. Check the meter, selection, empty state, locked input, double taps, keyboard repeat, flare, illness, collapse and reload during feedback.
- [ ] Run `node tests/storage.js`. Mix carried supplies, named bags and two cupboards across a room. Compare the previewed sources, resulting item history, quality, counts and save state. Verify four versus five tiles, a distant room inside one claim, nearby separate claims, an unsearched chest, deposited items, occupied property, an ordinary pile, equipped gear and a cabinet in tow.
- [ ] Load a save from before cabinet deposit tracking. Confirm old supply chests work immediately and an unclaimed searched cabinet shares its contents after re-stashing, moving or claiming it. Check repair, trade, fuel, filters and large inventories alongside crafting.

### Loaded furniture

- [ ] Run `node tests/facilities.js` and the furniture, dragging, generator, grid and touch cases in `tests/field.py`. Drag a full named cabinet directly to a distant tile. Compare tap, short drag, touch hold, pinch, pointer cancellation, repeated movement, G and Place. Check the preview over blocked ground, zoom, rain, darkness, corners and doorways.
- [ ] Interrupt a route with Escape, a manual step, an animal, injury and a blocked exit. Verify one load remains, no teleport, six minutes at each end and one extra minute per step. Save and reload on the way between buildings. Test collapse and recovery with both gear rules.
- [ ] Compare serials, nesting, condition, spoilage, wetness, active heat, nickname, upgrades, station timers and home after moving. Drag an icebox between roofs, a station full of output and a searched generator with salvage still inside. Open the contents before and after repair and running it. Recheck ownership, unopened salvage, planted crops and baited traps.

### Work scenes

- [ ] Run the work case in `tests/field.py` and repeat the other interface scenarios. Check normal, touch and reduced motion. Inspect the framing, correct tool contact, lighting, direction, sound timing, particles and result at a table, work bench, portable tool roll, fire, stove, mill, loom, digging site, roof gap and building site. Try two machines with only one powered.
- [ ] Time quick and long jobs against the 2–10 second range and reduced motion against two seconds. Craft field first aid without a scene. Confirm no scene on invalid placement or missing parts. Verify filtering, scroll, return screen, map zoom, pause and live-time behaviour.
- [ ] Skip at the beginning, middle and end. Try repeated inputs, switching tabs, reloading mid-job, collapse and a full pack. Check one time charge, one output, one power draw, stable random state and no duplicate sounds or messages. Compare save files with and without Skip.
- [ ] Rerun the longer campaigns and previous regression suite against the new build in the next requested simulation phase.

## Completed · 23 December 2026 · Full simulation and playability

See the [results, setups and limitations](REPORT.md). The campaigns, simulation tests and offline browser scenarios use temporary worlds.

### Furniture and working facilities

- [x] Open Move furniture from G, Build, Base, storage and a placed structure. Try pointer, keyboard and touch, inspect duplicates on the floor plan, walk closer and compare moving with stripping a piece for parts.
- [x] Move a chair and table between buildings. Check the cart, one-minute travel surcharge, six-minute load and placement costs, cancel and resume, original sprite variant and resting alone, with a seat and with a table.
- [x] Try occupied property, doors, the last way out, walls, water, a creature, another fixture and an empty dry tile. Check an unsuccessful placement keeps the same load.
- [x] Test unopened, locked, full, nested, emptied and renamed storage. Check salvage does not reroll. Move an icebox to a dry base and check cooling, moisture, four-tile crafting access and saved nicknames.
- [x] Save, reload and import mid-haul and after placement. Check the source is gone, destination appears once, and home follows the correct bunk. Collapse with and without pack retention. Recover the cart beneath a fallen pack.
- [x] Move improved benches, repeaters, heaters and banks. Check charges, switches, honey, timers, relay coverage, pins, map and journal. Test planted beds and baited traps before and after harvesting.
- [x] Repair a salvaged generator and build another. Test missing fuel, full banks, partial capacity, multiple banks, nearby stored fuel and no double charge. Verify fuel previews do not age stored supplies.
- [x] Preview placement at nine and ten tiles from a bank. Compare dotted links with actual crafting from either side of the machine, with two reachable machines, then with a disconnected bank. Check wind, solar at night, heater draw, disabled power and non-electrical workstations.
- [x] Check ghost placement, connection colour, cart in four directions, mobile controls and valid vs blocked targets in daylight and darkness.

### Deep water and tile inspection

- [x] Click or tap adjacent deep water, a distant shore tile and open sea without a working coracle. Repeat with chart travel and keyboard movement. Verify no Rest window opens, blocked steps spend no time, the bank is approachable and a broken coracle gives the crossing hint.
- [x] Cross by bridge, by coracle with and without a motor, and through shallows with waders. Check F fishing and collection, R Rest, bunk interaction, route cancellation and accessible water objects.
- [x] Compare per-tile time, exposure and warmth to actual movement at both tides, in quiet mode, while overloaded, in mist and in a cold flooded flat. Compare heated, sheltered, leaking and repaired squares.
- [x] Hover over unopened and renamed containers, replenished salvage, a garden, a trap and wildlife. Check sight limits, live updates and that inspecting never rolls loot, advances time or changes saves.
- [x] Check the highlighted tile under a stationary cursor during walking, zooming and resize. Verify the box is readable at screen edges and during placement. On touch, hold and slide without walking on release, then try a normal tap and a pinch.

### Consumable previews and feedback

- [x] Select clean water by click, tap and keyboard focus. Check the hydration bar near empty, near the cap and full. Compare the forecast to the final HUD after drinking.
- [x] Compare tinned sprats, tea and hot meals of different qualities and wetness. Check the water loss, warmth bonus and simultaneous changes. Check the smallest phone and short landscape layouts with all five bars.
- [x] Inspect supplies in loot, then in pockets and nested bags. Confirm that reading a preview leaves the item, clock and random sequence untouched, and that only carried supplies can be used.
- [x] Check spoiled food, safe water and both outcomes of risky ditch water. Check that the last frame matches the actual result after two minutes. Test a collapse during use.
- [x] Treat bleeding and illness from inventory and First aid. Check health recovery, symptom reduction, broken supplies, no-need buttons and unchanged flare behaviour.
- [x] Double-tap, hold Enter, try moving an item during feedback, and reload during the animation. Confirm one item and two minutes are spent once. Check normal and reduced motion, return to the world, and retention of loot and First aid screens.
- [x] Recheck item selection and dragging from the detail heading after changing focus with Tab. Include a bag as a drop target and the Move picker.

### Clock, legacy saves and offline build

- [x] Finish the offline browser run on the portable game. Resume at `conditions`, then cover item effects, activities, mobile controls, timekeeping, the radio HUD, paired messaging and chart navigation. The earlier run was paused after `base_building`.
- [x] Follow the optional live clock through dusk and midnight with a watch, then with only a radio. Check the day rollover, minute updates, paused menus and return to an estimate when both devices are stashed.
- [x] Send with exactly 4% radio charge. Check the panel goes dark, a watch takes over if carried, and recharging restores the display and any unread messages. Repeat outside coverage to check the clock still works and a failed send costs no power.
- [x] Try an older save with a previously searched cottage and old messages. Confirm old mail starts read, searched luggage stays empty if it was emptied, and fresh luggage or desks can still yield a watch.
- [x] On a small landscape screen, check for overlap between the radio, a pinned destination, incoming notifications and weather warnings. Try a long sender name and the full 40-message log.

### Additional regression checks

- [x] Compare the 85-night homestead with standard needs and wildlife against the slower peaceful run. Repeat the starter-kit workshop route on seed 47.
- [x] Check the layout of 32 seeded coasts including walking access, island separation, journals, traders, outposts and animal spawns.
- [x] Check full and nearly empty heater banks, the 60th draw of an hour, shared batteries and the exact four-unit mill threshold.
- [x] Confirm audio output, mute and resume. Check the desktop opening, save export and import and chart in Firefox.
- [x] Verify archive integrity and reproduce the portable game from the extracted source.

## Completed before the pause · 23 December 2026

- [x] All 72 simulation checks passed, including seasonal day phases, estimate drift, timepiece fallback, journal estimates and unread message retention.
- [x] The 85-night homestead scenario completed across all four seasons.
- [x] Focused Chromium checks passed on the source game for watch discovery, storage and breakage, approximate menu times, touchscreen radio previews, individual reads, reload and battery loss.
- [x] Checked the HUD at five viewport sizes, including portrait and landscape. Grouped weather and tide labels to keep their icons attached.
- [x] The portable browser run passed looting, crafting, export and import, bag storage, naming, mouse and touch dragging, furnishings and base improvements before it was stopped.
