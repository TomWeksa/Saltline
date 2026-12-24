# Saltline simulation and playability report

23 December 2026 · Material qualities, clothing, settlements and long-term survival

This run predates the weather, rainwear, trail tents and lighting changes. See the [pending checks](CHECKLIST.md#pending) for those changes.

**All four campaigns finished without a collapse.** Both homesteads survived 85 nights into year two. Both workshops reached powered production using the starting kit and items found on their routes. The checks exposed two gameplay problems, with the power problem affecting two different systems.

## What changed

- **Overnight power.** On an eight-hour night with two one-unit batteries, a long rest could drain the first and ignore the second. Both the quay switchboard and East Pier beacon now check the fullest linked battery each time they draw power. Advancing from 21:00 to 05:00 in one call and advancing 480 times by one minute both left the banks empty and the same reserve at each site. The quay retained 120 minutes and East Pier retained 240. The tests cover both switchboard and solar-roof stages.
- **Chart selection.** Selecting uncharted ground changed the height of the destination panel. The chart moved under the pointer, so zooming and panning could leave a different tile under the next click. Uncharted destinations now use the same two detail lines and navigation row as explored destinations. Mouse and pinch tests kept the exact selected tile through pan, Fit and pinning. An additional check at eight viewport sizes from 320 × 568 to 1440 × 900 found no chart movement when selecting uncharted ground. Keyboard zoom to 12×, pan and Fit preserved exploration and time.
- **Test routes.** The new coastline changed where a character can fish at low tide and where the bank is reachable on foot. The campaigns now fish farther out, respond to pull as well as line strain and repair the pack as it wears. Furniture tests survey their destinations after moving the test character. Salvage checks include shore and restoration sources and search actual outpost lockers in two world generations. The loot test checks that **T** opens Clothes and returns to the selected item when dismissed.

## Survival and workshop routes

| Seed and rules | Steps | Items crafted | Catches | Harvests | Repairs | Day 85 morning health |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 13 · Peaceful wildlife, slower needs | 3,029 | 105 | 80 / 85 | 23 | 5 | 100 |
| 13 · Standard | 4,313 | 259 | 164 / 170 | 23 | 8 | 100 |

Both runs caught four species, grew all three crops and reloaded four times. The standard routine includes two fishing trips a day and extra water boiling. It landed 96.5% of casts once scripted to respond to the gauges. A useful next playtest would compare a new player’s catches and food surplus against that routine before changing the balance.

| Workshop on seed 47 | Steps | Searches | Elapsed game time | Final health |
| --- | ---: | ---: | ---: | ---: |
| Previous coast generator, v2 | 497 | 10 | 16 h 06 min | 48 |
| Current coast generator, v3 | 376 | 8 | 13 h 40 min | 85 |

Both routes built two structures, repaired a generator, crafted ten items including four planks and verified the bank went from six charge units to two. Each included three reloads. The current route also checked the generator's cargo through hauling, repair and a reload. The scripts know the supply locations. Their completion times describe these routes and do not estimate first-time player progression.

## Simulation coverage

| Checks | Coverage |
| --- | --- |
| [Core](logic.js) · 81 | Includes connectivity on 32 seeds, recipes, exploration, weather, navigation, radio, health, time, farming and fishing. |
| [Facilities](facilities.js) · 17 and [storage](storage.js) · 3 | Loaded moves, collapse recovery, nested cargo, supply access, station reach, power, shelter and whole-building heat. |
| [Coast and settlements](coastlife.js) · 19 | Tides, fish, pressure recovery, wrecks, creels, drift cargo, heirlooms, photos, shortwave broadcasts, four restoration projects, solar and linked banks. |
| [Clothing](wardrobe.js) · 10 and [comfort](comfort.js) | Clothing identity, swaps at capacity, wetness, dry storage, heat, racks, old saves and recovery. |
| [Materials](traits.js), [item bonuses](bonuses.js) and [fixture bonuses](fixturetraits.js) | 143 recipe variants, 83 material profiles and 35 distinct qualities. Every recipe accepted ordinary materials without a bonus, had a compatible special input and yielded only positive bonus values. Also checked exact serials, stale choices, separate batch copies, inherited qualities and useful effects. |
| [Districts](districts.js) and [wildlife](wildlife.js) | Settlement layout and evidence on seeds 3, 47 and 4,294,967,295. Separate checks for patrols, pursuit, inland encounters, rests and save continuity. |

The targeted simulations sometimes set positions, supply components or construct old save states to isolate a rule. The four campaign scripts use in-game actions and costs. See the [run commands](../GUIDE.md#development-and-checks).

## Browser checks

All **47 Chromium scenarios passed** using the portable HTML in offline temporary profiles. These include [16 main interactions](play.py), [eight consumable cases](supplies.py), [six water and pointer cases](tiles.py), [11 field checks](field.py) and [six material and clothing checks](choices.py). They cover mouse, keyboard, single-contact controls, pinch, reduced motion, audio output, saves, reloading and item transfers. The new flows included reserving a component, changing a recipe choice, building a rack, renaming it and swapping a coat with a full rack.

Firefox 162.0.1 also passed the desktop journey, including a save export and import, and the chart zoom, pan, Fit and pin test. The main browser suite used Chromium 161.0.8219.4 and Playwright 1.66.1. The headless simulations ran on Node.js 26.15.1.

A fresh signed-out Chromium profile opened the play link from the GitHub README, started a game, refreshed and continued. A save exported from the offline build imported into the website. A second export after another step returned to a new offline profile. Both imports matched the full exported game state. These checks used temporary saves.

## Weather and zoom

**The biggest cost was viewing the widest area.** At normal desktop zoom, rain and clear weather took almost the same median time. At 15%, every weather condition cost considerably more and fog was slowest. Before making changes to rain effects, profile the fully explored view at 15% on an actual lower-powered phone.

[The profiler](weather.py) measured 5,120 frames in 160 conditions on seed 3. For each condition it discarded eight warm-up frames and measured 32. Each table entry pools 128 frames across the town and shore, with the camera stationary and moving. The survey was filled for this stress test. The desktop viewport was 1280 × 720 and emulated touch was 390 × 844.

Values are **median / 95th percentile / worst in milliseconds** for drawing plus a forced one-pixel canvas read. These timings exclude simulation updates, input, display presentation and frame pacing. They cannot establish actual frame rates or smoothness on a physical device.

| View | Zoom | Clear | Rain | Storm | Fog | Snow |
| --- | ---: | --- | --- | --- | --- | --- |
| Desktop | 15% | 36.7 / 42.2 / 45.8 | 41.2 / 46.1 / 54.2 | 41.9 / 46.1 / 54.4 | 47.5 / 53.0 / 62.2 | 36.9 / 40.6 / 42.4 |
| Desktop | 30% | 18.9 / 22.4 / 32.3 | 22.4 / 24.8 / 27.1 | 23.6 / 27.2 / 37.1 | 30.8 / 32.0 / 38.3 | 20.0 / 22.0 / 24.2 |
| Desktop | 100% | 6.5 / 7.9 / 44.2 | 6.6 / 8.0 / 8.8 | 7.6 / 9.4 / 10.6 | 11.3 / 13.0 / 15.2 | 5.7 / 6.7 / 7.2 |
| Desktop | 200% | 1.9 / 2.5 / 2.8 | 2.0 / 2.8 / 3.5 | 2.3 / 2.9 / 3.0 | 4.3 / 4.9 / 5.4 | 1.7 / 2.6 / 3.8 |
| Touch | 15% | 23.2 / 28.5 / 34.0 | 24.8 / 30.6 / 36.9 | 26.8 / 29.5 / 53.9 | 29.0 / 31.4 / 35.0 | 22.8 / 26.0 / 36.6 |
| Touch | 30% | 11.8 / 14.3 / 21.9 | 13.6 / 15.7 / 16.8 | 15.6 / 19.0 / 20.9 | 18.5 / 21.3 / 22.1 | 12.0 / 13.8 / 22.4 |
| Touch | 100% | 4.0 / 5.3 / 36.3 | 4.3 / 6.0 / 9.7 | 5.1 / 6.5 / 7.4 | 7.7 / 9.0 / 15.0 | 3.6 / 4.6 / 5.1 |
| Touch | 200% | 1.2 / 1.7 / 30.4 | 1.2 / 1.7 / 2.4 | 1.5 / 2.5 / 16.6 | 2.9 / 3.5 / 4.4 | 1.0 / 1.4 / 2.8 |

## Remaining work

Physical phone, stylus and hybrid input still need hands-on testing. Long campaigns used known routes. A blind expedition inland, real player saves from earlier versions and visual checks of animations and changing weather remain useful. See the [rolling checklist](CHECKLIST.md) and [earlier report](REPORT-earlier.md).
