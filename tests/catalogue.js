// Run with node tests/catalogue.js. Tests use an isolated copy of the actual
// workshop save. The second test is one uninterrupted survival campaign.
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

function workshop() {
  const s = TestKit.fresh();
  return new Journey(s.seed, s);
}

function record(counts, key) {
  counts[key] = (counts[key] || 0) + 1;
}

test('Every carried serving, treatment and flare can be used, with the expected meal effects', () => {
  const g = workshop();
  const s = g.s;
  const samples = s.bag.filter((o) => Stock.defs[o.i].use || o.i === 'mug');
  const uses = {},
    effects = {};
  const dishes = new Set();
  for (const o of samples) {
    const d = Stock.defs[o.i];
    const label = o.dish || Landmarks.itemName(o) || d.name;
    // Leave room for each effect to register instead of hitting full bars.
    Object.assign(s, { hp: 46, hunger: 25, water: 25, energy: 35, heat: 60, bleed: 20, sick: 25 });
    const effect = Meals.serving(o);
    s.meal = effect === 'warmth' ? 'fishing' : 'warmth';
    const previous = s.meal;
    const t = s.t;
    assert(g.use(o), label);
    assert.equal(s.t - t, 2, label);
    assert.equal(s.meal, effect || previous, label);
    if (o.i === 'mug') {
      assert.equal(g.item(o.n), o);
      assert(!o.waterMl, label);
    } else assert(!g.item(o.n), label);
    if (d.use === 'Treat') assert(s.hp > 46, label);
    else if (d.use === 'Eat') assert(s.hunger > 25, label);
    else if ((d.use === 'Drink' && !d.risk) || o.i === 'mug') assert(s.water > 25, label);
    record(uses, d.use || 'Sip');
    record(effects, effect || 'unchanged');
    if (o.dish) dishes.add(o.dish);
  }
  assert.deepEqual(dishes, new Set(Stock.plans.map((r) => Meals.recipe(r)?.[0]).filter(Boolean)));
  for (const key of Object.keys(Meals.bonuses)) assert(effects[key] > 0, key);
  assert(g.sleep(1));
  assert.equal(s.meal, '');
  assert.equal(s.falls, 0);
  console.log({ samples: samples.length, distinctDishes: dishes.size, uses, effects });
});

test('Craft each input combination, then build, upgrade and dismantle every structure in a single save', () => {
  const g = workshop();
  const s = g.s;
  const [p, locker] = g.stores().find(([, f]) => f.testStash);
  const start = s.t;
  const supplies = {},
    batches = {};
  const kinds = new Set();
  const use = (i) => {
    const o = locker.items.find((a) => a.i === i && a.d > 0);
    assert(o && g.use(o, p), 'Missing ' + i);
    record(supplies, i);
  };
  function prepare() {
    if (s.water < 52) use('water');
    if (s.hunger < 42) use('ration');
    if (s.energy < 34) {
      assert(g.sleep(5));
      record(supplies, 'naps');
    }
    if (!g.hasFire()) {
      assert(g.fitBase('stoke'));
      record(supplies, 'wood');
    }
    assert.equal(s.falls, 0);
  }
  // Process short-lived catches first. Only survival actions and travel
  // advance the clock while working through the catalogue.
  const expiry = (r) => Math.min(...Object.keys(r.req).map((i) => Stock.defs[i].hours || Infinity));
  const route = Stock.plans.map((r, key) => ({ r, key })).sort((a, b) => expiry(a.r) - expiry(b.r));
  let fromLocker = 0,
    carried = 0;
  for (const { r, key } of route) {
    prepare();
    const label = '#' + key + ' ' + r.i + ' ' + JSON.stringify(r.req) + ' day ' + g.day;
    const parts = g.ingredients(r.req);
    assert(parts, label);
    const ids = parts.map((o) => o.n);
    const project = g.project(r, parts);
    const before = s.t;
    const lockerBefore = locker.items.length;
    const fromStorage = parts.filter((o) => locker.items.includes(o)).length;
    assert(g.craft(key, ids), label);
    assert.equal(s.t, before, label);
    assert.equal(s.lastCraft.key, key, label);
    assert.equal(s.lastCraft.ids.length, project.n, label);
    assert.equal(lockerBefore - locker.items.length, fromStorage, label);
    for (const o of parts) assert(!s.bag.includes(o) && !locker.items.includes(o), label);
    for (const n of s.lastCraft.ids) {
      const o = g.item(n);
      assert.equal(o?.i, r.i, label);
      const [dish, effect] = Meals.recipe(r) || [];
      assert.equal(o.dish, dish, label);
      assert.equal(o.meal, effect, label);
    }
    fromLocker += fromStorage;
    carried += parts.length - fromStorage;
    record(batches, r.at);
    kinds.add(r.i);
  }
  console.log({ batches, plans: route.length, products: kinds.size, items: s.crafted, fromLocker, carried });
  let built = 0,
    upgrades = 0;
  for (const k of Object.keys(Stock.structures)) {
    prepare();
    const origin = s.p;
    const lot = g.lotAt();
    if (['solar', 'windmill', 'relay'].includes(k)) {
      // Walk to a mounting point without moving or spawning any materials.
      const route = lot.tiles
        .filter((p) => g.wallMount(p) && !g.get(p))
        .map((p) => g.path(p, true, true))
        .filter((steps) => steps && steps.every((p) => g.lotAt(p) === lot))
        .sort((a, b) => a.length - b.length)[0];
      assert(route, 'No accessible free outer wall');
      for (const p of route) assert(g.step(p));
    }
    const site = g.buildSites(lot, k)[0];
    const before = s.t;
    assert(site != null && g.build(k, site, lot), k);
    assert.equal(g.get(site).k, k);
    built++;
    if (Stock.improvements[k]) {
      assert(g.improve(site) && g.get(site).up, 'Upgrade ' + k);
      upgrades++;
    }
    assert(g.dismantle(site) && !g.get(site), 'Remove ' + k);
    assert.equal(s.t, before, k);
    if (s.p !== origin) for (const p of g.path(origin, false, true)) assert(g.step(p));
  }
  assert.equal(s.falls, 0);
  console.log({ built, upgrades, supplies, day: g.day, minutes: s.t - start, health: s.hp, falls: s.falls });
});
