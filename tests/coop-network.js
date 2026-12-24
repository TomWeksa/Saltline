'use strict';
// Protocol checks use a counter in place of the game. No coast is generated
// and no browser storage, LAN interfaces or real world saves are touched.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { Session } = require('../server/session');
const { httpGame } = require('../server/start');
class Counter {
  constructor({ saved }) {
    this.number = saved?.number || 0;
    this.clients = new Map();
  }
  join(id) {
    this.clients.set(id, {
      s: { p: 1 },
      equipped() {},
      restMode() {
        return 'sleep';
      },
      fail() {
        return false;
      },
    });
  }
  leave(id) {
    this.clients.delete(id);
  }
  run(id, action) {
    return action(this.clients.get(id));
  }
  tick() {
    this.number++;
  }
  dump() {
    return { number: this.number };
  }
  view(id, first) {
    return { number: this.number, ...(first ? { seen: 'large map' } : {}) };
  }
}
function fixture(mode = 'host', stored = null) {
  let now = 0,
    saved;
  const session = new Session({
    World: Counter,
    mode,
    code: 'crew',
    now: () => now,
    save: (x) => (saved = structuredClone(x)),
    stored,
    execute: () => {
      session.world.tick();
      return true;
    },
  });
  const open = () => session.join({ name: 'Lee', host: true, code: 'crew' }, true);
  const join = (name, secret) => session.join({ name, secret, code: 'crew' }, false);
  function client(who) {
    let seq = 0;
    return (command) => session.sync({ id: who.id, ticket: who.ticket, seq: ++seq, command });
  }
  return {
    session,
    open,
    join,
    client,
    save: () => saved,
    pulse(ms) {
      now += ms;
      session.pulse();
    },
  };
}
test('Only the local owner can host and leaving disconnects all guests', () => {
  const f = fixture();
  assert.throws(() => f.session.join({ host: true, name: 'Dee' }, false), /host controls/);
  const a = f.open();
  assert.throws(() => f.session.join({ name: 'Dee' }, false), /invite code/);
  const b = f.join('Dee');
  assert.equal(f.session.summary().count, 2);
  f.session.leave(a);
  assert.equal(f.session.world, null);
  assert.throws(() => f.client(b)(), /ended/);
  const a2 = f.session.join({ host: true, name: 'Lee' }, true);
  assert.equal(a.id, a2.id);
  assert.equal(f.session.summary().locked, true);
  assert.throws(() => f.join('Dee'), /private survivor key/);
  assert.equal(f.join('Dee', b.secret).id, b.id);
});
test('Dedicated saves reopen, retries have exactly one effect, time freezes when empty', () => {
  const f = fixture('dedicated'),
    a = f.join('Pat'),
    b = f.join('Mick');
  const packet = { id: a.id, ticket: a.ticket, seq: 1, command: { op: 'count' } };
  const one = f.session.sync(packet);
  assert.deepEqual(one, f.session.sync(packet));
  assert.equal(one.patch.number, 1);
  assert.deepEqual(one.removed, []);
  assert.deepEqual(f.client(b)().patch, { number: 1 });
  f.session.leave(a);
  f.session.leave(b);
  f.pulse(60000);
  assert.equal(f.session.world.number, 1);
  const restart = fixture('dedicated', f.save());
  assert.equal(restart.join('Pat', a.secret).patch.number, 1);
  assert.equal(restart.session.summary().id, f.session.summary().id);
});
test('Rest requires every current member and one wake cancels the entire skip', () => {
  const f = fixture(),
    a = f.client(f.open()),
    b = f.client(f.join('Dee'));
  const { vote } = a({ op: 'sleep', hours: 4 });
  assert.equal(vote.fast, false);
  assert.equal(vote.yes.length, 1);
  f.pulse(100);
  assert.equal(f.session.world.number, 0);
  assert.equal(b({ op: 'agree', vote: 'old' }).ok, false);
  assert.equal(b({ op: 'agree', vote: vote.id }).vote.fast, true);
  f.pulse(100);
  assert.equal(f.session.world.number, 6);
  assert.equal(a({ op: 'wake', vote: vote.id }).vote, null);
  f.pulse(100);
  assert.equal(f.session.world.number, 6);
  const next = a({ op: 'wait' }).vote;
  assert.equal(b({ op: 'wake', vote: next.id }).vote, null);
  assert.equal(a({ op: 'wait' }).vote.yes.length, 1);
  f.join('Robin');
  assert.equal(a().vote, null);
});
test('Solo votes complete immediately on the shared timer, host timeout saves and closes', () => {
  const f = fixture(),
    a = f.client(f.open());
  assert.equal(a({ op: 'wait' }).vote.fast, true);
  for (let i = 0; i < 3; i++) f.pulse(100);
  assert.equal(a().vote, null);
  assert.equal(f.session.world.number, 15);
  f.pulse(31000);
  assert.equal(f.session.world, null);
  assert.equal(f.save().data.number, 15);
});
test('HTTP serves the co-op client, validates origins and keeps world files private', async (t) => {
  const f = fixture();
  const server = httpGame({ getSession: () => f.session, mode: 'host', nearby: () => null, urls: () => [] });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const origin = 'http://127.0.0.1:' + server.address().port;
  const post = (method, data, headers = {}) =>
    fetch(origin + '/api/' + method, {
      method: 'POST',
      headers: { origin, 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(data),
    });
  assert.match(await (await fetch(origin)).text(), /<html data-coop/);
  for (const route of ['/server/start.js', '/.git/config', '/worlds/home.json'])
    assert.equal((await fetch(origin + route)).status, 404);
  assert.equal((await post('info', {}, { origin: 'https://example.com' })).status, 403);
  assert.equal((await (await post('info', {})).json()).local, true);
  assert.equal(
    (await post('join', { name: 'Pat', host: true }, { 'X-Forwarded-For': '192.168.1.5' })).status,
    403
  );
  const a = await (await post('join', { name: 'Pat', host: true })).json();
  assert.equal(a.host, true);
  assert.equal((await post('sync', { id: a.id, ticket: 'resigned', seq: 1 })).status, 410);
  const b = await (await post('join', { name: 'Sam' })).json();
  const reply = await (await post('sync', { id: a.id, ticket: a.ticket, seq: 1 })).json();
  assert.deepEqual(
    reply.players.map((p) => p.name),
    ['Pat', 'Sam']
  );
  assert.ok(!JSON.stringify(reply).includes(b.secret));
  assert.equal((await post('leave', { id: a.id, ticket: a.ticket })).status, 200);
});
