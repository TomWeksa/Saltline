'use strict';
// File-system only. Use a fresh private directory and synthetic records.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { storage, validate } = require('../server/backup');
const { validate: validateWorld } = require('../server/validate');
function setup(t) {
  const before = process.env.SALTLINE_HOME;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'saltline-test-'));
  process.env.SALTLINE_HOME = dir;
  const handles = [];
  t.after(() => {
    for (const h of handles) h.close();
    if (before === undefined) delete process.env.SALTLINE_HOME;
    else process.env.SALTLINE_HOME = before;
    fs.rmSync(dir, { recursive: true, force: true });
  });
  return (slot = 'harbour') => {
    const handle = storage(slot);
    handles.push(handle);
    return handle;
  };
}
const id = 'A'.repeat(24);
const person = 'B'.repeat(24);
function data(t = 450, world = id) {
  return {
    meta: {
      id: world,
      name: 'Test coast',
      seed: 7,
      members: [{ name: 'Elle', id: person, key: 'f'.repeat(64) }],
      invite: '',
    },
    data: {
      format: 'saltline-coop-1',
      shared: {
        seed: 7,
        t,
        serial: 2,
        random: 7,
        worldVersion: 3,
        rules: {},
        bases: {},
        changes: {},
        stations: [],
        piles: [],
        beasts: [],
        coast: { parcels: {}, posts: {}, pots: {} },
        archive: { grid: {}, found: {} },
        restorations: { sites: {} },
      },
      players: {
        [person]: {
          p: 1,
          home: 1,
          bag: [],
          kit: {},
          skills: {},
          coast: {},
          archive: {},
          restorations: {},
          messages: [],
          journal: [],
          notes: [],
          seen: '',
          hp: 100,
          hunger: 85,
          water: 80,
          heat: 95,
          energy: 25,
        },
      },
    },
  };
}
function copyPath(h, id) {
  return path.join(path.dirname(h.file), 'harbour.backups', id + '.json');
}
test('Shared validation returns the canonical world for caller-specific integrity checks', () => {
  const world = data();
  const integrity = createHash('sha256').update(JSON.stringify(world)).digest('hex');
  const input = { integrity, data: world.data, meta: world.meta };
  assert.equal(JSON.stringify(validateWorld(input)), JSON.stringify(world));
  assert.deepEqual(validate(input), world);
  input.data.shared.t++;
  assert.equal(validateWorld(input).data.shared.t, 451);
  assert.throws(() => validate(input), { status: 400, code: 'INVALID_SAVE', message: 'Damaged world file.' });
  delete input.data.players[person];
  assert.throws(() => validateWorld(input), { status: 400, code: 'INVALID_SAVE' });
  input.data.format = 'saltline-coop-2';
  assert.throws(() => validateWorld(input), { status: 400, code: 'UNSUPPORTED_SAVE' });
});
test('Legacy worlds load and autosaves rotate independently of manual snapshots', (t) => {
  const open = setup(t);
  let now = 1700000000000;
  t.mock.method(Date, 'now', () => now);
  const init = open();
  init.close();
  fs.writeFileSync(init.file, JSON.stringify(data()));
  const store = open();
  assert.deepEqual(store.stored, data());
  for (let i = 1; i <= 29; i++) {
    now += 15 * 60000;
    store.save(data(i));
    store.save(data(i + 1));
  }
  for (let i = 0; i < 15; i++) store.backup(data(100 + i));
  const copies = store.list();
  assert.equal(copies.length, 36);
  assert.equal(copies.filter((a) => a.id.includes('-auto-')).length, 24);
  assert.equal(copies.filter((a) => a.id.includes('-manual-')).length, 12);
  assert.ok(copies.every(({ time, size }) => time > 0 && size > 100));
  assert.deepEqual(store.read(copies[0].id), data(114));
  assert.deepEqual(store.read(copies.at(-1).id), data(6));
  store.close();
  assert.deepEqual(open().stored, data(30));
});
test('One writer only and stale process locks are recovered only on the same machine', (t) => {
  const open = setup(t),
    a = open();
  assert.throws(() => open(), /locked/);
  a.close();
  const pid = spawnSync(process.execPath, ['-e', 'process.exit(0)']).pid;
  fs.writeFileSync(a.file + '.lock', String(pid));
  const b = open();
  assert.throws(() => a.save(data()), /no longer owns/);
  const foreign = JSON.stringify({ pid, host: 'another-' + os.hostname() });
  fs.writeFileSync(a.file + '.lock', foreign);
  assert.throws(() => b.save(data()), /no longer owns/);
  b.close();
  assert.throws(() => open(), /locked/);
  assert.equal(fs.readFileSync(a.file + '.lock', 'utf8'), foreign);
  fs.writeFileSync(a.file + '.lock', JSON.stringify({ pid, host: os.hostname() }));
  open().save(data());
});
test('Corrupt and foreign snapshots are hidden, newest valid copy recovered, damaged primary retained', (t) => {
  const open = setup(t),
    a = open();
  a.save(data());
  const good = a.backup(data(501)),
    bad = a.backup(data(502)),
    foreign = a.backup(data(503));
  assert.equal(a.list().length, 4);
  fs.writeFileSync(copyPath(a, bad), '{');
  fs.writeFileSync(copyPath(a, foreign), JSON.stringify(data(999, 'C'.repeat(24))));
  assert.equal(a.list().length, 2);
  assert.throws(() => a.read(bad), /Damaged/);
  assert.throws(() => a.read(foreign), /another world/);
  a.close();
  const tampered = JSON.parse(fs.readFileSync(a.file, 'utf8'));
  tampered.data.shared.t++;
  fs.writeFileSync(a.file, JSON.stringify(tampered));
  const b = open();
  assert.ok(b.recovery.includes(good));
  assert.deepEqual(b.stored, data(501));
  const damaged = fs
    .readdirSync(path.dirname(a.file))
    .find((name) => name.startsWith('harbour.json.damaged-'));
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(path.dirname(a.file), damaged), 'utf8')), tampered);
  b.close();
  fs.unlinkSync(a.file);
  const c = open();
  assert.deepEqual(c.stored, data(501));
  assert.ok(fs.existsSync(c.file));
});
test('Save validation blocks incomplete records, conflicts and out-of-folder file reads', (t) => {
  const open = setup(t);
  assert.throws(() => open('../escape'));
  const a = open();
  assert.throws(() => a.read('../other'));
  a.save(data());
  for (const mutate of [
    (o) => delete o.data.players[person],
    (o) => delete o.data.shared.archive,
    (o) => (o.data.players[person].bag = [null]),
    (o) => (o.meta.seed = 6),
    (o) => (o.data.shared.t = -1),
    (o) => (o.data.shared.changes = { '-1': null }),
    (o) => (o.meta.invite = 'bad'),
  ]) {
    const bad = data();
    mutate(bad);
    assert.throws(() => validate(bad));
    assert.throws(() => a.save(bad));
  }
  assert.throws(() => a.save(data(10, 'Z'.repeat(24))), /another world/);
  fs.writeFileSync(a.file, 'a newer external file');
  assert.throws(() => a.save(data()), /changed outside/);
  assert.equal(fs.readFileSync(a.file, 'utf8'), 'a newer external file');
});
test('Never turn an irrecoverable or incompatible primary into a fresh save', (t) => {
  const open = setup(t),
    a = open();
  a.close();
  fs.writeFileSync(a.file, '{invalid JSON');
  assert.throws(() => open(), /no valid backup/);
  assert.equal(fs.readFileSync(a.file, 'utf8'), '{invalid JSON');
  fs.writeFileSync(a.file, JSON.stringify(data()));
  const b = open();
  b.save(data());
  b.close();
  const next = data();
  next.data.format = 'saltline-coop-2';
  fs.writeFileSync(a.file, JSON.stringify(next));
  assert.throws(() => open(), /Unsupported world format/);
  assert.equal(fs.readFileSync(a.file, 'utf8'), JSON.stringify(next));
});
test('World-only and occupied records preserve fixtures, empty gear and signed health', (t) => {
  const open = setup(t),
    a = open();
  const empty = data();
  empty.meta.members = [];
  empty.meta.emptyRuns = false;
  empty.meta.preferred = '';
  empty.data.players = {};
  empty.data.shared.rules = { coop: true, peace: false, slow: false, live: false, keep: false };
  a.save(empty);
  a.close();
  const b = open();
  assert.deepEqual(b.stored, empty);
  const occupied = data();
  occupied.meta.owner = person;
  const shared = occupied.data.shared;
  shared.changes = {
    31: null,
    32: { k: 'tent', action: 'tent', roll: { n: 2, i: 'tent' } },
    53: { k: 'store', items: [] },
  };
  shared.bases = { 15: { since: 450, p: 1 } };
  shared.beasts = [{ type: 'hare', hp: 0, p: 100 }];
  occupied.data.players[person].hp = -0.25;
  b.save(occupied);
  b.close();
  assert.deepEqual(open().stored, occupied);
});

test('Single HTML restores a shared world and leaves the previous server access settings behind', async () => {
  const vm = require('node:vm');
  const load = (file) => fs.readFileSync(path.join(__dirname, '../src', file + '.js'), 'utf8');
  const sandbox = vm.createContext({ ...require('../server/model'), structuredClone });
  const { backup, restore, validate } = vm.runInContext(
    load('hostBundle') +
      '\n' +
      load('peerSession') +
      '\n({backup:PeerSession.backup,restore:PeerSession.restore,validate:browserRuntime({}).validate})',
    sandbox
  );
  const digest = async (text) => createHash('sha256').update(text).digest('hex');
  const read = (x) => restore(new Blob([JSON.stringify(x)]), validate, digest);
  const source = data();
  Object.assign(source.meta, {
    invite: 'a'.repeat(64),
    owner: person,
    preferred: 'http://example.test',
    emptyRuns: true,
  });
  const integrity = await digest(JSON.stringify(source));
  const packed = await backup(source, digest);
  assert.deepEqual(JSON.parse(packed), { ...source, integrity });
  const imported = await read(JSON.parse(packed));
  assert.equal(imported.meta.owner, person);
  assert.equal(imported.meta.invite, '');
  assert.equal(imported.meta.preferred, undefined);
  assert.equal(imported.meta.emptyRuns, undefined);
  assert.deepEqual(structuredClone(imported.data), source.data);
  assert.equal((await read(source)).meta.id, id);
  source.data.shared.t++;
  await assert.rejects(read({ ...source, integrity }), /Damaged world/);
  await assert.rejects(read({ ...source, data: {} }), /Unrecognised Saltline world/);
  await assert.rejects(restore(new Blob(['{']), validate, digest), /JSON format/);
});
