// Run with node --test tests/lost-pack.js during the next simulation phase.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Journey, Coast } = require('../server/model');
const { World } = require('../server/world');
const execute = require('../server/commands');

function fresh() {
  const g = new Journey(3);
  g.s.beasts = [];
  return g;
}
const fixture = (g, i) => g.create(i, 'Recovery test', 100, 100, 0, false);
const restore = (g) => new Journey(g.s.seed, structuredClone(g.snapshot()));
function fall(g) {
  const p = g.s.p;
  g.rescue();
  g.s.p = p;
  g.reveal();
  assert(g.s.piles.includes(p) && g.get(p).k === 'bag');
  return p;
}
const recover = (g, p) => g.recoverPack(p, g.get(p).items[0].n);

test('Recover supplies to their original bags, keeping the weapon equipped and the ground pile intact', () => {
  let g = fresh();
  const hidden = fixture(g, 'wood');
  g.change(g.s.p, { k: 'pile', items: [hidden] });
  const pack = fixture(g, 'pack'),
    sling = g.tool('sling'),
    loose = fixture(g, 'bandage');
  const inside = g.contents(sling)[0];
  const weapon = g.equipped('hand');
  assert(inside && g.give(pack) && g.give(loose));
  assert(g.moveItem(loose, pack));
  assert.equal(inside.bagId, sling.n);
  assert.equal(g.equipped('bag'), sling);
  assert.equal(g.equipped('bag2'), pack);
  const original = g.s.bag.map((o) => o.n);
  const p = fall(g);
  const kept = g.s.bag.map((o) => o.n);
  g = restore(g);
  assert(recover(g, p));
  assert.equal(g.equipped('bag2').n, pack.n);
  assert.equal(g.equipped('hand').n, weapon.n);
  assert.equal(g.item(weapon.n).bagId, undefined);
  assert.equal(g.item(inside.n).bagId, sling.n);
  assert.equal(g.item(loose.n).bagId, pack.n);
  assert.equal(g.equipped('bag').n, sling.n);
  assert.deepEqual(new Set(g.s.bag.map((o) => o.n)), new Set([...original, ...kept]));
  assert.equal(g.s.bag.length, new Set(g.s.bag.map((o) => o.n)).size);
  assert(!g.item(hidden.n) && g.get(p).items[0].n === hidden.n);
  assert(!g.s.piles.includes(p) && g.s.pin == null);
  assert(!recover(g, p));
});

test('Leave overweight bundles together, continue past them and allow a second trip', () => {
  const g = fresh(),
    p = g.s.p;
  const pack = fixture(g, 'pack'),
    heavy = fixture(g, 'wood'),
    small = fixture(g, 'cloth');
  heavy.bagId = pack.n;
  const f = { k: 'bag', items: [heavy, pack, small] }; // Legacy solo save, child before its parent.
  g.change(p, f);
  g.s.piles.push(p);
  Object.defineProperty(g, 'maxKg', {
    configurable: true,
    value: (g.grams(g.s.bag) + g.grams([small])) / 1000,
  });
  assert(recover(g, p));
  assert(g.item(small.n) && g.load().ratio <= 1);
  assert.deepEqual(f.items, [heavy, pack]);
  assert(g.s.piles.includes(p));
  assert(!recover(g, p));
  delete g.maxKg;
  const old = g.equipped('bag');
  assert(recover(g, p));
  assert.equal(g.item(heavy.n).bagId, pack.n);
  assert.equal(g.equipped('bag'), old);
  assert.equal(g.equipped('bag2'), pack);
  assert(!g.s.piles.includes(p) && !g.lostPack(p));
});

test('Respect remaining volume in the equipped bag and continue past oversized objects', () => {
  const g = fresh(),
    p = g.s.p,
    bag = g.equipped('bag'),
    weapon = g.equipped('hand');
  const { used, capacity } = g.bagLoad(bag);
  const ballast = fixture(g, 'fish');
  ballast.catchMl = capacity - used - 250;
  assert(g.give(ballast));
  const cloth = fixture(g, 'cloth'),
    wire = fixture(g, 'wire');
  g.change(p, { k: 'bag', items: [cloth, wire] });
  g.s.piles.push(p);
  assert(recover(g, p));
  assert.equal(g.item(wire.n).bagId, bag.n);
  assert(!g.item(cloth.n) && g.get(p).items[0] === cloth);
  assert.equal(g.bagLoad(bag).used, capacity - 250 + g.packedVolume(wire));
  assert.equal(g.equipped('hand'), weapon);
});

test('Do not collect other piles, abandoned furniture or another fall with a stale command', () => {
  const g = fresh(),
    p = fall(g);
  const old = g.get(p).items[0].n;
  fall(g);
  const latest = g.get(p).items[0].n;
  assert(!g.recoverPack(p, old));
  assert(g.recoverPack(p, latest));
  assert(!g.recoverPack(p, latest) && g.s.piles.includes(p));
  assert(g.recoverPack(p, old));
  for (const k of ['pile', 'corpse', 'chest']) {
    g.change(p, { k, action: 'store', items: [fixture(g, 'pack')] });
    assert(!recover(g, p));
  }
  g.change(p, { k: 'bag', items: [], cargo: { object: { k: 'table' } } });
  assert(!g.lostPack(p));
});

test('Only the authenticated owner can recover all, including after a shared reload', () => {
  const world = new World({ seed: 3 });
  world.join('A');
  world.join('B');
  const a = world.active.get('A');
  const p = fall(a);
  const n = a.get(p).items[0].n;
  const command = { op: 'recoverPack', p, n };
  const other = world.active.get('B');
  assert(Coast.range(other.s.p, p) <= 1);
  assert(!execute(other, { ...command, survivorId: 'A' }));
  assert(!execute(a, { ...command, n: String(n) }));
  const rebuilt = new World({ saved: world.dump() });
  rebuilt.join('A');
  const g = rebuilt.active.get('A');
  const start = g.s.p;
  g.s.p += 4;
  assert(!execute(g, command));
  g.s.p = start;
  const f = g.get(p);
  delete f.packOwner;
  assert(!execute(g, command), 'Unattributed legacy shared packs must stay individual transfers');
  f.packOwner = 'A';
  assert(execute(g, command) && g.item(n));
  assert(!execute(g, command));
});
