// Run with node tests/shore.js during a simulation check phase.
'use strict';
const assert = require('node:assert/strict');
const { Coast, CoastLife, Journey, Stock } = require('../server/model');
const { World } = require('../server/world');
const execute = require('../server/commands');

function move(g, p) {
  g.s.p = p;
  g.reveal();
}
function time(g, t) {
  const previous = g.s.t;
  g.s.t = t;
  CoastLife.advance(g, previous);
}
function supply(g, i) {
  const item = g.create(i, 'Shore test', 100, 100, 0, false);
  assert(g.give(item), i + ' must fit');
  return item;
}
function empty(g) {
  g.s.beasts = [];
  g.s.bag = [];
  g.s.kit = {};
  supply(g, 'frame');
}
function walkToSpot(g, pool, extra = false) {
  for (const spot of g.world.coastal.points.values()) {
    if (pool !== spot.pool) continue;
    const p = spot.p;
    if (g.get(p) || g.s.coast.parcels[p]) continue;
    if (extra && Coast.hash(Coast.hash(g.s.seed + spot.key + g.s.coast.round * 3561) ^ 0x1aef77) % 100 >= 35)
      continue;
    const q = Coast.neighbours(p).find((tile) => g.pass(tile, false));
    if (q == null) continue;
    move(g, q);
    if (CoastLife.context(g, p) && CoastLife.label(g, p) === (pool ? 'Search rock pool' : 'Comb wrack'))
      return p;
  }
  assert.fail('No marked ' + (pool ? 'pool' : 'wrack') + ' in reach at low tide');
}
function openWater(g, pair = false) {
  // Choose deep water deliberately. Earlier creels only worked on mud.
  for (const strip of g.world.coastal.pools) {
    for (const q of strip) {
      const p = Coast.neighbours(q).find((tile) => g.world.ground[tile] === 'w' && g.groundAt(tile) === 'w');
      if (p == null || !g.pass(q, false) || g.get(q)) continue;
      if (pair && !Coast.neighbours(p).some((tile) => tile !== q && g.pass(tile, false) && !g.get(tile)))
        continue;
      move(g, q);
      if (CoastLife.sites(g, 'creel').includes(p)) return p;
    }
  }
  assert.fail('No free sea tile beside a passable bank');
}
function searches() {
  const g = new Journey(81);
  empty(g);
  time(g, CoastLife.nextLow(g));
  const pool = walkToSpot(g, true);
  assert(CoastLife.comb(g, pool, false));
  assert(g.get(pool).items.some((o) => o.i === 'bait'));
  g.change(pool, null);
  assert(!CoastLife.focus(g, pool) && !CoastLife.comb(g, pool, false));

  const p = walkToSpot(g, false, true);
  const before = JSON.parse(JSON.stringify(g.snapshot()));
  assert(CoastLife.comb(g, p, false));
  const ordinary = g.get(p).items;
  assert.equal(ordinary.length, 1);
  // Each branch mutates its own world, including consumed patches and piles.
  const saved = new Journey(before.seed, structuredClone(before));
  saved.s.meal = 'beach';
  assert(CoastLife.comb(saved, p, false));
  assert.equal(saved.get(p).items.length, 2);
  assert.equal(saved.get(p).items[0].i, ordinary[0].i);
  assert.equal(saved.get(p).items[1].q, 114);

  // A parcel above the same patch has priority and cannot be opened
  // from across the district or searched twice by a second player.
  const cargo = new Journey(before.seed, before);
  cargo.s.coast.parcels[p] = { src: 0, cycle: cargo.s.coast.round, seed: 77, storm: true };
  assert.equal(CoastLife.label(cargo, p), 'Open storm cargo');
  const beside = cargo.s.p;
  move(cargo, Coast.id(8, 10));
  assert(!CoastLife.comb(cargo, p, true));
  move(cargo, beside);
  assert(!CoastLife.comb(cargo, p, false));
  assert(CoastLife.comb(cargo, p, true));
  assert(!CoastLife.comb(cargo, p, true));
  assert.equal(cargo.get(p).items.length, 2);
  console.log('PASS · Illustrated wrack, rock pools, local cargo and seeded meal bonus');
}
function casting() {
  const g = new Journey(3);
  empty(g);
  openWater(g);
  const before = g.s.t;
  assert(!execute(g, { op: 'cast' }));
  assert.equal(g.s.t, before);
  const rod = supply(g, 'rod');
  assert(CoastLife.ready(g));
  execute(g, { op: 'cast' });
  assert(rod.d < 100 && g.s.t > before);
  if (g.s.line) {
    assert(!CoastLife.ready(g));
    execute(g, { op: 'reel', key: 'cut' });
  }
  assert(!g.s.line);

  // Convert pre-update tackle in place without losing a labelled part.
  const retired = ['lure', 'leger', 'floatrig'];
  const parts = retired.map(() => supply(g, 'hook').n);
  const old = JSON.parse(JSON.stringify(g.snapshot()));
  old.coast.rig = parts[1];
  old.line = { target: 'eel', dist: 28, strain: 38, force: 8, rig: 'leger' };
  for (const [j, i] of retired.entries()) {
    const item = old.bag.find((o) => o.n === parts[j]);
    Object.assign(item, { i, personal: 'Pier', bonuses: { tackle: 2 } });
  }
  const saved = new Journey(old.seed, old);
  for (const n of parts) {
    const item = saved.item(n);
    assert(item.i === 'hook' && item.personal === 'Pier' && !item.bonuses);
  }
  assert(!saved.s.coast.rig && !saved.s.line.rig && saved.s.line.target === 'eel');
  console.log('PASS · Rod-only fishing and saved tackle migration');
}
function tackle() {
  const g = new Journey(3);
  empty(g);
  assert(Stock.plans.some((r) => r.i === 'creel'));
  const p = openWater(g);
  assert(!CoastLife.sites(g, 'tidepost').includes(p));
  assert(!CoastLife.ready(g));
  const rod = supply(g, 'rod');
  assert(CoastLife.ready(g));
  rod.d = 0;
  assert(!CoastLife.ready(g));
  rod.d = 100;
  const worm = supply(g, 'bait');
  worm.protected = true;
  assert(CoastLife.ready(g));
  const other = supply(g, 'creel'),
    pot = supply(g, 'creel');
  assert(!CoastLife.install(g, p, 'creel', [pot.n, worm.n]));
  const fish = supply(g, 'perch');
  assert(!CoastLife.install(g, p, 'creel', [pot.n, worm.n]));
  assert(CoastLife.install(g, p, 'creel', [pot.n, fish.n]));
  assert(!g.item(pot.n) && !g.item(fish.n) && g.item(worm.n) && g.item(other.n));
  assert.equal(CoastLife.label(g, p), 'Check crab pot');
  assert(!CoastLife.haul(g, p));
  assert(CoastLife.haul(g, p, true, pot.n));
  assert(g.item(pot.n) && !g.item(fish.n) && !g.s.bag.some((o) => o.i === 'crab'));

  worm.protected = false;
  assert(CoastLife.install(g, p, 'creel', [pot.n, worm.n]));
  const saved = new Journey(g.s.seed, JSON.parse(JSON.stringify(g.snapshot())));
  time(saved, saved.s.coast.pots[p].due);
  assert.equal(CoastLife.label(saved, p), 'Haul crab pot');
  assert(!CoastLife.haul(saved, p, true, pot.n));
  assert(CoastLife.haul(saved, p, false, pot.n));
  assert(saved.item(pot.n) && saved.s.bag.some((o) => o.i === 'crab'));
  assert(!CoastLife.haul(saved, p, false, pot.n));
  console.log(
    'PASS · Angling readiness, exact bait, placement, early recovery and high-water catch after reload'
  );
}
function shared() {
  const world = new World({ seed: 3 });
  world.join('A');
  world.join('B');
  const a = world.active.get('A'),
    b = world.active.get('B');
  empty(a);
  empty(b);
  const n = openWater(a, true);
  const side = Coast.neighbours(n).find((q) => q !== a.s.p && b.pass(q, false) && !b.get(q));
  assert(Number.isInteger(side));
  move(b, side);
  const set = (g) => ({
    op: 'coast',
    task: 'coastFit',
    n,
    item: 'creel',
    parts: [supply(g, 'creel').n, supply(g, 'bait').n],
  });
  const first = set(a),
    second = set(b);
  const lift = { op: 'coast', task: 'coastLift', n, serial: first.parts[0] };
  assert(execute(a, first));
  assert(!execute(b, second) && second.parts.every((serial) => b.item(serial)));
  assert(execute(b, lift));
  assert(b.item(first.parts[0]) && !a.item(first.parts[0]));
  assert(execute(b, second));
  assert(!execute(a, lift));
  assert.equal(a.s.coast.pots[n].gear.n, second.parts[0]);
  console.log('PASS · Crew pot ownership, concurrent placement and stale retrieval');
}

searches();
casting();
tackle();
shared();
