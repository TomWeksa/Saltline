'use strict';

// In-memory D1 adapter. No network or browser is required.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const { readFileSync } = require('node:fs');
const { createHash } = require('node:crypto');
const worker = require('../signal/worker.mjs').default;
const token = (owner) =>
  createHash('sha256')
    .update('saltline-owner:' + owner)
    .digest('base64url');
const owner = 'h'.repeat(43),
  room = token(owner),
  id = 'g'.repeat(43),
  box = 'X'.repeat(300);
const host = { room, owner, name: 'The Mill', count: 1 },
  guest = { room, id };
const offer = { op: 'offer', ...guest, box },
  read = { op: 'read', ...guest };
const create = { op: 'create', ...host },
  poll = { op: 'poll', ...host };
const ip = '8.8.8.8';

function setup(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec('PRAGMA foreign_keys = ON');
  for (const statement of readFileSync(require.resolve('../drizzle/0000_invites.sql'), 'utf8').split(
    '--> statement-breakpoint'
  ))
    db.exec(statement);
  const DB = {
    prepare(sql) {
      const stmt = db.prepare(sql);
      return {
        bind(...args) {
          const run = () => ({ results: [], meta: stmt.run(...args) });
          const all = () => ({ results: stmt.all(...args) });
          return { run, all, first: () => stmt.get(...args), execute: /^SELECT/i.test(sql) ? all : run };
        },
      };
    },
    batch(batch) {
      db.exec('BEGIN');
      try {
        const result = batch.map((x) => x.execute());
        db.exec('COMMIT');
        return result;
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
  };
  async function call(data, status = 200, source = ip, opts = {}) {
    const { origin = 'null', method = 'POST', path = '/api/invites', type = 'application/json' } = opts;
    const headers = { origin, 'content-type': type, 'x-forwarded-for': ip };
    if (source) headers['cf-connecting-ip'] = source;
    const body = method === 'POST' ? (typeof data === 'string' ? data : JSON.stringify(data)) : undefined;
    const result = await worker.fetch(new Request('https://example.com' + path, { method, headers, body }), {
      DB,
    });
    const json = await result.json();
    assert.equal(result.status, status, JSON.stringify(json));
    assert.equal(result.headers.get('cache-control'), 'no-store');
    if (status !== 200) assert.equal(typeof json.error, 'string');
    if (method === 'OPTIONS')
      assert.equal(result.headers.get('access-control-allow-origin'), status === 200 ? origin : null);
    return json;
  }
  return { call, db, DB };
}
test('Only the host can poll, answer or close. Guest receives the answer once paired.', async (t) => {
  const { call, db } = setup(t);
  await call(create);
  await call(create, 409);
  const row = JSON.stringify(db.prepare('SELECT * FROM invite_rooms').get());
  for (const secret of [room, owner, ip]) assert.ok(!row.includes(secret));
  await call(offer);
  assert.deepEqual(await call(read), { box: '' });
  const answer = { op: 'answer', room, owner, id, box: 'Y'.repeat(50) };
  const close = { op: 'close', room, owner };
  for (const request of [poll, answer, close]) await call({ ...request, owner: id }, 403);
  assert.deepEqual(await call(poll), { offers: [{ id, box }] });
  await call(answer);
  await call(answer);
  await call({ ...answer, box: 'full' }, 410);
  assert.deepEqual(await call(poll), { offers: [] });
  assert.deepEqual(await call(read), { box: answer.box });
  await call({ ...read, op: 'drop' });
  await call(read, 410);
  await call(offer);
  await call({ ...answer, box: 'full' });
  assert.deepEqual(await call(read), { box: 'full' });
  await call(close);
  await call(read, 410);
  await call(offer, 410);
  await call(create);
  assert.deepEqual(await call(poll), { offers: [] });
});
test('Only the original host can register an invitation after closure or expiry', async (t) => {
  const { call } = setup(t);
  let now = 600000;
  t.mock.method(Date, 'now', () => now);
  const impostor = { ...create, owner: id };
  await call(impostor, 403);
  await call(create);
  await call({ op: 'close', room, owner });
  await call(impostor, 403);
  await call(offer, 410);
  await call(create);
  now += 51000;
  await call(impostor, 403);
  await call(offer, 410);
  await call(create);
  await call(offer);
});
test('Opt-in discovery exposes only a listing, scoped to a matching public network', async (t) => {
  const { call } = setup(t);
  const search = { op: 'search' };
  await call({ ...create, name: '' }, 200, null);
  assert.deepEqual(await call(search), { games: [] });
  await call(poll);
  const { games } = await call(search);
  const listing = games[0].id;
  assert.match(listing, /^[\w-]{43}$/);
  assert.notEqual(listing, room);
  assert.deepEqual(games, [{ id: listing, name: host.name, count: 1, limit: 8 }]);
  await call({ ...offer, room: listing }, 410);
  for (const source of [
    null,
    '8.8.8.7',
    '172.16.0.2',
    '2a06:98c0:3600::103',
    'fc00::1',
    '10.1.1.1',
    '127.0.0.1',
  ]) {
    assert.deepEqual(await call(search, 200, source), { games: [] });
    if (source !== '8.8.8.7') assert.equal((await call(poll, 200, source)).unlisted, true);
  }
  assert.deepEqual(await call(search), { games: [] });
  await call(poll, 200, '2606:4700:1::1');
  assert.deepEqual(await call(search, 200, '2606:4700:1:0:a::7'), { games });
  assert.deepEqual(await call(search, 200, '2606:4700:1:1:a::7'), { games: [] });
  await call({ ...poll, name: '' });
  assert.deepEqual(await call(search), { games: [] });
  assert.equal((await call({ ...create, owner: id, room: token(id) }, 200, null)).unlisted, true);
});
test('Eight pending, full coast, expiry, lease renewal and cleanup', async (t) => {
  const { call, db } = setup(t);
  let now = 600000;
  t.mock.method(Date, 'now', () => now);
  await call(create);
  for (let i = 0; i < 8; i++) await call({ ...offer, id: String(i).repeat(43) });
  await call(offer, 409);
  now += 44000;
  assert.equal((await call(poll)).offers.length, 8);
  now += 1000;
  await call({ ...read, id: '0'.repeat(43) }, 410);
  assert.deepEqual(await call({ ...poll, count: 8 }), { offers: [] });
  await call(offer, 409);
  await call(poll);
  await call(offer);
  now += 50001;
  await call(poll, 410);
  await call(read, 410);
  assert.deepEqual(await call({ op: 'search' }), { games: [] });
  await call(create);
  assert.equal(db.prepare('SELECT count(*) n FROM invite_offers').get().n, 0);
});
test('CORS, request validation, routing and throttling', async (t) => {
  const { call } = setup(t);
  for (const origin of [
    'null',
    'http://localhost:9090',
    'http://127.0.0.1',
    'http://[::1]:3131',
    'https://saltline.cabledknot9.chatgpt.site',
  ])
    await call(null, 200, ip, { origin, method: 'OPTIONS' });
  await call(null, 403, ip, { origin: 'https://localhost.evil.test', method: 'OPTIONS' });
  await call(null, 404, ip, { path: '/api/invites?room=something' });
  await call(null, 405, ip, { method: 'GET' });
  await call(null, 415, ip, { type: 'text/plain' });
  await call(' '.repeat(100000), 413);
  for (const data of [
    '{',
    'null',
    { op: 'toString' },
    { op: 'search', query: ip },
    { ...create, count: -1 },
    { ...create, name: '<tag>' },
    { ...offer, id: 'x' },
    { ...offer, box: 'full' },
    { ...offer, box: 'X'.repeat(90 * 1024 + 1) },
  ])
    await call(data, 400);
  for (let i = 0; i < 12; i++) {
    const key = String.fromCharCode(65 + i).repeat(43);
    await call({ ...create, owner: key, room: token(key) });
  }
  await call(create, 429);
});
test('Database failures do not expose service details', async () => {
  const request = new Request('https://example.com/api/invites', {
    method: 'POST',
    body: JSON.stringify(create),
    headers: { 'Content-Type': 'application/json' },
  });
  const response = await worker.fetch(request, {
    DB: {
      prepare() {
        throw Object.assign(Error(owner), { status: 400 });
      },
    },
  });
  assert.equal(response.status, 503);
  assert.ok(!(await response.text()).includes(owner));
});

test('Encrypted browser invite works end to end against the real Worker and local SQL schema', async (t) => {
  const { DB, db } = setup(t);
  const src = ['peerLink', 'invites']
    .map((name) => readFileSync(require.resolve('../src/' + name + '.js'), 'utf8'))
    .join('\n');
  const pending = [];
  const load = () =>
    require('node:vm').runInNewContext(src + '\nSaltlineInvites', {
      crypto,
      atob,
      btoa,
      TextDecoder,
      TextEncoder,
      AbortController,
      setTimeout: (fn, ms) => setTimeout(fn, ms === 1100 || ms === 2000 || ms === 2500 ? 15 : ms),
      clearTimeout,
      fetch(url, options) {
        const request = new Request(url, options);
        request.headers.set('origin', 'null');
        request.headers.set('cf-connecting-ip', ip);
        const p = worker.fetch(request, { DB });
        pending.push(p);
        return p;
      },
    });
  const game = load(),
    friend = load();
  let listed = true,
    description;
  const room = await game.host({
    details: () => ({ name: listed ? 'West Bank' : '', count: 1 }),
    accept: () => ({
      answer(offer) {
        assert.equal(offer, 'guest SDP');
        return 'host SDP';
      },
      close() {},
    }),
    onStatus() {},
  });
  try {
    assert.equal((await friend.search())[0].name, 'West Bank');
    await friend.connect(
      room.url,
      {
        offer: () => 'guest SDP',
        accept(reply) {
          description = reply;
        },
      },
      () => true
    );
    assert.equal(description, 'host SDP');
    listed = false;
    await room.refresh();
    assert.equal((await friend.search()).length, 0);
  } finally {
    room.close();
    await Promise.all(pending);
  }
  assert.equal(db.prepare('SELECT count(*) AS n FROM invite_rooms').get().n, 0);
});
