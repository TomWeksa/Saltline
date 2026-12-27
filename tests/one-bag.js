// Deferred to the next simulation check phase. Run with node --test tests/one-bag.js.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { Journey, Coast, Stock, Wardrobe } = require('../server/model');
const { World } = require('../server/world');
const execute = require('../server/commands');

const item = (g, i) => g.create(i, 'Packing test', 100, 100, 0, false);
const reload = (g) => new Journey(g.s.seed, structuredClone(g.snapshot()));
const ids = (items) => Array.from(items, (o) => o.n).sort((a, b) => a - b);

function fresh(i) {
  const g = new Journey(3);
  g.s.beasts = [];
  if (i) {
    g.s.bag = [];
    g.s.kit = {};
    assert(g.give(item(g, i)));
  }
  return g;
}

function check(g) {
  const carried = g.s.bag;
  const bags = [...g.containers()];
  assert.equal(new Set(ids(carried)).size, carried.length);
  assert(bags.length <= 3);
  assert.deepEqual(bags.map((a) => a.n), ['bag', 'bag2', 'bag3'].map((key) => g.s.kit[key]).filter(Boolean));
  assert.equal(bags[0], g.equipped('bag'));
  assert.deepEqual(ids(bags), ids(carried.filter((o) => g.isBag(o))));
  for (const o of carried) {
    if (g.worn(o)) assert.equal(o.bagId, undefined, o.i);
    else assert(bags.some((bag) => o.bagId === bag.n), o.i);
  }
  for (const bag of bags) {
    const { used, capacity } = g.bagLoad(bag);
    assert(g.worn(bag) && used >= 0 && used <= capacity);
    assert.equal(used, carried.reduce((v, o) => v + (o.bagId === bag.n ? Stock.volumeOf(o) : 0), 0));
  }
  for (const n of [-1, -2, -3, -4]) assert(!g.item(n));
}

test('The last equipped bag can be dropped and carried again without losing its contents', () => {
  const g = fresh();
  check(g);
  const bag = g.equipped('bag');
  const knife = g.equipped('hand');
  const other = item(g, 'knife');
  assert(g.give(other) && g.equip(other));
  assert.equal(g.equipped('hand'), other);
  assert.equal(knife.bagId, bag.n);
  const before = ids(g.s.bag);
  assert(g.drop(bag));
  assert(!g.equipped('bag') && g.equipped('hand') === other);
  assert(!g.equip(other), 'Unequipping requires a place to put the weapon');
  check(g);
  const p = g.s.p;
  assert(!g.take(p, knife.n), 'A hand or pocket accepted cargo');
  assert(g.take(p, bag.n));
  assert.deepEqual(ids(g.s.bag), before);
  check(reload(g));
});

test('Migrate hands, pockets and nested baggage at sea once, keeping the last usable coracle', () => {
  const g = fresh('sling');
  const s = g.s;
  const sling = g.equipped('bag');
  const pack = item(g, 'pack');
  const knife = item(g, 'knife');
  const raft = item(g, 'raft');
  const wire = item(g, 'wire');
  const water = item(g, 'water');
  s.p = g.world.ground.findIndex(
    (k, p) => k === 'w' && Coast.y(p) > 300 && Coast.x(p) > 15 && !g.world.coastal.bars.has(p)
  );
  assert(s.p > 0 && g.ground === 'w');
  s.carryVersion = 3;
  s.slotNames = { '-1': 'Left' };
  s.kit = { back: pack.n, hand: knife.n };
  sling.bagId = pack.n;
  knife.bagId = -3;
  wire.bagId = -1;
  water.bagId = sling.n;
  raft.bagId = -4;
  const logs = Array.from({ length: 15 }, () => ({ ...item(g, 'wood'), bagId: pack.n }));
  s.bag.push(pack, knife, wire, water, ...logs, raft);
  const expected = ids(s.bag);
  const rebuilt = reload(g);
  const position = rebuilt.s.repacked;
  for (const a of [rebuilt, reload(rebuilt)]) {
    check(a);
    assert.equal(a.equipped('bag').n, pack.n);
    assert.equal(a.equipped('hand').n, knife.n);
    assert(!a.s.slotNames && !a.s.kit.back);
    assert.equal(a.s.kit.bag2, sling.n);
    assert.equal(a.item(water.n).bagId, sling.n);
    assert.equal(a.item(raft.n).bagId, pack.n);
    assert(!a.drop(a.equipped('bag')) && !a.drop(a.item(raft.n)));
    assert.deepEqual(ids([...a.s.bag, ...a.get(position).items]), expected);
  }
});

test('Three separate bags keep their own contents and displacement through transfers and reloads', () => {
  const g = fresh('sling');
  const p = g.s.p, first = g.equipped('bag');
  const second = item(g, 'pack'), third = item(g, 'drybag'), fourth = item(g, 'frame');
  const wire = item(g, 'wire'), drink = item(g, 'water'), log = item(g, 'wood');
  drink.bagId = second.n;
  second.nickname = 'Tools';
  const f = { k: 'chest', action: 'store', items: [second, drink, third, fourth, wire, log] };
  g.change(p, f);
  const fill = item(g, 'fish');
  fill.catchMl = g.bagLoad(first).capacity;
  assert(g.give(fill));
  const loads = (a) => Array.from(a.containers(), (o) => a.bagLoad(o).used);
  assert(g.take(p, second.n));
  assert.deepEqual(loads(g), [5000, 600]);
  assert.equal(g.item(drink.n), drink);
  assert.equal(g.item(fill.n).bagId, first.n);
  assert(g.take(p, third.n));
  assert.deepEqual(loads(g), [5000, 600, 0]);
  const before = JSON.stringify([g.s.kit, g.s.bag, f.items]);
  assert(!g.take(p, fourth.n));
  assert(!g.take(p, log.n, first), 'An explicit full target fell back to another bag');
  assert(!g.moveItem(third, second));
  assert.equal(JSON.stringify([g.s.kit, g.s.bag, f.items]), before);
  assert(g.take(p, log.n) && log.bagId === second.n);
  assert(g.take(p, wire.n, third) && wire.bagId === third.n);
  assert.deepEqual(loads(g), [5000, 1850, 180]);
  const mass = g.load().kg;
  assert(g.moveItem(log, third));
  assert.deepEqual(loads(g), [5000, 600, 1430]);
  assert.equal(g.load().kg, mass);
  const a = reload(g);
  check(a);
  assert.deepEqual(loads(a), loads(g));
  assert.equal(a.item(second.n).nickname, 'Tools');
  assert(a.stash(p, a.item(second.n)));
  assert.deepEqual(loads(a), [5000, 1430]);
  assert.equal(a.s.kit.bag2, third.n);
  assert(!a.item(drink.n));
  assert.equal(a.get(p).items.find((o) => o.n === drink.n).bagId, second.n);
  assert(a.take(p, fourth.n) && a.s.kit.bag3 === fourth.n);
  assert(a.drop(a.item(first.n)));
  assert.equal(a.equipped('bag').n, third.n);
  assert.deepEqual(loads(a), [1430, 0]);
  check(reload(a));
});

test('A loaded second bag counts its shell and cargo against the shared weight limit', () => {
  const g = fresh('pack');
  const p = g.s.p;
  const previous = g.equipped('bag');
  const incoming = item(g, 'frame');
  const child = item(g, 'sling');
  child.bagId = incoming.n;
  const tool = item(g, 'wire');
  tool.bagId = incoming.n;
  const f = { k: 'chest', action: 'store', items: [incoming, child, tool] };
  g.change(p, f);
  assert(!g.take(p, incoming.n));
  assert.equal(g.equipped('bag'), previous);
  assert(g.moveItem(child, null, f.items, f.items));
  const ballast = item(g, 'fish');
  ballast.catchGrams = g.maxKg * 1000 - g.grams([previous, incoming, tool]) + 1;
  assert(g.give(ballast));
  const before = ids(g.s.bag);
  assert(!g.take(p, incoming.n), 'A second bag one gram over the limit was accepted');
  assert.deepEqual(ids(g.s.bag), before);
  ballast.catchGrams--;
  assert(g.take(p, incoming.n));
  assert.equal(g.load().ratio, 1);
  assert.equal(g.equipped('bag'), previous);
  assert.equal(g.equipped('bag2'), incoming);
  assert.equal(g.item(tool.n), tool);
  assert(!g.take(p, child.n));
  check(g);
});

test('A full bag blocks undressing until storage or a direct rack exchange is chosen', () => {
  const g = fresh('sling');
  const bag = g.equipped('bag');
  const boots = item(g, 'boots');
  assert(g.give(boots) && g.equip(boots));
  const fill = item(g, 'fish');
  fill.catchMl = g.bagLoad(bag).capacity;
  assert(g.give(fill));
  const p = g.s.p;
  const spare = item(g, 'boots');
  g.change(p, { k: 'clothesRack', items: [spare] });
  const rack = new Wardrobe(g);
  assert(!rack.wear({ ...rack.current(), feet: null }, -1));
  assert.equal(g.equipped('feet'), boots);
  assert(rack.exchange(spare.n, p, boots.n));
  assert.equal(g.equipped('feet'), spare);
  assert.deepEqual(g.get(p).items, [boots]);
  check(g);
});

test('Recovering an old lost bag uses a free slot without discarding the first bag', () => {
  const g = fresh('sling');
  const p = g.s.p;
  const old = g.equipped('bag');
  const larger = item(g, 'frame');
  g.change(p, { k: 'bag', items: [larger] });
  g.s.piles.push(p);
  assert(g.recoverPack(p, larger.n));
  assert.equal(g.equipped('bag'), old);
  assert.equal(g.equipped('bag2'), larger);
  assert(!g.lostPack(p));
  assert(!g.recoverPack(p, larger.n));
  check(reload(g));
});

test('An intact workshop hold retains its folded samples when dropped and taken back', () => {
  const g = fresh('frame');
  g.s.testKit = true;
  const hold = g.equipped('bag');
  const extra = item(g, 'pack');
  extra.folded = true;
  assert(g.give(extra) && !g.isBag(extra));
  assert(g.drop(hold));
  const a = reload(g);
  assert(a.take(a.s.p, hold.n));
  assert(a.item(extra.n).folded);
  check(a);
  assert(a.drop(a.item(extra.n)));
  assert(a.isBag(a.get(a.s.p).items.find((o) => o.n === extra.n)));
  assert(a.take(a.s.p, extra.n));
  assert.equal(a.s.kit.bag2, extra.n);
  assert(a.give(item(a, 'drybag')));
  assert.equal(a.containers().length, 3);
  check(a);
});

test('Co-op enforces bag ownership, stale takes, fall recovery and reconnect', () => {
  const world = new World({ seed: 3 });
  world.join('first');
  world.join('second');
  const a = world.active.get('first');
  const b = world.active.get('second');
  const p = a.s.p;
  b.s.p = p;
  b.reveal();
  const food = item(a, 'biscuit');
  a.change(p, { k: 'chest', action: 'store', items: [food] });
  const take = { op: 'transfer', from: p, to: -1, n: food.n, dest: a.equipped('bag').n };
  assert(!execute(b, take));
  assert(!execute(a, { ...take, dest: -3 }));
  assert(execute(a, take));
  assert(!execute(b, { ...take, dest: b.equipped('bag').n }));
  const second = item(a, 'drybag'), third = item(a, 'pack'), fourth = item(a, 'sling');
  const chest = a.get(p);
  chest.items.push(second, third, fourth);
  const equip = (o) => ({ ...take, n: o.n, dest: 0 });
  assert(execute(a, equip(second)));
  assert(!execute(b, equip(second)));
  assert(execute(a, equip(third)));
  assert(!execute(a, equip(fourth)) && chest.items.includes(fourth));
  const repack = { op: 'transfer', n: food.n, from: -1, to: -1, dest: third.n };
  assert(!execute(a, { ...repack, dest: b.equipped('bag').n }));
  assert(execute(a, repack));
  assert.equal(food.bagId, third.n);
  assert.equal(a.bagLoad(third).used, Stock.volumeOf(food));
  assert.equal(a.bagLoad(second).used, 0);
  const held = a.equipped('hand');
  const bag = a.equipped('bag');
  a.rescue();
  assert.equal(a.equipped('bag'), bag);
  assert.equal(a.equipped('hand'), held);
  assert(a.lostPack(p).items.every((o) => !o.bagId));
  const recover = { op: 'recoverPack', n: a.lostPack(p).items[0].n, p };
  assert(!execute(b, recover));
  assert(execute(a, recover));
  assert(!execute(a, recover));
  assert.equal(a.item(food.n).bagId, third.n);
  assert.deepEqual(Array.from(a.containers(), (o) => o.n), [bag.n, second.n, third.n]);
  const saved = world.dump();
  const offline = saved.players.second;
  offline.carryVersion = 3;
  offline.bag.find((o) => o.i === 'cloth').bagId = -1;
  const loaded = new World({ saved });
  for (const id of ['second', 'first']) {
    loaded.join(id);
    const survivor = loaded.active.get(id);
    check(survivor);
    assert.equal(!!survivor.item(food.n), id === 'first');
    if (id === 'first') {
      assert.equal(survivor.s.kit.bag3, third.n);
      assert.equal(survivor.item(food.n).bagId, third.n);
      assert(execute(survivor, { ...repack, dest: second.n }));
      assert.equal(survivor.bagLoad(survivor.item(third.n)).used, 0);
    }
  }
});

test('Removing a bag from nearly full vehicle cargo adds a slot without sending another bag back', () => {
  for (const [key, kind, count] of [['cycle', 'wood', 12], ['cutter', 'scrap', 62]]) {
    const g = fresh('frame');
    const old = g.equipped('bag');
    const incoming = item(g, 'sling');
    const vehicle = g.s.restorations.sites[key];
    vehicle.p = g.s.p;
    vehicle.parts = [{}, {}, {}];
    vehicle.items = [incoming, ...Array.from({ length: count }, () => item(g, kind))];
    const command = { op: 'restore', action: 'rstTake', key, n: incoming.n };
    const cargo = ids(vehicle.items.slice(1));
    assert(execute(g, command));
    assert.deepEqual(ids(vehicle.items), cargo);
    assert.equal(g.equipped('bag'), old);
    assert.equal(g.equipped('bag2'), incoming);
    assert(!execute(g, command));
    assert(g.give(item(g, 'drybag')));
    const fourth = item(g, 'sling');
    vehicle.items.push(fourth);
    assert(!execute(g, { ...command, n: fourth.n }));
    assert(vehicle.items.includes(fourth));
    check(g);
  }
});

test('Discard checks the exact spoiled serving, protection, reach and stale commands', () => {
  const g = fresh('pack');
  const p = g.s.p;
  const bad = item(g, 'apple');
  const freshApple = item(g, 'apple');
  const damaged = item(g, 'knife');
  const bag = item(g, 'drybag');
  damaged.d = bad.d = 0;
  bad.bagId = bag.n;
  const items = [bag, bad, freshApple, damaged];
  g.change(p, { k: 'chest', action: 'store', items });
  const discard = (n, place = p) => execute(g, { op: 'destroySpoiled', n, p: place });
  const vitals = () => [g.s.t, g.s.hp, g.s.hunger, g.s.water, g.s.sick];
  const before = vitals();
  assert(!discard(freshApple.n) && !discard(damaged.n));
  bag.protected = true;
  assert(!discard(bad.n));
  delete bag.protected;
  const far = p + 4;
  g.s.p = far;
  assert(!discard(bad.n));
  g.s.p = p;
  assert(g.take(p, bad.n));
  assert(!discard(bad.n));
  assert(discard(bad.n, -1));
  assert(!discard(bad.n, -1));
  freshApple.d = 0;
  assert(discard(freshApple.n));
  assert.deepEqual(items, [bag, damaged]);
  assert.deepEqual(vitals(), before);
  check(g);
});
