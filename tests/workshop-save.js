// Deferred to the next simulation check phase. Run with node tests/workshop-save.js.
'use strict';
require('./model');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInThisContext } = require('node:vm');

for (const script of ['testSave', 'testKit']) {
  const filename = join(__dirname, '..', 'src', script + '.js');
  runInThisContext(readFileSync(filename, 'utf8'), { filename });
}

test('The bundled workshop has every finished product and 100 distinct copies of each supply', () => {
  const s = TestKit.fresh();
  const g = new Journey(s.seed, s);
  const [p, locker] = g.stores().find(([, f]) => f.testStash);
  assert(g.baseAt(p) && g.baseAt(p) === g.baseAt());
  assert.equal(g.openStorage(p), locker);
  assert(g.load().ratio <= 1);
  for (const b of g.containers()) {
    const { used, capacity } = g.bagLoad(b);
    assert(used <= capacity, b.i);
  }
  for (const at of new Set(Stock.plans.map((r) => r.at))) {
    assert(g.station(at) && g.powered(at), at);
  }
  for (const r of Stock.plans) {
    const [dish, effect] = Meals.recipe(r) || [];
    const sample = s.bag.find((o) => o.i === r.i && o.dish === dish && !o.special);
    assert(sample, dish || r.i);
    if (effect) assert.equal(Meals.serving(sample), effect);
  }
  const ids = new Set();
  for (const o of [...s.bag, ...locker.items]) {
    assert(Number.isSafeInteger(o.n) && o.n > 0 && o.n <= s.serial && !ids.has(o.n), o.i);
    ids.add(o.n);
  }
  const counts = new Map();
  for (const o of locker.items) counts.set(o.i, (counts.get(o.i) || 0) + 1);
  assert.equal(counts.size, Object.keys(Stock.defs).length);
  for (const i of Object.keys(Stock.defs)) assert.equal(counts.get(i), 100, i);

  // Rope normally uses the carried cord first, then one from the locker.
  const rope = Stock.plans.findIndex((r) => r.i === 'rope' && r.req.cord === 2);
  const carried = s.bag.find((o) => o.i === 'cord');
  const cords = g.ingredients(Stock.plans[rope].req);
  assert(cords.includes(carried) && cords.some((o) => locker.items.includes(o)));
  const before = s.t;
  assert(g.craft(rope));
  assert.equal(s.t - before, Stock.plans[rope].time);
  assert.equal(g.item(s.lastCraft.ids[0]).i, 'rope');
  assert(!s.bag.includes(carried));
  assert.equal(locker.items.filter((o) => o.i === 'cord').length, 99);
  const water = locker.items.find((o) => o.i === 'water');
  s.water = 40;
  assert(g.use(water, p));
  assert(s.water > 40);
  assert.equal(locker.items.filter((o) => o.i === 'water').length, 99);

  // A changed piece in the middle of a run must remain independent after saving.
  const bottle = locker.items.filter((o) => o.i === 'water')[40];
  bottle.protected = true;
  const restored = TestKit.load(JSON.parse(JSON.stringify(TestKit.save(g.snapshot()))));
  const items = restored.changes[p].items;
  assert.deepEqual(
    items.map((o) => o.n),
    locker.items.map((o) => o.n)
  );
  assert.deepEqual(
    items.filter((o) => o.protected).map((o) => o.n),
    [bottle.n]
  );
  const reset = TestKit.fresh();
  assert(reset.bag.some((o) => o.n === carried.n));
  assert.equal(reset.changes[p].items.length, 100 * counts.size);
  assert(reset.changes[p].items.some((o) => o.n === water.n));
  assert(!reset.changes[p].items.some((o) => o.protected));
});
