'use strict';

// Run node tests/lan.js. In-memory datagrams model two launchers on a
// shared Wi-Fi network. No actual interfaces, game saves or ports are used.
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { test } = require('node:test');
const dgram = require('node:dgram');
const os = require('node:os');
const { startLan, addresses } = require('../server/lan');

const WiFi = '192.168.51.7';
const other = '192.168.51.19';
const wired = '10.0.0.8';
const adapter = (address) => [{ address, netmask: '255.255.255.0', internal: false }];
const world = {
  id: 'a1bc_cdde-0123456789',
  name: 'Misty Quay',
  mode: 'host',
  count: 1,
  limit: 8,
  locked: true,
};

function network(t) {
  const sockets = [],
    timers = [];
  let adapters = { wlan0: adapter(WiFi) };
  let now = 0;
  t.mock.method(os, 'networkInterfaces', () => adapters);
  t.mock.method(globalThis, 'setInterval', (fn, ms) => {
    const timer = { fn, ms, unref() {} };
    timers.push(timer);
    return timer;
  });
  t.mock.method(globalThis, 'clearInterval', (timer) => {
    timer.cancelled = true;
  });
  class Socket extends EventEmitter {
    sent = [];
    joined = new Set();
    bind(port, addr, done) {
      this.port = port;
      this.ready = done;
    }
    unref() {}
    setTTL(ttl) {
      this.ttl = ttl;
    }
    setMulticastLoopback(enable) {
      this.loop = enable;
    }
    setMulticastTTL(ttl) {
      this.multicastTTL = ttl;
    }
    addMembership(group, ip) {
      this.group = group;
      this.joined.add(ip);
    }
    dropMembership(group, ip) {
      this.joined.delete(ip);
    }
    setMulticastInterface(ip) {
      this.address = ip;
    }
    send(packet, port, ip, done) {
      this.sent.push({ packet, ip, port, address: this.address });
      done?.();
    }
    receive(data, address = other, port = this.port) {
      const packet = Buffer.isBuffer(data) ? data : Buffer.from(JSON.stringify(data));
      this.emit('message', packet, { address, port });
    }
    close() {
      this.closed = true;
    }
  }
  t.mock.method(dgram, 'createSocket', (opts) => {
    assert.deepEqual(opts, { type: 'udp4', reuseAddr: true });
    const socket = new Socket();
    sockets.push(socket);
    return socket;
  });
  return {
    adapters: (value) => {
      adapters = value;
    },
    elapse: (ms) => {
      now += ms;
    },
    timer: () => timers.at(-1),
    socket: () => sockets.at(-1),
    start(args) {
      const before = sockets.length;
      const lan = startLan({ port: 8011, now: () => now, ...args });
      sockets.slice(before).forEach((s) => s.ready());
      t.after(() => lan.close());
      return lan;
    },
  };
}

test('A launcher can discover a shared world without advertising one', (t) => {
  const net = network(t);
  const lobby = net.start();
  const listener = net.socket();
  assert.deepEqual(lobby.list(), []);
  assert.equal(listener.sent.length, 0);
  assert.equal(listener.port, 47751);
  assert.equal(listener.multicastTTL, 1);
  assert.equal(listener.loop, true);
  assert.deepEqual([...listener.joined], [WiFi]);
  let current = { ...world, password: 'omit', seed: 45, player: 'omit', url: 'https://invalid.example' };
  const host = net.start({ port: 8012, advertise: () => current });
  const advertiser = net.socket();
  const announce = () => listener.receive(advertiser.sent.at(-1).packet, other, advertiser.port);
  const first = advertiser.sent[0];
  assert.equal(first.ip, '239.255.83.76');
  assert.equal(first.port, listener.port);
  assert(first.packet.length <= 512);
  assert.deepEqual(JSON.parse(first.packet), { saltline: 1, port: 8012, ...world, offline: false });
  announce();
  assert.deepEqual(lobby.list(), [{ ...world, url: 'http://192.168.51.19:8012' }]);
  assert.deepEqual(host.list(), [{ ...world, url: 'http://192.168.51.7:8012' }]);
  advertiser.receive(first.packet, WiFi);
  assert.equal(host.list().length, 1);
  current = { ...world, mode: 'dedicated', count: 4, locked: false };
  net.timer().fn();
  announce();
  assert.deepEqual(lobby.list(), [{ ...current, url: 'http://192.168.51.19:8012' }]);
  current = null;
  net.timer().fn();
  announce();
  assert.deepEqual(lobby.list(), []);
  assert.deepEqual(host.list(), []);
  listener.receive(first.packet, WiFi);
  assert.equal(lobby.list().length, 1, 'separate launcher ports on one host');
  net.elapse(7201);
  assert.deepEqual(lobby.list(), []);
  host.close();
  host.close();
  assert(advertiser.closed && net.timer().cancelled);
});

test('Only valid on-link endpoints can enter a listing, and fresh endpoints are pinned', (t) => {
  const net = network(t);
  const lan = net.start();
  const socket = net.socket();
  const payload = { ...world, port: 8099, saltline: 1 };
  const ignore = [
    { saltline: 2 },
    { name: '  ' },
    { name: 'bad\nname' },
    { mode: 'private' },
    { locked: 'no' },
    { offline: 'false' },
    { id: '../world' },
    { port: 0 },
    { port: 65536 },
    { port: '8011' },
    { port: 1.5 },
    { limit: -1 },
    { count: -1 },
    { count: 20 },
    { count: null },
    { extra: 'z'.repeat(512) },
  ];
  for (const fields of ignore) socket.receive({ ...payload, ...fields });
  for (const ip of [
    '127.0.0.1',
    '192.168.51.0',
    '192.168.51.255',
    '10.0.0.8',
    '192.168.50.2',
    '203.0.113.3',
    '::1',
    'example.com',
  ])
    socket.receive(payload, ip);
  socket.receive(Buffer.from('{'));
  socket.receive(payload, other, 53);
  socket.receive(null);
  assert.deepEqual(lan.list(), []);
  socket.receive({ ...payload, url: 'http://fake.invalid', token: 'ignored' });
  socket.receive({ ...payload, name: 'Alternate' }, '192.168.51.9');
  socket.receive({ ...payload, offline: true }, '192.168.51.9');
  assert.deepEqual(lan.list(), [{ ...world, url: 'http://192.168.51.19:8099' }]);
  net.adapters({ en0: adapter('172.20.4.5') });
  net.timer().fn();
  assert.deepEqual(lan.list(), []);
  assert.deepEqual([...socket.joined], ['172.20.4.5']);
});

test('No broadcast on public, loopback or virtual links, and Wi-Fi is preferred', (t) => {
  const net = network(t);
  const ignored = { docker0: adapter('172.16.50.2'), en1: adapter('203.0.113.7'), lo: adapter('127.0.0.1') };
  net.adapters(ignored);
  const lan = net.start({ advertise: () => world });
  const socket = net.socket();
  assert.equal(lan.hostname, null);
  assert.deepEqual(lan.list(), []);
  assert.deepEqual(socket.sent, []);
  net.adapters({ ...ignored, Ethernet: adapter(wired), 'Wi-Fi': adapter(WiFi) });
  net.timer().fn();
  assert.deepEqual(addresses(8011), ['http://192.168.51.7:8011', 'http://10.0.0.8:8011']);
  assert.deepEqual(
    socket.sent.map((b) => b.address),
    [WiFi, wired]
  );
  assert.deepEqual(addresses(0), []);
});

test('Optional .local convenience answers only its own advertised IPv4 name', (t) => {
  const net = network(t);
  const lan = net.start({ advertise: () => world, mdns: true });
  const socket = net.socket();
  assert.match(lan.hostname, /^saltline-[a-f0-9]{6}\.local$/);
  assert.equal(socket.port, 5353);
  assert.equal(socket.multicastTTL, 255);
  const question = (name, cls = 1) =>
    Buffer.concat([
      Buffer.from([0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0]),
      ...name.split('.').flatMap((part) => [Buffer.from([part.length]), Buffer.from(part)]),
      Buffer.from([0, 0, 1, cls >> 8, cls & 255]),
    ]);
  socket.receive(question('someone.local'));
  socket.receive(question(lan.hostname), '198.51.100.1');
  assert.equal(socket.sent.length, 0);
  socket.receive(question(lan.hostname));
  assert.equal(socket.sent[0].ip, '224.0.0.251');
  assert.deepEqual([...socket.sent[0].packet.subarray(-4)], [192, 168, 51, 7]);
  net.elapse(300);
  socket.receive(question(lan.hostname, 0x8001));
  assert.equal(socket.sent[1].ip, other);
  const savedName = lan.hostname;
  lan.close();
  assert.equal(lan.hostname, null);
  net.adapters({ wlan0: adapter(other) });
  let shared;
  const resumed = net.start({ port: 8088, advertise: () => shared, mdns: true });
  assert.equal(resumed.hostname, null);
  shared = { ...world, name: 'Renamed world' };
  assert.equal(resumed.hostname, savedName);
  shared = { ...world, id: world.id + '_second' };
  assert.notEqual(resumed.hostname, savedName);
});

test('A replacement world occupies one row even if the previous host stopped abruptly', (t) => {
  const net = network(t);
  const lan = net.start();
  const socket = net.socket();
  const original = { ...world, saltline: 1, port: 8731 };
  const next = { ...original, id: 'different-world-key', name: 'New Harbour' };
  socket.receive(original);
  socket.receive(next);
  socket.receive({ ...original, offline: true });
  assert.deepEqual(
    lan.list().map((w) => w.id),
    [next.id]
  );
  // Time changes on a disconnected laptop should not retain stale sessions.
  t.mock.method(Date, 'now', () => 1);
  net.elapse(7201);
  assert.deepEqual(lan.list(), []);
});

test('A clean exit withdraws only the currently advertised world on its active links', (t) => {
  const net = network(t);
  const viewer = net.start();
  const listener = net.socket();
  net.adapters({ wlan0: adapter(WiFi), Ethernet: adapter(wired) });
  const host = net.start({ port: 8731, advertise: () => ({ ...world, code: 'never', preferred: 'never' }) });
  const socket = net.socket();
  listener.receive(socket.sent[0].packet);
  assert.equal(viewer.list().length, 1);
  let stopped = 0;
  host.close(() => stopped++);
  assert.equal(stopped, 1);
  assert(socket.closed);
  const departures = socket.sent.slice(2);
  assert.deepEqual(
    departures.map((m) => m.address),
    [WiFi, wired]
  );
  for (const m of departures)
    assert.deepEqual(JSON.parse(m.packet), { saltline: 1, port: 8731, ...world, offline: true });
  listener.receive(departures[0].packet);
  assert.deepEqual(viewer.list(), []);
});

test('A former world is never announced on a newly joined network', (t) => {
  const net = network(t);
  let current = world;
  const host = net.start({ advertise: () => current });
  const socket = net.socket();
  assert.equal(socket.sent.length, 1);
  current = null;
  net.adapters({
    wlan0: adapter(wired),
    vmnet0: adapter(WiFi),
    invalid: [{ address: other, netmask: '255.0.255.0' }],
  });
  net.timer().fn();
  assert.deepEqual([...socket.joined], [wired]);
  assert.deepEqual(host.list(), []);
  assert.equal(socket.sent.length, 1);
});

test('Only a direct local lobby receives the private discovery list', async (t) => {
  const net = network(t);
  let search = net.start({ advertise: () => world });
  net.socket().receive({ ...world, id: 'a_second_world_id', saltline: 1, port: 8844 });
  const { httpGame } = require('../server/start');
  const server = httpGame({
    mode: 'host',
    getSession: () => ({ summary: () => world, world: {} }),
    nearby: () => search,
    urls: () => [],
  });
  // Invoke the request handler with in-memory streams. No listener is opened.
  const info = async (remoteAddress, host = '127.0.0.1:8011', extra = {}) => {
    const req = {
      url: '/api/info',
      method: 'POST',
      socket: { remoteAddress },
      headers: { host, origin: 'http://' + host, 'content-type': 'application/json', ...extra },
      async *[Symbol.asyncIterator]() {
        yield Buffer.from('{}');
      },
    };
    let result;
    await server.listeners('request')[0](req, {
      setHeader() {},
      end(text) {
        result = JSON.parse(text);
      },
    });
    return result.lan;
  };
  assert.deepEqual(
    (await info('127.0.0.1')).map((w) => w.id),
    [world.id, 'a_second_world_id']
  );
  assert.deepEqual(await info(other), []);
  assert.deepEqual(await info('127.0.0.1', WiFi + ':8011'), []);
  assert.deepEqual(await info('127.0.0.1', undefined, { 'x-forwarded-for': other }), []);
  search = undefined;
  assert.deepEqual(await info('127.0.0.1'), []);
});
