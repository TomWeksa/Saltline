// Run with node --test tests/craft-batches.js during a simulation check phase.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Journey, Coast, Stock, Almanac, Traits } = require('../server/model');
const execute = require('../server/commands');

const recipe = (i, part) => Stock.plans.findIndex((r) => r.i === i && (!part || r.req[part]));
const ids = (items) => Array.from(items, (o) => o.n);
const results = (g) => Array.from(g.s.lastCraft.ids, (n) => g.item(n));
const piece = (g, i) => g.create(i, 'Workshop supplies', 100, 100, 0, false);
function give(g, i) {
  const o = piece(g, i);
  assert(g.give(o), i);
  return o;
}
function workshop() {
  // Same empty patch of the v3 coast as the facilities tests.
  const g = new Journey(3, null, undefined, 3);
  g.s.beasts = [];
  g.s.rules = { peace: true };
  g.s.p = Coast.id(30, 12);
  g.s.bag = [];
  g.s.kit = {};
  for (let dy = -4; dy <= 4; dy++)
    for (let dx = -4; dx <= 4; dx++) {
      const p = g.s.p + dy * Coast.W + dx;
      g.world.ground[p] = 'g';
      g.change(p, null);
    }
  g.reveal();
  give(g, 'frame');
  return g;
}

test('The last minute of a lit smokehouse supports a full batch without consuming game time', () => {
  const g = workshop();
  const j = recipe('jerky', 'meat');
  const { t, p, crafted } = g.s;
  const fire = { k: 'fire', action: 'fire', up: true, fireUntil: t };
  g.change(p + 1, fire);
  const box = { k: 'chest', action: 'store', items: [piece(g, 'meat')], wet: 0 };
  g.change(p + 2, box);
  const parts = [give(g, 'meat'), box.items[0]];
  assert.match(g.craftBatch(j, 2).error, /fire/i);
  assert(!g.craft(j, ids(parts), 2));
  assert.equal(g.s.t, t);
  assert(g.item(parts[0].n) && box.items.includes(parts[1]));
  g.change(p - 1, { k: 'fire', action: 'fire', fireUntil: t + 46 });
  const fallback = g.craftBatch(j, 2);
  assert.equal(fallback.tile, p - 1);
  assert.equal(fallback.n, 2);
  assert(!('time' in fallback));
  fire.fireUntil++;
  const preview = g.craftBatch(j, 2, ids(parts));
  assert.equal(preview.error, '');
  assert.equal(preview.tile, p + 1);
  assert.equal(preview.req.meat, 2);
  assert.equal(preview.n, 4);
  assert(preview.projects.every((project) => !('time' in project)));
  assert(g.craft(j, ids(parts), 2));
  assert.equal(g.s.t, t);
  assert.equal(g.fireRemaining(p + 1), 1);
  assert(!g.item(parts[0].n));
  assert.equal(g.s.crafted, crafted + 4);
  assert.equal(box.items.length, 0);
  assert.equal(new Set(g.s.lastCraft.ids).size, 4);
  for (const [i, out] of results(g).entries()) {
    assert.equal(out.i, 'jerky');
    assert.equal(out.from, Traits.reference(parts[Math.floor(i / 2)]));
  }
});

test('Co-op checks quantity and all serials before spending, keeping per-pair colour, grade and traits', () => {
  const g = workshop();
  const key = recipe('boots');
  const parts = ['leather', 'leather', 'leather', 'leather', 'cord', 'cord'].map((i) => give(g, i));
  Object.assign(parts[0], { colour: 'pine', traits: ['hard'] });
  Object.assign(parts[2], { colour: 'claret', q: 55, traits: ['warm'] });
  const command = { op: 'work', task: 'craft', key, parts: ids(parts), count: 2 };
  const t = g.s.t;
  assert.equal(g.batchLimit(key), 42);
  assert.equal(g.batchLimit(recipe('jerky')), 100);
  assert.equal(g.craftBatch('0'), null);
  for (const count of [0, -1, 1.5, '2', null, true, 43, Infinity]) {
    assert.equal(g.craftBatch(key, count), null);
    assert(!execute(g, { ...command, count }));
  }
  for (const serials of [
    command.parts.slice(1),
    [...command.parts, 123456],
    [...command.parts.slice(0, 5), parts[4].n],
    [...command.parts.slice(0, 5), 123456],
  ]) {
    assert.equal(g.craftBatch(key, 2, serials).items, null);
    assert(!execute(g, { ...command, parts: serials }));
  }
  const preview = g.craftBatch(key, 2, command.parts);
  assert.deepEqual(ids(preview.runs[1]), ids([parts[2], parts[3], parts[5]]));
  parts[5].protected = true;
  assert(!execute(g, command));
  assert(parts.every((o) => g.item(o.n)));
  assert.equal(g.s.t, t);
  delete parts[5].protected;
  assert(execute(g, command));
  assert(!execute(g, command));
  const [first, second] = results(g);
  assert.equal(first.colourFrom, parts[0].n);
  assert.equal(second.colourFrom, parts[2].n);
  assert.equal(first.colour, 'pine');
  assert.equal(second.colour, 'claret');
  assert.equal(first.bonuses.armour, 3);
  assert.equal(first.bonuses.warm, undefined);
  assert.equal(second.bonuses.warm, 6);
  assert.equal(second.bonuses.armour, undefined);
  assert.equal(first.q, preview.projects[0].q);
  assert.equal(second.q, preview.projects[1].q);
  assert(first.q > second.q);
});

test('Tool wear, bench notes and fitted cells are accounted for once per applicable run', () => {
  const g = workshop();
  const j = recipe('lamp');
  const roll = give(g, 'toolkit');
  roll.d = g.wearCost(roll) / 2;
  g.s.benchNotes = true;
  const parts = ['wire', 'wire', 'cell', 'cell', 'glass', 'glass'].map((i) => give(g, i));
  assert(!g.craft(j, ids(parts), 2));
  assert.equal(roll.uses, 0);
  assert(g.s.benchNotes);
  const spare = give(g, 'toolkit');
  assert(g.craft(j, ids(parts), 2));
  assert.equal(roll.d, 0);
  assert.equal(spare.uses, 1);
  assert(!g.s.benchNotes);
  const [first, second] = results(g);
  assert.equal(first.q, second.q + 15);
  assert.equal(g.cellId(first), parts[2].n);
  assert.equal(g.cellId(second), parts[3].n);
});

test('A mill draws the full cost once and rejects an underpowered order without using wood', () => {
  const g = workshop();
  const j = recipe('plank', 'wood');
  const p = g.s.p;
  for (const [q, k] of [[p - 1, 'battery'], [p + 1, 'mill']]) {
    const f = { k, action: k, built: true, items: [] };
    g.change(q, f);
    g.service(q, f);
  }
  const bank = g.get(p - 1);
  const cost = Almanac.watts.Mill * 2;
  bank.charge = cost - 1;
  const parts = Array.from({ length: 4 }, () => give(g, 'wood'));
  assert.equal(g.craftBatch(j, 2).cost, cost);
  assert(!g.craft(j, null, 2));
  assert.equal(bank.charge, cost - 1);
  assert(parts.every((o) => g.item(o.n)));
  bank.charge++;
  assert(g.craft(j, null, 2));
  assert.equal(bank.charge, 0);
  assert(parts.every((o) => !g.item(o.n)));
  assert.equal(g.s.lastCraft.ids.length, 8);
});

test('A single usable pan supports every portion, and old commands still default to one recipe', () => {
  const g = workshop();
  const key = recipe('porridge', 'oats');
  g.change(g.s.p + 1, { k: 'fire', action: 'fire', fireUntil: g.s.t + 90 });
  for (const i of ['oats', 'water', 'oats', 'water']) give(g, i);
  assert.match(g.craftBatch(key, 2).error, /pan/i);
  const pan = give(g, 'pan');
  assert(g.craft(key, null, 2));
  assert(g.item(pan.n));
  assert.equal(g.s.lastCraft.ids.length, 2);
  const cloth = give(g, 'cloth');
  assert(execute(g, { op: 'work', task: 'craft', key: recipe('bandage'), parts: [cloth.n] }));
  assert.equal(g.s.lastCraft.ids.length, 1);
});

test('Crafting urgent bandages does not tick a bleeding survivor into collapse', () => {
  const g = workshop();
  const j = recipe('bandage');
  const { t, crafted, falls } = g.s;
  const cloth = [give(g, 'cloth'), give(g, 'cloth')];
  g.s.hp = 0.01;
  g.s.bleed = 10;
  assert(g.craft(j, ids(cloth), 2));
  assert.equal(g.s.t, t);
  assert.equal(g.s.falls, falls);
  assert.equal(g.s.hp, 0.01);
  assert.equal(g.s.bleed, 10);
  assert.equal(g.s.crafted, crafted + 2);
  assert.deepEqual(results(g).map((o) => o.i), ['bandage', 'bandage']);
  assert(cloth.every((o) => !g.item(o.n)));
});

test('When no bag is equipped, every completed output is traceable in the overflow pile', () => {
  const g = workshop();
  g.s.bag = [];
  g.s.kit = {};
  const box = { k: 'chest', action: 'store', items: [piece(g, 'cloth'), piece(g, 'cloth')], wet: 0 };
  g.change(g.s.p + 1, box);
  assert(g.craft(recipe('cord', 'cloth'), null, 2));
  assert.equal(box.items.length, 0);
  const pile = g.get(g.s.p);
  assert.equal(pile.k, 'pile');
  assert.equal(pile.items.length, 4);
  assert.deepEqual(ids(pile.items), Array.from(g.s.lastCraft.ids));
});

test('Co-op commits a batch once and accepts the next order immediately, even after a retry', () => {
  const { World } = require('../server/world');
  const { Session } = require('../server/session');
  const session = new Session({ mode: 'dedicated', seed: 3, World, execute, now: () => 0, save() {} });
  const { id, ticket } = session.join({ name: 'Lee' }, false);
  const g = session.world.active.get(id);
  give(g, 'frame');
  g.change(g.s.p + 1 - Coast.W, { k: 'fire', action: 'fire', fireUntil: g.s.t + 120 });
  const meat = Array.from({ length: 4 }, () => give(g, 'meat').n);
  const command = { op: 'work', task: 'craft', key: recipe('jerky'), parts: meat.slice(0, 3), count: 3 };
  const packet = { id, ticket, seq: 1, command };
  const before = g.s.crafted;
  const start = session.world.time;
  const reply = session.sync(packet);
  assert(reply.ok);
  assert.equal(reply.busy, 0);
  assert.equal(reply.events.filter(([kind]) => kind === 'craft').length, 1);
  assert.equal(reply.patch.lastCraft.ids.length, 3);
  assert.deepEqual(session.sync(packet), reply);
  assert.equal(g.s.crafted, before + 3);
  const next = { ...command, count: 1, parts: [meat[3]] };
  const again = session.sync({ id, ticket, seq: 2, command: next });
  assert(again.ok);
  assert.equal(again.busy, 0);
  assert(!g.item(meat[3]));

  // Follow the cooking orders with a build and its upgrade on the same tick.
  const [p] = g.buildSites(null, 'bench');
  assert(Number.isInteger(p));
  for (const [seq, task, req] of [
    [3, 'build', Stock.structures.bench[2]],
    [4, 'improve', Stock.improvements.bench[1]],
  ]) {
    for (const [i, count] of Object.entries(req)) for (let n = 0; n < count; n++) give(g, i);
    const inputs = g.ingredients(req);
    const command = { op: 'work', task, p, key: 'bench' };
    const result = session.sync({ id, ticket, seq, command });
    assert(result.ok, task);
    assert.equal(result.busy, 0);
    assert(inputs.every((o) => !g.item(o.n)));
  }
  assert.equal(g.get(p).k, 'bench');
  assert(g.get(p).up);
  assert.equal(g.s.t, start);
  assert.equal(session.world.time, start);
  assert.equal(g.s.crafted, before + 4);
});
