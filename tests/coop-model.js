// Run with node tests/coop-model.js during a simulation check phase.
'use strict';
const assert = require('node:assert/strict');
const { World } = require('../server/world');
const coast = require('../server/tides');
const { Journey, Coast } = require('../server/model');

const world = new World({ seed: 3 });
const events = [];
world.onEvent = (...args) => events.push(args);
world.join('A');
world.join('B');
const a = world.run('A', (g) => g);
const b = world.run('B', (g) => g);
const start = a.world.start;
const initial = world.time;
assert.equal(a.world, b.world);
assert.equal(a.s.p, start);
assert.notEqual(b.s.p, start);
assert.equal(a.s.beasts, b.s.beasts);
assert.notEqual(a.seen, b.seen);
assert(!a.placementClear(b.s.p));
assert.equal(new Set([...a.s.bag, ...b.s.bag].map((o) => o.n)).size, a.s.bag.length + b.s.bag.length);
a.s.slotNames = { '-3': 'Supplies' };
a.s.meal = 'combat';
assert(!b.s.slotNames);
assert(!b.s.meal && !('skills' in b.s));
const before = world.view('A');
const client = new Journey(before.seed, before);
const oldWater = a.s.water;
client.s.water = 0;
assert.equal(a.s.water, oldWater, 'The browser received a live reference');
const patch = () => {
  const state = world.view('A', false);
  assert(!Object.hasOwn(state, 'seen'));
  const removed = Object.keys(client.s).filter((k) => k !== 'seen' && !Object.hasOwn(state, k));
  client.applySnapshot(state, removed);
};
console.log('PASS · Shared coast with independent survivors and detached browser snapshots');

// Notebooks and device settings are personal. A physical tide post can
// be retrieved by the other player, exactly once.
assert(coast(a, { task: 'coastWrite', text: 'The gulls returned' }));
assert(coast(a, { task: 'writeHere', text: 'Home quay' }));
assert(!coast(b, { task: 'forget', n: 0, time: initial, text: 'Home quay' }));
assert.equal(b.s.coast.notes.length, 0);
assert.equal(b.s.archive.notes.length, 0);
assert.equal(a.s.archive.grid, b.s.archive.grid);
assert.equal(a.s.restorations.sites, b.s.restorations.sites);
a.s.restorations.air.frequency = 6150;
assert.notEqual(b.s.restorations.air.frequency, 6150);
b.s.coast.posts[start] = { gear: a.create('tidepost', 'Fixture') };
assert(coast(b, { task: 'coastTake', n: start }));
assert(!coast(a, { task: 'coastTake', n: start }));
assert(!a.s.coast.posts[start]);
assert.equal(world.time, initial);
console.log('PASS · Shared tide gear, personal notebooks and receiver settings');

// Only the authenticated survivor's chart is editable, even at an uncharted
// coordinate. Crafting serials, active pins and the shared clock are separate.
{
  const execute = require('../server/commands');
  const p = a.seen.indexOf(0);
  const mark = { op: 'chart', task: 'mark', p, label: 'Salvage', icon: 2, color: 3 };
  const draw = { op: 'chart', task: 'draw', color: 2, points: [0, 0, 8.5, 7] };
  const serial = a.s.serial;
  assert(execute(a, mark));
  assert(execute(a, draw));
  patch();
  assert.equal(client.s.chartInk.marks[0].label, mark.label);
  assert.equal(client.s.chartInk.strokes[0].points[2], 8.5);
  assert(!a.visible(p) && !client.visible(p));
  assert.equal(a.s.serial, serial);
  assert.equal(a.s.pin, null);
  assert.equal(world.time, initial);
  assert(!execute(b, { op: 'chart', task: 'remove', p }));
  assert(!execute(b, { op: 'chart', task: 'erase', id: 1 }));
  assert.equal(b.s.chartInk.marks.length + b.s.chartInk.strokes.length, 0);
  const original = JSON.stringify(a.s.chartInk);
  for (const fields of [
    { p: -1 },
    { p: a.world.ground.length },
    { p: 1.5 },
    { color: 5 },
    { icon: -1 },
    { icon: 6 },
    { label: null },
    { label: 'a\nb' },
    { label: 'a\u202eb' },
    { label: 'x'.repeat(45) },
    { task: 'other' },
  ])
    assert(!execute(a, { ...mark, ...fields }));
  for (const points of [
    [],
    [1],
    [1, 2, 3],
    [0, NaN],
    [1, Infinity],
    [2, '0'],
    [2, -1],
    [Coast.W + 1, 0],
    [1, a.world.height + 1],
    new Array(514).fill(0),
  ]) {
    assert(!execute(a, { ...draw, points }));
  }
  assert.equal(JSON.stringify(a.s.chartInk), original);
}
console.log('PASS · Private chart edits and invalid mark or stroke requests');

// Passing an object through a real container cannot duplicate it.
const box = start + 1;
a.change(box, { k: 'chest', action: 'store', items: [], wet: 0 });
const bandage = a.tool('bandage');
assert(bandage);
events.length = 0;
assert(world.run('A', (g) => g.stash(box, bandage)));
assert(events.some(([id, kind]) => id === 'A' && kind === 'pack'));
assert.equal(b.get(box).items[0], bandage);
patch();
assert.equal(client.get(box), client.s.changes[box]);
assert.equal(client.storedAt.get(client.get(box)), box);
assert(world.run('B', (g) => g.take(box, bandage.n)));
assert(!world.run('A', (g) => g.take(box, bandage.n)));
assert.equal(b.item(bandage.n), bandage);
assert(!a.item(bandage.n));
assert(world.run('B', (g) => g.drop(bandage)));
const drop = Number(Object.keys(a.s.changes).find((p) => a.get(p)?.items?.includes(bandage)));
assert(Number.isInteger(drop));
assert(world.run('A', (g) => g.take(drop, bandage.n)));
assert.equal(a.item(bandage.n), bandage);
assert(!b.item(bandage.n));
assert(world.run('A', (g) => g.stash(box, bandage)));
assert(world.run('A', (g) => g.haulFixture(box)));
patch();
assert(!client.get(box));
assert.equal(client.s.haul.object.items[0].n, bandage.n);
assert(!b.s.haul);
assert.equal(world.time, initial);
console.log('PASS · Container transfers, ground loot, hauling and client fixture indices');

// A minute shared by two players advances the same garden exactly once.
const garden = start + 4;
const plot = { k: 'garden', built: true, items: [], crop: 'kale', growerTier: 2 };
a.change(garden, plot);
a.service(garden, plot);
const expected = new Journey(a.s.seed, world.view('A'));
expected.tickBase(1, expected.climate());
a.s.energy = b.s.energy = 60;
world.run('B', (g) => g.advance(120, 'work'));
assert.equal(a.s.t, initial);
assert.equal(b.s.t, initial);
world.tick(
  new Map([
    ['A', 'sit'],
    ['B', 'walk'],
  ])
);
assert.equal(world.time, initial + 1);
assert.equal(a.s.t, world.time);
assert.equal(b.s.t, world.time);
assert(a.s.energy > 60 && b.s.energy < 60);
assert(plot.growth > 0);
assert.equal(plot.growth, expected.get(garden).growth);
assert.equal(a.weather, b.weather);
const lastWater = b.s.water;
// A claim is shared but does not give the crew a plan of an unvisited building.
const remote = Object.values(a.world.lots).find(
  (lot) => !lot.owner && !b.s.entered[lot.key] && Coast.range(start, lot.tiles[0]) > 40
);
assert(remote);
a.s.bases[remote.key] = { since: world.time, p: remote.tiles[0], roof: true };
patch();
assert.equal(client.world.lots[remote.key].holes, 0);
world.leave('B');
world.tick();
world.join('B');
assert.equal(world.view('B').water, lastWater, 'Absent player kept losing water');
const resumed = world.view('B');
assert.equal(resumed.t, world.time);
assert(resumed.bases[remote.key]?.roof);
assert(!resumed.entered[remote.key]);
console.log('PASS · Commands, shared time, garden, independent needs and disconnect');

// Save through the exact JSON boundary with a laden chest in transit.
const saved = JSON.parse(JSON.stringify(world.dump()));
assert.equal(saved.shared.changes[box], null);
assert(!Object.hasOwn(saved.players.A, 'changes'));
assert(!Object.hasOwn(saved.shared, 'bag'));
assert(!Object.hasOwn(saved.shared, 'chartInk'));
delete saved.players.B.chartInk; // Existing crew saves have no chart layer.
const next = new World({ saved });
next.join('B');
next.join('A');
const a2 = next.run('A', (g) => g);
const b2 = next.run('B', (g) => g);
assert.equal(a2.s.haul.object.items[0].n, bandage.n);
assert.equal(a2.s.slotNames[-3], 'Supplies');
assert.equal(a2.s.archive.notes[0].copy, 'Home quay');
assert.equal(a2.s.chartInk.marks[0].label, 'Salvage');
assert.equal(a2.s.chartInk.strokes[0].id, 1);
assert.equal(b2.s.chartInk.marks.length + b2.s.chartInk.strokes.length, 0);
assert.equal(a2.s.coast.notes[0].copy, 'The gulls returned');
assert.equal(a2.s.restorations.air.frequency, 6150);
assert.equal(b2.s.coast.notes.length, 0);
assert(!b2.s.haul);
assert(b2.create('cloth', 'New supply').n > saved.shared.serial);
assert.equal(a2.s.serial, b2.s.serial);
assert.equal(a2.get(garden), b2.get(garden));
assert.equal(next.time, world.time);
console.log('PASS · Persistent world, independent character saves, shared item serials');

// Two simultaneous encounters must each resolve one combat turn.
const clearings = [Coast.id(650, 274), Coast.id(620, 24)];
a2.s.beasts = clearings.map((p) => {
  for (const q of [p, p + 1]) {
    a2.world.ground[q] = 'g';
    a2.change(q, null);
    delete a2.world.buildings[q];
    delete a2.world.roofs[q];
  }
  return { p, home: p, type: 'dog', hp: 30, max: 30, anger: 0, scared: 0 };
});
a2.s.p = clearings[0] + 1;
b2.s.p = clearings[1] + 1;
a2.reveal();
assert(!b2.visible(a2.s.p), 'Survey leaked across survivors');
events.length = 0;
next.onEvent = (...args) => events.push(args);
next.tick();
for (const id of ['A', 'B']) {
  assert.equal(events.filter(([target, kind]) => target === id && kind === 'hurt').length, 1);
}
const time = next.time;
const other = next.view('B');
next.run('A', (g) => {
  g.s.hp = 0;
});
assert.equal(next.time, time);
assert.equal(a2.s.falls, 1);
assert.equal(b2.s.falls, 0);
assert.equal(b2.s.p, other.p);
assert.equal(b2.s.hp, other.hp);
assert.equal(b2.s.t, time);
assert(!a2.s.haul);
assert(!a2.s.bag.some((o) => o.n === bandage.n));
assert(a2.get(clearings[0] + 1)?.k === 'bag');
console.log('PASS · Independent exploration, simultaneous animal attacks and local collapse');

// Two survivors have the same bag open while one has no carrying capacity.
// Actions always resolve the exact source, even if its contents change.
{
  const packing = require('../server/packing');
  const p = clearings[1];
  a2.s.p = p;
  a2.s.beasts = [];
  a2.reveal();
  b2.reveal();
  const make = (i) => a2.create(i, 'Storage fixture', 100, 100, 0, false);
  const [pack, inner, drink, aid, mug, book] = ['pack', 'drybag', 'water', 'bandage', 'mug', 'manual'].map(
    make
  );
  const items = [pack, inner, drink, aid, mug, book];
  inner.bagId = pack.n;
  for (const o of [drink, aid, mug, book]) o.bagId = inner.n;
  const f = { k: 'chest', action: 'store', items, wet: 0 };
  a2.change(p, f);
  const use = (g, o, tile = p) => packing(g, { op: 'use', n: o.n, p: tile });
  a2.s.water = b2.s.water = 10;
  for (let j = 0; j < 50; j++) a2.s.bag.push(make('wood'));
  assert(!a2.fits(drink, items));
  const load = a2.load().kg;
  assert(!use(a2, drink, -1));
  assert(!use(a2, drink, p + 10));
  assert(!a2.use({ ...drink }, p));
  f.lock = true;
  assert(!use(a2, drink));
  delete f.lock;
  f.pool = 'food';
  assert(!use(a2, drink));
  f.opened = a2.s.t;
  f.cargo = {};
  assert(!use(a2, drink));
  delete f.cargo;
  inner.bagId = drink.n;
  assert(!use(a2, drink));
  inner.bagId = pack.n;
  a2.seen[p] = 0;
  assert(!use(a2, drink));
  a2.seen[p] = 1;
  assert.equal(a2.s.water, 10);
  assert(use(a2, drink));
  assert.equal(a2.s.water, 58);
  assert.equal(a2.load().kg, load);
  assert(!use(b2, drink));
  assert.equal(b2.s.water, 10);
  b2.s.hp = 40;
  b2.s.bleed = 8;
  assert(use(b2, aid));
  assert.equal(b2.s.hp, 52);
  assert.equal(b2.s.bleed, 0);
  assert(!use(a2, aid));
  Object.assign(mug, { waterMl: 350, liquid: 'rain' });
  assert(!use(b2, mug));
  mug.liquid = 'water';
  assert(use(b2, mug));
  assert(!mug.waterMl && items.includes(mug));
  assert.equal(b2.s.water, 44);
  const command = { op: 'study', n: book.n, p };
  assert(packing(b2, command));
  assert(b2.s.benchNotes && !a2.s.benchNotes);
  assert(!packing(a2, command));
  assert.deepEqual(items, [pack, inner, mug, book]);
  const apple = make('apple');
  a2.change(p, { k: 'pile', wet: 0, items: [apple], under: f });
  assert(use(a2, apple));
  assert.equal(a2.get(p), f);
  assert(!use(a2, apple));
}
console.log('PASS · Direct use in shared nested storage, load limits, stale requests and pile cleanup');

// A peer can plot an exposed flat just before the host sees it flood.
{
  const execute = require('../server/commands');
  const g = new Journey(3);
  const s = g.s;
  s.beasts = [];
  const p = s.p + 1;
  g.change(p, null);
  g.world.ground[p] = 'u';
  g.world.coastal.top[p] = 200;
  assert(g.visible(p) && g.autoPass(p));
  const step = { op: 'step', p, automatic: true, impact: s.impact || 0 };
  const status = () => [s.p, s.t, s.steps, s.hp, s.sick, s.energy, s.damp];
  const before = status();
  g.world.coastal.top[p] = -200;
  assert.equal(g.groundAt(p), 'm');
  for (const k of ['u', 'j', 't']) {
    g.world.ground[p] = k;
    assert(!execute(g, step));
    assert.deepEqual(status(), before);
  }
  const pad = { ...step, automatic: false };
  assert(!execute(g, { ...pad, impact: pad.impact + 1 }));
  assert.deepEqual(status(), before);
  assert(execute(g, pad) && s.p === p);
  assert(execute(g, { ...step, impact: s.impact || 0, p: before[0] }));
  assert.equal(s.p, before[0]);
}
console.log('PASS · Host rechecks automatic routes and accepts deliberate touch steps');
