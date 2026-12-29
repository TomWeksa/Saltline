// Run with node --test tests/base-upgrades.js during a simulation check phase.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { Journey, Coast, Stock } = require('../server/model');
const execute = require('../server/commands');

const reload = (g) => new Journey(g.s.seed, structuredClone(g.snapshot()));
const project = (g, key) => execute(g, { op: 'work', task: 'base', key });
const build = (g, p, key, indoor) => execute(g, { op: 'work', task: 'build', p, key, indoor });
const held = (g) => g.s.bag.map((o) => o.n);

function supply(g, req) {
  for (const [i, count] of Object.entries(req))
    for (let n = 0; n < count; n++)
      assert(g.give(g.create(i, 'Building supplies', 100, 100, 0, false)), i);
}

function stand(g, lot, beside) {
  g.s.p = lot.tiles.find((p) => g.pass(p, false) && !lot.gates.includes(p) &&
    (beside == null || Coast.range(p, beside) === 1));
  assert(Number.isInteger(g.s.p));
  g.reveal();
}

function site(g, lot) {
  for (const p of lot.tiles) {
    if (!g.pass(p, false) || lot.gates.includes(p)) continue;
    g.s.p = p;
    g.reveal();
    const [q] = g.buildSites(lot);
    if (q != null) return q;
  }
  assert.fail('No usable floor space in ' + lot.label);
}

function claim(g, key) {
  stand(g, g.world.lots[key]);
  assert(project(g, 'claim'));
  if (!g.baseAt().roof) {
    supply(g, g.basePlans().roof.req);
    assert(project(g, 'roof'));
  }
}

function fresh(key) {
  const g = new Journey(3);
  g.s.beasts = [];
  g.s.kit = {};
  g.s.bag = [];
  supply(g, { frame: 1 });
  claim(g, key);
  return g;
}

test('The iron stove in Stores counts immediately and takes its fuel to the cottage', () => {
  let g = fresh(11);
  const p = g.lotAt().tiles.find((q) => g.get(q)?.k === 'stove');
  assert(Number.isInteger(p));
  assert.equal(g.projectBlock(g.lotAt(), 'stove'), 'Installed');
  assert.equal(g.basePlans().stoke.target, p);
  supply(g, g.basePlans().stove.req);
  const before = held(g);
  assert(!project(g, 'stove'));
  assert.deepEqual(held(g), before);
  supply(g, { wood: 2 });
  assert(project(g, 'stoke') && project(g, 'stoke'));
  const burn = 2 * g.logMinutes();
  assert.equal(g.fireRemaining(p), burn);
  assert.equal(g.roomHeatUntil(), g.s.t + burn);
  assert.deepEqual(held(g), before);
  g = reload(g);
  const stores = g.lotAt();
  stand(g, stores, p);
  assert(g.haulFixture(p));
  assert(!g.baseAt().stove && !(g.baseAt().heatUntil > g.s.t));
  assert(!g.basePlans().stoke && !g.roomHeatUntil());
  assert.equal(g.projectBlock(stores, 'stove'), '');
  assert(!project(g, 'stoke'));
  claim(g, 9);
  const q = site(g, g.lotAt());
  assert(g.setDown(q));
  assert.equal(g.fireRemaining(q), burn);
  assert.equal(g.roomHeatUntil(), g.s.t + burn);
  assert.equal(g.projectBlock(g.lotAt(), 'stove'), 'Installed');
  assert(!project(g, 'stove'));
  stand(g, stores);
  assert(project(g, 'stove'));
  assert(!g.conditions().hot);
});

test('The net loft bunk blocks another build through both menus but allows one warm berth', () => {
  let g = fresh(8);
  const bed = g.lotAt().tiles.find((q) => g.get(q)?.k === 'bed');
  assert(Number.isInteger(bed));
  const p = site(g, g.lotAt());
  supply(g, Stock.structures.bed[2]);
  const before = held(g);
  assert(!build(g, p, 'bed', true));
  assert(!build(g, p, 'bed', false));
  assert.deepEqual(held(g), before);
  assert(!g.get(p));
  stand(g, g.lotAt(), bed);
  supply(g, Stock.improvements.bed[1]);
  assert(g.improve(bed));
  g = reload(g);
  supply(g, Stock.improvements.bed[1]);
  const spare = held(g);
  assert.equal(g.upgradeBlock(bed), 'Installed');
  assert(!execute(g, { op: 'work', task: 'improve', p: bed }));
  assert.deepEqual(held(g), spare);
  const loft = g.lotAt();
  assert(g.haulFixture(bed));
  assert(!g.hasBunk(loft));
  const target = site(g, g.world.lots[9]);
  assert(g.setDown(target) && g.get(target).up);
  assert(g.hasBunk() && !g.hasBunk(loft));
  assert(build(g, site(g, loft), 'bed', true));
});

test('A campfire leaves the flue available, and repeated building work spends nothing', () => {
  const g = fresh(9);
  supply(g, Stock.structures.fire[2]);
  assert(build(g, site(g, g.lotAt()), 'fire', true));
  for (const key of ['stove', 'insulation', 'shutters', 'roof']) {
    const plan = g.basePlans()[key];
    if (key !== 'roof') {
      supply(g, plan.req);
      assert(project(g, key));
    }
    supply(g, plan.req);
    const before = held(g);
    assert(!project(g, key));
    assert.deepEqual(held(g), before);
  }
});

test('More storage and battery banks can still be placed in the same building', () => {
  const g = fresh(9);
  for (const kind of ['chest', 'battery']) {
    for (const indoor of [true, false]) {
      supply(g, Stock.structures[kind][2]);
      assert(build(g, site(g, g.lotAt()), kind, indoor));
    }
    assert.equal(g.lotAt().tiles.filter((p) => g.get(p)?.k === kind).length, 2);
  }
});
