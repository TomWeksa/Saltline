// Run with node --test tests/housewarming.js during a simulation check phase.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { Coast, Journey, Meals } = require('../server/model');
const { World } = require('../server/world');
const execute = require('../server/commands');

const pans = (g) => g.s.bag.filter((o) => o.i === 'pan');
const load = (g) => new Journey(g.s.seed, structuredClone(g.snapshot()));
const piece = (g, i) => g.create(i, 'Housewarming fixture', 100, 100, 0, false);
const roof = (g) => execute(g, { op: 'work', task: 'base', key: 'roof' });
const giftOnGround = (g) => Object.values(g.s.changes).some(
  (f) => f?.k === 'pile' && f.items.some((o) => o.i === 'pan')
);

function market(g, n = 0) {
  g.s.p = g.world.marks[4 * n + 2] + Coast.W;
  g.reveal();
  assert(execute(g, { op: 'meetSeller', n }));
}

function claim(g, lot = g.world.lots[9]) {
  g.s.p = lot.tiles.find((p) => g.pass(p, false) && !lot.gates.includes(p));
  assert(Number.isInteger(g.s.p));
  g.reveal();
  assert(g.fitBase('claim'));
}

function materials(g) {
  const items = [];
  for (const [i, count] of Object.entries(g.basePlans().roof.req))
    for (let j = 0; j < count; j++) items.push(piece(g, i));
  return items;
}

function seal(g) {
  for (const o of materials(g)) assert(g.give(o));
  assert(roof(g) && g.baseAt().roof);
}

function checkPan(g) {
  assert.equal(pans(g).length, 1);
  const [pan] = pans(g);
  assert(pan.d > 0 && g.containers().some((bag) => bag.n === pan.bagId));
  assert.equal(Meals.vessel(g), pan);
  return pan;
}

test('The first successful roof task grants one usable pan, even after retry, reload and further repairs', () => {
  const g = new Journey(3);
  g.s.beasts = [];
  assert(g.give(piece(g, 'frame')));
  market(g);
  claim(g);
  assert(!roof(g));
  assert.equal(pans(g).length, 0);
  seal(g);
  const pan = checkPan(g);
  assert(!roof(g));
  market(g, 1);
  assert.equal(checkPan(g).n, pan.n);
  const saved = load(g);
  assert.equal(checkPan(saved).n, pan.n);
  // Disposing of the original pan must not reset the entitlement.
  saved.remove(saved.item(pan.n));
  const other = Object.values(saved.world.lots).find((lot) =>
    !lot.owner && !saved.s.bases[lot.key] && lot.tiles.some((q) => saved.pass(q, false) && !lot.gates.includes(q))
  );
  assert(other);
  claim(saved, other);
  seal(saved);
  market(saved);
  assert.equal(pans(saved).length, 0);
});

test('A pre-market roof from an older save earns the pan on the first conversation', () => {
  const g = new Journey(3);
  g.s.beasts = [];
  assert(g.give(piece(g, 'frame')));
  claim(g);
  seal(g);
  assert(!g.s.tasks && !pans(g).length);
  const saved = load(g);
  market(saved);
  const pan = checkPan(saved);
  market(saved, 1);
  assert.equal(checkPan(saved).n, pan.n);
});

test('A full pack leaves the gift with the seller until a later visit, without spilling a pan', () => {
  const g = new Journey(3);
  g.s.beasts = [];
  g.s.kit = {};
  g.s.bag = [];
  assert(g.give(piece(g, 'sling')));
  market(g);
  claim(g);
  // Spend the roof supplies from storage so the satchel stays full.
  const chest = g.lotAt().tiles.find((p) => p !== g.s.p && !g.get(p) && g.pass(p, false));
  assert(Number.isInteger(chest));
  g.change(chest, { k: 'chest', action: 'store', built: true, items: materials(g) });
  const probe = piece(g, 'pan');
  while (g.roomFor(probe, [probe])) assert(g.give(piece(g, 'cloth')));
  assert(roof(g));
  assert(!pans(g).length && !giftOnGround(g));
  market(g);
  assert(!pans(g).length && !giftOnGround(g));
  const saved = load(g);
  for (const o of saved.s.bag.filter((o) => o.i === 'cloth')) saved.remove(o);
  market(saved);
  const pan = checkPan(saved);
  market(saved);
  assert.equal(checkPan(saved).n, pan.n);
});

test('Each survivor gets a personal housewarming gift for a shared roof across rejoin', () => {
  const world = new World({ seed: 3 });
  world.coast.s.beasts = [];
  world.join('A');
  world.join('B');
  const a = world.active.get('A'), b = world.active.get('B');
  for (const g of [a, b]) assert(g.give(piece(g, 'frame')));
  market(a);
  claim(a);
  market(b);
  seal(a);
  const first = checkPan(a).n;
  assert.equal(pans(b).length, 0);
  const loaded = new World({ saved: world.dump() });
  loaded.join('A');
  loaded.join('B');
  const builder = loaded.active.get('A'), friend = loaded.active.get('B');
  market(friend);
  const second = checkPan(friend).n;
  assert.notEqual(second, first);
  market(builder, 1);
  market(friend);
  assert.equal(checkPan(friend).n, second);
  assert.equal(checkPan(builder).n, first);
});
