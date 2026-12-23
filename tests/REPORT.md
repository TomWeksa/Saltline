# Saltline simulation and playability report

23 December 2026 · Offline desktop and emulated touch

This run predates persistent inventory after use, loaded furniture dragging, shared base storage and the new work scenes. See the [pending checks](CHECKLIST.md#pending) for the current build.

**All 85 simulation checks passed.** Two separate 85-night homesteads survived into year two. A third run established a powered sawmill in a claimed building using the standard starter kit. All 38 Chromium browser scenarios passed, with an additional desktop and chart check in Firefox.

## What the campaigns showed

| Scenario | Settings | Steps | Crafted items | Fish landed | Harvests | Collapses |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Home Quay, seed 13, 85 nights | Peaceful wildlife, slower needs | 2,839 | 101 | 81 of 85 casts | 23 | 0 |
| Home Quay, seed 13, 85 nights | Standard | 3,779 | 259 | 162 of 170 casts | 23 | 0 |
| Cottage workshop, seed 47 | Standard | 497 | 10 | — | — | 0 |

**The standard homestead needed a different routine.** Taking a second bottle every morning ran the barrel dry on day two, before its 24-hour refill. One daily bottle, boiling extra runoff and a second daily fishing trip sustained the survivor through autumn, winter, spring and summer. Both runs used real movement, inventory, hunger, thirst, rest, equipment wear, crop growth and trade. Each reloaded four times. Both had 100 health at the start of day 85 and completed the following night.

**Getting a workshop online was costly but achievable.** The player packed individual items, made a saw and wrecking bar, stripped a lamp for components, fought wildlife, scavenged ten containers and claimed a cottage. The new bank and mill were initially offline. Hauling a damaged generator home, repairing it and burning charcoal delivered six units. Milling two logs into four planks used four units. Three reloads included one mid-haul and one after crafting. The final save retained the mill, repaired generator, four planks and two units of power.

The route took 16 hours and 12 minutes of game time. The survivor finished at 59 health, 54 hydration and 53 food, with no collapse. The route used known salvage coordinates, so this is evidence of feasibility. A first-time player will spend more time finding components.

**A balance question remains.** A scripted player following the tension gauge landed 162 of 170 casts on standard settings. This suggests fishing can become a reliable food source once the player understands the gauge. A blind playtest would help establish how quickly players learn it and whether they still feel a reason to leave the quay. No difficulty or loot rates were changed.

## Fixes verified

| Problem | Result after retesting |
| --- | --- |
| Long actions could give solar power for an entire dark period or miss the start of daylight. | Charging changes at the correct seasonal sunrise and sunset. |
| A partly charged heater could miss its remaining runtime. Rounding could also drop the 60th minute. | A quarter unit heats for 15 minutes. One unit lasts 60 minutes. Rest previews agree with play. |
| A full charging bank lost too much power during a long heater run. Two banks could draw unevenly. | The same 30-minute action and 30 live minutes leave 119.9833 units in the full solar bank. Two equal banks share the load. |
| Two hours of solar charging could leave a mill just below four units due to floating-point error. | The mill remains unavailable at minute 119 and works at minute 120. |
| The cursor could describe the wrong tile after a proportional resize. | Focus follows the displayed tile through walking, zooming and resize. |
| Inventory offered treatment with no benefit, and the hydration label could wrap mid-word. | Inventory and First aid agree. The meter labels fit on desktop and phone. |
| Notifications obscured the handset, map pin and weather. Short screens also had overlapping action and toolbar buttons. | Compact alerts display in sequence. HUD collision checks passed with rain, a pin, a long sender and 40 messages at six viewport sizes from 320 × 568 to 1280 × 720. |

## Coverage

| Suite | Passed | Highlights |
| --- | ---: | --- |
| [Simulation](logic.js) | 72 | A 32-seed map sample, mainland and island access, item identities, crafting, inventories, weather, combat, exposure, farming, traps, fishing, time, mesh messages and save compatibility |
| [Facilities](facilities.js) | 13 | Cart travel, blocked exits, storage, home relocation, collapse recovery, equipment upgrades, power sources, fuel, machine range and heater runtime |
| [Main browser flows](play.py) | 16 | Scavenging, mouse and touch transfers, building, chart, radio, time, weather, item effects, activities, settings, export and import |
| [Consumables](supplies.py) | 7 | Predictions, final displayed values, illness, treatment, reload, collapse, drag, repeated input and reduced motion |
| [Tiles and water](tiles.py) | 6 | Deep water, bridges, boats, tides, costs, exposure, sight limits, hold, slide, pinch and resize |
| [Field interactions](field.py) | 9 | Live clock, last radio charge, older saves, crowded HUD, furniture controls, placement, generator repair, power links and audio output |

The Chromium runs used the standalone HTML offline and temporary profiles. The Firefox smoke test covered the desktop opening, continued and imported saves, and chart interaction. After the last power adjustment the model suites, campaigns, field checks and affected browser scenarios were rerun. The source archive was extracted, rebuilt and compared byte for byte with the tested HTML.

## Limits

The campaigns were scripted. They used normal game actions, starting equipment and time costs. Targeted edge cases used prepared inventories, positions, weather, clocks or equipment. Touch was emulated. The audio check measured output, mute and resume. Physical phones, listening quality, first-time discoverability and long-term player enjoyment still need human assessment. The map tests sampled 32 seeds.

See the [rolling checks](CHECKLIST.md) and [run instructions](../GUIDE.md#development-and-checks).
