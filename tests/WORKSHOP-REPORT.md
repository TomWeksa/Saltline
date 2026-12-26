# Saltline · Workshop and survival simulation

26 December 2026

## Home Quay workshop

The fresh test save contained 100 copies of each of 168 supply types. All 16,800 had distinct serials. Every crafted product and named dish had a carried sample. The test checked bag volume, carried weight and reach to powered stations. Protecting one bottle survived a save and reload without affecting other bottles in its stack.

One survivor made every recipe variant in the same workshop save, with ingredients from the pack and the locker. The script prioritised perishable ingredients, ate, drank, fed the fire and slept as needed. It used the usual crafting, time, building and upgrade rules.

| Measure | Result |
| --- | ---: |
| Recipe variants completed | 200 |
| Distinct product types | 110 |
| Items produced across all batches | 312 |
| Recipe ingredients taken from storage | 494 |
| Recipe ingredients taken from carried items | 74 |
| Structures built and dismantled | 26 |
| Upgrades applied | 9 |
| Game minutes elapsed | 5,778 |
| Health at the end of the run | 100 |
| Collapses | 0 |

A separate use test covered all 79 carried consumable samples, including 39 distinct dishes and drinks. It set needs low before each use to make changes measurable. All six benefits appeared. A new benefit replaced the previous one, plain supplies preserved it and sleep cleared it.

## Survival from a normal start

Both runs used seed 13, ordinary starting supplies and four seasonal reloads. The script knew the map and could check the overnight forecast. These results show that the routine is sustainable on this coast. They do not measure how quickly a new player can discover it.

| Across 85 nights | Standard | Peaceful with slower needs |
| --- | ---: | ---: |
| Steps | 9,481 | 7,241 |
| Items crafted | 200 | 96 |
| Catches / casts | 145 / 170 | 71 / 85 |
| Harvests | 19 | 19 |
| Trees felled | 74 | 61 |
| Logs burned | 146 | 127 |
| Repairs | 23 | 16 |
| Collapses on the final route | 0 | 0 |

Earlier attempts failed in a winter storm and after a bleeding wound. The survivor moved the fire one tile closer to the bunk, checked the eight-hour outlook, cut extra wood, traded for repair cloth and dressed wounds. The survival rules stayed the same. **Fuel was the recurring cost** even after food and water were reliable. A useful follow-up is to watch whether a first-time player can tell when their bed will be cold overnight.

Two shorter runs on seed 47 reached a working workshop from ordinary supplies on both tested map generations. They took 499 and 376 steps respectively, with no collapses.

## Regression coverage

The extended core run passed 81 of 86 checks on the first pass, including the 32-seed generation sweep. All five remaining cases passed on a focused rerun after correcting setup for the current starting coat, frame materials, hand limits and tide-safe routes. Other model checks covered private charts, hazard detours, fishing and cooking, storage, weather, wildlife, co-op and save migration. Network checks used local services or test peers.

Browser testing found and fixed a drawing error that could prevent a game from opening and a selection error that could leave the wrong item actions visible after a search. Crafted harnesses also now inherit their leather colour. The automated workshop check draws each item, starts an ordinary save, opens the workshop, searches the pack, drinks twice from storage, crafts with two individual cords, exports, reloads, cancels and confirms reset, restores the export and returns to the unchanged ordinary save.

The workshop flow passed from source and from the single HTML file on desktop and emulated single touch. On the memory-constrained test machine, opening the large save hit a timeout and one double-tap missed the locker. The packaged desktop and touch checks passed separately. One successful reopen still took about 45 seconds under memory pressure. Measure on a real phone before drawing conclusions about performance.

Targeted portable checks also passed for ordinary desktop and mobile play, storage, drag-and-drop, consumable feedback, furniture and base building. This was a scripted simulation with selected browser tests. Physical phones, live multi-device connections, subjective play balance and the other manual checks remain on the [rolling list](CHECKLIST.md).

## Repeat the workshop checks

From the project directory, with Node.js and Python Playwright with Chromium installed, run the checks in sequence.

```sh
python3 build.py
node tests/workshop-save.js
node tests/catalogue.js
python3 tests/workshop_save.py dist/Saltline.html
```

See the [guide](../GUIDE.md#development-and-checks) for the campaign and generation commands.
