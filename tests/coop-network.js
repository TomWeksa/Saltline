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
      appearance() {
        return { packColour: null };
      },
      moisture() {
        return 'Dry';
      },
      handsetRange() {
        return 0;
      },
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
  assert(reply.players.every((p) => p.packColour === null && p.moisture === 'Dry' && !p.ill));
  assert.ok(!JSON.stringify(reply).includes(b.secret));
  assert.equal((await post('leave', { id: a.id, ticket: a.ticket })).status, 200);
});

test('A dedicated server can be managed without joining. Only local requests can manage it.', async (t) => {
  const { Admin, access } = require('../server/admin');
  const fs = require('node:fs'),
    os = require('node:os'),
    path = require('node:path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'saltline-dashboard-'));
  t.after(() => fs.rmSync(dir, { force: true, recursive: true }));
  let now = 0;
  const copies = [];
  const file = {
    file: path.join(dir, 'tiny.json'),
    save(data) {
      fs.writeFileSync(file.file, JSON.stringify(data));
    },
    list: () => copies.map((_, n) => ({ id: String(n), size: 1, time: Date.now() })),
    backup: (data) => copies.push(structuredClone(data)),
    read: (id) => structuredClone(copies[id]),
  };
  const policy = access(file);
  assert.equal(access(file).code, policy.code);
  const options = {
    mode: 'dedicated',
    World: Counter,
    execute: () => true,
    code: policy.code,
    save: file.save,
    now: () => now,
  };
  let game = new Session(options);
  const getSession = () => game;
  const urls = () => ['http://192.168.1.90:8731'];
  const admin = new Admin({
    getSession,
    file,
    access: policy,
    urls,
    place: () => 'The quay',
    replace: (next) => (game = next),
  });
  let stopped = false;
  const server = httpGame({
    getSession,
    nearby: () => null,
    urls,
    mode: 'dedicated',
    getAdmin: () => admin,
    shutdown: () => {
      stopped = true;
    },
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const origin = 'http://127.0.0.1:' + server.address().port;
  const call = (body, route = 'admin', headers = {}) =>
    fetch(origin + '/api/' + route, {
      method: 'POST',
      headers: { origin, 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    });
  const run = async (body) => {
    const res = await call(body);
    assert.equal(res.status, 200);
    return res.json();
  };
  const forwarded = { 'X-Forwarded-For': '192.168.20.5' };
  const start = await run({ op: 'status' });
  assert.equal(start.players.length, 0);
  assert.equal(start.code, policy.code);
  assert.equal((await call({ op: 'status' }, 'admin', forwarded)).status, 403);
  assert.equal((await call({ op: 'stop' }, 'admin', { origin: 'https://elsewhere.test' })).status, 403);
  assert.equal((await fetch(origin + '/admin', { headers: forwarded })).status, 404);
  for (const route of ['/admin', '/admin/panel.js', '/admin/panel.css', '/src/qr.js'])
    assert.equal((await fetch(origin + route)).status, 200);
  const info = await (await call({}, 'info', forwarded)).json();
  assert.equal(info.admin, false);
  assert.ok(!JSON.stringify(info).includes(policy.code));
  const settings = {
    op: 'settings',
    name: 'Boathouse',
    preferred: 'saltline.home.arpa',
    emptyRuns: true,
    code: '1234',
  };
  assert.equal((await call({ ...settings, preferred: 'https://guest@example.com/' })).status, 400);
  const result = await run(settings);
  assert.equal(result.preferred, 'http://saltline.home.arpa:8731');
  assert.equal(access(file).code, '1234');
  assert.equal(access(file, 'environment').code, 'environment');
  assert.throws(() => access(file, 'environment').set('nope'));
  now = 4000;
  game.pulse();
  assert.equal(game.world.number, 1);
  await run({ op: 'backup' });
  await run({ op: 'pause', value: true });
  now += 4000;
  game.pulse();
  assert.equal(game.world.number, 1);
  const guest = game.join({ name: 'Pat', code: '1234' }, false);
  assert.equal(game.sync({ ...guest, seq: 1, command: { op: 'count' } }).ok, false);
  const kicked = await run({ op: 'kick', id: guest.id });
  assert.equal(kicked.players.length, 0);
  assert.throws(() => game.auth(guest), /ended/);
  await run({ op: 'pause', value: false });
  now += 4000;
  game.pulse();
  assert.equal(game.world.number, 2);
  const restored = await run({ op: 'restore', id: '0' });
  assert.equal(restored.backups.length, 2);
  assert.equal(game.world.number, 1);
  assert.equal((await run({ op: 'download' })).data.number, 1);
  assert.equal((await run({ op: 'download', id: '1' })).data.number, 2);
  assert.equal(game.summary().count, 0);
  await run({ op: 'stop' });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(stopped, true);
});

test('The portable browser bundle loads its shared host protocol without Node APIs', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const vm = require('node:vm');
  const core = require('../server/model');
  const { uid, randomSeed, credentials } = require('../server/identity');
  const code = fs.readFileSync(path.join(__dirname, '../src/hostBundle.js'), 'utf8');
  const sandbox = vm.createContext({ ...core, structuredClone, uid, randomSeed });
  const runtime = vm.runInContext(code + '\nbrowserRuntime({uid,randomSeed})', sandbox);
  let saved;
  const room = new runtime.Session({
    World: Counter,
    execute: runtime.execute,
    now: () => 0,
    mode: 'dedicated',
    save: (value) => (saved = structuredClone(value)),
    code: '',
  });
  assert.equal(room.clients.size, 0);
  const member = room.join({ name: 'River' }, false, credentials(''));
  assert.equal(room.clients.size, 1);
  room.leave(room.auth(member));
  assert.equal(saved.meta.members.length, 1);
  const back = room.join({ name: 'River', secret: member.secret }, false, credentials(member.secret));
  assert.equal(back.id, member.id);
  assert.equal(typeof runtime.World, 'function');
  assert.equal(typeof runtime.execute.range, 'function');
});

test('Portable player-host and invited guests share one session and retain separate survivors', async () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const vm = require('node:vm');
  const { createHash } = require('node:crypto');
  const { uid, randomSeed } = require('../server/identity');
  const digest = async (value) => createHash('sha256').update(value).digest('hex');
  const sandbox = vm.createContext({
    ...require('../server/model'),
    structuredClone,
    uid,
    randomSeed,
    clearTimeout,
    setTimeout,
  });
  const load = (file) => fs.readFileSync(path.join(__dirname, '../src', file + '.js'), 'utf8');
  const { Session, attach } = vm.runInContext(
    load('hostBundle') +
      '\n' +
      load('peerSession') +
      '\n({...browserRuntime({uid,randomSeed}),attach:PeerSession.attach})',
    sandbox
  );
  let saved;
  const open = (mode) => {
    const room = new Session({
      mode,
      World: Counter,
      now: () => 0,
      stored: saved,
      code: '',
      save: (value) => (saved = structuredClone(value)),
      execute: () => {
        room.world.tick();
        return true;
      },
    });
    const seat = (local) => attach(room, { close() {} }, () => true, uid, digest, local);
    return { room, owner: seat(true), peer: seat(false) };
  };
  const { room, owner, peer } = open('host');
  assert.equal((await owner('info', {})).world, null);
  await assert.rejects(peer('join', { host: true, name: 'Other' }), { status: 410 });
  const home = await owner('join', { name: 'Mae', worldName: 'Bay', seed: 7 });
  assert.equal(home.host, true);
  assert.equal(home.world.name, 'Bay');
  const away = await peer('join', { host: true, name: 'Sam' });
  assert.equal(away.host, false);
  assert.equal(away.players.length, 2);
  assert.notEqual(home.id, away.id);
  await assert.rejects(peer('leave', home), { status: 410 });
  const command = { ...home, seq: 1, command: { op: 'count' } };
  const first = await owner('sync', command);
  assert.equal(first.patch.number, 1);
  first.patch.number = 77;
  assert.equal((await owner('sync', command)).patch.number, 1);
  assert.equal((await peer('sync', { ...away, seq: 1 })).patch.number, 1);
  await peer('leave', away);
  assert.equal(room.clients.size, 1);
  const again = await peer('join', { name: 'Sam', secret: away.secret });
  assert.equal(again.id, away.id);
  await owner('leave', home);
  assert.equal(room.clients.size, 0);
  assert.equal(room.world, null);
  await assert.rejects(peer('sync', { ...again, seq: 1 }), { status: 410 });
  const idle = open('dedicated');
  assert.equal(idle.room.clients.size, 0);
  assert.equal(idle.room.world.number, 1);
  const next = open('host');
  const back = await next.owner('join', { name: 'Mae', secret: home.secret });
  assert.equal(back.id, home.id);
  assert.equal(back.world.id, home.world.id);
  assert.equal(back.patch.number, 1);
});
