// Run with node --test tests/cell-charger.js in the next simulation check phase.
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Coast, Journey, Stock } = require('../server/model');
const { World } = require('../server/world');
const execute = require('../server/commands');

test('Charge readout and socket light change together at 34%, 67% and a full cell', () => {
  for (const [charge, percent, colour] of [
    [0, 0, 'red'], [33.99, 33, 'red'], [34, 34, 'amber'], [66.99, 66, 'amber'],
    [67, 67, 'green'], [99.999999999, 99, 'green'], [100, 100, 'full'],
  ]) {
    const o = { i: 'cell', cellCharge: charge };
    assert.equal(Stock.cellPercent(o), percent);
    assert.equal(Stock.cellLight(o), colour);
  }
});

const still = { weather: 'fog', sun: false, wind: 0 };
const clear = { weather: 'clear', sun: true, wind: 0 };
const close = (value, expected) => assert(Math.abs(value - expected) < 1e-8, value + ' vs ' + expected);
const item = (g, i) => g.create(i, 'Charger test', 100, 100, 0, false);
function pack(g, i, charge) {
  const o = item(g, i);
  if (charge != null) o.cellCharge = charge;
  assert(g.give(o), 'Could not carry ' + i);
  return o;
}
function install(g, p, k) {
  const f = { k, built: true, action: k === 'chest' ? 'store' : k, items: [] };
  g.change(p, f);
  g.service(p, f);
  return f;
}
function workshop(g = new Journey(3)) {
  const lot = g.world.lots[9];
  const here = Coast.id(lot.X + 4, lot.Y + 4);
  g.s.p = here;
  g.s.beasts = [];
  for (const q of lot.tiles) if (Coast.range(q, here) <= 2) g.change(q, null);
  g.reveal();
  pack(g, 'pack');
  const p = here + 1;
  const bank = here - 2 - 2 * Coast.W;
  const wall = lot.tiles.find((q) => g.wallMount(q) && !g.get(q));
  assert(g.canBuild(p, lot, 'charger') && wall != null);
  return { g, p, bank, wall, here };
}

test('Swapping a radio cell returns its flat factory cell. Only a full loose cell can fund crafting', () => {
  const { g, p, bank } = workshop();
  const dock = install(g, p, 'charger');
  const radio = pack(g, 'radio');
  const next = pack(g, 'cell');
  delete next.cellCharge; // Cells from an old save have no charge field.
  assert.equal(Stock.cellCharge(next), 100);
  assert(!g.chargeSocket(p, 1, next.n, true));
  radio.battery = 0;
  assert(g.recharge() && !g.item(next.n) && radio.fittedCell === next);
  const o = g.s.bag.find((a) => a.i === 'cell' && a.n !== next.n);
  assert.equal(Stock.cellCharge(o), 0);
  assert(!g.ingredients({ cell: 1 }) && !g.cellSupply(o.n));
  assert(g.chargeSocket(p, 2, o.n, true));
  assert(!g.item(o.n) && dock.items[0] === o && !o.bagId);
  assert(!g.powerInfo('charger', p).online);
  g.tickGrid(60, still);
  assert.equal(Stock.cellCharge(o), 0);
  const b = install(g, bank, 'battery');
  b.charge = 10;
  const snapshot = JSON.stringify([dock, b]);
  const info = g.powerInfo('charger', p);
  assert(info.online && info.links.includes(bank) && g.powerInfo('battery', bank).links.includes(p));
  close(info.rates[2], 100 / 6);
  assert.equal(g.chargerRates(p)[1], 0);
  assert(g.previewRest(1));
  assert.equal(JSON.stringify([dock, b]), snapshot, 'Preview changed a cell or bank');
  g.tickGrid(90, still);
  close(b.charge, 8.5);
  close(Stock.cellCharge(o), 25);
  assert(g.chargeSocket(p, 2, o.n, false));
  assert(!o.socket && o.bagId === g.equipped('bag').n && !g.ingredients({ cell: 1 }));
  assert(g.chargeSocket(p, 1, o.n, true));
  g.tickGrid(300, still);
  assert.equal(Stock.cellCharge(o), 100);
  close(b.charge, 4);
  assert(!g.ingredients({ cell: 1 }), 'Crafting took a cell from a socket');
  assert(g.chargeSocket(p, 1, o.n, false));
  assert.equal(g.ingredients({ cell: 1 })[0], o);
});

test('Heaters take priority, both slots share the surplus and completion releases spare power', () => {
  const { g, p, bank, wall, here } = workshop();
  install(g, p, 'charger');
  const a = pack(g, 'cell', 0);
  const b = pack(g, 'cell', 99.9);
  assert(g.chargeSocket(p, 1, a.n, true) && g.chargeSocket(p, 2, b.n, true));
  install(g, wall, 'solar');
  const heater = install(g, here - 1, 'heater');
  const reserve = install(g, bank, 'battery');
  g.climate = () => clear;
  const rates = g.chargerRates(p);
  close(rates[2], 6);
  close(rates[1] + rates[2], 100 / 6);
  g.tickGrid(60, clear);
  assert(heater.active && b.cellCharge === 100);
  close(a.cellCharge, 100 / 6 - 0.1);
  close(reserve.charge, 0);
  reserve.charge = 1;
  g.tickGrid(60, still);
  assert(heater.active);
  close(reserve.charge, 0);
  close(a.cellCharge, 100 / 6 - 0.1);
  heater.on = false;
  g.tickGrid(60, clear);
  close(a.cellCharge, 200 / 6 - 0.1);
  close(reserve.charge, 1);
});

test('A charger built with conductive wire charges both slots faster for the same six units each', () => {
  const { g, p, bank } = workshop();
  for (const [i, count] of Object.entries(Stock.structures.charger[2])) {
    for (let j = 0; j < count; j++) {
      const part = pack(g, i);
      if (i === 'wire') part.traits = ['conductive'];
    }
  }
  assert(g.build('charger', p) && g.get(p).bonuses.chargeSpeed === 20);
  const a = pack(g, 'cell', 0);
  const b = pack(g, 'cell', 0);
  assert(g.chargeSocket(p, 1, a.n, true) && g.chargeSocket(p, 2, b.n, true));
  const left = install(g, bank, 'battery');
  const right = install(g, bank + 1, 'battery');
  left.charge = 1;
  right.charge = 11;
  g.tickGrid(60, still);
  close(a.cellCharge, 20);
  close(b.cellCharge, 20);
  close(left.charge, 0);
  close(right.charge, 9.6);
  g.tickGrid(240, still);
  assert.equal(a.cellCharge, 100);
  assert.equal(b.cellCharge, 100);
  close(right.charge, 0);
});

test('Protected storage, a full bag, hauling and reloading preserve both serial and partial charge', () => {
  const { g, p, here, bank } = workshop();
  const dock = install(g, p, 'charger');
  const chest = install(g, here - Coast.W, 'chest');
  const bag = item(g, 'drybag');
  const o = item(g, 'cell');
  o.cellCharge = 31;
  o.bagId = bag.n;
  bag.protected = true;
  chest.items.push(bag, o);
  assert(!g.chargeSocket(p, 1, o.n, true));
  delete bag.protected;
  assert(g.chargeSocket(p, 1, o.n, true));
  assert(chest.items.length === 1 && dock.items[0] === o && !o.bagId);
  const fill = item(g, 'fish');
  const { capacity, used } = g.bagLoad(g.equipped('bag'));
  fill.catchMl = capacity - used;
  assert(g.give(fill));
  assert(!g.chargeSocket(p, 1, o.n, false));
  assert(!g.dismantle(p) && !g.take(p, o.n) && !g.stash(p, fill));
  assert(g.drop(fill) && g.haulFixture(p));
  const b = install(g, bank, 'battery');
  b.charge = 2;
  g.tickGrid(60, still);
  assert.equal(b.charge, 2);
  const loaded = new Journey(3, structuredClone(g.snapshot()));
  const held = loaded.s.haul.object.items[0];
  assert(held.socket === 1 && held.n === o.n && held.cellCharge === 31);
  const next = here - 1;
  assert(loaded.setDown(next));
  assert(loaded.get(next).items[0] === held && held.cellCharge > 31);
  assert(loaded.chargeSocket(next, 1, o.n, false) && loaded.item(o.n) === held);
});

test('A shared charger rejects stale requests and charges once each world minute', () => {
  const world = new World({ seed: 3 });
  world.join('Mae');
  world.join('Sam');
  const { g: a, p, here, bank } = workshop(world.active.get('Mae'));
  const b = world.active.get('Sam');
  b.s.p = here;
  b.reveal();
  const dock = install(a, p, 'charger');
  install(a, bank, 'battery').charge = 1;
  const first = pack(a, 'cell', 0);
  const other = pack(b, 'cell', 40);
  const insert = { op: 'chargeSocket', p, socket: 1, n: first.n, insert: true };
  const eject = { ...insert, insert: false };
  for (const invalid of [{ socket: 0 }, { socket: 3 }, { insert: 1 }, { n: other.n }])
    assert(!execute(a, { ...insert, ...invalid }));
  assert(execute(a, insert));
  assert(!execute(b, { ...insert, n: other.n }));
  assert(!execute(b, { op: 'transfer', n: first.n, from: p, to: -1, dest: b.equipped('bag').n }));
  world.tick();
  close(first.cellCharge, 100 / 360);
  assert(execute(b, eject));
  assert(execute(b, { ...insert, n: other.n }));
  assert(!execute(a, eject) && !execute(a, insert));
  assert(dock.items[0] === other && b.item(first.n) === first && !a.item(first.n));
  const saved = new World({ saved: world.dump() });
  saved.join('Sam');
  const restored = saved.active.get('Sam');
  close(restored.item(first.n).cellCharge, 100 / 360);
  assert.equal(restored.get(p).items[0].n, other.n);
});

test('Portable devices retain charge, serial and weight through fitting, ejection and save reload', () => {
  const { g } = workshop();
  for (const i of ['radio', 'lamp', 'handlamp', 'wireless', 'phone', 'laptop', 'buoyreader']) {
    const gear = pack(g, i);
    const before = g.grams(g.s.bag);
    assert.equal(g.cellId(gear), -1);
    assert(g.deviceCell(-1, gear.n, -1, 0));
    assert.equal(g.deviceCharge(gear), 0);
    assert(!g.deviceCell(-1, gear.n, -1, 0));
    const old = g.s.bag.at(-1);
    assert.equal(old.i, 'cell');
    assert.equal(g.grams(g.s.bag), before);
    assert.equal(Stock.dryMass(gear), Stock.defs[i].m - Stock.defs.cell.m);
    old.cellCharge = 43.25;
    old.protected = true;
    assert(!g.deviceCell(-1, gear.n, 0, old.n));
    delete old.protected;
    assert(g.deviceCell(-1, gear.n, 0, old.n));
    assert.equal(gear.fittedCell, old);
    assert(!g.item(old.n));
    close(g.deviceCharge(gear), 43.25);
    assert.equal(g.grams(g.s.bag), before);
  }
  const loaded = new Journey(g.s.seed, JSON.parse(JSON.stringify(g.snapshot())));
  const lantern = loaded.tool('handlamp'), n = loaded.cellId(lantern);
  assert(loaded.deviceCell(-1, lantern.n, n, 0));
  close(loaded.item(n).cellCharge, 43.25);
});

test('Crafted torches give back the exact ingredient. An empty torch cannot light or yield a second cell', () => {
  const { g, p } = workshop();
  install(g, p, 'bench');
  const recipe = Stock.plans.findIndex((r) => r.i === 'lamp');
  pack(g, 'glass');
  pack(g, 'wire');
  const part = pack(g, 'cell');
  part.q = 103;
  assert(g.craft(recipe));
  const torch = g.item(g.s.lastCraft.ids[0]);
  assert.equal(torch.fittedCell, part);
  assert(g.equip(torch) && g.stat('light') > 0);
  torch.battery = 31.5;
  assert(g.deviceCell(-1, torch.n, part.n, 0));
  assert.equal(g.item(part.n), part);
  assert.equal(part.q, 103);
  assert.equal(part.cellCharge, 31.5);
  assert.equal(g.stat('light'), 0);
  const count = () => g.s.bag.filter((o) => o.i === 'cell').length;
  const before = count();
  assert(g.recycle(torch));
  assert.equal(count(), before);
});

test('A full bag can still exchange a loose spare. Empty devices cannot draw power', () => {
  const { g, bank } = workshop();
  const supply = install(g, bank, 'battery');
  supply.charge = 30;
  const radio = pack(g, 'radio'), spare = pack(g, 'cell', 68);
  const bag = g.equipped('bag');
  bag.bonuses = { litres: g.bagLoad(bag).used / 1000 - Stock.defs[bag.i].stats.litres };
  radio.battery = 13;
  const stored = install(g, g.s.p + 1, 'chest');
  const full = item(g, 'cell');
  stored.items.push(full);
  assert.equal(g.cellSupply(), full);
  assert.equal(g.cellSupply(null, radio), spare);
  full.protected = true;
  const serial = g.s.serial;
  assert(!g.deviceCell(-1, radio.n, -1, 0));
  assert.equal(g.s.serial, serial);
  assert(g.item(spare.n) && radio.battery === 13);
  assert(g.deviceCell(-1, radio.n, -1, spare.n));
  assert.equal(radio.battery, 68);
  const old = g.s.bag.at(-1);
  assert.equal(old.cellCharge, 13);
  delete bag.bonuses;
  assert(g.deviceCell(-1, radio.n, spare.n, 0));
  old.protected = spare.protected = true;
  assert(!g.recharge());
  assert.equal(supply.charge, 30);
  assert.equal(radio.battery, 0);
});

test('Shared fixtures bind both serials and reject remote, repeated and invalid cell actions', () => {
  const world = new World({ seed: 3 });
  world.join('Mae');
  world.join('Sam');
  const { g, p, here } = workshop(world.active.get('Mae'));
  const b = world.active.get('Sam');
  const f = install(g, p, 'chest');
  f.up = true;
  const spare = pack(g, 'cell', 75);
  const swap = { op: 'deviceCell', p, n: 0, expected: -1, replacement: spare.n };
  const take = { ...swap, replacement: 0 };
  assert(!execute(b, take));
  b.s.p = here;
  b.reveal();
  assert(!execute(b, swap) && !execute(g, { ...swap, n: '0' }));
  assert(execute(g, swap));
  assert(!execute(b, take));
  assert.equal(g.storageRate(f), 0.2);
  assert(execute(b, { ...take, expected: spare.n }));
  assert.equal(g.storageRate(f), 1);
  assert.equal(b.item(spare.n).cellCharge, 75);
  const relay = install(g, p, 'relay');
  relay.powerUntil = g.s.t + 144 * 22;
  assert(execute(g, take));
  assert.equal(g.s.bag.at(-1).cellCharge, 22);
  assert(!g.radioOn(p));
  assert(!execute(g, take));
});
