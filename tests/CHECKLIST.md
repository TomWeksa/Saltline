# Saltline · Rolling checks

Add new checks here during development. Wait for the player to request a simulation check phase before running gameplay simulations or browser tests. Reuse completed results while the relevant code is unchanged.

## Pending

### Installed building upgrades

- [ ] Run `node --test tests/base-upgrades.js tests/fires.js` and the furnishing and base cases in `tests/play.py`. Check the Workshop, Home Quay stores and net loft on desktop and touch. Confirm only existing work is ticked, and the Ready filter excludes installed work even with a full stash.
- [ ] Fuel an iron stove from its tile and from Base. Compare remaining fuel, cooking, warmth and drying after lining the walls, moving it mid-burn, saving and reloading. Check a campfire leaves the flue project available.
- [ ] Keep Base open while a second player builds, upgrades or moves a bunk. Check the tick follows it, a simultaneous second request costs nothing, and each existing bunk can take one Warm berth upgrade. Confirm extra storage and batteries still work.

### Home Quay and worn equipment

- [ ] Run `node --test tests/home-quay.js`. Check the four unlocked stores against the seller’s directions, the roof task and the Base menu. Bring everything home, seal a large roof, revisit each empty container and reload. Check a second survivor sees the same stock.
- [ ] On a phone and desktop, wear a watch and clip a transceiver. Check both under Wear and Tools, compare the weight and freed volume, put the pack down and verify the time and incoming calls. Change the clipped cell, try a flat one, swap sets, fill the bag, unclip and reconnect in co-op.
- [ ] Run `python3 tests/health_notes.py`. Compare steady, rising and falling heat and wetness in the rain, under a roof and beside a fire. Repeat with the minimap. Check attacks alone have no down arrow, then compare bleeding, illness at its health floor and recovery.

### Housewarming pan

- [ ] Run `node --test tests/housewarming.js tests/tasks.js`. Check a failed repair, the first sealed roof, an older save with a sealed roof and two survivors sharing a home. Rejoin, sell the pan, seal a second roof and revisit different sellers. Expect one pan per survivor.
- [ ] On mouse and touch, check the seller’s promise, the task reward, the roof materials and the receipt. Try the Cooking recipes shortcut, cook a meal at a lit fire and a stove and check the same pan stays in the bag with its inscription.
- [ ] Try full bags, excess weight, protected bags and one free slot in a second bag. Verify a held gift survives reload, no pan lands on the ground and any seller can hand it over once there is room. Confirm the journal stays blank if you seal the roof before meeting a seller.

### The night watch

- [ ] Run `node tests/coastlife.js`, `node tests/coop-model.js`, `node tests/coop-radio.js` and `node --test tests/cell-charger.js`. Check old solo and shared saves with fitted cells, empty sockets, full storage and marked possessions. Verify device serials and charge after conversion, then ride the bicycle with the dynamo installed. Check East Pier enters and leaves Stations as its power changes.
- [ ] Listen to the Lampwick, Glasshaven and Herringby watches after the first market conversation. Confirm the roadster, pendant and dinghy leads only appear once, match their bearings and leave direct requests and the White Tor appeal working.
- [ ] Run `node --test tests/white-tor.js tests/tasks.js`, `node tests/coop-radio.js` and `node tests/landmarks.js`. Compare a fresh coast, Workshop, a saved world with existing tasks and a legacy map without White Tor. Try a flat set, no link, same-watch reception after speaking to a seller and reloading the message log.
- [ ] On mouse and touch, follow Kit’s call from Channel 08 into Tasks. Check the marked airstrip, unchanged fog and unsigned contact page. Confirm packed counts and recipe links after crafting, protecting a bag and removing stock. Try a short phone screen and the long supply list at the hut.
- [ ] Complete the run alone and in co-op. Bring one tin, reload, race two couriers for the last handover, try an old offer and finish with a full pack. Confirm one pair of flares, progress for everyone, the small pulsing beacon at Kit’s desk, steady light under reduced motion, a working relay and weather on Channel 08. Check the original mast repair and daily plank trade independently.

### Sleep on the world map

- [ ] Compare Mae’s outline, clothing colours, face, sleeves and hands with walking and bench work. Check that the mug, steam, quilt and striped blanket use the same pixel scale as nearby props in both the bunk and the tent. Check full runs of about 15 seconds with tea and 10 without, plus reduced motion and skipping.
- [ ] Compare the same room in daylight, at dusk and at night. Try no light, a tent lantern, a wood fire, the wall stove, a heater and a pendant. Check the wider framing, dim exterior, curtain and window spill, and the last light on the furnishings. Let the lantern or fire go out overnight. Verify the blackout conceals the switch to morning.
- [ ] In co-op, finish a normal rest while the local fade continues. Check that an early wake, fresh vote, hazard or injury gives control back, and skipping never changes the host clock.
- [ ] In Rest, select bramble tea, nettle tea and hot milk, then clear the choice. Check the mug colour and steam. Watch a full eight-hour bedtime in a bunk and a tent on a small phone and desktop. Look for both palms following the mug, the rim meeting the lips, the tilted blue base, a single sip sound, fading steam and a soft landing before the covers rise.
- [ ] Try Skip before and after the sip, rotate the display mid-drink and compare with reduced motion. Check for delayed or repeated sounds. In co-op try one survivor with a drink, one without and a name label one tile south. Verify the server consumes only the chosen serving, leaves a reusable mug empty and grants the right bonus on waking.
- [ ] Run `node --test tests/bedtime.js` and `python3 tests/bedtime_ui.py dist/Saltline.html`. Compare a clicked bunk with another in reach, an indoor and an outdoor tent, a relocated bed, and a one-hour seated rest. Check the clock, tea, bed warmth and forecast all use the expected spot.
- [ ] Follow the approach, sip, mug, eyelids, breathing and covers on ordinary linen, a sewn quilt and an anchor blanket. Look for double sprites behind the tent flap, tall props in front of a bunk, rain under shelter, or floating interaction markers. Check a lantern or stove that expires overnight and the return to the actual weather and light.
- [ ] Check minimum and maximum walking zoom, rotation mid-sleep, a narrow phone, Skip, Escape, reduced motion, natural waking, collapse and leaving a co-op vote. Confirm moving the selected bed during a vote interrupts rest, and skipping a personal animation leaves the shared clock running.

### Tasks, market stalls and instant crafting

- [ ] Run `node --test tests/tasks.js tests/market-stands.js` and `python3 tests/tasks_ui.py dist/Saltline.html`. Check a new coast, Workshop and a legacy save. Before the first market conversation, the page must stay blank through mesh, map browsing and other conversations. Open the seller’s advice, revisit it, complete the three home tasks in any order and reload. Repeat with a second survivor doing the building.
- [ ] Walk up to each of the seven stalls from the quay. Inspect the vendor desk, light, door and bunk in rain and at night, including at low zoom. Check saved furniture, market access, map markers, collisions, shelter and attempts to sleep, claim, loot, alter, build over or move the vendor’s things.
- [ ] Compare a flat cell, no link and a live mesh watch. Check Channel 08 bulletins, a salvage reply, relief chest, pendant exchange and North Run box against the actual message. Confirm the bearing leaves fog intact and never signs a contact. Check shift changes, shared repairs, daily order rollover, duplicate messages, directions after inbox eviction, completed entries and touch scrolling on a small screen.
- [ ] Run the instant work checks in `tests/{catalogue,logic,fixturetraits,facilities,shelter,coastlife,landmarks,homestead,workshop-save,fires}.js` and `python3 tests/field.py dist/Saltline.html`. Confirm no time jump or work lock for construction, upgrades, repairs, pitching or packing, moving furniture, stoking, processing or making a batch. Check real travel, generating power, fishing and shared rest still take time. Compare rare parts on a saved bench and powered polishing against the +5 grade preview.

### Bedtime, particles and maintenance

- [ ] Run `node --test tests/bedtime.js`, `python3 tests/bedtime_ui.py dist/Saltline.html` and the rest cases in `tests/play.py`. Check 20:59, 21:00, 23:00 and 23:01 with and without a clock. Compare seated rest, a nap, an eight-hour night, an interrupted sleep, a torn tent and reloading the morning save. Verify the 15% saving, meal replacement, mug volume and protected, spoiled or shared tea.
- [ ] Try a crew vote with two survivors using different drinks, then the last tea in one chest. Test cancellation before sleep, waking early, a late join and a lost connection. Skipping the scene must leave the server clock and vote untouched.
- [ ] On desktop and single touch, watch a tent, indoor bunk, outdoor bed and anchor blanket with and without tea. Check the sip, steam, quilt, lamp, heater, fire, rain, snow, lingering glow and dawn reveal. Check reduced motion, Skip, Escape and keyboard focus. Let a fire expire during sleep.
- [ ] Survey the beach around high and low tide, in a storm and in calm weather. Pan and zoom at the fog boundary. Check torch sparks, a moved and extinguished fire, poison mist and rising grains at Far North aerials. Compare rain frame times, overview zoom and reduced motion.
- [ ] Run `node tests/coastlife.js`, `node --test tests/cell-charger.js`, `node tests/fieldwork.js` and `python3 tests/choices.py dist/Saltline.html`. Import older solo and co-op saves. Check preserved inscriptions, skill removal, dynamo recharging, bank charging, nested bags, trader offers and Workshop reset.

### Batch crafting and recipe controls

- [ ] Run `node --test tests/craft-batches.js tests/coop-model.js`, `python3 tests/batch_crafting.py dist/Saltline.html`, `python3 tests/choices.py dist/Saltline.html` and `python3 tests/workshop_save.py dist/Saltline.html`. Try the smallest portrait and landscape sizes. Scroll to the bottom of a long recipe and confirm the quantity, Craft button and required equipment remain visible and usable.
- [ ] Check two and then three batches of dried game with a single minute of fire left. Let the fire go out and check that a new order is refused without spending supplies. Repeat with a second fire, an upgraded smoker and a flue stove. Confirm exact ingredient counts and output, an unchanged fire deadline and no clock jump. Test a machine on bank power, a nearly broken tool roll, protected components and two different garment colours. Check component choices while increasing and decreasing the count.
- [ ] In solo and co-op, craft two and then ten batches. Confirm exactly one work scene and one completion, with the total in its caption. Check Skip, reduced motion, hand-made medicine with no animation, a shared chest race and a full bag. Verify a structure still places once, recipe links and Back preserve the order size and Just made uses the new items.

### Paper doll wetness and garment inspection

- [ ] Run `python3 tests/footwear.py` on the portable build for mouse and single touch. Compare worn wet boots with an identical spare, dry wool socks and bare feet. Check the HUD shows wetness alone on the item. Inspect it in Weather to check the condition fill, named condition, warmth and item selection.
- [ ] Check head, face, body, waist, hand and feet together on desktop, narrow phone and landscape. Confirm no overlap with the location or radio, fixed slot positions through gear changes and intact minimap switching. Compare the two tall gauges with individual wetness drops, then dry and repair a leaking coat to check the warmth breakdown. Repeat after save/load and co-op wardrobe changes.

### Three bags and storage filters

- [ ] Run `node --test tests/one-bag.js tests/lost-pack.js tests/wardrobe.js tests/cell-charger.js`, then the logic, homestead and coastal suites. Check v4 loads, migration, death, recovery and co-op reconnect with three packed bags. Check the weight limit at the last gram and each bag at the last millilitre. Try a full bag, a fourth bag and a stale target after another player takes a stored bag.
- [ ] Run `python3 tests/play.py` and `python3 tests/workshop_save.py` on desktop and single touch. Pick up a second and third bag and compare each ribbon’s litres and fill against the sum of its contents. Move a flask between bags, drag to a specific bag, cancel a drag and use All carried. Check that a selected full bag refuses a transfer and that All carried finds the next bag with space.
- [ ] Check categories and sorting in a pile, cupboard, stored bag, Workshop locker, bicycle and cutter. Try a category with no matches. Ensure hidden contents still count toward capacity, item transfers retain the category and the right bag is highlighted. Check clothing changes, a charger and packing up a tent with the first two bags full.

### Removable cells, Workshop reset and ammunition

- [ ] Run `node --test tests/cell-charger.js`, `node tests/landmarks.js`, `node tests/coastlife.js` and the existing radio and crafting checks. Take a partially spent cell out of each type of gear, charge it in either slot, refit it and reload. Check original serial, colour, quality, mass and free volume. Repeat with a full bag, a protected spare, older saves, a broken device and a stack of Workshop supplies.
- [ ] On touch and desktop, check tent and shelf lanterns switch off on removal, a torch only lights with charge, radio reception works without a terminal and a message uses both cells. Check the East Pier backup, tide staff, Byte Back, cold locker and wall repeater with and without backup power. Check no spare is created after removal followed by stripping or dismantling.
- [ ] In co-op, swap a cell in storage and race two attempts on the same fixture. Check each player’s weight, charge, HUD and reconnect state. Confirm an out-of-reach or stale action leaves both copies alone.
- [ ] Run `python3 tests/workshop_save.py` and `python3 tests/ammo.py`. Try Pause and Manage saves, including Cancel, keyboard, confirmation and reload. Check all normal slots survive and only the Workshop is restocked. Fire to a red zero, change ammunition type, switch to melee, transfer ammo in co-op and compare each player’s count.

### Portable cells and direct clothing transfers

- [ ] Compare both world lights with the charger panel, inspection and mesh report at 0, 33, 34, 66, 67, 99 and 100%. Test one empty slot, slot 2 alone and one full beside a partial cell. Check flashing at full charge with the game clock stopped, under night lighting, at low zoom, during hauling and after a reload. Reduced motion and still previews should show the bright phase.

- [ ] Run `node --test tests/cell-charger.js`, then `tests/facilities.js`, `tests/fixturetraits.js` and `tests/catalogue.js`. Compare one and two slots on full, limited, absent and restored power. Check a six-unit full charge, improved parts, heater priority, bank pooling, completion during sleep, a partial cell while travelling and read-only rest previews.
- [ ] Check that device recipes fit the selected cell, a flat cell cannot fund another action, and head torch repairs use wire. Check old gear keeps its previous charge and old loose cells default to full.
- [ ] Run `tests/workshop-save.js` and `tests/workshop_save.py`. Inspect the charger on the right of the locker and the rack on the left. Compare slot 2 alone, both slots, full cells, partially charged cells, power loss and a full bag. Inspect art on the map, placement, hauling and in the furniture panel. Try a stale co-op click while a second player removes the cell or moves the charger. Reopen on a phone and a desktop after saving and rejoining.
- [ ] Run `tests/wardrobe.js`, `tests/choices.py` and `tests/one-bag.js`. On touch, mouse and keyboard, open a rack directly. Hang from the bag, swap wet and dry layers, wear into a bare slot and take back to the bag. Check swaps with every peg occupied and no bag space. Verify changing weather, weight and volume limits, a second player moving the rack, garment identity, rack controls and ordinary wardrobe access.

### Tent bundles, base power and North Run

- [ ] Run `node --test tests/one-bag.js tests/lost-pack.js tests/wardrobe.js tests/shelter.js tests/fieldwork.js`. Try full, missing, protected and broken bags, a worn tool, a clothing exchange, a loaded bag pickup and an old save at sea. Account for every serial after migration, travel, collapse and two reloads. Check the overflow pile coordinates.
- [ ] Run `tests/play.py`, `tests/supplies.py` and `tests/workshop_save.py` on the portable build. Try mouse, keyboard and single touch. Double-tap into the selected bag, back into the open container, into a stored bag and onto the ground. Try an interrupted drag, a delayed second tap, sorting during a search, grouped stock and removing the last serving. Check weight, volume and spoil order against packed bags and cold storage.
- [ ] Compare spoilage, condition and drying on carried, worn, displayed, stored and pitched items through rain, storms, roof leaks, a heated room and immersion in the shallows. Destroy a spoiled item and verify the serial, protected parent, remaining food, clock, vitals and compost option. Check an outdated co-op request after another player takes it.
- [ ] Pitch a tent with a blanket, charged lamp and adjacent fire. Check the full bundle preview, normal packing, over-capacity and missing bag, lamp charge, unrelated furniture, collection from the marked tile and two players packing at once.
- [ ] Run `tests/facilities.js`, `tests/fixturetraits.js`, `tests/catalogue.js` and `tests/workshop.js`. Check placement and moving against exterior walls, windows, flues, doorways and interior floors. Test an old combined installation, isolated next-door lots and a workshop spanning several rooms. Check sun, cloud, calm and wind, direct power, competing heaters, surplus into several banks, joint discharge, full batteries and overnight rest. Compare energy before and after save and reload.
- [ ] Run `tests/north-run.js`, `tests/coop-radio.js` and `tests/coop-model.js`. Try a handset alone, then a phone or laptop, a disconnected field repeater, a powered wall hop and an exhausted reserve. Verify Kit Vale’s response, fog, orange straps, partial collection, repeat requests, the three-day interval, further northern destinations and simultaneous crew requests across reconnection.
- [ ] Follow with `tests/logic.js --coasts`, `tests/homestead.js`, `tests/workshop-save.js` and `tests/field.py`. Confirm normal recipe costs, starter pack progression, the Workshop bag, folded bag samples and 100 of each supply. Check browser host and dedicated server handling of older survivors.

### Roaming black-market trader

- [ ] Run `node tests/north.js` on short and extended coasts. Check a full day's route, occupied tiles, mesh equipment, reload and unchanged item serials and random state. Compare a host and guest after sleeping and reconnecting.
- [ ] Approach from fog, hold to inspect on desktop and touch, then let him pass. Check his hood, satchel, alternating steps, radio glint, reduced motion and visibility at different zoom levels. Check that the player can cross his tile, see no unearned chart marks or messages and access no new trades.

### Bundled workshop save

- [ ] Check both doors and the home bunk. Drag the full locker, save and reload twice. Try the title and reset controls with all three regular slots occupied and with co-op enabled.
- [ ] Move a bag, protect or inscribe one item, put items inside a stored bag, change clothes and use the last piece from a group. Compare actual quantities and weights with the grouped rows. On a physical phone, measure opening a save, double-tapping the locker, using servings, choosing ingredients, dragging and autosaving.

### Personal chart

- [ ] Run the browser chart cases in `tests/play.py`. Confirm saved and imported marks, drawings, unknown bearings, private co-op charts, safe label punctuation and editing after reconnect. Check full capacity and interrupted writes.
- [ ] Use mouse, stylus, single-touch, pinch and keyboard across portrait and landscape sizes. Check zoom to 96×, Fit, Centre on me, first and last tiles, map edges, rotation, pinch during a stroke, pen dots, drawing over fog, erasure and restoration, undo and keyboard entry. Check nearby labelled marks, search, minimap and pin text. Clear the navigation pin and verify saved marks stay.
- [ ] Inspect surveyed and unseen tiles at close zoom including doors, stores, fishing gear, water, windmills, hazards, bases and map edges. Compare on older coasts. Confirm no unexplored interior or resource appears. Check map scrolling and drawing responsiveness with a busy harbour and a full notebook of strokes.

### Removing boards and keepsakes

- [ ] Visually compare new and previous seeds, including map positions, passable tiles, public board removal, inhabited sites, café menus and harbour radio coverage.
- [ ] Import a world with an offline crew member, a lost pack, a furnished house, nested containers and written notes. Verify old bulletin posts, stories, photo equipment and scrapbook entries are gone. Save, reconnect and reload twice. Check all seven traders and surveyed town centres on the chart and in Journal → Coast, including mouse and touch.

### Safe automatic travel

- [ ] Manually check a detour around scrap, mist and live shallows, a blocked route, an exposed bank, a cleared floor, bridges and boats. Verify that protective clothing never authorises an automatic crossing and manual controls still work.
- [ ] Approach a container, a hazardous tile and a doorway from the chart, mouse and touch. Check the tile hint, safe stopping point, correct interaction and unchanged fog. Interrupt a walk while hauling. Flood the next tile and try both a detour and **Resume walk** after low tide. Repeat during a delayed co-op step. Look for any unintended movement cost, stale attack or premature placement.

### Field kit, travel and the address book

- [ ] Recheck previous saves, hand overflow and a mixed host/guest world.
- [ ] Compare desktop, small portrait, landscape and single-touch controls. Check binder tabs, text and scroll positions. Search all products and structures. Navigate a machine, its bank, a workbench and ingredients, then go Back to the right recipe. Test ready filters, every catch, a pot alone and a pan alone, animation, power, consumption and exact serials in the supply preview.
- [ ] Compare the six temporary benefits with baseline play. Verify previews and replacement messages, mug tea, plain drinking water, medicine, a short rest, sleep, bivouac, collapse and co-op votes. Test a carried manual and exercise the journal without skill levels.
- [ ] Fill each hand, including nested luggage. View all four directions and the pack rail while idle, walking, sneezing, wielding, dragging and observing a guest. Check reduced motion, empty and full hands, old saves, a full four-peg swap, damp clothing, worn boots and the wetness and warmth display.
- [ ] Approach one of several adjacent pallets or cupboards from the map and world. Check touch, keyboard, chart, full storage, empty fixtures, farms, base equipment and crew. Walk with depleted bars, then try a hound, red warning, resume, another hit, a second animal, de-aggro, loss of connection, a displaced target and a blocked route.
- [ ] Search wrack, exposed rock pools, tide-marked cargo, drift and a wreck from their actual tiles. Verify a deployed pot at high and low water, catch sprite, retrieval, bait and rod-only fishing. Check Fish and F beside fresh and salt water, inland, with a broken rod, with a protected worm and after a co-op reload mid-catch. Compare forecast tension, line breaks and escapes with the result of each pull. Verify the old shore menu cannot bypass range, visibility or tide checks.
- [ ] Move salvaged stations in and out of a building and upgrade each eligible type. Compare full, empty and pre-upgraded furniture, inaccessible and lit units, charge, storage, ownership and one extra energy per tile. Fit the striped anchor blanket to bed, sofa and tent, compare insulation, place a fire and lamp beside the tent, close curtains on a lit room and watch night lighting. Listen for rain, wind, thunder, dog and boar cues under cover and with effects muted.
- [ ] Compare home and remote markets. Test two-for-one stock past the fourth trade and after a save. Open an attended counter, verify private contact details and note persistence, meet a second person, visit after hours and confirm a reported bearing never creates a contact. Check private pages and verify the absence of public boards in both co-op modes.

### Six staffed stops and deliveries

- [ ] Open one save from each previous version. Check all six staffed locations, accessible counters and room layouts, the four new shopfronts, hospital wards, rescue helipad, hills and passes on several seeds.
- [ ] Walk from Home Quay using only the roads. Compare desktop keys and single-finger input at small and wide sizes. Try the intro, Life, Road contacts, counter portraits, staff coming on and off duty, ingredient lists and scrolling. Copy bearings from Nell and the café. Verify reported chart labels, no revealed terrain before approach and no visible interior before entry.
- [ ] Compare emergency and restored ward care, the stove and hut when soaked, weather mast output at three-hour intervals against actual conditions and every special item against a standard one. Watch every work animation. Try with a full pack, protected materials and a hostile nearby.
- [ ] Bring each of five species plus driftwood to the saw. Compare cutting, kiln drying, the Strong quality from treatment, weight, quality, colour and ash handles after save and reload. Check that the displayed species is the only log spent.
- [ ] Complete the daily trades along the whole route, including the return to Nell. Check duplicate deliveries, day rollover, spoiled and protected cargo, substitutes that lack the required trait, depleted and restocked shelves, one gift per traveller, and no duplicates after reconnect.
- [ ] On solo, browser host and dedicated server, check streetlights, market reserves and bank charging inside and outside Trent’s district. Compare mesh hops, radio drain, Ivo’s laptop, Len’s radio and the public repeater. Try posting punctuation and empty notes, the 20-message cap, sender attribution, simultaneous repairs and a changed inventory during a displayed offer. Verify world saves retain repairs and supplies while contacts and rewards stay personal.

### The road north

- [ ] Confirm travel on foot from the seven works into all three bands, working gates, reachable supplies, road furniture, title slot location and survey lengths.
- [ ] Travel north on each of three seeds using roads, junctions, radio bearings and the chart. Keep unseen areas hidden. Check navigation on a phone, in rain and at night.
- [ ] Visit all 21 sites. Compare crests, gates, trees, regional palettes, parking bays, basins, runway, wiring and tracks. Inspect locked and unlocked shipments. Search, re-open, move the store and reload. Check origins, quality and absence of duplicate stock. Inspect the 33 refitted outposts, their original strongboxes and the first cottage roof.
- [ ] With a dedicated host and a browser host, compare terrain and junctions for two clients. Share one shipment, keep individual discoveries separate, claim a northern home and reconnect. Export and import both a 368-row save and a 584-row save with a player and dropped items in the southernmost quarter. Measure generation, memory and frame times on mobile.

### Clothing and ingredient colours

- [ ] Run `python3 tests/choices.py`. Compare the source serial and colour of a mixed batch in the preview, finished item and inventory. Check Ordinary first, protection, cancelling and changing the available stock on a small touchscreen and with a keyboard.
- [ ] Try two of the same garment in different colours, including very light and very dark pieces. Compare every layer in Clothes, the comfort panel, inventory, rack, ground pile, walking and work animations. Check that wetness, footwear protection, damage flashes and headlamps stay legible.
- [ ] Reopen an older save with cupboard stock, a loaded rack in tow and a nested bag. Check colours through saving, death, recovery, recycling and crafting. Verify that sea glass and other shore finds retain their markings and that ordinary salvage never enters the shore collection.
- [ ] Change clothes with a guest in both hosting modes. Compare outfits, the largest slung pack and a crafted result on both screens, then reconnect and check that colours persist.

### Footwear, lost packs and health warnings

- [ ] Run `python3 tests/footwear.py` on both releases. Swap identical boots from a bag, take them off and confirm the worn list, Clothes figure and Q panel match after reload, including for guests. Compare socks, bare feet, waders and gaiters. Check that Try on stays a preview until Change clothes.
- [ ] On desktop and touch, open the red marker and use Recover all with and without space for the full load. Check the marker after both trips, nested bags, hand and pocket assignments, an occupied tile and a fall while hauling. Confirm there is no bulk action for ordinary loot or a different player’s pack.
- [ ] Run `python3 tests/health_notes.py`. Check short screens, several causes, the transition at 40 health, treatment and the First aid shortcut. Check the warning during a shared rest vote, restorative sleep and a fire going out overnight.

### Energy and illness

- [ ] Compare illness at 0, 1, 18, 36 and 100 in solo and co-op. Check effort, treatment, warm and wet sleep, the 40 health limit, simultaneous wounds and empty meters. Compare rest estimates and outcomes.
- [ ] Check the striped energy bar when walking and stationary at full, low and zero energy. Check reduced motion, the 40 mark, mouse and touch, tablets, the journal, First aid, weapon comparisons and save reload. Compare actual per-hit costs with the selected weapon.
- [ ] Follow a multi-step route while already ill. Verify a new threat or a hit pauses the route while a low meter warns without interrupting. Check that treatment clears both markers and the cost increase, including for a guest after reconnecting.

### Dripping clothes and sneezing

- [ ] Hang a wet coat beside soaked socks, a dry jumper and damp boots. Check the beads form at different hems, the soaked item drips faster, and the drops stop as each piece dries. Move the rack while loaded.
- [ ] Walk in and out of cover at Wet and Wet through. Check falling drops stay behind on the floor and disappear by Damp. Carry soaked spares while dry. Check all four directions, zoom levels, dark flooring and reduced motion.
- [ ] Get ill, walk with a tool and a torch and watch for the sleeve gesture in sync with one quiet sneeze. Check mute, effects level, menus, tab switches, recovery, reduced motion and the delay between sneezes. Verify no change to movement or enemy awareness.
- [ ] Compare visible crew in a browser-hosted and dedicated world. Check that nearby wet or ill survivors animate, only your own sneeze is heard, and there are no cues through fog, while resting or while paused.

### Comfort, fire, using supplies and crafting

- [ ] Run `tests/supplies.py` on source and `tests/choices.py` on both releases. Confirm an overweight player can eat or treat a wound straight from a bag inside a chest. Check two survivors racing for one serving.
- [ ] Compare skin, head, body, feet and core readings during a storm, after changing clothes, while drying near a fire and after sleeping. Check 15% walking savings, 10% and 25% sleep bonuses, illness recovery with and without food, interrupted co-op sleep, and the final readings against the forecasts. Toggle the minimap and reload.
- [ ] Walk into a placed, built and relocated fire by keys, click, double-tap and pad. Fuel it from storage. Compare the duration for dry wood, wet wood and charcoal, burn out mid-sleep, try cooking without enough fuel, relight and check both sides of a wall. Check the HUD, inspection, glow, heating and gear drying at expiry and after reconnecting.
- [ ] Check mouse wheel, repeated arrows, Home, End, Page Up and Page Down over independent columns, tabs, rail, modal dialogs and the radio log. Swipe a list, then long-press to drag. Verify map panning, world zoom and input editing stay independent. Check 320 × 568, short landscape, large touchscreens and desktop.

### Shared invites and game search

- [ ] Test file-to-file and website invites on phones and desktops. Check that several people can use one QR code or link concurrently and the host gets no confirmation prompts. Test a returning survivor key, cancellation, a full coast and reconnecting while the host is playing.
- [ ] Check listing is off by default. Search by name across Wi-Fi, with another gateway, with the launcher, over IPv6 and through a shared internet connection. Verify names and counts only for browser listings, Hide from search, Stop search, immediate revocation, expiry after sleep and a fresh invite. Verify existing crew stay connected on revocation.
- [ ] Check blocked internet, a restricted network, lost requests, power-saving mode, a backgrounded host, legacy links and changes to the home router. Check local launcher discovery with --no-lan disabled and enabled, including clean departure and a sudden disconnect.

### Single HTML and browser host

- [ ] Try Download HTML on desktop and phone, then launch the saved file offline. Check fresh and occupied solo slots, New world, Continue, Worlds, Join by address and Host a world at 320 × 568 and in short landscape. Check the local file hides the download link.
- [ ] Join a server from a local file. Try the website QR route without the file and check that invites never appear in saved addresses.
- [ ] Host while playing. Leave and reopen Crew → Manage & invite while a guest connects. Have two guests join, try concurrent looting, pause, vote on rest, disconnect a guest and end the session. Reload in both hosting modes and check survivors, shared progress and untouched solo slots.
- [ ] Check duplicate hosting tabs, missing WebRTC, denied storage, a failed save and the temporary-host backup and exit warnings. Restore a downloaded backup in the HTML file and on a disposable server. Check both survivors. Verify a damaged file and a cancelled replacement leave the existing world untouched.

### Home servers and browser hosting

- [ ] Start each dedicated launcher on Windows, macOS and Linux. Verify dashboard access only on the host, empty clock policy, active pause, joining and leaving, code change, disconnect, deliberate shutdown, interrupted restart and recovery. Test opt-in login startup and removal using a disposable account.
- [ ] Verify invites and QR codes on phones, direct addresses on a routed subnet and internal NAT mapping on a second router, bookmarked hosts, local DNS, firewall denial and a preferred address. Verify discovery remains local.
- [ ] Test real WebRTC pairings on different desktop and phone browsers, invitation QR, paste and camera scanning, revoked invites, duplicate tab protection, repeat invites, switching apps, dropped links, return by private key, browser reload and a downloaded world on Node. Compare clock and shared inventory across eight peers.
- [ ] Let a world run empty through tide changes, rain, heater depletion, crop growth and wildlife movement, then rejoin. Compare the paused policy and confirm absent survivors stayed suspended. Restore a backup during an active rest and during work. Rejoin from separate browsers and verify saved items.


### Shared coasts

Isolated network and session checks use a counter in place of the game. Keep the following gameplay and browser checks for the next requested simulation phase.

- [ ] Recheck solo inventory, starting kit, survey, outfits, storms, wildlife, rescues, tides, restoration and long-running saves for regressions.
- [ ] Open two browser profiles. Host, join, reconnect, lose a network response, reopen after a process restart, change device with a survivor key and migrate the save to dedicated mode. Verify host closure, guest timeout, autosave, empty-server freeze and independent offline slots.
- [ ] Compare discovery between two Wi-Fi computers, private IPv4 and local name links on phones, touch controls, hidden networks, guest isolation, expiry and changed addresses. Try joining through an HTTPS proxy.
- [ ] Walk in opposite directions through fog and into buildings. Check player markers, labels, private discoveries, enemy targeting, distinct carried clothing, moving vehicles, and performance with eight survivors during a storm.
- [ ] Race two players for one item and craft from the same cupboard. Drag the loaded cupboard while another inventory is open, work on one roof, heat the whole room, tend crops, exchange radio packets and rejoin after resting.
- [ ] Propose every rest duration with one and several people. Confirm that the host cannot skip others' votes, disagreement leaves time running normally, a voter can withdraw, and a join, loss of shelter, attack or disconnect wakes everyone. Check stale votes, menus, timeouts and touch layouts.

### Weather and travel · 24 December 2026

These changes follow the [last simulation report](REPORT.md). Save these checks for the next requested run.

- [ ] Manually check the new 42% oilskin, saved intact shells, seepage either side of 60%, repair with a canvas strip and gradual walking wear. Compare ordinary and waterproof bags inside pockets, hands, waders and dry mass in rain, storms and shallows.
- [ ] Compare wet, cold and dry journeys outside, under a gap, at a fire, in tents and in a sealed room. Check energy and health previews, freeze and recovery. Verify a long sleep and minute steps across a passing storm, a torn fly, heater depletion, sunrise and a clothing change.
- [ ] Pitch both tent recipes from Rest and Items with mouse and touch. Test water, doorways, hazards, furniture, ownership, threats and full hands. Check bonuses under standing and felled pines, repaired and leaking roofs, moving off the tile, saving, finding it on the map and repacking. Test blocked destinations, nested bags, preserved serials, condition, bonuses and no duplicate or lost tent after collapse.
- [ ] Verify the on-screen transitions for cooling, warming, shivering, getting wet, leaking, drying and relief. Try alternating quickly between rain and cover and opening menus. Check the news stays readable alongside radio, status and movement controls on narrow screens.
- [ ] Listen outdoors, beside a pine, inside a tent and under both sound and broken roofs. Compare rain, snow, fog and storms, mute, effects volume, background/resume, portable file and web audio in Chromium, Firefox and a physical touchscreen browser.
- [ ] Inspect each seasonal sunrise and sunset through dusk and blue hour at different zoom levels. Check directional tree shadows, water reflections, fog, lamps, fires, long work and sleep, canvas resize and reduced motion. Confirm weather masks, occupied tent sprites, walk animations, roof leak marks and the 15% zoom profile.

The remaining scenarios combine hands-on checks and wider variations of tested cases. Leave a box open until the full scenario has been verified.

### Material qualities and choosing components

- [ ] Compare the same seed before and after loading, with an old world, a new world and two independent saves. Inspect supplies in the pack, personal storage, a nested bag, a claimed building, cargo and a lost pack. Confirm inspecting, moving, reloading, stripping and dismantling never reroll the item. Verify no change to the weather or loot random stream.
- [ ] On mouse, keyboard and single-touch screens, select **Choose components** in both Craft and Build and via **L**. Verify search, scroll, cancel, Escape, untick to swap, ordinary first, exact serial, origin, count, grade and live bonus preview. Protect an item and a whole bag. Reject stale or duplicated serials without spending power, time or any component. Check cancel during placement and immediate hand crafts. Confirm a completed batch resets the selection.
- [ ] Follow linen through canvas and yarn into clothing, twine into rope, scrap into steel, glass into lenses, smoke into rations, and board components into radios. Verify compatible bonuses, unused and repeated qualities, caps, independent batch outputs, inventory labels, condition bars, trade at Mill Wharf, crop growth, quayside power and the crafting journal. Compare stored gear and fixtures across towing and reload. Check crafting menu response time with a large base full of supplies.

### Clothes, comfort and racks

- [ ] Compare the starter cottage on new maps with one already searched. Load older saves with wet gear, old rails, bags inside bags and gear on display. Check hand recipes, stable plan IDs and that using the preview leaves the save and clock alone.
- [ ] Check **T**, Inventory, open luggage, a named nested bag, Weather and a rack on desktop and single-touch portrait and landscape. Verify the panel opens on worn pieces with no presets, shows destinations, protection, conditions and final weight, allows removing the last layer, and returns to the previous view. Try reset, cancel and rapid repeats. Confirm the tool and belt stay put.
- [ ] Build via **B** and **L**, hang worn and packed pieces and exchange a coat for a jumper on a full rack. Check two individually named racks, pack targets, one gram and one millilitre shortfalls, stale previews, missing items and inaccessible rooms. Confirm four real pieces, no duplicates and no crafting access. Inspect the loaded rack in-world before and after moving, collapsing, recovering and reloading.
- [ ] Follow **Wet through → Damp → Dry** and **Cold → Snuggly**, including cold wet socks, protective outerwear, wading, sleep and getting dry while a stowed jumper is still damp. Compare the tile readout, clothes panel, weather, kit effects and actual garment moisture under a leak, outdoors, across a wall, by a fire and with limited heater power. Check drying while off screen and in tow.
- [ ] Check Mae’s clothes, tool grip, wet colours, walk, work, hurt and hauling poses in each direction. Inspect the four hanging pieces, boots and water drops at every zoom. Check the minimap status, active radio and touch controls together in a storm.

### Settlement geography and inland travel

- [ ] Compare non-intersecting footprints, walking access, loading yards, industrial spills, paired and linear terraces, harbours, scrub corridors, 84 named outposts and seven island channels. Measure map creation and patrol cost, including in rain, during sleep and at minimum zoom.
- [ ] Verify v1 and v2 saves retain terrain, settlements, explored interiors, loot and stored gear. Check the seed 3 cottage, loft and initial supplies and repeat in a fresh random world.
- [ ] On mouse and touch, inspect exterior signs and first entry at every kind of premises. Confirm the map and cursor keep unseen interiors hidden. Try each door, shift a cabinet and build in a small room. Check household and restoration objects, ochre shelters, trader awnings and ownership. No automatic history page should appear. Compare **J → Coast** before and after reloading. Verify an active pin, radio, weather and the building button fit together at narrow widths.
- [ ] Follow a road from Home Quay through housing to a high-risk works site in each district. Compare available routes, difficulty, wildlife and the quality and type of salvage. Test locked reserves and hunting rewards. Try cuts, spills, stealth, long actions, barred bases, flares, peaceful play and an interrupted return walk. Ask a station about roads and deliveries. Confirm the bearings agree with the report without revealing terrain. Confirm deliveries never replace a deposit and stop on moving the chest.

### Waterproofing, warmth and carrying weight

- [ ] Compare the minimap, **Q** panel and tile inspector with actual warmth changes in rain, beside a fire and at full or depleted warmth. Check Warming, Cooling, Steady and Freezing. Check Dry, Damp, Wet and Soaked across inventory, storage, displays and effects. Verify that these screens omit hourly warmth rates, absorbed water weight and percentage waterproofing readouts.
- [ ] Run the logic, comfort, wardrobe, facilities, shelter and bonus checks. Wear a jumper in a storm and carry an identical spare. Swap them in the rain, checking that only the worn layer gets wetter and the other dries. Try waders and an oilskin in rain and shallow water. Check worn seams, breakage and repair. Verify an exposed rack pauses drying without wetting a dry spare.
- [ ] Inspect bags, worn devices, a wielded weapon, timber, food, tent and blanket in rain and shallows, in solo and co-op. Check for dry supplies, consistent fire durations, no water stats or sealing controls and unchanged spoilage. Load a save with wet stock, nested bags and exposed gear, then confirm condition and damp clothes survive while obsolete wetness effects disappear.
- [ ] At the weight limit, soak, dry, transfer and reload wet clothing. Compare the load, transfer preview, volume and movement costs against the dry case, including a pre-update save. Verify bottled water, changes in mug contents and different fish sizes still affect mass.

### Shelter, heating and inspection

- [ ] Check a heater at either end of a long building with and without shutters, a missing wall, a leak in the opposite bay, an open window and an interior divider. Check a second building across a narrow alley. Compare the heater panel, tile readout, Base and Household against actual warmth, moisture, crop growth and power use.
- [ ] Compare a long sleep with single-minute steps across battery depletion, recharge, stove expiry, weather changes, saving and loading. Try nested bags, wet clothes on a table, in a cabinet, worn and in transit. Check items moved into heat halfway through. Verify the rest preview leaves every container unchanged.
- [ ] Check No cover, Under cover, Warming, Cooling, Drying and Getting wetter in the HUD. Verify simultaneous changes across different garments, full warmth, a roof gap, moving to a dry square and the radio at narrow widths and in short landscape layouts.
- [ ] Verify mouse hover shows no identification. Press and slide to inspect several tiles, then release on land, outside the canvas, over a control and after cancelling a drag. Test lost pointer capture and window blur. Double-click to walk, search, use or place. Confirm a single click costs no time and never issues a move.

### Single-contact touchscreen

- [ ] Use one pointer from New world through the first drink, chest, rod, catch, base, furniture move, radio, boat and save. Repeat on a single-contact device, a phone and a hybrid laptop. Try pen and mouse emulation. Check 320 × 568, 390 × 844, 568 × 320, 768 × 1024, landscape safe areas and 200% text.
- [ ] Compare one tap, two quick taps on the same square, slow taps, alternating targets, hold, slide and interruption by a second pointer or system gesture. Confirm one action at most and no change to time or carried furniture on inspection alone. First swipes must never lift a cabinet.
- [ ] Place the target at each edge at 15%, 30%, 100% and 200%. The card must not cover the next tap. Lift to clear the readout immediately. Use the separate action buttons and close cross without a double tap. Check live-clock updates while inspecting a moving animal, changing tide and stored food. Check no hidden information leaks.
- [ ] Verify View, zoom reset, markers, quiet movement and walk pad. Try single steps, holds, reversing, sliding off, losing focus, rotation, a blocked step and a threat. Interrupt a walk by tapping. Use Walk here on a passable pile, shore gear and vehicle. Confirm double-tapping a nearby animal never attacks.
- [ ] Test placement preview, confirmation and cancellation, occupied ground, power run, full furniture, long haul, drag from an already selected fitting, collapse and retry. Compare desktop double-click, held inspection, keyboard focus, pinch and single-finger controls.
- [ ] Transfer nested bags at the weight limit, choose a stored destination for a heavy item, compare projected weight and remaining volume, check the last category on a small screen. Test a short swipe versus tapping or holding, long names, keyboard entry, stored consumables and returning from the picker.

### Coastal activities

- [ ] Run the [coast and fishing](COAST.md), [household and collections](DOMESTIC.md) and [marine workshop and mesh](RESTORATION.md) checks. Focus on the remaining hands-on scenarios and compare with the automated checks in [coastlife.js](coastlife.js).
- [ ] Import a pre-expansion save, revisit a claimed room and an emptied cupboard, then export and reload twice. Check serials, seen tiles, carried furniture, power, fish, active jobs, mail and weather. Include quotes, angle brackets and apostrophes in a nickname, pocket label, inscription, note and boat name.
- [ ] Check ordinary cabinet supplies and numbered keys at the correct and incorrect lockers. Check keys and tools have practical origins and no former resident names.
- [ ] Repair the upright, play it and move it. Verify no obsolete interactions remain on the piano or doors.
- [ ] Protect one part, a nested bag and a display. Check recipe previews, repair, barter, bait and fuel against inventory and storage. Compare personal notes before and after moving an object to a shelf or vessel.
- [ ] Confirm that protected and displayed obsolete items, clips and camera parts disappear after migration. Check saved inscriptions under Field notes and recheck unmodified personal notes, radios and collection entries.
- [ ] Complete all three market upgrades with one and two banks, including at the nine-tile limit. Check first light, standing, pennant, 40-tile radio gain, night use, solar reserve and a visit after days away. Compare repeated short steps with one long rest.

### Sight, radio and navigation

- [ ] Check the world at 15%, 30%, 100% and 200% and the chart at Fit, 12× and 96×, with mouse, keyboard, touch and pinch. Compare the explored bitset before and after panning, hover, work animation, drag preview, pins and attempted routes. All must leave it unchanged.
- [ ] Check sight across walls and closed corners during day, night and fog. Enter a workshop, ruin and cottage through a door or breach. Only the first step inside should reveal the entire building. Check the base list, work sites, loot, occupants, leaks and floor plan before and after entry. Walk away, save and reload. Try an older save with a claimed room, a searched cupboard and an unentered room glimpsed through a door.
- [ ] Change a distant fixture, tide or animal on explored ground and verify it stays fully visible and current on the map, in the inspector and on approach. Test known obstructions, a route across an unknown gap, a destination behind a surveyed doorway and walking to deep water.
- [ ] Pick up a powered mesh transceiver. All seven stations should give distances and chart bearings, including beyond range. Test pinning, moving, discharge and reloading. Terrain stays dark around a remote station. Send, reply, receive tide forecasts, check the unread OLED and confirm old mail survives a reload. Surveying must never overwrite a radio packet.

### Weather and publication

- [ ] Compare median, 95th percentile and worst frame times in clear weather, rain, fog, snow and storms at each zoom level. Repeat stationary and walking through a heavily explored town and along the shore on a physical phone and desktop with real input. Check transitions at roof repairs, leaks, time changes, resize and zoom. Verify rain avoids intact roofs and unexplored ground, with no seams, jumping actors or stale furniture.
- [ ] Check the intro and journal for setting dates. Verify player notes, time of day, elapsed days and seasons survive.

### Inventory and storage

- [ ] With a store open, double-click and double-tap carried items into it and into an open stored bag. Double-click a stored item and accept the main pack by clicking at the same position. Check an open carried bag, full pack, overweight bundle, empty pile, pocket, hand, alternative bag and no bag. Verify focus, third click, Escape, edge positioning, narrow screens, long names, retained scroll and cancelled drags. Compare serials, elapsed time, weight, volume and contents after reload.

- [ ] Use two matching drinks in a filtered nested bag, then consume the last item. Keep the same bag, tab and scroll position. Repeat in a pocket, loot, First aid and a narrow touch layout. Check the meter, selection, empty state, locked input, double taps, keyboard repeat, flare, illness, collapse and reload during feedback.
- [ ] Mix carried supplies, named bags and two cupboards across a room. Compare the previewed sources, resulting item history, quality, counts and save state. Verify four versus five tiles, a distant room inside one claim, nearby separate claims, an unsearched chest, deposited items, occupied property, an ordinary pile, equipped gear and a cabinet in tow.
- [ ] Load a save from before cabinet deposit tracking. Confirm old supply chests work immediately and an unclaimed searched cabinet shares its contents after re-stashing, moving or claiming it. Check repair, trade, fuel, filters and large inventories alongside crafting.

### Loaded furniture

- [ ] Drag a full named cabinet directly to a distant tile. Compare tap, short drag, touch hold, pinch, pointer cancellation, repeated movement, G and Place. Check the preview over blocked ground, zoom, rain, darkness, corners and doorways.
- [ ] Interrupt a route with Escape, a manual step, an animal, injury and a blocked exit. Verify one load remains, no teleport, six minutes at each end and one extra minute per step. Save and reload on the way between buildings. Test collapse and recovery with both gear rules.
- [ ] Compare serials, nesting, condition, spoilage, wetness, active heat, nickname, upgrades, station timers and home after moving. Drag an icebox between roofs, a station full of output and a searched generator with salvage still inside. Open the contents before and after repair and running it. Recheck ownership, unopened salvage, planted crops and baited traps.

### Work scenes

- [ ] Check normal, touch and reduced motion. Inspect the framing, correct tool contact, lighting, direction, sound timing, particles and result at a table, work bench, portable tool roll, fire, stove, mill, loom, digging site, roof gap and building site. Try two machines with only one powered.
- [ ] Time quick and long jobs against the 2–10 second range and reduced motion against two seconds. Craft field first aid without a scene. Confirm no scene on invalid placement or missing parts. Verify filtering, scroll, return screen, map zoom, pause and live-time behaviour.
- [ ] Skip at the beginning, middle and end. Try repeated inputs, switching tabs, reloading mid-job, collapse and a full pack. Check one time charge, one output, one power draw, stable random state and no duplicate sounds or messages. Compare save files with and without Skip.

## Completed · 26 December 2026 · Workshop and survival

See the [simulation report](WORKSHOP-REPORT.md) for results, reruns and limitations.

- [x] Check all workshop product samples, unique supplies, equipment capacity, stations, ingredient serials, use, reset and reload. Run every recipe variant in sequence, build and dismantle every structure, apply each upgrade and try all carried consumables.
- [x] Open a normal game and the bundled workshop with mouse and emulated touch. Check icons, search, direct locker use, ingredient choice, timed crafting, export, reload, reset, restore and normal slot isolation in source and portable builds.
- [x] Run the v3 to v5 32-seed sweeps, core logic, fieldwork, coasts, districts, northern locations, wildlife, wardrobe, colour, traits, storage, survival, co-op, radio, local network and backup model checks. Repeat the five corrected core scenarios.
- [x] Complete both 85-night routines and both salvage routes. Check portable desktop and touch play, supply use, storage, furniture, base building and condition feedback.

## Completed · 23 December 2026 · Qualities and long-term survival

See [the current report](REPORT.md) for scenarios, campaign figures, measured timings, limitations and fixes. Use the [run instructions](../GUIDE.md#development-and-checks) during the next requested simulation phase.

- [x] Run the 81 core checks with 32 generated coasts, three district seeds, wildlife, storage and 17 facilities scenarios. Exercise the previous and current powered workshop routes and both 85-night homesteads.
- [x] Check ordinary and special ingredients, positive effects, item identity, batches, storage, inherited qualities, fixture bonuses and reloading. Select exact ingredients on desktop and emulated touch, reserve a component, cancel and reject a stale choice.
- [x] Check comfort, clothing and racks, including taking off the last layer, nested capacity, wet weather, hanging clothes, renaming a rack, swapping at full capacity and loading a save.
- [x] Test 19 coastal and settlement cases including legacy state, photographs, heirlooms, piano repairs, mesh bearings, tide access, large fish, drift cargo and the four restoration projects.
- [x] Compare an eight-hour night against 480 one-minute updates with two battery banks. Check the quay at both powered stages and the East Pier beacon.
- [x] Exercise the portable build on desktop and emulated touch. Include deep water, held inspection, returning from Clothes, repeated use, nested transfers, dragging full furniture, power, work, audio, radio, zoom and pinning.
- [x] Check a newly selected uncharted point stays under the pointer. Test Fit and 12× at eight viewport sizes. Confirm the time, position and survey are unchanged.
- [x] Measure canvas costs under five weather conditions at four zoom levels with the camera stationary and moving in town and by the shore. Keep physical device tests pending.
- [x] Use the play URL in the GitHub README in a fresh browser profile. Check saving, refreshing, continuing and an export from the portable build to the website and back.

## Completed · 23 December 2026 · Earlier simulation and playability

See the [results, setups and limitations](REPORT-earlier.md). The campaigns, simulation tests and offline browser scenarios use temporary worlds.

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
