// Run with node tests/coop-radio.js during a simulation check phase.
// Exercise the same command handlers as the server with two connected players.
'use strict';
const assert = require('node:assert/strict');
const { World } = require('../server/world');
const execute = require('../server/commands');
const world = new World({ seed: 3 });
const start = world.time;
function survivor(name) {
  world.join(name);
  return world.run(name, (g) => {
    const bag = g.equipped('bag');
    g.s.bag = [bag];
    g.s.kit = { bag: bag.n };
    return g;
  });
}
function give(g, type) {
  const item = g.create(type, 'Test kit', 100, 100, 0, false);
  assert(g.give(item), 'Could not equip ' + type);
  return item;
}
function send(id, op, action, options = {}) {
  const peers = ['Lee', 'Sam'].map((name) =>
    world.run(name, (g) => ({
      name,
      id: name,
      p: g.s.p,
      ride: g.s.restorations.ride,
      r: execute.range(g),
    }))
  );
  return world.run(id, (g) =>
    execute(
      g,
      { op, action, ...options },
      {
        sender: { id, name: id },
        peers,
        deliver: (target, fn) => world.run(target, fn),
      }
    )
  );
}

const a = survivor('Lee'),
  b = survivor('Sam');
const sender = give(a, 'radio'),
  receiver = give(b, 'radio');
const body = 'Meet at the quay.';
const call = () => send('Lee', 'radio', 'crew', { to: 'Sam', body });
assert.equal(call(), false, 'Sending needs a paired terminal');
give(a, 'phone');
receiver.battery = 0;
assert.equal(call(), false, 'Cannot deliver to an unpowered set');
receiver.battery = 100;
assert.equal(send('Lee', 'radio', 'crew', { to: 'Sam', body: 'X'.repeat(161) }), false);
assert.equal(sender.battery, 100);
assert.equal(b.unread().length, 0);

// A different numbering sequence makes accidental cross-log indices visible.
b.s.messageSeq = 27;
assert(call());
const outgoing = a.s.messages[0],
  incoming = b.unread()[0];
assert.equal(incoming.copy, body);
assert.equal(incoming.from, 'Lee');
assert.notEqual(incoming.id, outgoing.id);
assert.equal(outgoing.remote, incoming.id);
assert.equal(incoming.remote, outgoing.id);
assert(sender.battery < 100);
assert.equal(receiver.battery, 100);
assert(send('Sam', 'radio', 'read', { id: incoming.id }));
assert.equal(b.unread().length, 0);
give(b, 'phone');
assert(send('Sam', 'radio', 'crew', { to: 'Lee', body: 'On my way.', parent: incoming.id }));
assert.equal(a.unread()[0].parent, outgoing.id);
assert.equal(b.s.messages[0].parent, incoming.id);
assert.equal(a.operator(a.unread()[0]), -1);
console.log('PASS · Paired sending, receive-only handset, charge, separate logs and replies');

// Shortwave tuning belongs to the operator, while recordings travel with the cassette.
const set = give(a, 'wireless'),
  tape = give(a, 'reelTape');
const battery = sender.battery;
assert.equal(send('Lee', 'restore', 'swRecord', { expected: -1 }), false);
assert(!tape.recording);
assert(send('Lee', 'restore', 'swRecord', { expected: set.n }));
assert.equal(tape.recording.khz, 6030);
assert.equal(sender.battery, battery);
assert.equal(b.s.restorations.air.log.length, 0);
assert(send('Lee', 'restore', 'swTune', { value: 10 }));
assert.equal(a.s.restorations.air.frequency, 6040);
assert.equal(b.s.restorations.air.frequency, 6030);
assert(send('Lee', 'restore', 'swPlay', { value: tape.n }));
assert.equal(a.s.restorations.air.last.copy, tape.recording.copy);
assert(a.s.restorations.air.last.playback);
console.log('PASS · Separate receiver tuning, cassette recording and playback');

// Move both operators to the same project so range does not mask a seat conflict.
const cycle = a.s.restorations.sites.cycle;
const road = a.world.ground.findIndex((k) => 'drbc'.includes(k));
assert(road >= 0);
cycle.p = a.s.p = b.s.p = road;
a.s.bag = [a.equipped('bag')];
b.s.bag = [b.equipped('bag')];
const oil = give(a, 'oil'),
  chain = give(a, 'chain');
const tapeRoll = give(b, 'tape');
give(b, 'rubber');
const fit = (id, part) => send(id, 'restore', 'rstFix', { key: 'cycle', part });
assert(fit('Lee', 0));
assert.equal(b.s.restorations.sites.cycle.parts.length, 1);
assert(cycle.parts[0].serials.includes(oil.n));
assert(cycle.parts[0].serials.includes(chain.n));
assert.equal(fit('Sam', 0), false, 'A stale request cannot pay for the next stage');
assert.equal(b.item(tapeRoll.n), tapeRoll);
assert(fit('Sam', 1));
const ride = (id, park = false) => send(id, 'restore', 'rstRide', { key: 'cycle', park });
assert(ride('Lee'));
assert.equal(ride('Sam'), false, 'Cannot mount an occupied vehicle');
assert(ride('Lee', true));
assert(ride('Sam'));
assert.equal(b.s.restorations.ride, 'cycle');
assert.equal(world.time, start);
console.log('PASS · Shared restoration, materials, rider exclusion and handover');
