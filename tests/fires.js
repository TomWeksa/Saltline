// Run with node --test tests/fires.js during a simulation check phase.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Journey, Coast, Stock } = require('../server/model');
const { World } = require('../server/world');
const execute = require('../server/commands');

const startFire = (g) => g.world.start + 1 - Coast.W;
const restore = (g) => new Journey(g.s.seed, structuredClone(g.snapshot()));
function fresh() {
  const g = new Journey(3);
  g.s.beasts = [];
  return g;
}
function item(g, i, wet = 0) {
  return g.create(i, 'Fire test', 100, 100, wet, false);
}
function store(g, p, ...items) {
  const box = { k: 'chest', action: 'store', items, wet: 0 };
  g.change(p, box);
  return box;
}

test('Move the quay fire inside a claim, save in tow and cook beside it', () => {
  let g = fresh();
  const origin = startFire(g);
  const expiry = g.get(origin).fireUntil;
  assert(g.haulFixture(origin));
  assert(!g.hasFire());
  g = restore(g);
  const lot = g.world.lots[9];
  assert(!lot.owner);
  g.s.bases[lot.key] = { since: g.s.t, p: lot.tiles[0] };
  let p;
  for (const q of lot.tiles) {
    if (!g.pass(q) || lot.gates.includes(q)) continue;
    g.s.p = q;
    g.reveal();
    [p] = g.buildSites(lot);
    if (p != null) break;
  }
  assert(p != null && g.setDown(p));
  assert.equal(g.get(p).fireUntil, expiry);
  assert.equal(g.fireMinutes(), expiry - g.s.t);
  assert(g.conditions().hot && g.dryingFire(g.s.p));
  const recipe = Stock.plans.findIndex((r) => r.i === 'water' && r.at === 'Fire');
  const brine = item(g, 'brine');
  assert(g.give(brine));
  assert(g.craft(recipe, [brine.n]));
  const far = lot.tiles.find((q) => Coast.range(q, g.s.p) > 4 && g.pass(q) && !lot.gates.includes(q));
  assert(far != null);
  const wood = item(g, 'wood');
  const box = store(g, far, wood);
  wood.protected = true;
  assert(!g.stokeFire(p, wood.n));
  delete wood.protected;
  const before = g.s.t;
  assert(g.stokeFire(p, wood.n));
  assert.equal(g.s.t, before);
  assert.equal(box.items.length, 0);
  assert.equal(g.get(p).fireUntil, expiry + 360);
  assert(g.fireMinutes() >= 480);
  assert(!g.stokeFire(p, wood.n));
  assert(g.haulFixture(p));
  assert(g.setDown(p));
  assert.equal(g.get(p).fireUntil, expiry + 360);
});

test('New fires use real fuel and stop warming, drying and cooking at expiry', () => {
  const g = fresh();
  g.change(startFire(g), null);
  const wood = [item(g, 'wood'), item(g, 'wood')];
  const box = store(g, g.s.p + 2, ...wood);
  const p = g.buildSites().find((q) => Coast.range(q, g.s.p + 2) <= 2);
  assert(p != null && g.build('fire', p));
  assert.equal(box.items.length, 0);
  assert(g.fireRemaining(p) > 0 && g.station('Fire'));
  assert(g.haulFixture(p) && g.setDown(p));
  assert.equal(g.stationTile('Fire'), p);
  const wet = item(g, 'jumper', 100);
  box.items.push(wet);
  const when = g.s.t + 7;
  g.change(p, { ...g.get(p), fireUntil: when, up: true });
  assert.equal(g.timeSlice(20), 7);
  const fish = item(g, 'fish');
  assert(g.give(fish));
  const recipe = Stock.plans.findIndex((r) => r.i === 'smoked');
  assert(g.craft(recipe, [fish.n]));
  assert(!g.item(fish.n));
  assert.equal(g.fireRemaining(p), 7);
  const spare = item(g, 'fish');
  assert(g.give(spare));
  g.advance(20);
  assert(!g.craft(recipe, [spare.n]));
  assert(g.item(spare.n));
  assert.equal(box.dryUntil, when);
  assert(!g.hasFire() && !g.conditions().hot && !g.dryingFire(g.s.p));
  assert.equal(g.stationTile('Fire'), null);
  assert(!g.boosted('fire'));
  assert(g.haulFixture(p) && g.setDown(p));
  assert.equal(g.fireRemaining(p), 0);
  const charcoal = item(g, 'charcoal');
  assert(g.give(charcoal) && g.stokeFire(p, charcoal.n));
  assert.equal(g.fireRemaining(p), 120);
  assert(g.boosted('fire'));
  assert.equal(g.fuelMinutes(item(g, 'wood', 80)), g.fuelMinutes(item(g, 'wood')));
});

test('Legacy furniture regains its action once and adjacent fires burn in parallel', () => {
  let g = fresh();
  const p = startFire(g);
  const q = g.s.p + 1;
  const snapshot = structuredClone(g.snapshot());
  snapshot.changes[p] = { k: 'fire', action: 'store', items: [], built: true };
  snapshot.changes[q] = { k: 'stove', decor: true, fireUntil: g.s.t + 22 };
  g = new Journey(g.s.seed, snapshot);
  assert.equal(g.get(p).action, 'fire');
  assert.equal(g.get(q).action, 'fire');
  assert(!g.get(q).decor);
  assert.equal(g.fireMinutes(), 360);
  g.advance(27);
  g = restore(g);
  assert.equal(g.fireMinutes(), 333);
  assert.equal(g.fireRemaining(q), 0);
  g.change(p, null);
  assert(!g.hasFire());
  const log = item(g, 'wood');
  assert(g.give(log) && g.stokeFire(q, log.n));
  assert.equal(g.fireMinutes(), 360);
  g.world.buildings[q] = 9;
  assert(!g.hasFire() && !g.conditions().hot);
});

test('Crew spend one physical fuel item once and keep one shared deadline after reload', () => {
  const world = new World({ seed: 3 });
  world.join('first');
  world.join('second');
  const g = world.active.get('first');
  const p = startFire(g);
  const other = world.active.get('second');
  const wood = item(g, 'wood');
  store(g, g.s.p + 2, wood);
  const command = { op: 'stoke', p, n: wood.n };
  assert(!execute(g, { ...command, n: String(wood.n) }));
  assert(!execute(g, { ...command, n: g.tool('knife')?.n }));
  const deadline = g.get(p).fireUntil;
  assert(execute(g, command));
  assert(!execute(other, command));
  assert.equal(other.get(p).fireUntil, deadline + 360);
  world.tick();
  assert.equal(other.fireRemaining(p), deadline + 360 - world.time);
  const restored = new World({ saved: world.dump() });
  assert.equal(restored.coast.fireRemaining(p), other.fireRemaining(p));
});

test('An unlit smokehouse cannot double a batch but any lit smokehouse can', () => {
  const g = fresh();
  const p = g.s.p + 1;
  const recipe = Stock.plans.find((r) => r.i === 'smoked' && r.at === 'Fire');
  g.change(p, { k: 'fire', action: 'fire', up: true, fireUntil: g.s.t });
  assert.equal(g.stationTile('Fire'), startFire(g));
  assert.equal(g.project(recipe, null).n, recipe.n);
  g.get(p).fireUntil++;
  assert.equal(g.stationTile('Fire'), p);
  assert.equal(g.project(recipe, null).n, recipe.n * 2);
});
