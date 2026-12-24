'use strict';

// Isolate the browser scripts in separate VM contexts. Only Web Crypto and the
// actual invitation code are live. All timers, mailboxes and peers are local.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { webcrypto, createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const { setImmediate: turn } = require('node:timers/promises');

const source =
  ['peerLink', 'invites']
    .map((name) => readFileSync(join(__dirname, '..', 'src', name + '.js'), 'utf8'))
    .join('\n') + '\nSaltlineInvites;';
const endpoint = 'https://saltline.cabledknot9.chatgpt.site/api/invites';

async function until(condition, message) {
  const end = performance.now() + 2500;
  while (!condition()) {
    if (performance.now() > end) assert.fail(message);
    await turn(); // Let Node finish a pending Web Crypto operation.
  }
  await turn();
}

function fixture(t, { failAnswer = false } = {}) {
  const rooms = new Map(),
    requests = [],
    timers = new Map(),
    links = [],
    statuses = [];
  let now = 100000,
    serial = 0;
  function later(fn, ms) {
    const id = ++serial;
    timers.set(id, { at: now + ms, fn });
    return id;
  }
  async function advance(ms) {
    const target = now + ms;
    for (;;) {
      const first = [...timers].filter(([, v]) => v.at <= target).sort((a, b) => a[1].at - b[1].at)[0];
      if (!first) break;
      const [id, event] = first;
      timers.delete(id);
      now = event.at;
      event.fn();
      await turn();
    }
    now = target;
  }
  function reply(data = {}, status = 200) {
    return { ok: status === 200, status, json: async () => structuredClone(data) };
  }
  const gone = () => reply({ error: 'Invitation expired' }, 410);
  async function fetch(url, options) {
    const body = JSON.parse(options.body);
    const { op, room, owner, id, box, name, count } = body;
    requests.push({ url, options, body });
    if (op === 'search') {
      const games = [...rooms.values()]
        .filter((r) => r.name)
        .map((r) => ({ id: r.listing, name: r.name, count: r.count, limit: 8 }));
      return reply({ games });
    }
    if (op === 'create') {
      rooms.set(room, { owner, name, count, listing: 'public-' + ++serial, mail: new Map() });
      return reply();
    }
    const r = rooms.get(room);
    if (!r) return gone();
    if (['poll', 'answer', 'close'].includes(op) && owner !== r.owner)
      return reply({ error: 'Only the host can do that.' }, 403);
    switch (op) {
      case 'poll': {
        r.name = name;
        r.count = count;
        const offers = [...r.mail].filter(([, m]) => !m.answer).map(([id, m]) => ({ id, box: m.offer }));
        return reply({ offers });
      }
      case 'offer':
        if (r.count >= 8) return reply({ error: 'This coast is full.' }, 409);
        r.mail.set(id, { offer: box, answer: '' });
        return reply();
      case 'answer':
        if (failAnswer) {
          failAnswer = false;
          return reply({ error: 'Retry shortly.' }, 503);
        }
        if (!r.mail.has(id)) return gone();
        r.mail.get(id).answer = box;
        return reply();
      case 'read':
        return r.mail.has(id) ? reply({ box: r.mail.get(id).answer }) : gone();
      case 'drop':
        r.mail.delete(id);
        return reply();
      case 'close':
        rooms.delete(room);
        return reply();
      default:
        return reply({ error: 'Unknown operation.' }, 400);
    }
  }
  function client() {
    return runInNewContext(source, {
      atob,
      btoa,
      TextEncoder,
      TextDecoder,
      crypto: webcrypto,
      AbortController,
      fetch,
      Date: { now: () => now },
      setTimeout: later,
      clearTimeout: (id) => timers.delete(id),
    });
  }
  const calls = (op) => requests.filter((r) => r.body.op === op).map((r) => r.body);
  const wait = (op, n = 1) => until(() => calls(op).length >= n, 'Expected ' + n + ' ' + op + ' messages');
  const details = { name: '', count: 0 };
  async function host(
    accept = () => {
      const link = {
        closed: false,
        answer(offer) {
          link.offer = offer;
          return 'private answer to ' + offer;
        },
        close() {
          link.closed = true;
        },
      };
      links.push(link);
      return link;
    }
  ) {
    const handle = await client().host({
      details: () => ({ ...details }),
      accept,
      onStatus: (s) => statuses.push(s),
    });
    t.after(() => handle.close());
    return handle;
  }
  function guest(url, label = 'Harbour') {
    let active = true;
    const description =
      'v=0\r\ns=private guest ' + label + '\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\n';
    const received = [];
    const done = client().connect(
      url,
      { offer: async () => description, accept: async (answer) => received.push(answer) },
      () => active
    );
    return {
      description,
      received,
      done,
      cancel: () => {
        active = false;
      },
    };
  }
  return { host, guest, client, details, requests, calls, wait, advance, rooms, links, timers, statuses };
}

test('Only a canonical browser invitation or full link parses', async (t) => {
  const f = fixture(t),
    api = f.client();
  const part = 'A'.repeat(43),
    code = 'saltline2.' + part + '.' + part;
  assert.equal(api.parse('  ' + code + '\n'), code);
  assert.equal(api.parse('https://saltline.cabledknot9.chatgpt.site/#' + code), code);
  for (const bad of [
    '',
    null,
    'saltline1.' + part,
    'saltline2.' + part,
    'saltline2.' + part.slice(0, -1) + 'B.' + part,
    code.slice(0, -1),
    code + 'A',
    code + '?extra',
    code.slice(0, -1) + 'B',
  ]) {
    assert.equal(api.parse(bad), '');
  }
  await assert.rejects(f.guest('old-link').done, /full invitation/);
  assert.equal(f.requests.length, 0);
});

test('Two guests independently join one link by automatic polling without exposing pairing text', async (t) => {
  const f = fixture(t),
    host = await f.host();
  const invite = f.client().parse(host.url);
  assert.ok(invite);
  const [, room, secret] = invite.split('.');
  const [created] = f.calls('create');
  assert.equal(created.room, room);
  assert.equal(
    createHash('sha256')
      .update('saltline-owner:' + created.owner)
      .digest('base64url'),
    room
  );
  assert.notEqual(created.owner, secret);
  const a = f.guest(host.url, 'Jetty'),
    b = f.guest(invite, 'Café');
  await f.wait('offer', 2);
  await f.advance(1100);
  assert.equal(f.calls('read').length, 2);
  assert.equal(f.links.length, 0);
  await f.advance(900);
  await f.wait('answer', 2);
  await f.advance(200);
  await Promise.all([a.done, b.done]);
  for (const guest of [a, b]) assert.deepEqual(guest.received, ['private answer to ' + guest.description]);
  assert.equal(f.links.length, 2);
  assert.ok(f.calls('offer').every((o) => o.room === room && !o.owner));
  assert.equal(new Set(f.calls('offer').map((o) => o.id)).size, 2);
  assert.equal(f.calls('drop').length, 2);
  assert.equal([...f.rooms.values()][0].mail.size, 0);
  host.close();
  host.close();
  assert.equal(f.calls('close').length, 1);
  assert.ok(
    f.links.every((link) => !link.closed),
    'Joined peers survive link revocation'
  );
  await turn();
  assert.equal(f.rooms.size, 0);
  assert.equal(f.timers.size, 0);
  for (const { url, options, body } of f.requests) {
    assert.equal(url, endpoint);
    assert.equal(options.method, 'POST');
    assert.equal(options.referrerPolicy, 'no-referrer');
    assert.equal(options.credentials, 'omit');
    assert.equal(options.redirect, 'error');
    assert.equal(options.cache, 'no-store');
    if (['close', 'drop'].includes(body.op)) assert.equal(options.keepalive, true);
    for (const hidden of [invite, secret, 'private guest', 'private answer', 'webrtc-datachannel']) {
      assert.equal(options.body.includes(hidden), false);
    }
  }
});

test('A host appears only after opting in and can withdraw a listing without ending the link', async (t) => {
  const f = fixture(t),
    host = await f.host(),
    client = f.client();
  assert.deepEqual(await client.search(), []);
  Object.assign(f.details, { name: 'Grey Haven', count: 3 });
  await host.refresh();
  const [game] = await client.search();
  assert.deepEqual(game, { id: game.id, name: 'Grey Haven', count: 3, limit: 8 });
  assert.notEqual(game.id, f.calls('create')[0].room);
  f.details.name = '';
  await host.refresh();
  assert.deepEqual(await client.search(), []);
  assert.ok(f.calls('search').every((data) => Object.keys(data).length === 1));
  assert.equal(f.rooms.size, 1);
  assert.deepEqual(f.statuses, ['ready', 'ready']);
});

test('The service or a newly full host can refuse admission and all posted tickets are cleaned up', async (t) => {
  const f = fixture(t);
  f.details.count = 8;
  const host = await f.host(() => null);
  await assert.rejects(f.guest(host.url).done, { status: 409 });
  f.details.count = 7;
  await host.refresh();
  const refused = assert.rejects(f.guest(host.url).done, /world is full/);
  await f.wait('offer', 2);
  await host.refresh();
  await f.wait('answer');
  await f.advance(1100);
  await refused;
  assert.equal(f.calls('drop').length, 1);
  assert.equal([...f.rooms.values()][0].mail.size, 0);
});

test('A guest cancelling before the next poll drops its pending ticket', async (t) => {
  const f = fixture(t),
    host = await f.host(),
    g = f.guest(host.url);
  await f.wait('offer');
  g.cancel();
  await f.advance(1100);
  await g.done;
  await host.refresh();
  assert.equal(f.calls('drop').length, 1);
  assert.equal(f.links.length, 0);
  assert.equal(g.received.length, 0);
});

test('Revoking a link closes pending peers and blocks both late replies and future guests', async (t) => {
  const f = fixture(t);
  let release,
    closed = false;
  const host = await f.host(() => ({
    answer: () =>
      new Promise((resolve) => {
        release = resolve;
      }),
    close() {
      closed = true;
    },
  }));
  const expired = assert.rejects(f.guest(host.url).done, { status: 410 });
  await f.wait('offer');
  await host.refresh();
  await until(() => release, 'Host should be answering');
  host.close();
  assert.ok(closed);
  release('late answer');
  await f.advance(1100);
  await expired;
  await assert.rejects(f.guest(host.url).done, { status: 410 });
  assert.equal(f.calls('answer').length, 0);
  assert.equal(f.calls('drop').length, 1);
  assert.equal(f.timers.size, 0);
});

test('A transient answer delivery failure retries the same reply without creating another peer', async (t) => {
  const f = fixture(t, { failAnswer: true }),
    host = await f.host(),
    g = f.guest(host.url);
  await f.wait('offer');
  await host.refresh();
  await f.wait('answer');
  await f.advance(5000);
  await f.wait('answer', 2);
  await f.advance(1100);
  await g.done;
  assert.deepEqual(f.calls('answer')[1], f.calls('answer')[0]);
  assert.equal(f.links.length, 1);
  assert.equal(f.links[0].closed, false);
  assert.deepEqual(g.received, ['private answer to ' + g.description]);
});

test('An expired room stops host polling and clears the old link', async (t) => {
  const f = fixture(t),
    host = await f.host();
  f.rooms.clear();
  await host.refresh();
  await f.advance(12000);
  assert.deepEqual(f.statuses, ['expired']);
  assert.equal(f.calls('poll').length, 1);
  assert.equal(f.timers.size, 0);
});
