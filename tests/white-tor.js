// Run with node --test tests/white-tor.js during a simulation check phase.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { Journey, Coast, Landmarks } = require('../server/model');
const { World } = require('../server/world');
const execute = require('../server/commands');

const mission = (g) => g.taskRows().find((r) => r.key === 'whiteTor');
const relay = (g) => g.links().find((n) => n.relay && n.service === 'rescue');
const delivered = (g, i) => g.s.places.rescue.supplies?.[i] || 0;
const offers = (g) => Landmarks.view(g, g.world.services.rescue.p).actions;
const supply = (g, i) => offers(g).find((a) => a.key === 'supply-' + i);
function give(g, i) {
  const item = g.create(i, 'White Tor fixture', 100, 100, 0, false);
  assert(g.give(item), 'No room for ' + i);
  return item;
}
function approach(g, p, lot = null) {
  const q = Coast.neighbours(p).find((q) =>
    (lot == null || g.lotAt(q)?.key === lot) && g.pass(q, false) && !g.otherSurvivorAt?.(q)
  );
  assert(Number.isInteger(q), 'No standing room at ' + p);
  g.s.p = q;
  g.reveal();
}
function market(g) {
  approach(g, g.world.marks[2]);
  assert(execute(g, { op: 'meetSeller', n: 0 }));
}
function rescue(g) {
  const { p, key } = g.world.services.rescue;
  approach(g, p, key);
  assert(execute(g, { op: 'service', key: 'meet', p }));
}
function request(g, i) {
  const a = supply(g, i);
  assert(a && !a.block, i + ' · ' + a?.block);
  return { op: 'service', p: g.world.services.rescue.p, key: a.key, version: a.version, parts: a.parts };
}
function handOver(g, command, count) {
  const time = g.s.t;
  assert.equal(command.parts.length, count);
  assert(execute(g, command), command.key);
  assert.equal(g.s.t, time);
  for (const n of command.parts) assert(!g.item(n));
}

test('A live radio call after the market gives a bearing without meeting Kit or surveying the runway', () => {
  const g = new Journey(3);
  g.s.beasts = [];
  const { p, anchor } = g.world.services.rescue;
  approach(g, g.world.marks[2]);
  const radio = give(g, 'radio');
  assert(g.listen(false));
  assert.equal(g.taskRows().length, 0);
  radio.battery = 0;
  market(g);
  // A harbour report was already received this watch. Only power and
  // signal should gate the newly available rescue call.
  assert(!g.listen(false) && !mission(g));
  radio.battery = 100;
  const seen = g.snapshot().seen;
  assert(!g.terminal());
  assert(g.listen(false));
  const call = g.s.messages[0];
  assert.equal(call.task, 'whiteTor');
  assert.equal(call.channel, 'bulletin');
  assert(call.unread && !call.out && call.pin === anchor);
  assert.equal(call.copy, Landmarks.ridgeCall(g));
  assert.equal(g.operator(call), -1);
  assert.equal(mission(g).p, anchor);
  assert.equal(mission(g).via, 'Mesh');
  assert(!mission(g).ready);
  assert(!mission(g).complete && g.known(anchor));
  assert(!g.visible(p) && !Landmarks.entry(g, 'rescue') && !relay(g));
  assert.equal(g.snapshot().seen, seen);
  const day = g.s.tasks.entries.whiteTor.day;
  const received = g.s.messages.length;
  assert(!g.listen(false));
  assert.equal(g.s.messages.length, received);
  g.s.t += 1440;
  g.listen(false);
  assert.equal(g.taskRows().filter((r) => r.key === 'whiteTor').length, 1);
  assert.equal(g.s.tasks.entries.whiteTor.day, day);
  assert.equal(g.s.messages.filter((m) => m.task === 'whiteTor').length, 1);
  g.s.messages = [];
  const restored = new Journey(g.s.seed, structuredClone(g.snapshot()));
  assert.equal(mission(restored).p, anchor);
  assert(restored.known(anchor));
});

test('The rescue counter requires the call and rechecks the exact carried items before each partial handover', () => {
  const g = new Journey(47);
  g.s.beasts = [];
  market(g);
  rescue(g);
  assert(!mission(g) && !supply(g, 'tins'));
  market(g);
  const set = give(g, 'radio');
  assert(g.listen(false) && mission(g));
  // Reception grants a lead. The set is not needed to complete a delivery.
  set.battery = 0;
  rescue(g);
  const first = request(g, 'tins');
  const tin = g.item(first.parts[0]);
  tin.protected = true;
  assert(!execute(g, first));
  assert(g.item(tin.n) && !delivered(g, 'tins'));
  tin.protected = false;
  tin.d = 0;
  assert(!execute(g, first));
  assert(!mission(g).cargo.find((row) => row.i === 'tins').carried);
  tin.d = 97;
  const other = give(g, 'tins');
  other.protected = true;
  handOver(g, request(g, 'tins'), 1);
  assert.equal(delivered(g, 'tins'), 1);
  assert(!g.item(tin.n) && g.item(other.n));
  assert(!mission(g).complete && !relay(g));
  const restored = new Journey(g.s.seed, structuredClone(g.snapshot()));
  assert.equal(delivered(restored, 'tins'), 1);
  restored.item(other.n).protected = false;
  assert(!execute(restored, first));
  assert(restored.item(other.n));
  give(restored, 'tins');
  handOver(restored, request(restored, 'tins'), 1);
  assert.equal(delivered(restored, 'tins'), 2);
  assert.equal(restored.s.bag.filter((o) => o.i === 'tins').length, 1);
});

test('Crews share deliveries, reject stale offers and keep the public repeater after rejoining', () => {
  const world = new World({ seed: 3 });
  world.coast.s.beasts = [];
  world.join('A');
  world.join('B');
  const a = world.active.get('A'), b = world.active.get('B');
  for (const g of [a, b]) {
    market(g);
    give(g, 'radio');
    assert(g.listen(false) && mission(g));
  }
  rescue(a);
  const stale = request(a, 'tins');
  market(a);
  rescue(b);
  handOver(b, request(b, 'tins'), 1);
  assert.equal(delivered(a, 'tins'), 1);
  market(b);
  rescue(a);
  assert(!execute(a, stale));
  assert(a.item(stale.parts[0]));
  handOver(a, request(a, 'tins'), 1);
  give(a, 'bandage');
  handOver(a, request(a, 'bandage'), 2);
  assert(!relay(a) && !mission(b).complete);
  give(a, 'coil');
  assert(mission(a).ready);
  const final = request(a, 'coil');
  handOver(a, final, 1);
  const flares = (g) => g.s.bag.filter((o) => o.special === 'flare').length;
  assert.equal(flares(a), 2);
  assert.equal(flares(b), 0);
  assert(!execute(a, final));
  assert.equal(flares(a), 2);
  assert.equal(delivered(b, 'coil'), 1);
  assert(mission(a).complete && mission(b).complete);
  assert(relay(a)?.hop && relay(b));
  const restored = new World({ saved: world.dump() });
  restored.join('B');
  const courier = restored.active.get('B');
  assert(mission(courier).complete && relay(courier));
  rescue(courier);
  assert(!offers(courier).some((a) => a.key.startsWith('supply-') && !a.block));
  assert(!courier.links().some((n) => n.hop && !n.relay));
  courier.s.t += 360;
  assert(courier.listen(false));
  assert.equal(courier.s.messages[0].copy, Landmarks.ridgeReport(courier));
  assert(mission(courier).complete);
});
