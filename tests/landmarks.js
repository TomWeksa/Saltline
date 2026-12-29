// Run with node tests/landmarks.js during a simulation check phase.
'use strict';
const assert = require('node:assert/strict');
const { Journey, Coast, Stock, HistoryBook, Landmarks, Traits } = require('../server/model');
const execute = require('../server/commands');
const { World } = require('../server/world');

const copy = (data) => JSON.parse(JSON.stringify(data));
function give(g, i) {
  const o = g.create(i, 'Counter fixture', 100, 100, 0, false);
  assert(g.give(o), 'No room for ' + i);
  return o;
}
function arrive(g, id) {
  const { p, key } = g.world.services[id];
  const q = Coast.neighbours(p).find(
    (q) => g.lotAt(q)?.key === key && g.pass(q, false) && !g.otherSurvivorAt?.(q)
  );
  assert(Number.isInteger(q), 'No floor beside ' + id);
  g.s.p = q;
  g.reveal();
  assert.equal(menu(g).id, id);
  assert(g.s.contacts[id].visited);
}
function menu(g) {
  return Landmarks.view(g, g.world.services[g.lotAt().service].p);
}
function offer(g, key) {
  const a = menu(g).actions.find((a) => a.key === key);
  assert(a, 'Missing action ' + key);
  return a;
}
// Read the offer again after supplying ingredients. The command carries only
// the offered serials and revision, never a proposed price, output or credit.
function prepare(g, key) {
  const { req, have } = offer(g, key);
  for (const [i, count] of Object.entries(req)) for (let n = have[i] || 0; n < count; n++) give(g, i);
  const { parts, version } = offer(g, key);
  const revision = g.s.places[menu(g).id].rev + '.' + g.day;
  const target = key === 'charge' ? '.' + (g.radio()?.n || 0) + '.' + g.cellId(g.radio()) : '';
  assert.equal(version, revision + target);
  return { op: 'service', p: menu(g).p, key, parts, version };
}
function accept(g, key, expectedMinutes) {
  const c = prepare(g, key);
  const { block, minutes } = offer(g, key);
  const before = g.s.t;
  if (expectedMinutes !== undefined) assert.equal(minutes, expectedMinutes, key);
  assert(!block, key + ' blocked · ' + block);
  assert(execute(g, c), key);
  if (!g.s.rules?.coop) assert.equal(g.s.t, before + minutes, key);
  for (const n of c.parts || []) assert(!g.item(n), key + ' kept part ' + n);
  return c;
}
function reject(g, c) {
  const state = () => copy([g.s.t, g.s.serial, g.s.bag, g.s.contacts, g.s.places, g.s.skills]);
  const before = state();
  assert(!execute(g, c), 'Unexpected success for ' + c.key);
  assert.deepEqual(state(), before, 'Rejected action changed state for ' + c.key);
}
function repair(g) {
  const { id, actions } = menu(g);
  const jobs = actions.filter((a) => a.group === 'Restoration');
  assert.equal(menu(g).online, id === 'diner');
  if (id !== 'diner') assert(jobs.length > 0, id);
  for (const [index, { key }] of jobs.entries()) {
    const c = accept(g, key, 0);
    assert(g.s.places[id].repairs.includes(key));
    assert.equal(menu(g).online, index === jobs.length - 1, id + ' power state');
    reject(g, c);
  }
  assert(Landmarks.online(g, id));
}

function journey() {
  const g = new Journey(3);
  g.s.beasts = [];
  give(g, 'frame');
  const { services, home } = g.world;
  assert.equal(Landmarks.view(g, services.diner.p), null);
  g.s.t = 5 * 60;
  arrive(g, 'diner');
  repair(g);
  assert(!menu(g).present);
  reject(g, prepare(g, 'soup'));
  g.s.t = 9 * 60 + 5;
  g.reveal();
  assert(menu(g).present);
  const mill = services.mill.anchor;
  assert(!g.known(mill));
  const seen = g.snapshot().seen;
  accept(g, 'report');
  assert(g.known(mill) && !g.visible(mill) && !g.s.contacts.mill.visited);
  assert.equal(g.snapshot().seen, seen);
  const old = prepare(g, 'soup');
  accept(g, 'soup', 0);
  const chowder = g.s.bag.find((o) => o.special === 'bowl');
  assert(chowder);
  const again = prepare(g, 'soup');
  reject(g, { ...again, version: old.version });
  assert.equal(Landmarks.trust(g, 'diner'), 1);

  arrive(g, 'net');
  assert(!g.links().some((n) => n.service === 'net'));
  repair(g);
  assert(g.links().some((n) => n.service === 'net' && n.relay && n.p === services.net.p));
  reject(g, prepare(g, 'download'));
  give(g, 'phone');
  accept(g, 'download');
  for (const id of Landmarks.ids) assert(g.known(services[id].anchor));
  assert(!g.visible(services.rescue.anchor) && !g.visible(services.rescue.p));
  assert(!g.s.entered[services.rescue.key]);
  const radio = give(g, 'radio');
  radio.battery = 20;
  accept(g, 'charge');
  assert.equal(radio.battery, 100);
  const plain = give(g, 'stew');
  const order = prepare(g, 'delivery');
  assert.equal(order.parts[0], chowder.n);
  reject(g, { ...order, parts: [plain.n] });
  const serial = g.s.serial;
  accept(g, 'delivery');
  assert(g.item(plain.n) && !g.item(chowder.n));
  for (const i of ['cell', 'fuse']) assert(g.s.bag.some((o) => o.n > serial && o.i === i));

  arrive(g, 'hospital');
  Object.assign(g.s, { hp: 55, bleed: 6 });
  accept(g, 'triage');
  assert(g.s.hp > 55 && !g.s.bleed && !menu(g).online);
  repair(g);
  accept(g, 'dress', 0);
  assert(g.s.bag.some((o) => o.special === 'dressing'));

  arrive(g, 'power');
  const z = services.power.column,
    other = (z + 1) % 7;
  assert(!HistoryBook.gridState(g, z) && !Landmarks.lit(g, home[4 * z]));
  const pending = prepare(g, 'cooling');
  const part = g.item(pending.parts[0]);
  part.protected = true;
  reject(g, pending);
  const spare = give(g, part.i);
  assert(offer(g, 'cooling').parts.includes(spare.n));
  reject(g, pending);
  repair(g);
  assert(g.item(part.n)?.protected && !g.item(spare.n));
  assert.equal(g.s.places.power.repairs.length, 3);
  assert(HistoryBook.gridState(g, z) && !HistoryBook.gridState(g, other));
  const banks = [z, other].map((district) => {
    const p = Coast.neighbours(home[4 * district]).find((q) => g.pass(q, false) && !g.get(q));
    assert(Number.isInteger(p));
    const f = { k: 'battery', built: true };
    g.change(p, f);
    g.service(p, f);
    return f;
  });
  g.tickBase(60, g.climate());
  assert.deepEqual(
    banks.map((f) => f.charge),
    [2, 0]
  );
  console.log('PASS · Hours, bearings, repeater, emergency care, exact repairs and district power');

  arrive(g, 'mill');
  reject(g, prepare(g, 'gift'));
  repair(g);
  const pine = Landmarks.timber(give(g, 'wood'), 'pine');
  const oak = Landmarks.timber(give(g, 'wood'), 'oak');
  const cut = accept(g, 'cutoak', 0);
  assert.equal(cut.parts[0], oak.n);
  assert(g.item(pine.n));
  const boards = g.s.bag.filter((o) => o.i === 'plank' && o.species === 'oak');
  assert.equal(boards.length, 2);
  assert(boards.every((o) => o.from === Traits.reference(oak)));
  accept(g, 'seasonpine', 0);
  const dried = g.s.bag.find((o) => o.i === 'plank' && o.species === 'pine');
  assert(dried.finish === 'seasoned' && dried.q > pine.q && Landmarks.massFactor(dried) < 1);
  Landmarks.timber(give(g, 'wood'), 'ash');
  accept(g, 'treatash', 0);
  const sealed = g.s.bag.find((o) => o.i === 'plank' && o.species === 'ash');
  assert(sealed.finish === 'treated' && sealed.traits.includes('strong'));
  assert.equal(menu(g).trust, 3);
  const claim = accept(g, 'gift');
  const saw = g.s.bag.find((o) => o.special === 'mill');
  assert.equal(saw.i, 'saw');
  const saved = new Journey(g.s.seed, copy(g.snapshot()));
  assert(saved.s.contacts.mill.gift && saved.item(saw.n).special === 'mill');
  assert(saved.item(sealed.n).finish === 'treated');
  assert(!menu(saved).actions.some((a) => a.key === 'gift'));
  reject(saved, claim);
  assert.equal(saved.s.bag.filter((o) => o.special === 'mill').length, 1);
  assert(Landmarks.lit(saved, home[4 * z]));
  const tree = saved.world.start + 6 - Coast.W;
  assert.equal(saved.get(tree).k, 'tree');
  saved.s.p = Coast.neighbours(tree).find((q) => saved.pass(q, false));
  saved.reveal();
  assert(execute(saved, { op: 'open', p: tree }));
  const logs = saved.get(tree).items.filter((o) => o.i === 'wood');
  assert.equal(logs.length, Stock.defs.saw.stats.chop + 1);
  assert(logs.every((o) => o.species === Landmarks.species(saved, tree)));

  arrive(saved, 'rescue');
  repair(saved);
  saved.s.heat = 40;
  accept(saved, 'dry');
  assert(saved.s.heat > 40);
  accept(saved, 'routes');
  const pins = menu(saved).facts.map((f) => f.p);
  assert(pins.includes(services.power.anchor) && pins.includes(services.hospital.anchor));
  console.log(
    'PASS · Sawn, kiln-dried and treated timber, one gift after reload, rescue and return bearings'
  );
}

function standby() {
  const g = new Journey(3);
  g.s.beasts = [];
  give(g, 'frame');
  g.s.places.net.condition = 1;
  Landmarks.init(g);
  arrive(g, 'net');
  const cell = give(g, 'cell');
  accept(g, 'supply');
  assert.equal(g.cellId(g.s.places.net), cell.n);
  assert(menu(g).online);
  const radio = give(g, 'radio');
  radio.battery = 30;
  const pending = prepare(g, 'charge');
  assert(g.changeCell(radio, null));
  reject(g, prepare(g, 'charge'));
  assert.equal(g.deviceCharge(radio), 0);
  assert(g.changeCell(radio, g.cellSupply()));
  reject(g, pending);
  accept(g, 'charge');
  assert.equal(g.deviceCharge(radio), 100);
  const swap = give(g, 'cell');
  swap.cellCharge = 36;
  const fit = prepare(g, 'fitStandby');
  reject(g, { ...fit, parts: [cell.n] });
  accept(g, 'fitStandby');
  assert.equal(g.deviceCharge(g.s.places.net), 36);
  assert.equal(g.item(cell.n), cell);
  const remove = accept(g, 'removeStandby');
  assert.equal(g.item(swap.n).cellCharge, 36);
  const saved = new Journey(g.s.seed, copy(g.snapshot()));
  assert(!menu(saved).online && !saved.links().some((n) => n.service === 'net'));
  accept(saved, 'fitStandby');
  reject(saved, remove);
  assert(menu(saved).online && saved.links().some((n) => n.service === 'net'));
  console.log('PASS · Removable standby supply, exact radio target and mesh service after reload');
}

function crew() {
  const world = new World({ seed: 47 });
  world.coast.s.beasts = [];
  world.coast.s.t = 10 * 60;
  world.join('host');
  world.join('guest');
  const host = world.run('host', (g) => g);
  const guest = world.run('guest', (g) => g);
  assert.equal(host.s.places, guest.s.places);
  assert.notEqual(host.s.contacts, guest.s.contacts);
  arrive(host, 'diner');
  accept(host, 'soup');
  arrive(guest, 'diner');
  accept(guest, 'soup');
  arrive(guest, 'net');
  repair(guest);
  const removed = accept(guest, 'removeStandby');
  assert(!Landmarks.online(host, 'net'));
  accept(guest, 'fitStandby');
  reject(guest, removed);
  accept(guest, 'delivery');
  assert.equal(host.s.places.net.delivery, host.day);
  assert(Landmarks.online(host, 'net') && !Landmarks.posted(host, 'net'));
  assert(Landmarks.trust(guest, 'net') > 0 && !Landmarks.trust(host, 'net'));
  assert(!host.visible(host.world.services.net.p));
  for (const g of [host, guest]) {
    const panel = menu(g);
    assert(!Object.hasOwn(panel, 'notes') && !panel.actions.some((a) => a.key === 'post'));
    reject(g, { op: 'service', key: 'post', version: panel.actions[0].version, p: panel.p, value: 'Test' });
  }
  const privateNote = { op: 'service', key: 'addressNote', id: 'net', value: 'Bring a laptop' };
  assert(world.run('guest', (g) => execute(g, privateNote)));
  reject(host, privateNote);
  const saved = copy(world.dump());
  assert(!Object.hasOwn(saved.shared, 'contacts') && !Object.hasOwn(saved.players.guest, 'places'));
  // A legacy shared entry is retired without disturbing private notes.
  saved.shared.places.net.notes = [{ copy: 'Legacy', author: 'Kit', t: world.time }];
  const next = new World({ saved });
  next.join('guest');
  next.join('host');
  const a = next.view('host'),
    b = next.view('guest');
  assert(!Object.hasOwn(a.places.net, 'notes'));
  assert.equal(b.contacts.net.personal, privateNote.value);
  assert.deepEqual(a.places, b.places);
  assert(!a.contacts.net && b.contacts.net.visited && b.contacts.net.trust > 0);
  const sameDay = next.run('host', (g) => {
    arrive(g, 'net');
    const second = prepare(g, 'delivery');
    assert(g.item(second.parts[0]).special === 'bowl');
    reject(g, second);
    assert.equal(Landmarks.trust(g, 'net'), 0);
    return second;
  });
  next.leave('guest');
  next.leave('host');
  next.coast.s.t += 1440;
  next.join('host');
  next.run('host', (g) => {
    reject(g, sameDay);
    const tomorrow = accept(g, 'delivery');
    assert.equal(tomorrow.parts[0], sameDay.parts[0]);
    assert.equal(g.s.places.net.delivery, g.day);
  });
  console.log('PASS · Shared repairs, private address book and independent trust after reconnect');
}

journey();
standby();
crew();
