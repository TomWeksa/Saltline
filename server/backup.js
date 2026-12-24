'use strict';

// Keep the server's private files outside the web root. The primary save and
// each point-in-time copy are independently readable, including by older builds.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { createHash, randomBytes } = require('node:crypto');
const EVERY = 15 * 60 * 1000;
const KEEP = { auto: 24, manual: 12 };
const COPY = /^(\d{13})-(auto|manual)-[a-f0-9]{10}$/;
const nonce = () => randomBytes(5).toString('hex');
const sum = (text) => createHash('sha256').update(text).digest('hex');
const record = (o) => o !== null && typeof o === 'object' && !Array.isArray(o);
const index = (n) => Number.isSafeInteger(n) && n >= 0;
const tile = (n) => index(n) && n < 104 * 7 * 92 * 4;
const token = (s) => typeof s === 'string' && /^[\w-]{16,64}$/.test(s);
const digest = (s) => typeof s === 'string' && /^[a-f0-9]{64}$/.test(s);
const name = (s, max) =>
  typeof s === 'string' && !!s.trim() && s.length <= max && !/[<>\x00-\x1f\x7f]/.test(s);
function expect(ok, message) {
  if (!ok) throw Object.assign(Error(message), { status: 400, code: 'INVALID_SAVE' });
}

// Check both sides of the survivor index. In particular a truncated players
// object must never turn an established world into an empty, playable one.
function validate(value) {
  const { meta: m, data: d, integrity } = value || {};
  if (typeof d?.format === 'string' && d.format !== 'saltline-coop-1')
    throw Object.assign(Error('Unsupported world format. Keep the file and check the server version.'), {
      status: 400,
      code: 'UNSUPPORTED_SAVE',
    });
  expect(record(m) && record(d) && d.format === 'saltline-coop-1', 'Unrecognised Saltline world.');
  expect(
    token(m.id) &&
      name(m.name, 48) &&
      index(m.seed) &&
      m.seed <= 2147483647 &&
      (m.invite === '' || digest(m.invite)) &&
      [m.emptyRuns, m.paused].every((n) => n === undefined || typeof n === 'boolean') &&
      (m.preferred === undefined || typeof m.preferred === 'string'),
    'Invalid world details.'
  );
  const s = d.shared;
  expect(
    record(s) &&
      s.seed === m.seed &&
      index(s.t) &&
      index(s.serial) &&
      index(s.random) &&
      index(s.worldVersion) &&
      record(s.rules) &&
      record(s.bases) &&
      record(s.changes) &&
      record(s.archive?.grid) &&
      record(s.archive.found) &&
      record(s.restorations?.sites) &&
      record(s.coast?.parcels) &&
      record(s.coast.pots) &&
      record(s.coast.posts) &&
      Array.isArray(s.piles) &&
      s.piles.every(tile) &&
      Array.isArray(s.stations) &&
      s.stations.every(tile) &&
      Array.isArray(s.beasts) &&
      s.beasts.every((b) => record(b) && tile(b.p) && Number.isFinite(b.hp) && typeof b.type === 'string'),
    'Incomplete coast or invalid world clock.'
  );
  expect(
    Object.entries(s.changes).every(
      ([key, f]) =>
        tile(Number(key)) &&
        (f === null || (record(f) && typeof f.k === 'string' && (f.items == null || Array.isArray(f.items))))
    ),
    'Invalid coastal fixtures.'
  );
  expect(
    Array.isArray(m.members) && record(d.players) && m.members.length === Object.keys(d.players).length,
    'World and survivor records disagree.'
  );
  const ids = new Set(),
    names = new Set();
  for (const member of m.members) {
    expect(
      record(member) &&
        token(member.id) &&
        !ids.has(member.id) &&
        name(member.name, 24) &&
        !names.has(member.name.toLowerCase()) &&
        digest(member.key),
      'Invalid survivor details.'
    );
    ids.add(member.id);
    names.add(member.name.toLowerCase());
    const p = d.players[member.id];
    expect(
      record(p) &&
        tile(p.p) &&
        tile(p.home) &&
        Array.isArray(p.bag) &&
        p.bag.every((o) => record(o) && index(o.n) && typeof o.i === 'string') &&
        record(p.kit) &&
        record(p.skills) &&
        record(p.coast) &&
        record(p.archive) &&
        record(p.restorations) &&
        Array.isArray(p.messages) &&
        Array.isArray(p.journal) &&
        Array.isArray(p.notes) &&
        typeof p.seen === 'string' &&
        ['hp', 'hunger', 'water', 'energy', 'heat'].every((key) => Number.isFinite(p[key])),
      'Incomplete survivor record.'
    );
  }
  expect(!m.owner || ids.has(m.owner), 'Invalid host survivor.');
  if (integrity !== undefined)
    expect(sum(JSON.stringify({ meta: m, data: d })) === integrity, 'Damaged world file.');
  return { meta: m, data: d };
}

function encode(value) {
  const text = JSON.stringify(validate(value));
  return text.slice(0, -1) + ',"integrity":"' + sum(text) + '"}';
}

function readText(file) {
  if (!fs.lstatSync(file).isFile()) throw Error('Expected an ordinary file at ' + file);
  return fs.readFileSync(file, 'utf8');
}

function atomic(file, text) {
  const tmp = file + '.' + nonce() + '.tmp';
  const fd = fs.openSync(tmp, 'wx', 0o600);
  try {
    try {
      fs.writeFileSync(fd, text);
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
    fs.renameSync(tmp, file);
    if (process.platform !== 'win32') {
      const dir = fs.openSync(path.dirname(file), 'r');
      try {
        fs.fsyncSync(dir);
      } catch (error) {
        if (!['EINVAL', 'ENOTSUP'].includes(error.code)) throw error;
      } finally {
        fs.closeSync(dir);
      }
    }
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

// Lock files created by this version include a machine name and an ownership
// token. A PID-only legacy lock can also be recognised in a local save folder.
function abandoned(raw) {
  let owner;
  try {
    owner = JSON.parse(raw);
  } catch {
    return false;
  }
  if (typeof owner === 'number') owner = { pid: owner, host: os.hostname() };
  if (owner?.host !== os.hostname() || !Number.isSafeInteger(owner.pid) || owner.pid <= 0) return false;
  try {
    process.kill(owner.pid, 0);
    return false;
  } catch (error) {
    return error.code === 'ESRCH';
  }
}

function claim(lock) {
  const owner = JSON.stringify({ pid: process.pid, host: os.hostname(), token: nonce() });
  const create = (file) => fs.writeFileSync(file, owner, { flag: 'wx', mode: 0o600 });
  const busy = () => Error('This world is locked. Check the other server before removing ' + lock);
  try {
    create(lock);
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    const old = readText(lock);
    if (!abandoned(old)) throw busy();
    // Only one contender may replace this particular stale lock. A second
    // process must never remove a newly acquired lock during crash recovery.
    const gate = lock + '.recover-' + sum(old).slice(0, 16);
    try {
      create(gate);
    } catch {
      throw busy();
    }
    try {
      if (readText(lock) !== old || !abandoned(old)) throw busy();
      atomic(lock, owner);
    } finally {
      fs.unlinkSync(gate);
    }
  }
  function owned() {
    return readText(lock) === owner;
  }
  function release() {
    try {
      if (owned()) fs.unlinkSync(lock);
    } catch (error) {
      if (error.code !== 'ENOENT') console.warn('Could not release ' + lock, error.message);
    }
  }
  return { owned, release };
}

function storage(slot) {
  if (typeof slot !== 'string' || !/^[a-zA-Z0-9_-]{1,48}$/.test(slot))
    throw Error('World slots use letters, numbers, underscores and hyphens.');
  const dir = path.resolve(process.env.SALTLINE_HOME || path.join(os.homedir(), '.saltline'), 'worlds');
  const file = path.join(dir, slot + '.json');
  const folder = path.join(dir, slot + '.backups');
  fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
  if (!fs.lstatSync(folder).isDirectory()) throw Error('Expected a private directory at ' + folder);
  const lock = claim(file + '.lock');
  let closed = false,
    stored = null,
    recovery = null,
    lastAuto = 0,
    lastId = 0;
  function writable() {
    if (closed || !lock.owned()) throw Error('This process no longer owns the world save.');
  }
  function close() {
    if (closed) return;
    closed = true;
    process.removeListener('exit', close);
    lock.release();
  }
  process.once('exit', close);
  const marker = path.join(folder, 'world.id');
  let worldId = null,
    original;
  const checked = new Map();
  const location = (id) => path.join(folder, id + '.json');
  function stamp(file) {
    const stat = fs.lstatSync(file, { throwIfNoEntry: false, bigint: true });
    return stat ? [stat.ino, stat.size, stat.mtimeNs, stat.ctimeNs].join('/') : null;
  }
  function bind(value) {
    const data = validate(value);
    if (!worldId) {
      atomic(marker, data.meta.id);
      worldId = data.meta.id;
    }
    expect(data.meta.id === worldId, 'That save belongs to another world.');
    return data;
  }
  function read(id) {
    if (typeof id !== 'string' || !COPY.test(id))
      throw Object.assign(Error('Invalid backup name.'), { status: 400 });
    try {
      const data = validate(JSON.parse(readText(location(id))));
      expect(!worldId || data.meta.id === worldId, 'That backup belongs to another world.');
      return data;
    } catch (error) {
      if (error.code === 'ENOENT') throw Object.assign(Error('Backup no longer available.'), { status: 404 });
      if (error instanceof SyntaxError) throw Object.assign(Error('Damaged backup.'), { status: 400 });
      throw error;
    }
  }
  // The dashboard polls frequently. Revalidate a backup only when it has
  // changed on disk, and always re-read it before download or restoration.
  function list() {
    const copies = [];
    let count = 0;
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      const id = entry.name.slice(0, -5);
      if (!entry.isFile() || !entry.name.endsWith('.json') || !COPY.test(id)) continue;
      count++;
      const file = location(id);
      const version = stamp(file);
      let check = checked.get(id);
      if (!check || check.version !== version) {
        check = { version, valid: false };
        try {
          read(id);
          check.valid = true;
        } catch (error) {
          if (![400, 404].includes(error.status)) throw error;
        }
        checked.set(id, check);
      }
      if (check.valid) copies.push({ id, time: Number(id.split('-')[0]), size: fs.lstatSync(file).size });
    }
    return { count, copies: copies.sort((a, b) => b.time - a.time) };
  }
  function snapshot(text, kind) {
    const time = Math.max(Date.now(), lastId + 1);
    const id = time + '-' + kind + '-' + nonce();
    atomic(location(id), text);
    lastId = time;
    if (kind === 'auto') lastAuto = time;
    const existing = list().copies.filter((entry) => entry.id.includes('-' + kind + '-'));
    for (const old of existing.slice(KEEP[kind])) {
      fs.unlinkSync(location(old.id));
      checked.delete(old.id);
    }
    return id;
  }
  function backup(value) {
    writable();
    return snapshot(encode(bind(value)), 'manual');
  }
  function save(value) {
    writable();
    if (stamp(file) !== original)
      throw Error('The save was changed outside this process. Stop and reopen the server.');
    const text = encode(bind(value));
    atomic(file, text);
    original = stamp(file);
    if (Date.now() - lastAuto >= EVERY) snapshot(text, 'auto');
  }
  try {
    let reason;
    const markerId = fs.existsSync(marker) ? readText(marker) : null;
    if (markerId && !token(markerId)) throw Error('Unrecognised backup directory marker.');
    try {
      stored = validate(JSON.parse(readText(file)));
    } catch (error) {
      if (!(error instanceof SyntaxError) && !['INVALID_SAVE', 'ENOENT'].includes(error.code)) throw error;
      reason = error;
    }
    worldId = stored?.meta.id || markerId;
    if (worldId && worldId !== markerId) atomic(marker, worldId);
    const { count, copies } = list();
    lastId = copies[0]?.time || 0;
    lastAuto = copies.find((c) => c.id.includes('-auto-'))?.time || 0;
    if (reason && (reason.code !== 'ENOENT' || count || markerId)) {
      for (const candidate of copies) {
        try {
          stored = read(candidate.id);
        } catch (error) {
          if (!(error instanceof SyntaxError) && error.code !== 'INVALID_SAVE') throw error;
          continue;
        }
        if (reason.code !== 'ENOENT')
          fs.copyFileSync(file, file + '.damaged-' + nonce(), fs.constants.COPYFILE_EXCL);
        atomic(file, encode(stored));
        recovery = 'Recovered ' + slot + ' from backup ' + candidate.id + '.';
        break;
      }
      if (!stored) throw Error('The world is damaged and no valid backup was found. Preserved ' + file);
    }
    original = stamp(file);
    return { file, stored, recovery, save, backup, list: () => list().copies, read, close };
  } catch (error) {
    close();
    throw error;
  }
}
module.exports = { storage, validate };
