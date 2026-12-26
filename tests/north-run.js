// Run with node tests/north-run.js in the next simulation check phase.
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Journey, Coast } = require('../server/model');
const { World } = require('../server/world');
const execute = require('../server/commands');

function equip(g, i) {
  const item = g.create(i, 'Test kit', 100, 100, 0, false);
  assert(g.give(item), 'Could not pack ' + i);
  return item;
}

function fit(g, p, k) {
  const f = { k, built: true, items: [], action: k };
  g.change(p, f);
  g.service(p, f);
  return f;
}

function wallStation(g) {
  const lot = Object.values(g.world.lots)
    .filter((l) => !l.owner && l.tiles.some((q) => g.wallMount(q) && !g.get(q)))
    .sort((a, b) => Coast.dist(g.s.p, a.tiles[0]) - Coast.dist(g.s.p, b.tiles[0]))[0];
  const p = lot.tiles.find((q) => g.wallMount(q) && !g.get(q));
  g.s.p = lot.gates[0];
  g.reveal();
  fit(g, p, 'relay');
  return p;
}

test('Wall check-in needs a handset, a keyboard and a live route, including after a reload', () => {
  let g = new Journey(3);
  equip(g, 'pack');
  const p = wallStation(g);
  const call = () => g.packet('dispatch', p);
  assert(!call());
  const set = equip(g, 'radio');
  assert(!call());
  equip(g, 'phone');
  const station = g.links().find((n) => n.p === p);
  assert(station.baseRelay && station.hop === 1 && station.parent === g.s.p);
  const field = g.world.start;
  fit(g, field, 'relay');
  assert(!g.packet('dispatch', field), 'A field repeater unlocked the run');
  g.get(p).powerUntil = g.s.t;
  assert(!call());
  assert(!g.s.northRun);
  assert.equal(set.battery, 100);
  // No single battery can pay the reserve cost on its own.
  const banks = g.lotAt(p).tiles
    .filter((q) => g.world.ground[q] !== 'h' && !g.get(q) && q !== g.s.p)
    .slice(0, 2)
    .map((q) => Object.assign(fit(g, q, 'battery'), { charge: 3 }));
  assert.equal(banks.length, 2);
  assert(!g.radioOn(p));
  assert.equal(banks[0].charge, 3, 'Read-only preview drew stored charge');
  g.tickBase(1, g.climate());
  assert(g.radioOn(p) && banks.every((b) => b.charge === 0));
  assert(call());
  assert(set.battery < 100);
  const run = g.s.northRun;
  const answer = g.s.messages[0];
  assert.equal(answer.channel, 'dispatch');
  assert.equal(answer.pin, run.p);
  assert.match(answer.from, /Kit Vale/);
  assert.equal(g.operator(answer), -1);
  assert(!g.visible(run.p) && g.known(run.p), 'The bearing must leave fog intact');
  const paid = set.battery;
  assert(!call());
  assert.equal(set.battery, paid);
  g = new Journey(3, JSON.parse(JSON.stringify(g.snapshot())));
  const box = g.get(run.p);
  assert.equal(box.northRun, 1);
  assert.deepEqual(Array.from(box.items, (o) => o.n), Array.from(run.serials));
  const home = g.s.p;
  g.s.p = run.p;
  g.reveal();
  const pack = g.equipped('bag');
  // Leave one piece until the clock has passed the next departure.
  for (const o of box.items.slice(1)) {
    assert(g.take(run.p, o.n, pack));
  }
  g.s.p = home;
  g.s.t = run.next;
  assert(!call(), 'Uncollected cargo bypassed the limit');
  g.s.p = run.p;
  assert(g.take(run.p, box.items[0].n, pack));
  assert(!g.get(run.p));
  g.s.p = home;
  assert(call());
  assert.equal(g.s.northRun.number, 2);
  assert(Coast.y(g.s.northRun.p) < Coast.y(run.p));
});

test('Crew requests share a single dispatch across simultaneous requests and a restart', () => {
  const w = new World({ seed: 47 });
  w.join('Mae');
  w.join('Sam');
  const a = w.run('Mae', (g) => g);
  const b = w.run('Sam', (g) => g);
  const p = wallStation(a);
  b.s.p = a.s.p;
  for (const g of [a, b]) {
    equip(g, 'radio');
    equip(g, 'phone');
  }
  const request = { op: 'radio', action: 'request', channel: 'dispatch', key: p };
  assert(w.run('Mae', (g) => execute(g, request)));
  const serial = a.s.serial;
  assert(!w.run('Sam', (g) => execute(g, request)));
  assert.equal(b.s.serial, serial);
  assert.equal(b.s.northRun.p, a.s.northRun.p);
  assert.equal(b.radio().battery, 100);
  assert(!b.s.messages.some((m) => m.channel === 'dispatch'));
  const resumed = new World({ saved: JSON.parse(JSON.stringify(w.dump())) });
  resumed.join('Sam');
  resumed.run('Sam', (g) => {
    assert.equal(g.s.northRun.p, a.s.northRun.p);
    assert(!execute(g, request));
    assert.equal(g.get(g.s.northRun.p).items.length, 3);
  });
});
