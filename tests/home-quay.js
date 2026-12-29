// Run with node --test tests/home-quay.js during a simulation check phase.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { Journey, Coast, Stock } = require('../server/model');
const execute = require('../server/commands');
const reload = (g) => new Journey(g.s.seed, structuredClone(g.snapshot()));
const equip = (g, n) => execute(g, { op: 'equip', n });

test('Home Quay has enough unlocked supplies for a large roof, once per world', () => {
  const stock = [
    [8, 'crates', ['cord', 'cord']],
    [9, 'cupboard', ['sheet']],
    [10, 'crates', ['sheet', 'cord']],
    [11, 'crates', ['resin', 'resin']],
  ];
  for (const seed of [1, 12345, 907374, 0x5adcafe]) {
    const g = new Journey(seed);
    g.s.beasts = [];
    const totals = {}, searched = [];
    for (const [key, kind, supplies] of stock) {
      const lot = g.world.lots[key];
      const p = lot.tiles.find((q) => g.get(q)?.roofStock);
      const box = g.get(p);
      assert.equal(box?.k, kind, 'missing roof supplies in ' + lot.label);
      assert(!box.lock && !box.renew);
      const spot = lot.tiles.find((q) => Coast.range(q, p) === 1 && g.pass(q, false));
      assert(Number.isInteger(spot), 'inaccessible supplies in ' + lot.label);
      g.s.p = spot;
      g.reveal();
      assert(g.search(p));
      const actual = Array.from(g.get(p).items.slice(-supplies.length), (o) => o.i);
      assert.deepEqual(actual, supplies);
      for (const i of actual) totals[i] = (totals[i] || 0) + 1;
      g.get(p).items.length = 0;
      searched.push(p);
    }
    const large = g.basePlans({ ...g.world.lots[9], width: 12, height: 12 });
    for (const [i, count] of Object.entries(large.roof.req)) assert(totals[i] >= count);
    const saved = reload(g);
    for (const p of searched) {
      assert(saved.search(p));
      assert.equal(saved.get(p).items.length, 0);
    }
  }
});

test('wrist and clip save volume, retain weight and survive a reload', () => {
  const g = new Journey(54872);
  const watch = g.create('watch', 'fixture'), set = g.create('radio', 'fixture');
  assert(g.give(watch));
  assert(g.give(set));
  const volume = () => g.containers().reduce((v, b) => v + g.bagLoad(b).used, 0);
  const initial = volume(), weight = g.load().kg;
  assert(equip(g, watch.n) && equip(g, set.n));
  assert.equal(g.load().kg, weight);
  assert.equal(initial - volume(), Stock.volumeOf(watch) + Stock.volumeOf(set));
  assert.equal(watch.bagId, undefined);
  assert.equal(set.bagId, undefined);
  const saved = reload(g);
  assert.equal(saved.equipped('wrist')?.n, watch.n);
  const clip = saved.equipped('radio');
  assert.equal(clip?.n, set.n);
  clip.battery = 0;
  assert.equal(saved.timeSource(), 'watch');
  const spare = saved.create('radio', 'fixture');
  assert(saved.give(spare));
  assert.equal(saved.radio(), spare);
  clip.battery = 20;
  assert.equal(saved.radio(), clip);
  assert(equip(saved, clip.n) && equip(saved, watch.n));
  assert(clip.bagId && saved.item(watch.n).bagId);
  assert(!saved.equipped('wrist') && !saved.equipped('radio'));
});
