# Household and collections

The household uses the same item records as storage, the same material rules as crafting and the same clock as rest. See the [simulation report](REPORT.md) for automated coverage. The scenarios below include further hands-on checks.

## Displays

- [ ] Reach a table, bench, sofa, chair, cupboard, chest, desk and shelf. Check eligibility on both sides of a wall and at a diagonal. Locked, unsearched and occupied property should stay unavailable. Check a six-place display shelf. Import a legacy rail in place, in transit and in cart cargo. Verify each becomes shelves with the same serials, display positions, condition, personal notes and protection. Keep food drying available.
- [ ] Pick a numbered position in **Household → Display**. Place a pendant, a mug and a radio. Inspect each in the world, at full zoom and in Collection. Place a protected item from a nested bag directly from inventory. Reject equipped clothing, bags and an active torch. Fill all positions and check that a seventh object stays in the pack.
- [ ] Place ingredients on a supply chest, then stash identical ingredients inside it. Only the stashed copies should go into a recipe or trade. Repeat with dry cells, charcoal and a glass pendant. Take the displayed copies into your equipped bag. Verify serial, contents, nickname and protected status.
- [ ] Move the whole shelf between buildings. Compare the appearance, serials, positions and charge before and after dragging, collapse, export, import and a reload. Check both take controls with a full pack. Verify a full surface cannot be stripped.
- [ ] Add a personal note to a collection entry using quotes and angle brackets. Test cancel, edit, clear, phone keyboard and save. Display the same object again. Its entry and note should follow it without duplicates. A second object of the same type should make its own entry.
- [ ] Display a transceiver next to a carried one. Check that only the carried radio receives mesh messages and loses charge.

## Small useful objects

- [ ] Craft an enamel mug at a bench. Try a full pack, an empty mug near the shore and one inland. Check that adding 350 ml increases carried mass by 350 g with no change to the item's recorded dampness.
- [ ] Put an open mug outside in rain. Compare partial fills during a storm, light rain, snow and a break in the weather. Stop at 350 ml. Check one added gram per millilitre of collected water and unchanged mass for wet gear on the same tile. Repeat under a roof gap and a repaired roof. Carry the mug away, pour it out, leave it on a table and watch a hot mug cool.
- [ ] Try boiling runoff without fire, at a campfire and at a lit stove. Brew tea from at least 200 ml with one nettle. Check elapsed game time, inventory stays open, heat decays over 75 minutes, drinking leaves the same empty mug, and a broken mug can be emptied and repaired.
- [ ] Charge and operate a storm lantern on a table. Check twelve hours per dry cell or two units, pause and resume, pickup, expiry, night survey radius, rain damage and long trips away. The lantern should have no effect on survey range across a building boundary.

## Rooms and comfort

- [ ] Claim a cottage. Compare the two bays from **Household → Room** and the tile inspector. Try north/south and east/west plans. Compare closed and open windows, a tied and drawn partition, unlatched doors, leaks, insulated roofs, wet clothing and stove heat before and after burnout.
- [ ] Place a rug near the bunk and move it. Sew a quilt, draw the curtains and check rest forecasts against the outcome. Confirm the quilt travels with the correct bunk but the rug stays on the floor. Test stove expiry, a gap over the bunk and a dry bunk in the other bay.
- [ ] Compare wet clothes in a pack, in storage, on a shelf, outside in rain, beside a powered heater and near an open window. Check drying, rust and item histories after travel and a reload.
- [ ] Wire one light per bay. Pay one unit for six hours with a battery bank within nine tiles. Turn it off, walk away and return. Verify the remaining time, illumination and survey radius at dusk, after switching off and once the circuit runs out.
- [ ] Check lamp, steam, shelf, curtain, rug, condensation and wet track art in daylight and darkness. Verify no current display objects or lights appear in unexplored territory. Check narrow phones and reduced motion. Load a save from before household features and confirm all discovered buildings and stored equipment survive.
