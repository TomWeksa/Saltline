// Run with node --test tests/tasks.js during a simulation check phase.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { Journey, Coast, Landmarks } = require('../server/model');
const { World } = require('../server/world');
const execute = require('../server/commands');

const row = (g, key) => g.taskRows().find((a) => a.key === key);
const meet = (g, n) => execute(g, { op: 'meetSeller', n });
function market(g, n = 0) {
  g.s.p = g.world.marks[4 * n + 2] + Coast.W;
  g.reveal();
  assert(meet(g, n));
}
function counter(g, id) {
  const { p, key } = g.world.services[id];
  g.s.p = Coast.neighbours(p).find((q) => g.lotAt(q)?.key === key && g.pass(q, false) && !g.otherSurvivorAt?.(q));
  assert(Number.isInteger(g.s.p));
  g.reveal();
  assert(execute(g, { op: 'service', p, key: 'meet' }));
  return p;
}
function supply(g, req) {
  for (const [i, count] of Object.entries(req))
    for (let n = 0; n < count; n++) assert(g.give(g.create(i, 'Task fixture', 100, 100, 0, false)));
}
function accept(g, p, key) {
  const offer = () => Landmarks.view(g, p).actions.find((a) => a.key === key);
  supply(g, offer().req);
  const { parts, version, block } = offer();
  assert(!block, key + ' · ' + block);
  assert(execute(g, { op: 'service', p, key, parts, version }));
}

test('Only talking to a nearby seller opens Tasks. Repeat visits and reloading preserve the first source.', () => {
  const g = new Journey(3);
  g.s.t = 600;
  g.s.beasts = [];
  const operator = { p: g.world.services.net.anchor, name: 'Harbour watch' };
  counter(g, 'diner');
  assert.equal(g.marketBulletin(operator), null);
  assert(!g.hearTask('pendant', 'Harbour watch', 'Mesh'));
  assert(!meet(g, 6) && !meet(g, '0') && !meet(g, -1));
  g.s.p = g.world.marks[2] + Coast.W;
  g.reveal();
  assert(!meet(g, 1));
  assert.equal(g.taskRows().length, 0);
  market(g);
  market(g);
  assert.deepEqual(Array.from(g.taskRows(), (a) => a.key).sort(), ['claim', 'move', 'roof']);
  assert(g.taskRows().every((a) => a.from === g.merchant(0) && a.via === 'Market' && !a.complete));
  market(g, 1);
  assert.equal(row(g, 'pendant').from, g.merchant(1));
  assert.equal(g.s.tasks.seller, 0);
  const loaded = new Journey(3, structuredClone(g.snapshot()));
  assert.deepEqual(loaded.taskRows(), g.taskRows());
  assert(!loaded.hearTask('pendant', 'Harbour watch', 'Mesh'));
  assert.equal(loaded.taskRows().length, 4);
});

test('Local mesh watches pass on unfinished projects only once', () => {
  const g = new Journey(3);
  g.s.t = 600;
  g.s.beasts = [];
  market(g);
  for (const [z, key] of [[0, 'cycle'], [1, 'pendant'], [4, 'cutter']]) {
    const operator = { p: g.world.marks[z * 4 + 2], z, name: g.merchant(z) };
    const lead = g.marketBulletin(operator);
    assert.equal(lead.p, key === 'pendant' ? operator.p : g.s.restorations.sites[key].p);
    assert.equal(row(g, key).via, 'Mesh');
    assert.notEqual(g.marketBulletin(operator)?.copy, lead.copy);
  }
});

test('The crew can finish a shared home while each survivor collects their own leads', () => {
  const world = new World({ seed: 3 });
  world.coast.s.beasts = [];
  world.join('A');
  world.join('B');
  const a = world.active.get('A');
  const b = world.active.get('B');
  market(a);
  const house = b.world.lots[9];
  const sites = () => b.buildSites(house, 'chest');
  for (const p of house.tiles) {
    if (!b.pass(p, false) || house.gates.includes(p)) continue;
    b.s.p = p;
    b.reveal();
    if (sites().length >= 2) break;
  }
  const [source, destination] = sites();
  assert(Number.isInteger(destination));
  supply(b, { frame: 1 });
  assert(b.fitBase('claim'));
  assert(row(a, 'claim').complete && !row(a, 'roof').complete);
  supply(b, b.basePlans().roof.req);
  assert(b.fitBase('roof'));
  assert(row(a, 'roof').complete);
  b.change(source, { k: 'chest', action: 'store', items: [], built: true });
  assert(b.haulFixture(source) && b.setDown(source));
  assert(!row(a, 'move').complete);
  assert(b.haulFixture(source) && b.setDown(destination));
  assert(row(a, 'move').complete);
  assert.equal(b.taskRows().length, 0);
  const saved = world.dump();
  assert(!saved.shared.tasks && saved.players.A.tasks && !saved.players.B.tasks);
  const restored = new World({ saved });
  restored.join('B');
  restored.join('A');
  const guest = restored.active.get('B');
  assert.equal(guest.taskRows().length, 0);
  market(guest, 1);
  assert(row(guest, 'roof').complete && row(guest, 'move').complete);
  assert(!row(restored.active.get('A'), 'pendant'));
});

test('Mesh gives a bearing only. Resident repairs are shared and daily deliveries credit the courier.', () => {
  const world = new World({ seed: 47 });
  world.coast.s.beasts = [];
  world.coast.s.t = 600;
  world.join('A');
  world.join('B');
  const a = world.active.get('A');
  const b = world.active.get('B');
  market(a);
  market(b, 1);
  const { anchor, p } = a.world.services.net;
  const operator = { p: anchor, name: 'South watch' };
  assert(!a.visible(p));
  const message = a.marketBulletin(operator);
  const order = 'order:net';
  const repair = 'repair:net';
  assert.equal(message.p, anchor);
  assert.equal(row(a, order).via, 'Mesh');
  assert.equal(row(a, order).reward, Landmarks.delivery('net').reward);
  assert(!a.visible(p) && !Landmarks.entry(a, 'net') && !row(a, repair));
  assert(!row(b, order));
  counter(a, 'net');
  assert.equal(row(a, order).from, operator.name);
  assert(!row(a, repair).complete);
  market(a); // Make room at the counter and check repair progress remotely.
  supply(b, { frame: 1 });
  accept(b, counter(b, 'diner'), 'soup');
  counter(b, 'net');
  assert.equal(row(b, order).via, 'In person');
  for (const job of Landmarks.view(b, p).actions.filter((o) => o.group === 'Restoration')) accept(b, p, job.key);
  assert(row(a, repair).complete && row(b, repair).complete);
  accept(b, p, 'delivery');
  assert(row(b, order).complete && !row(a, order).complete);
  assert.match(row(a, order).description, /tomorrow/i);
  assert(!b.hearOrder('net', operator.name, 'Mesh'));
  world.leave('B');
  world.leave('A');
  world.coast.s.t += 1440;
  world.join('B');
  const next = world.active.get('B');
  counter(next, 'net');
  assert(!row(next, order).complete);
  assert.equal(row(next, order).times, 1);
  assert.equal(row(next, order).day, next.day);
});
