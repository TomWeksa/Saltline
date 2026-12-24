'use strict';

// Shared by the browser and dedicated hosts. Callers verify any integrity
// field separately against the JSON encoding of the returned object.
const record = (o) => o !== null && typeof o === 'object' && !Array.isArray(o);
const index = (n) => Number.isSafeInteger(n) && n >= 0;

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
  const { meta: m, data: d } = value || {};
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
  const height = 92 * 4 + (s?.worldVersion >= 4 ? 216 : 0);
  const tile = (n) => index(n) && n < 104 * 7 * height;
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
  return { meta: m, data: d };
}

module.exports = { validate, expect, token };
