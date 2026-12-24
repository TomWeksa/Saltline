'use strict';

// The local launcher listens for Saltline worlds on the same IPv4 link.
// Browsers only consume the resulting list. Never probe neighbours, send
// player identities or accept a destination URL from a broadcast packet.
const dgram = require('node:dgram');
const os = require('node:os');
const { isIPv4 } = require('node:net');
const { createHash } = require('node:crypto');

const group = '239.255.83.76';
const discoveryPort = 47751;
const interval = 1800;
const lifetime = 4 * interval;
const mdnsGroup = '224.0.0.251';
const mdnsPort = 5353;

function privateIPv4(ip) {
  if (!isIPv4(ip)) return false;
  const [a, b] = ip.split('.').map(Number);
  return (
    a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254)
  );
}

const numeric = (ip) => ip.split('.').reduce((n, octet) => (n << 8) | Number(octet), 0);
const validPort = (n) => Number.isInteger(n) && n > 0 && n <= 65535;
const url = (ip, port) => 'http://' + ip + ':' + port;

function links(warn) {
  const found = new Map();
  let adapters;
  try {
    adapters = Object.entries(os.networkInterfaces());
  } catch (error) {
    warn?.('Cannot read network interfaces', error);
    return found;
  }
  // Prefer a Wi-Fi address when both Ethernet and wireless are connected.
  const rank = (name) => (/^(wi-?fi|wireless|wl|en0)/i.test(name) ? 0 : 1);
  adapters.sort(([a], [b]) => rank(a) - rank(b));
  for (const [name, rows] of adapters) {
    if (
      /^(docker|virbr|veth|br-|vmnet|vmware|vboxnet|virtualbox|tailscale|wireguard|utun|tun\d|tap\d|wg\d)/i.test(
        name
      )
    )
      continue;
    for (const { internal, address, netmask } of rows || []) {
      if (internal || !privateIPv4(address) || !isIPv4(netmask)) continue;
      const mask = numeric(netmask);
      // Ignore point-to-self links and malformed masks.
      if (mask && mask !== -1 && (mask | (mask - 1)) === -1) found.set(address, mask);
    }
  }
  return found;
}

function addresses(port) {
  return validPort(port) ? [...links().keys()].map((ip) => url(ip, port)) : [];
}

// Only accept datagrams originating on a directly connected private subnet.
function localLink(networks, ip) {
  if (!privateIPv4(ip)) return;
  const source = numeric(ip);
  for (const [address, mask] of networks) {
    if ((numeric(address) & mask) !== (source & mask)) continue;
    if (~mask > 1 && ((source & ~mask) === 0 || (source & ~mask) === ~mask)) continue;
    return address;
  }
}

function listing(data, address, port) {
  if (!data || !validPort(port)) return;
  const { id, name, mode, count, limit, locked } = data;
  if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{16,40}$/.test(id)) return;
  if (
    typeof name !== 'string' ||
    !name.trim() ||
    name.length > 80 ||
    /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/.test(name)
  )
    return;
  if (mode !== 'host' && mode !== 'dedicated') return;
  if (typeof locked !== 'boolean' || !Number.isInteger(limit) || limit < 1 || limit > 64) return;
  if (!Number.isInteger(count) || count < 0 || count > limit) return;
  return { id, name: name.trim(), mode, count, limit, locked, url: url(address, port) };
}

// Give each saved world a short, stable name across restarts and address
// changes. Two friends can host on the same Wi-Fi without sharing one name.
function localName(entry) {
  if (!entry) return null;
  const suffix = createHash('sha256').update(entry.id).digest('hex').slice(0, 6);
  return 'saltline-' + suffix + '.local';
}

// Only answer A / ANY questions for our own label. No recursive DNS service.
function mdnsAnswer(packet, hostname, address, senderPort) {
  const label = hostname.split('.')[0];
  const qname = Buffer.concat([
    Buffer.from([label.length]),
    Buffer.from(label),
    Buffer.from([5]),
    Buffer.from('local\0'),
  ]);
  const q = 12 + qname.length;
  if (
    packet.length < q + 4 ||
    packet.length > 1500 ||
    packet.readUInt16BE(2) & 0xf800 ||
    !packet.readUInt16BE(4)
  )
    return;
  if (packet.toString('latin1', 12, q).toLowerCase() !== qname.toString('latin1')) return;
  const type = packet.readUInt16BE(q);
  const cls = packet.readUInt16BE(q + 2);
  if ((type !== 1 && type !== 255) || (cls & 0x7fff) !== 1) return;
  const legacy = senderPort !== mdnsPort;
  const header = Buffer.alloc(12);
  if (legacy) header.writeUInt16BE(packet.readUInt16BE(0), 0);
  header.writeUInt16BE(0x8400, 2);
  header.writeUInt16BE(legacy ? 1 : 0, 4);
  header.writeUInt16BE(1, 6);
  const answer = Buffer.alloc(14);
  answer.writeUInt16BE(1, 0);
  answer.writeUInt16BE(legacy ? 1 : 0x8001, 2);
  answer.writeUInt32BE(legacy ? 10 : 30, 4);
  answer.writeUInt16BE(4, 8);
  answer.writeInt32BE(numeric(address), 10);
  return {
    payload: Buffer.concat([header, legacy ? packet.subarray(12, q + 4) : Buffer.alloc(0), qname, answer]),
    unicast: legacy || !!(cls & 0x8000),
  };
}

function startLan({
  port,
  advertise = () => null,
  warn = () => {},
  mdns = false,
  now = () => performance.now(),
}) {
  if (!validPort(port)) throw new RangeError('Expected the listening HTTP port.');
  const peers = new Map();
  const services = [];
  const warnings = new Set();
  let closed = false;
  let networks = links(report);
  let lastWorld;
  let lastReply = -Infinity;
  // When changing networks, never send the old world's departure to a
  // newly joined interface that didn't receive its original announcement.
  let previousLinks = new Set();

  function report(message, error) {
    if (closed || warnings.has(message)) return;
    warnings.add(message);
    warn(message + ' (' + (error.code || 'unavailable') + '). Direct join links still work.');
  }

  function service(ip, number, ttl, onMessage) {
    const socket = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    const lane = { socket, ip, members: new Set(), ready: false };
    services.push(lane);
    socket.on('error', (error) => report('Unable to use UDP ' + number, error));
    socket.on('message', (packet, sender) => {
      if (closed) return;
      const local = localLink(networks, sender.address);
      if (local && lane.members.has(local)) onMessage(packet, sender, local);
    });
    socket.bind(number, '0.0.0.0', () => {
      if (closed) return;
      try {
        socket.setMulticastTTL(ttl);
        socket.setMulticastLoopback(true);
        if (ip === mdnsGroup) socket.setTTL(ttl);
        lane.ready = true;
        update(lane);
        if (ip === group) pulse();
      } catch (err) {
        report('Unable to configure UDP ' + number, err);
      }
    });
    socket.unref();
    return lane;
  }

  function update(lane) {
    if (!lane.ready) return;
    for (const ip of lane.members) {
      if (networks.has(ip)) continue;
      lane.members.delete(ip);
      try {
        lane.socket.dropMembership(lane.ip, ip);
      } catch {
        /* Interface was removed. */
      }
    }
    for (const ip of networks.keys()) {
      if (lane.members.has(ip)) continue;
      try {
        lane.socket.addMembership(lane.ip, ip);
        lane.members.add(ip);
      } catch (err) {
        report('Cannot join discovery group on ' + ip, err);
      }
    }
  }

  // Select an interface only after the preceding send has completed. This
  // keeps asynchronous socket lookups from routing every beacon over one NIC.
  function announce(entry, offline, done) {
    const { id, name, mode, count, limit, locked } = entry;
    const payload = Buffer.from(
      JSON.stringify({ saltline: 1, port, id, name, mode, count, limit, locked, offline })
    );
    const pending = [...discovery.members].filter((ip) => !offline || previousLinks.has(ip));
    const next = (err) => {
      if (err) report('Cannot announce this world', err);
      if (!services.length || !pending.length || (closed && !offline)) return done?.();
      try {
        discovery.socket.setMulticastInterface(pending.shift());
        discovery.socket.send(payload, discoveryPort, group, next);
      } catch (error) {
        next(error);
      }
    };
    next();
  }

  function receive(packet, sender) {
    if (packet.length > 512 || sender.port !== discoveryPort) return;
    let data;
    try {
      data = JSON.parse(packet.toString('utf8'));
    } catch {
      return;
    }
    if (data?.saltline !== 1 || (networks.has(sender.address) && data.port === port)) return;
    const entry = listing(data, sender.address, data.port);
    if (!entry || (data.offline !== undefined && typeof data.offline !== 'boolean')) return;
    const old = peers.get(entry.id);
    const time = now();
    if (old && old.entry.url !== entry.url && old.expires > time) return;
    if (data.offline === true) return peers.delete(entry.id);
    // An endpoint serves exactly one world. A restart on the same port
    // supersedes its old listing even if we missed the departure packet.
    if (!old || old.entry.url !== entry.url)
      for (const [id, row] of peers) {
        if (row.entry.url === entry.url || row.expires <= time) peers.delete(id);
      }
    if (old || peers.size < 128) peers.set(entry.id, { entry, expires: time + lifetime });
  }

  function own() {
    const first = networks.keys().next().value;
    return first && listing(advertise(), first, port);
  }

  function pulse() {
    if (closed) return;
    networks = links(report);
    for (const lane of services) update(lane);
    const time = now();
    for (const [id, row] of peers) {
      if (row.expires <= time || !localLink(networks, new URL(row.entry.url).hostname)) peers.delete(id);
    }
    const current = own();
    const publish = () => {
      if (current && !closed) announce(current, false);
    };
    if (lastWorld && lastWorld.id !== current?.id) announce(lastWorld, true, publish);
    else publish();
    previousLinks = new Set(discovery.members);
    lastWorld = current;
  }

  const discovery = service(group, discoveryPort, 1, receive);
  const dns =
    mdns &&
    service(mdnsGroup, mdnsPort, 255, (packet, sender, local) => {
      if (now() - lastReply < 200) return;
      const label = localName(own());
      if (!label) return;
      const answer = mdnsAnswer(packet, label, local, sender.port);
      if (!answer) return;
      lastReply = now();
      try {
        if (!answer.unicast) dns.socket.setMulticastInterface(local);
        dns.socket.send(answer.payload, sender.port, answer.unicast ? sender.address : mdnsGroup);
      } catch (err) {
        report('Unable to answer local name queries', err);
      }
    });
  const timer = setInterval(pulse, interval);
  timer.unref();
  return {
    get hostname() {
      return !closed && dns?.members?.size ? localName(own()) : null;
    },
    list() {
      if (closed) return [];
      const self = own();
      const time = now();
      const others = [...peers.values()]
        .filter((row) => row.expires > time && row.entry.id !== self?.id)
        .map((row) => ({ ...row.entry }))
        .sort((a, b) => a.name.localeCompare(b.name));
      return self ? [self, ...others] : others;
    },
    close(done) {
      if (closed) return;
      closed = true;
      clearInterval(timer);
      peers.clear();
      // A final best-effort packet retires the world from other lobbies.
      // Bound the drain so an interface removed at shutdown cannot hang it.
      let timeout;
      const finish = () => {
        if (!services.length) return;
        clearTimeout(timeout);
        for (const { socket } of services.splice(0)) {
          try {
            socket.close();
          } catch (error) {
            if (error.code !== 'ERR_SOCKET_DGRAM_NOT_RUNNING') throw error;
          }
        }
        done?.();
      };
      if (!lastWorld) return finish();
      timeout = setTimeout(finish, 200);
      announce(lastWorld, true, finish);
    },
  };
}

module.exports = { startLan, addresses };
