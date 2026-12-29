// Deferred to the next simulation check phase. Run with node tests/fieldwork.js.
'use strict';
require('./model');
const assert = require('node:assert/strict');
const { test } = require('node:test');

function give(g, i) {
  const o = g.create(i, 'Field supplies', 100, 100, 0, false);
  assert(g.give(o), 'No space for ' + i);
  return o;
}

function fresh() {
  const g = new Journey(3);
  g.s.kit = {};
  g.s.bag = [];
  g.s.beasts = [];
  give(g, 'frame');
  return g;
}

function reload(g) {
  const state = JSON.parse(JSON.stringify(g.snapshot()));
  return new Journey(state.seed, state);
}

test('Private map ink survives saves without moving a pin, surveying ground or advancing time', () => {
  const g = fresh();
  delete g.s.chartInk;
  const old = reload(g);
  const p = old.seen.indexOf(0);
  assert(p >= 0);
  old.s.pin = old.s.p;
  const before = old.snapshot();
  const { t, steps, pin, seen } = before;
  const mark = { op: 'chart', task: 'mark', p, label: '  East <cove> & "jetty"  ', icon: 5, color: 4 };
  const draw = { op: 'chart', task: 'draw', color: 0, points: [0, 0.09, Coast.W, old.world.height] };
  assert(old.chartEdit(mark));
  assert(old.chartEdit(draw));
  draw.points[0] = 80;
  assert.equal(old.snapshot().seen, seen);
  assert.deepEqual([old.s.t, old.s.steps, old.s.pin], [t, steps, pin]);
  const loaded = reload(old);
  const ink = loaded.s.chartInk;
  assert.deepEqual(ink.marks, [{ p, label: 'East <cove> & "jetty"', icon: 5, color: 4 }]);
  assert.deepEqual(ink.strokes[0].points, [0, 1 / 16, Coast.W, loaded.world.height]);
  assert(!loaded.visible(p));
  assert(loaded.chartEdit({ ...mark, label: '', icon: 1 }));
  assert.deepEqual(ink.marks, [{ p, label: '', icon: 1, color: 4 }]);
  const erase = { op: 'chart', task: 'erase', id: ink.strokes[0].id };
  assert(loaded.chartEdit(erase));
  const again = reload(loaded);
  assert(again.chartEdit(draw));
  assert(!again.chartEdit(erase), 'Stale erasure removed a newer stroke');
  assert(again.s.chartInk.strokes[0].id > erase.id);
  assert(again.chartEdit({ op: 'chart', task: 'remove', p }));
  assert.equal(again.s.chartInk.marks.length, 0);
  assert.equal(again.s.pin, pin);
});

test('Full charts allow corrections and erasing without silently dropping older entries', () => {
  const g = fresh();
  const mark = { op: 'chart', task: 'mark', label: '', icon: 0, color: 1 };
  const dot = { op: 'chart', task: 'draw', points: [1, 2], color: 4 };
  for (let p = 0; p < 256; p++) {
    assert(g.chartEdit({ ...mark, p }));
    assert(g.chartEdit(dot));
  }
  assert(!g.chartEdit({ ...mark, p: 256 }));
  assert(!g.chartEdit(dot));
  assert(g.chartEdit({ ...mark, p: 0, label: 'Retained' }));
  assert.equal(g.s.chartInk.marks[0].label, 'Retained');
  assert(g.chartEdit({ op: 'chart', task: 'erase', id: 1 }));
  assert(g.chartEdit(dot));
  assert.equal(g.s.chartInk.strokes.length, 256);
  assert.equal(g.s.chartInk.strokes.at(-1).id, 257);
});

function plan(output, ...parts) {
  const matches = Stock.plans.filter(
    (r) => r.i === output && Object.keys(r.req).length === parts.length && parts.every((i) => r.req[i] === 1)
  );
  assert.equal(matches.length, 1, output + ' from ' + parts.join(', '));
  return matches[0];
}

function prepare(g, output, ...parts) {
  const r = plan(output, ...parts);
  const index = Stock.plans.indexOf(r);
  const ids = parts.map((i) => give(g, i).n);
  assert(g.craft(index, ids));
  assert(ids.every((n) => !g.item(n)));
  const batch = g.s.lastCraft;
  assert.equal(batch.key, index);
  assert.equal(batch.ids.length, r.n);
  const dishes = batch.ids.map((n) => g.item(n));
  assert(dishes.every((o) => o.i === output && o.dish && o.meal === Meals.recipe(r)[1]));
  return dishes;
}

test('Legacy hands retain the equipped tool and repack each other serial exactly once', () => {
  const g = fresh();
  const watch = give(g, 'watch'),
    knife = give(g, 'knife'),
    wire = give(g, 'wire');
  assert(g.equip(knife));
  const bag = g.equipped('bag');
  assert(!g.moveItem(wire, knife));
  assert.equal(wire.bagId, bag.n);
  g.s.carryVersion = 2;
  g.s.skills = { fight: 99 };
  wire.bagId = watch.bagId = knife.bagId = -4;
  watch.w = 80;
  const loaded = reload(g);
  assert.equal(loaded.s.carryVersion, 4);
  assert(!('skills' in loaded.s));
  assert.deepEqual(
    loaded.s.bag.map((o) => o.n),
    g.s.bag.map((o) => o.n)
  );
  assert.equal(loaded.equipped('hand').n, knife.n);
  assert(!loaded.item(-4) && !loaded.item(knife.n).bagId);
  assert.deepEqual(
    loaded.contents(loaded.item(bag.n)).map((o) => o.n),
    [watch.n, wire.n]
  );
  for (const o of [wire, watch]) assert.equal(loaded.item(o.n).bagId, bag.n);
  assert(!Stock.clothing(loaded.item(watch.n)) && !Stock.waterproof(loaded.item(watch.n)));
  assert.equal(loaded.item(watch.n).w, 0);
});

test('Automatic walks take a surveyed detour and never fall back to crossing a hazard', () => {
  const g = fresh(),
    start = g.s.p,
    shortcut = start + 1,
    target = start + 2,
    north = start - Coast.W,
    detour = [north, north + 1, north + 2, target];
  g.seen.fill(0);
  for (const p of [start, shortcut, ...detour]) {
    g.seen[p] = 1;
    g.change(p, null);
    g.world.ground[p] = 'g';
  }
  const route = (near = false) => g.path(target, near, true);
  assert.deepEqual(route(), [shortcut, target]);
  g.world.coastal.bars.delete(shortcut);
  g.world.coastal.top[shortcut] = -200;
  for (const k of ['t', 'j', 'm', 'w']) {
    g.world.ground[shortcut] = k;
    assert.equal(g.groundAt(shortcut), k);
    assert.deepEqual(route(), detour);
    g.seen[north + 1] = 0;
    assert.equal(route(), null, 'No surveyed detour around ' + k);
    g.seen[north + 1] = 1;
  }
  // The same patch of tidal flat opens at low water and floods again.
  g.world.ground[shortcut] = 'u';
  g.world.coastal.top[shortcut] = 0;
  g.s.t = CoastLife.nextLow(g);
  assert.deepEqual(route(), [shortcut, target]);
  g.s.t += 372;
  assert.equal(g.groundAt(shortcut), 'm');
  assert.deepEqual(route(), detour);
  g.change(target, { k: 'chest', action: 'store', items: [] });
  assert.deepEqual(route(true), [north, north + 1]);
  g.change(target, null);
  g.world.ground[shortcut] = 'w';
  g.seen[north + 1] = 0;
  give(g, 'raft');
  assert.deepEqual(route(), [shortcut, target]);
});

test('A deliberate step can cross scrap and an automatic walk can leave it', () => {
  const g = fresh(),
    start = g.s.p,
    scrap = start + 1,
    hp = g.s.hp;
  g.world.ground[scrap] = 'j';
  assert(g.step(scrap));
  assert(g.s.hp < hp && g.s.bleed > 0);
  assert.deepEqual(g.path(start, false, true), [start]);
});

test('Only completed hauling steps cost the extra point of energy', () => {
  const g = fresh(),
    p = g.s.p;
  // Let the host defer ordinary walking effort. The direct cost still applies.
  g.deferTime = () => {};
  g.change(p + Coast.W, { k: 'bench', action: 'bench' });
  assert(g.haulFixture(p + Coast.W));
  const start = g.s.energy;
  assert(!g.step(p + 2));
  assert.equal(g.s.energy, start);
  assert(g.step(p + 1));
  assert.equal(g.s.energy, start - 1);
  assert(!g.step(p + 2)); // blocked by the quay store
  assert.equal(g.s.energy, start - 1);
  assert(g.step(p));
  assert.equal(g.s.energy, start - 2);
  assert(g.setDown(p + 1));
  assert.equal(g.s.energy, start - 2);
});

test('Basic trades stay available at two for one when the special slot opens and after reload', () => {
  for (const row of [...Exchange.goods.flat(), ...Exchange.rare])
    assert.notEqual(row[2], 'radio');
  let g = fresh();
  const market = g.world.marks[2];
  g.s.p = Coast.neighbours(market).find((q) => g.pass(q, false));
  g.reveal();
  const basics = g.offers(0).filter((o) => o.basic);
  assert(basics.length > 3);
  for (const deal of basics) {
    assert.equal(deal.n, 2);
    assert.equal(deal.m, 1);
    assert.equal(deal.left, Infinity);
    assert.notEqual(deal.a, 'radio');
  }
  const key = basics.find((o) => o.i === 'scrap' && o.a === 'wire').key;
  assert(!g.offers(0).some((o) => o.key === 4));
  const reserve = give(g, 'scrap');
  reserve.protected = true;
  const count = (i) => g.s.bag.filter((o) => o.i === i).length;
  for (let n = 0; n < 6; n++) {
    give(g, 'scrap');
    assert(!g.barter(0, key));
    give(g, 'scrap');
    assert(g.barter(0, key));
    assert.equal(count('wire'), n + 1);
    assert.equal(count('scrap'), 1);
    assert(g.item(reserve.n).protected);
    assert.equal(g.offers(0).find((o) => o.key === key).left, Infinity);
    if (n === 3) g = reload(g);
  }
  assert.equal(g.offers(0).find((o) => o.key === 4).left, 1);
  const regular = g.offers(0).find((o) => o.key === 0);
  for (let round = 0; round < 3; round++) {
    for (let n = 0; n < regular.n; n++) give(g, regular.i);
    assert.equal(g.barter(0, regular.key), round < 2);
  }
});

test('All catches support smoking, frying and stew without duplicate ingredient sets', () => {
  for (const i of ['fish', 'perch', 'eel', 'cod', 'crab']) {
    assert(!Meals.needs(plan('smoked', i)));
    assert(Meals.needs(plan('supper', i)));
    for (const veg of ['mushroom', 'kelp', 'carrot', 'potato', 'onion', 'kale'])
      assert(Meals.needs(plan('stew', i, veg, 'water')));
  }
  const g = fresh();
  const [smoked] = prepare(g, 'smoked', 'perch');
  assert(g.use(smoked) && Meals.active(g, 'fishing'));
  const meat = give(g, 'meat');
  const index = Stock.plans.indexOf(plan('supper', 'meat'));
  const time = g.s.t;
  assert(!g.craft(index));
  const pan = give(g, 'pan');
  pan.d = 0;
  assert(!g.craft(index));
  pan.d = 100;
  pan.protected = true;
  assert(!g.craft(index));
  assert.equal(g.s.t, time);
  assert(g.item(meat.n));
  pan.protected = false;
  assert(g.craft(index, [meat.n]) && g.item(pan.n));
  assert(g.use(g.item(g.s.lastCraft.ids[0])) && Meals.active(g, 'combat'));
  g.random = () => 0;
  const animal = { p: g.s.p + 1, type: 'boar', hp: 100 };
  assert(g.attack(animal));
  assert.equal(animal.hp, 100 - Math.round(7 * 0.9) - 4);
  delete g.random;
  pan.protected = true;
  const pot = give(g, 'pot');
  assert.equal(Meals.vessel(g), pot);
  const [stew] = prepare(g, 'stew', 'crab', 'carrot', 'water');
  assert(g.item(pot.n) && g.use(stew) && Meals.active(g, 'beach'));
  assert(!Meals.active(g, 'combat'));
});

test('Different infusions replace the previous benefit and sleep clears it', () => {
  let g = fresh();
  const cost = () => g.energyDrain('walk', { shivering: false }, { walkSaving: 0 }, 0.5, { multiplier: 1 });
  const base = cost();
  const [berry] = prepare(g, 'tea', 'berries', 'water');
  assert(g.use(berry) && Meals.active(g, 'supplies'));
  const [tea] = prepare(g, 'tea', 'herb', 'water');
  assert(g.use(tea) && Meals.active(g, 'warmth'));
  const [juice] = prepare(g, 'tea', 'apple', 'water');
  assert(g.use(juice) && Meals.active(g, 'energy'));
  g.advance(5, 'sit');
  g = reload(g);
  assert(Meals.active(g, 'energy'));
  assert.equal(cost(), base * 0.75);
  g.advance(10, 'sleep');
  assert(!g.s.meal);
  assert.equal(cost(), base);
});

test('A service manual improves exactly one bench project after a reload', () => {
  let g = fresh();
  const book = give(g, 'manual');
  const r = Stock.plans.find((recipe) => recipe.i === 'bar');
  const i = Stock.plans.indexOf(r);
  const bag = give(g, 'drybag');
  const scraps = [give(g, 'scrap'), give(g, 'scrap')];
  for (const o of scraps) assert(g.moveItem(o, bag));
  const baseline = g.project(r, scraps).q;
  assert(g.study(book.n));
  assert(!g.study(book.n));
  assert.equal(g.project(r, scraps).q, baseline + 15);
  assert(!g.craft(i, [scraps[0].n]));
  assert(g.s.benchNotes);
  give(g, 'wire');
  assert(g.craft(Stock.plans.indexOf(plan('hook', 'wire'))));
  assert(g.s.benchNotes);
  g = reload(g);
  assert(
    g.craft(
      i,
      scraps.map((o) => o.n)
    )
  );
  assert.equal(g.item(g.s.lastCraft.ids[0]).q, baseline + 15);
  assert(!g.s.benchNotes);
  assert.equal(g.project(r, [give(g, 'scrap'), give(g, 'scrap')]).q, baseline);
});
