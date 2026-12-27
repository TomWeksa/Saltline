// Run with node --test tests/white-tor-air.js in the next simulation phase.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { Airwaves, Coast, Journey, Landmarks } = require('../server/model');

function radio(version) {
  const g = new Journey(3, undefined, undefined, version);
  const bag = g.equipped('bag');
  g.s.bag = [bag];
  g.s.kit = { bag: bag.n };
  g.s.beasts = [];
  const give = (i) => {
    const o = g.create(i, 'Shortwave kit', 100, 100, 0, false);
    assert(g.give(o));
    return o;
  };
  const set = give('wireless');
  const tune = (action, value) => Airwaves.perform(g, action, value, set.n);
  const air = g.s.restorations.air;
  air.frequency = 6600;
  return { g, set, tune, air, give };
}

function visitMarket(g) {
  g.s.p = g.world.marks[2] + Coast.W;
  g.reveal();
  assert(g.meetSeller(0));
}

test('White Tor can be found by seeking. A successful listen is needed to get the request.', () => {
  const { g, set, air, tune } = radio();
  visitMarket(g);
  assert(tune('swTune', 'seek'));
  assert.equal(air.frequency, 6610);
  assert(!g.s.tasks.entries.whiteTor);
  assert(!tune('swRecord'));
  set.power = 0;
  assert(!tune('swListen'));
  assert(!g.s.tasks.entries.whiteTor);
  set.power = 100;
  const call = Landmarks.ridgeCall(g);
  assert(tune('swListen'));
  assert.equal(air.last.copy, call);
  assert.equal(g.s.tasks.entries.whiteTor.via, 'Shortwave');
  assert.equal(g.s.tasks.entries.whiteTor.p, g.world.services.rescue.anchor);
  assert(tune('swListen'));
  assert.equal(g.taskRows().filter((r) => r.key === 'whiteTor').length, 1);
});

test('A pre-market tape can give the request later. The restored station broadcasts weather.', () => {
  const { g, air, tune, give } = radio();
  const tape = give('reelTape');
  assert(tune('swTune', 10));
  assert(tune('swRecord'));
  assert(tape.recording.ridgeRequest);
  assert.equal(g.taskRows().length, 0);
  visitMarket(g);
  assert(!g.s.tasks.entries.whiteTor);
  assert(tune('swPlay', tape.n));
  assert.equal(g.s.tasks.entries.whiteTor.via, 'Shortwave');
  g.s.places.rescue.supplies = { tins: 2, bandage: 2, coil: 1 };
  assert(Landmarks.ridgeOnline(g));
  const report = Landmarks.ridgeReport(g);
  assert(tune('swListen'));
  assert.equal(air.last.copy, report);
  assert(!air.last.ridgeRequest);
  assert(tune('swPlay', tape.n));
  assert.equal(air.last.copy, tape.recording.copy);
  assert(g.taskRows().find((r) => r.key === 'whiteTor').complete);
});

test('A coast without White Tor Rescue has no carrier on 6610 kHz', () => {
  const { g, air, tune } = radio(4);
  visitMarket(g);
  assert(tune('swTune', 10));
  assert.equal(air.frequency, 6610);
  assert(!tune('swListen'));
  assert(!g.s.tasks.entries.whiteTor);
});
