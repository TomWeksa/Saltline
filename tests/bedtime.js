// Run with node --test tests/bedtime.js in the next simulation phase.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Journey, Coast } = require('../server/model');
const { World } = require('../server/world');
const { Session } = require('../server/session');
const execute = require('../server/commands');

const evening = 21 * 60;
const piece = (g, i) => g.create(i, 'Bedside', 100, 100, 0, false);
const mug = (g) => Object.assign(piece(g, 'mug'), { liquid: 'tea', waterMl: 350, hotUntil: g.s.t + 75 });
function prepare(g, t = evening) {
  Object.assign(g.s, { t, water: 50, hunger: 90, energy: 40, beasts: [] });
  g.s.rules = { ...g.s.rules, peace: true };
  const weather = { ...g.climate(), weather: 'clear', temp: 15 };
  g.climate = () => weather;
}
function room(t) {
  const g = new Journey(3);
  prepare(g, t);
  g.s.p = g.world.start - 1;
  assert.equal(g.restMode(), 'sleep');
  return g;
}
function checkForecast(g, n) {
  const start = g.s.t;
  const before = JSON.stringify(g.snapshot());
  const next = g.previewRest(8, n);
  assert(next && !next.falls);
  assert.equal(JSON.stringify(g.snapshot()), before);
  assert(g.sleep(8, n));
  assert.equal(g.s.t, start + 480);
  for (const key of ['energy', 'heat', 'water', 'hp', 'hunger']) assert.equal(g.s[key], next[key], key);
}
test('A full night within the window saves walking effort until the next sleep', () => {
  const g = room();
  for (const day of [0, 1440]) {
    assert(!g.bedtime(day + evening - 1));
    assert(g.bedtime(day + evening));
    assert(g.bedtime(day + 23 * 60));
    assert(!g.bedtime(day + 23 * 60 + 1));
  }
  const drain = (activity) =>
    g.energyDrain(activity, { shivering: false }, { walkSaving: 0 }, 0.6, g.illness());
  const walk = drain('walk');
  const work = drain('work');
  checkForecast(g);
  assert(g.s.wellRested);
  assert.equal(drain('walk'), walk * 0.85);
  assert.equal(drain('work'), work);
  g.s.meal = 'energy';
  assert.equal(drain('walk'), walk * 0.75 * 0.85);
  g.advance(15);
  g.advance(60, 'sit');
  assert(g.s.wellRested && g.s.meal === 'energy');
  const reload = new Journey(3, structuredClone(g.snapshot()));
  assert(reload.s.wellRested);
  assert(reload.sleep(1));
  assert(!reload.s.wellRested && !reload.s.meal);
});

test('Bed tea grants the selected recipe on waking, even outside the bedtime window', () => {
  const g = room(evening - 1);
  const tea = Object.assign(piece(g, 'tea'), { dish: 'Bramble tea', meal: 'supplies' });
  const other = piece(g, 'tea');
  const spoiled = Object.assign(piece(g, 'tea'), { d: 0 });
  const reserved = Object.assign(piece(g, 'tea'), { protected: true });
  const water = Object.assign(piece(g, 'mug'), { liquid: 'water', waterMl: 350 });
  const box = { k: 'chest', action: 'store', items: [other, tea, spoiled, reserved, water], wet: 0 };
  g.change(g.s.p + Coast.W, box);
  assert(g.bedTeas().includes(tea));
  assert(!g.previewRest(4, tea.n));
  assert(!g.sleep(4, tea.n));
  for (const n of [spoiled.n, reserved.n, water.n, -1, String(tea.n)]) assert(!g.sleep(8, n));
  assert.equal(g.s.t, evening - 1);
  assert.equal(box.items.length, 5);
  g.s.meal = 'fishing';
  checkForecast(g, tea.n);
  assert(!g.s.wellRested);
  assert.equal(g.s.meal, 'supplies');
  assert(!box.items.includes(tea) && box.items.includes(other));
  assert(!g.sleep(8, tea.n));
  assert.equal(g.s.meal, 'supplies');
});

test('A brewed enamel mug is emptied once in a tent. A short sleep earns no bonus.', () => {
  const g = new Journey(3);
  prepare(g, 23 * 60);
  const tea = mug(g);
  assert(g.give(tea));
  g.change(g.s.p, { k: 'tent', action: 'tent', roll: piece(g, 'tent') });
  assert.equal(g.restMode(), 'bivvy');
  checkForecast(g, tea.n);
  assert(g.s.wellRested && g.s.meal === 'warmth');
  assert.equal(g.item(tea.n), tea);
  assert(!tea.waterMl && !tea.liquid && !tea.hotUntil);
  assert(!g.bedTeas().includes(tea));
  g.s.t += 15 * 60;
  assert(g.bedtime() && g.sleep(4));
  assert(!g.s.meal && !g.s.wellRested);
});

function crew() {
  const session = new Session({ mode: 'dedicated', seed: 3, World, execute, now: () => 0, save() {} });
  const w = session.world;
  prepare(w.coast);
  function join(name) {
    const { id, ticket, secret } = session.join({ name }, false);
    const g = w.active.get(id);
    prepare(g);
    let seq = 0;
    return { g, secret, send: (command) => session.sync({ id, ticket, seq: ++seq, command }) };
  }
  const a = join('Bea'), b = join('Tom');
  const p = a.g.world.start;
  a.g.s.p = p;
  b.g.s.p = p + 1;
  a.g.change(p + Coast.W, { k: 'bed', action: 'bed' });
  b.g.change(p + Coast.W + 1, { k: 'bed', action: 'bed' });
  const tea = Object.assign(piece(a.g, 'tea'), { meal: 'energy' });
  const cup = mug(b.g);
  const box = { k: 'chest', action: 'store', items: [tea, cup], wet: 0 };
  a.g.change(p + 2, box);
  const propose = () => a.send({ op: 'sleep', hours: 8, tea: tea.n }).vote.id;
  const agree = (vote, n = cup.n) => b.send({ op: 'agree', vote, tea: n });
  return { session, a, b, box, tea, cup, propose, agree };
}

test('Co-op validates all drinks before anyone sips. Cancellation and waking early grant nothing.', () => {
  const { session, a, b, tea, cup, box, propose, agree } = crew();
  const first = propose();
  const open = b.send().vote;
  assert.deepEqual(open.takenTeas, [tea.n]);
  assert(!agree(first, tea.n).ok);
  const ready = agree(first).vote;
  assert(ready.fast);
  assert.deepEqual(ready.takenTeas, [tea.n, cup.n]);
  assert.deepEqual(open.takenTeas, [tea.n]);
  a.send({ op: 'wake', vote: first });
  assert(box.items.includes(tea) && cup.waterMl);
  const second = propose();
  tea.protected = true;
  assert(agree(second).ok);
  session.pulse();
  assert(!session.vote && box.items.includes(tea) && cup.waterMl);
  tea.protected = false;
  const last = propose();
  assert(agree(last).ok);
  session.pulse();
  assert(!box.items.includes(tea) && !cup.waterMl);
  b.send({ op: 'wake', vote: last });
  for (const { g } of [a, b]) assert(!g.s.wellRested && !g.s.meal);
});

test('Co-op uses actual sleep start, separate tea effects and one grant per player across reconnect', () => {
  const { session, a, b, propose, agree } = crew();
  for (const g of [session.world.coast, a.g, b.g]) g.s.t = evening - 1;
  const vote = propose();
  session.world.tick();
  assert(agree(vote).vote.fast);
  for (let i = 0; i < 79; i++) session.pulse();
  assert(session.vote.left === 6 && !a.g.s.wellRested && !b.g.s.meal);
  session.pulse();
  assert.equal(session.vote, null);
  assert(a.g.s.wellRested && b.g.s.wellRested);
  assert.equal(a.g.s.meal, 'energy');
  assert.equal(b.g.s.meal, 'warmth');
  const rejoin = session.join({ name: 'Bea', secret: a.secret }, false);
  assert(rejoin.patch.wellRested && rejoin.patch.meal === 'energy');
  assert.equal(rejoin.patch.journal.filter((entry) => entry.text.startsWith('Well rested')).length, 1);
});

test('A clicked bunk sets the bedding and preview when two bunks are in reach', () => {
  const g = room(evening);
  const first = g.near('bed', 1)[0];
  const picked = g.s.p + 1;
  assert.notEqual(picked, first);
  g.change(picked, { k: 'bed', action: 'bed', quilt: true, up: true });
  g.restTarget = picked;
  assert.equal(g.restBed()[0], picked);
  assert.equal(g.restBed(first)[0], first);
  assert.notEqual(g.restBed(picked + Coast.W * 3)[0], picked + Coast.W * 3);
  checkForecast(g, null);
});

test('A crew rest cannot use a distant bunk or silently switch bunks during a vote', () => {
  const { session, a, b } = crew();
  const picked = a.g.s.p + Coast.W;
  assert(!a.send({ op: 'sleep', hours: 8, bed: picked + Coast.W * 3 }).ok);
  assert(!session.vote);
  a.g.change(a.g.s.p - 1, { k: 'bed', action: 'bed' });
  assert(a.send({ op: 'sleep', hours: 8, bed: picked }).ok);
  assert.equal(a.g.restBed()[0], picked);
  b.g.change(picked, null);
  assert.equal(a.g.restMode(), 'sleep');
  session.pulse();
  assert(!session.vote);
  assert.equal(a.g.restTarget, null);
});
