'use strict';

// Run node --test tests/peer-wire.js. Two in-memory, ordered channels stand
// in for WebRTC. No game scripts, browser, live network or SDP engine run.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const source = readFileSync(join(__dirname, '..', 'src', 'peerLink.js'), 'utf8');
const sdp = 'v=0\r\ns=Saltline\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\n';
const candidate = 'a=candidate:1 1 UDP 1 192.0.2.1 59000 typ host\r\n';
const turn = () => new Promise((resolve) => setImmediate(resolve));

class Channel {
  constructor(label = 'saltline') {
    this.label = label;
    this.readyState = 'connecting';
    this.bufferedAmount = 0;
    this.frames = [];
    this.lowEvents = 0;
    this.peak = 0;
  }
  send(frame) {
    assert.equal(this.readyState, 'open');
    const data = frame.slice().buffer;
    this.frames.push([frame[0], data.byteLength]);
    this.bufferedAmount += data.byteLength;
    this.peak = Math.max(this.peak, this.bufferedAmount);
    queueMicrotask(() => {
      if (this.readyState === 'closed') return;
      this.other.onmessage({ data });
      const previous = this.bufferedAmount;
      this.bufferedAmount -= data.byteLength;
      if (
        previous > this.bufferedAmountLowThreshold &&
        this.bufferedAmount <= this.bufferedAmountLowThreshold
      ) {
        this.lowEvents++;
        this.onbufferedamountlow();
      }
    });
  }
  close() {
    if (this.readyState === 'closed') return;
    this.readyState = 'closed';
    this.other?.close();
    this.onclose?.();
  }
}

function fixture({ compress = true, route = true } = {}) {
  const pcs = [];
  class Connection {
    constructor() {
      pcs.push(this);
    }
    createDataChannel(label) {
      return (this.dc = new Channel(label));
    }
    createOffer() {
      return { type: 'offer', sdp };
    }
    createAnswer() {
      return { type: 'answer', sdp };
    }
    setRemoteDescription(description) {
      this.remote = description;
    }
    setLocalDescription(description) {
      this.localDescription = { ...description };
      this.iceGatheringState = 'gathering';
      setImmediate(() => {
        if (route) this.localDescription.sdp += candidate;
        this.iceGatheringState = 'complete';
        this.onicegatheringstatechange?.();
      });
    }
    close() {
      this.closed = true;
    }
  }
  const wire = runInNewContext(source + '\nPeerLink', {
    RTCPeerConnection: Connection,
    TextEncoder,
    TextDecoder,
    Blob,
    atob,
    btoa,
    queueMicrotask,
    setTimeout,
    clearTimeout,
    ...(compress ? { CompressionStream, DecompressionStream } : {}),
  });
  return { wire, pcs };
}

async function pair(t, onRequest) {
  const { wire, pcs } = fixture();
  const events = [];
  const host = wire.create({
    initiator: false,
    onRequest,
    onOpen: () => events.push('host open'),
    onClose: () => events.push('host closed'),
  });
  const guest = wire.create({
    initiator: true,
    onOpen: () => events.push('guest open'),
    onClose: () => events.push('guest closed'),
  });
  t.after(() => {
    host.close();
    guest.close();
  });
  // The guest makes the offer, but only the host handles game requests.
  const offer = await guest.offer();
  const reply = await host.answer(offer);
  await guest.accept(reply);
  assert.equal(pcs[0].remote.sdp, sdp + candidate);
  assert.equal(pcs[1].remote.type, 'answer');
  const server = new Channel(),
    client = pcs[1].dc;
  server.other = client;
  client.other = server;
  client.readyState = server.readyState = 'open';
  // Some implementations deliver an open channel before the open event.
  pcs[0].ondatachannel({ channel: server });
  await turn();
  server.onopen();
  client.onopen();
  await turn();
  assert.deepEqual(events, ['host open', 'guest open']);
  assert.equal(guest.open && host.open, true);
  assert.equal(client.binaryType, 'arraybuffer');
  return { host, guest, server, client, events, pcs };
}

test('Pairing text round trips plain and compressed offers without additional fields', async () => {
  for (const compress of [false, true]) {
    const { wire } = fixture({ compress });
    const code = await wire.pack({ type: 'offer', sdp, secret: 'private' });
    assert.ok(code.startsWith(wire.tag + (compress ? 'z' : 't')));
    const desc = await wire.unpack('  ' + code + '  ', 'offer');
    assert.deepEqual({ ...desc }, { type: 'offer', sdp });
  }
});

test('Pairing refuses corrupt text, reversed roles, media and missing local routes', async () => {
  const { wire, pcs } = fixture({ route: false });
  const pc = wire.create({});
  await assert.rejects(pc.offer(), /No local route/);
  await assert.rejects(pc.answer('garbage'), /pairing text/);
  await assert.rejects(pc.answer(wire.tag + 't' + 'a'.repeat(66000)), /pairing text/);
  await assert.rejects(pc.answer(wire.tag + 'z???'), /fresh invitation/);
  await assert.rejects(pc.accept(await wire.pack({ type: 'offer', sdp })), /reply/);
  for (const media of ['audio', 'video']) {
    const text = await wire.pack({ type: 'offer', sdp: sdp + 'm=' + media + ' 9 UDP 0\r\n' });
    await assert.rejects(pc.answer(text), /fresh invitation/);
  }
  assert.equal(pcs[0].remote, undefined);
  pc.close();
});

test('Large UTF-8 replies drain in order after transport backpressure', async (t) => {
  const large = '潮🌧'.repeat(95000);
  const label = '⚓'.repeat(4900);
  const { guest, server, client } = await pair(t, (route, body) => {
    assert.equal(route, 'snapshot');
    assert.equal(body.label, label);
    return { large };
  });
  assert.equal((await guest.request('snapshot', { label })).large, large);
  assert.equal(client.frames.length, 2);
  assert.ok(server.peak < 256 * 1024 + 12001);
  assert.ok(server.lowEvents > 1);
  for (const { frames } of [server, client]) {
    assert.equal(frames.at(-1)[0], 1);
    assert.ok(frames.at(-1)[1] <= 12001);
    for (const f of frames.slice(0, -1)) assert.deepEqual(f, [0, 12001]);
  }
});

test('Concurrent requests stay serial, refusals preserve status, private errors stay private', async (t) => {
  const order = [];
  const { guest } = await pair(t, async (route, body) => {
    order.push(route);
    if (route === 'slow') {
      await turn();
      order.push('finished');
    }
    if (route === 'refuse') throw Object.assign(new Error('Invite required.'), { status: 403 });
    if (route === 'failure') throw Error('private detail');
    return body.count;
  });
  const results = await Promise.allSettled(
    ['slow', 'refuse', 'failure', 'last'].map((route, count) => guest.request(route, { count }))
  );
  assert.deepEqual(order, ['slow', 'finished', 'refuse', 'failure', 'last']);
  assert.equal(results[0].value, 0);
  assert.equal(results[1].reason.message, 'Invite required.');
  assert.equal(results[1].reason.status, 403);
  assert.equal(results[2].reason.status, 400);
  assert.doesNotMatch(results[2].reason.message, /private/);
  assert.equal(results[3].value, 3);
});

test('Dropping a connection rejects all pending requests and closes both endpoints once', async (t) => {
  let resume;
  const wait = new Promise((resolve) => (resume = resolve));
  const { host, guest, pcs, events } = await pair(t, () => wait);
  const pending = Promise.allSettled([guest.request('a', {}), guest.request('b', {})]);
  await turn();
  pcs[0].connectionState = 'failed';
  pcs[0].onconnectionstatechange();
  resume();
  for (const result of await pending) assert.equal(result.reason.status, 410);
  assert.equal(guest.open || host.open, false);
  assert.ok(pcs.every((pc) => pc.closed));
  await assert.rejects(guest.request('late', {}), /closed/);
  host.close();
  guest.close();
  assert.deepEqual(events, ['host open', 'guest open', 'guest closed', 'host closed']);
});

test('Oversized requests and invalid frames close before dispatch', async (t) => {
  let count = 0;
  const request = () => count++;
  const { guest } = await pair(t, request);
  await assert.rejects(guest.request('oversized', { s: 'a'.repeat(16384) }), { status: 410 });
  for (const data of [new Uint8Array(1), new Uint8Array(12002), new Uint8Array([1, 255])]) {
    const { server, host } = await pair(t, request);
    server.onmessage({ data: data.buffer });
    await turn();
    assert.equal(host.open, false);
  }
  assert.equal(count, 0);
});
