// Run with node tests/storage.js during a simulation check phase.
(function storage() {
  'use strict';
  if (typeof Journey === 'undefined') require('./model');
  const assert = require('node:assert/strict');
  const { range, neighbours, W } = Coast;
  const fresh = () => {
    const game = new Journey(3);
    game.s.beasts = [];
    return game;
  };
  function give(g, i) {
    const item = g.create(i, 'Test supply', 115, 100, 0, false);
    assert(g.give(item));
    return item;
  }
  function restore(g) {
    return new Journey(g.s.seed, JSON.parse(JSON.stringify(g.snapshot())));
  }

  // A deposit should never turn the original scavenging roll into materials.
  let g = fresh();
  const lot = g.world.lots[9];
  const box = lot.tiles.find((q) => g.get(q)?.k === 'cupboard');
  const near = neighbours(box).find((q) => g.pass(q));
  const far = lot.tiles.find((q) => range(q, box) > 4 && g.pass(q) && !lot.gates.includes(q));
  assert(near != null && far != null);
  g.s.p = near;
  const cupboard = g.get(box);
  assert(!g.stores().some(([p]) => p === box) && !cupboard.items);
  assert(g.search(box));
  const original = cupboard.items.map((o) => o.n);
  assert(original.length && !g.stock().some((o) => original.includes(o.n)));
  const pack = give(g, 'pack');
  const sling = give(g, 'sling');
  const wire = give(g, 'wire');
  const fuel = give(g, 'charcoal');
  assert(!g.moveItem(sling, pack));
  assert(g.moveItem(wire, sling) && g.moveItem(fuel, sling));
  assert(g.stash(box, pack) && g.stash(box, sling, pack));
  assert.deepEqual(g.materials({ wire: 2, charcoal: 1 }), [wire, fuel]);
  assert.equal(g.ingredients({ wire: 2, charcoal: 1 }), null);
  assert.equal(g.ingredients({ wire: 1 }, wire), null);
  assert(!g.stock().some((o) => original.includes(o.n)));
  cupboard.lock = true;
  assert(!g.generatorFuel() && !g.ingredients({ wire: 1 }));
  cupboard.lock = false;
  g.s.p = far;
  assert(!g.generatorFuel() && !g.ingredients({ wire: 1 }));
  g = restore(g);
  g.s.p = near;
  assert(g.generatorFuel() && g.ingredients({ wire: 1 })[0].n === wire.n);
  assert(!g.stock().some((o) => original.includes(o.n)));
  console.log('PASS · Deposited bags, unrelated salvage, locked storage and reload');

  // A claimed base extends reach and shares searched contents. The local
  // four-tile area and the building must never enumerate a container twice.
  g.s.p = far;
  assert(g.fitBase('claim'));
  const before = JSON.stringify(g.get(box));
  assert(g.generatorFuel());
  assert.equal(JSON.stringify(g.get(box)), before, 'Fuel preview aged the storage');
  assert(original.every((n) => g.stock().some((o) => o.n === n)));
  g.s.p = near;
  const ids = g.stock().map((o) => o.n);
  assert.equal(new Set(ids).size, ids.length);
  g.s.p = far;
  const bench = neighbours(far).find((p) => g.pass(p) && !g.get(p));
  assert(bench != null);
  g.change(bench, { k: 'bench', action: 'bench', up: true });
  const carried = give(g, 'wire');
  give(g, 'rubber');
  const cable = Stock.plans.findIndex((r) => r.i === 'cable');
  const req = Stock.plans[cable].req;
  const selected = g.materials(req, null, g.stock());
  assert.deepEqual(g.ingredients(req), selected);
  assert(selected.some((o) => o.n === wire.n) && selected.includes(carried));
  assert.equal(g.stationTile('Bench'), bench);
  assert(g.craft(cable));
  assert(selected.every((o) => g.tool('cable').from.includes('#' + o.n)));
  g = restore(g);
  assert(!g.stock().some((o) => selected.some((part) => part.n === o.n)));
  const items = g.get(box).items;
  const savedFuel = items.find((o) => o.n === fuel.n);
  assert.deepEqual(
    g.parents(savedFuel, items).map((o) => o.n),
    [sling.n, pack.n]
  );
  assert(g.generatorFuel());
  g.s.p = near;
  assert(!g.take(box, pack.n), 'A carried bag cannot contain another bag');
  assert(g.take(box, sling.n) && g.take(box, pack.n));
  assert(g.item(wire.n) == null && !g.item(fuel.n).deposited);
  console.log('PASS · Whole-base crafting, same materials in two places and exact removal');

  g = fresh();
  const tenant = g.world.lots[10];
  assert(tenant.owner);
  const owned = tenant.tiles.find((p) => g.get(p)?.k === 'cupboard');
  g.s.p = neighbours(owned).find((p) => g.pass(p));
  g.change(owned, { k: 'cupboard', action: 'store', items: [g.create('charcoal', 'Tenant')] });
  assert(!g.generatorFuel() && !g.ingredients({ charcoal: 1 }));
  const p = g.world.start;
  g.s.p = p;
  assert.equal(g.stationTile('Hand'), null);
  assert.equal(g.stationTile('Fire'), g.near('fire')[0]);
  assert.equal(g.stationTile('Bench'), g.near('bench')[0]);
  for (const [q, k] of [
    [p - 1, 'mill'],
    [p + 2, 'mill'],
    [p + 11, 'battery'],
  ]) {
    const f = { k, action: k, items: [], built: true };
    g.change(q, f);
    g.service(q, f);
  }
  const bank = g.get(p + 11);
  assert.equal(g.stationTile('Mill'), null);
  bank.charge = 4;
  assert.equal(g.stationTile('Mill'), p + 2);
  assert.equal(g.craftBank('Mill'), bank);
  assert(!g.placementClear(-1) && !g.placementClear(Coast.N));
  assert(!g.placementClear(p + 2) && !g.canBuild(p + 2 * W));
  console.log('PASS · Ownership, station selection, power reach and placement bounds');
})();
