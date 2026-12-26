// Deferred to the next simulation check phase. Run with node tests/shelter.js.
'use strict';

const assert = require('node:assert/strict');
const { Journey, Coast, Stock, HomeLife } = require('../server/model');
const execute = require('../server/commands');
const { World } = require('../server/world');

const copy = (value) => JSON.parse(JSON.stringify(value));
function give(g, i) {
  const o = g.create(i, 'Shelter supplies', 100, 100, 0, false);
  assert(g.give(o), 'No room for ' + i);
  return o;
}
function quiet(g) {
  g.s.beasts = [];
  g.s.kit = {};
  g.s.bag = [];
  give(g, 'frame');
  g.reveal();
}
function enter(g, lot) {
  g.s.p = lot.tiles.find((p) => g.pass(p, false) && !lot.gates.includes(p));
  assert(Number.isInteger(g.s.p));
  g.reveal();
}

// The blanket is a single physical find in the first cottage. Reload,
// removing or packing bedding must never duplicate a serial.
{
  const g = new Journey(3);
  quiet(g);
  const cottage = g.world.lots[9];
  const p = cottage.tiles.find((q) => g.get(q)?.k === 'suitcase');
  assert(Number.isInteger(p));
  g.s.p = Coast.neighbours(p).find((q) => g.pass(q, false) && g.lotAt(q) === cottage);
  g.reveal();
  assert(g.search(p));
  const o = g.get(p).items.find((item) => item.i === 'blanket');
  assert(o && g.take(p, o.n));
  assert(g.search(p));
  assert(!g.get(p).items.some((a) => a.i === 'blanket'));
  const q = g.s.p + 1;
  g.change(q, { k: 'sofa', decor: true });
  assert(HomeLife.place(g, q, o.n, 1));
  assert(g.conditions('sit').blanket > 0);
  assert.equal(g.conditions('walk').blanket, 0);
  assert(g.take(q, o.n));
  g.change(q, { k: 'bed', action: 'bed' });
  assert(HomeLife.place(g, q, o.n, 1));
  const dry = g.conditions('sleep').blanket;
  assert(dry > 0);
  o.w = 75;
  assert(g.conditions('sleep').blanket < dry);
  const reloaded = new Journey(g.s.seed, copy(g.snapshot()));
  assert(reloaded.get(q).items[0].n === o.n && !reloaded.item(o.n));
  assert(reloaded.take(q, o.n));
  assert(!reloaded.get(q).items.length);
}

// Use the same host commands as a browser guest standing inside a tent.
{
  const world = new World({ seed: 3 });
  world.join('camper');
  const g = world.active.get('camper');
  quiet(g);
  const p = g.s.p,
    fire = p + 1 - Coast.W;
  const place = (o, slot) => execute(g, { op: 'hmput', p, n: o.n, slot });
  const roll = give(g, 'tent');
  const lamp = give(g, 'handlamp');
  const cover = give(g, 'blanket');
  assert(g.pitchTent(roll));
  assert(!place(lamp, 1));
  assert(!g.stash(p, cover));
  assert(place(cover, 1) && place(lamp, 2));
  assert(!place(cover, 1) && !g.packTent());
  assert(g.conditions('bivvy').blanket > 0);
  assert(g.conditions('bivvy').fireByTent);
  g.change(fire, null);
  assert(!g.conditions('bivvy').fireByTent);
  assert(g.campAt().items.some((o) => o.n === lamp.n && o.lanternUntil > g.s.t));
  const restored = new World({ saved: copy(world.dump()) });
  restored.join('camper');
  const a = restored.active.get('camper');
  const before = JSON.stringify(a.get(p));
  assert(a.previewRest(1));
  assert.equal(JSON.stringify(a.get(p)), before);
  assert(execute(a, { op: 'hmlight', p, n: lamp.n }));
  assert(!a.campAt().items.find((o) => o.n === lamp.n).lanternUntil);
  for (const { n } of [lamp, cover]) assert(execute(a, { op: 'hmtake', p, n }));
  assert(a.packTent());
  for (const { n } of [lamp, cover, roll]) assert.equal(a.s.bag.filter((o) => o.n === n).length, 1);
}

// A light pulled off the table stops lighting the windows. Closed curtains
// dim the correct bay, even when the rest of the house is lit.
{
  const g = new Journey(3);
  quiet(g);
  const lot = g.world.lots[9];
  enter(g, lot);
  assert(g.fitBase('claim'));
  for (const q of lot.lights) g.change(q, null);
  const p = g.s.p + 1;
  g.change(p, { k: 'table', decor: true });
  const light = give(g, 'handlamp');
  assert(HomeLife.place(g, p, light.n, 1));
  const window = lot.windows[0];
  assert.equal(HomeLife.windowLight(g, window), 0);
  assert(HomeLife.operateLamp(g, p, light.n, false));
  assert.equal(HomeLife.windowLight(g, window), 1);
  g.baseAt().quarters = [{ curtain: true }, {}];
  assert(HomeLife.windowLight(g, window) > 0 && HomeLife.windowLight(g, window) < 1);
  assert(g.take(p, light.n));
  assert.equal(HomeLife.windowLight(g, window), 0);
}

// All of these originated as unbuilt fittings. Putting one in a claimed
// workshop must give it the same upgrade, without rebuilding the piece.
for (const [k, action] of [
  ['bench', 'bench'],
  ['bed', 'bed'],
  ['pump', 'pump'],
  ['chest', 'store'],
  ['fire', 'fire'],
  ['stove', 'fire'],
]) {
  const g = new Journey(3);
  quiet(g);
  const lot = g.world.lots[9];
  enter(g, lot);
  assert(g.fitBase('claim'));
  const inside = lot.tiles.find((q) => {
    if (!g.pass(q, false)) return false;
    g.s.p = q;
    return g.buildSites(lot).some((site) => !g.blocksExit(site));
  });
  assert(Number.isInteger(inside));
  const target = g.buildSites(lot).find((q) => !g.blocksExit(q));
  assert(Number.isInteger(target));
  g.s.p = g.world.start;
  g.reveal();
  const source = g.s.p + 1;
  const stock = g.create('biscuit', 'Original contents', 100, 100, 0, false);
  const found = { k, action, items: k === 'chest' ? [stock] : [] };
  g.change(source, found);
  assert(g.haulFixture(source));
  g.s.p = inside;
  g.reveal();
  assert(g.setDown(target));
  const code = k === 'stove' ? 'fire' : k;
  assert.equal(g.fittingKind(found), code);
  assert(!g.upgradeBlock(target));
  for (const [i, count] of Object.entries(Stock.improvements[code][1]))
    for (let n = 0; n < count; n++) give(g, i);
  assert(execute(g, { op: 'work', task: 'improve', p: target }));
  assert.equal(g.fixtureName(found), Stock.improvements[code][0]);
  if (k === 'chest') assert.equal(found.items[0].n, stock.n);
  const reloaded = new Journey(g.s.seed, copy(g.snapshot()));
  assert(reloaded.get(target).up && !reloaded.improve(target));
  assert(reloaded.haulFixture(target) && reloaded.setDown(target));
  assert(reloaded.get(target).up);
}
console.log('PASS · Bedding, tent lights and warmth, window light and recovered fixtures.');
