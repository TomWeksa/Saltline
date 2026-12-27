// Run with node --test tests/market-stands.js during a simulation check phase.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { Coast, Journey } = require('../server/model');

test('Every seller faces the square. The adjoining office and bedroom are private.', () => {
  const g = new Journey(3);
  const { W } = Coast;
  for (let z = 0; z < 7; z++) {
    const s = z * 4 + 2;
    const p = g.world.marks[s];
    assert.equal(g.get(p).action, 'trade');
    assert.equal(g.get(p).s, s);
    assert(g.pass(p + W) && g.pass(p - 1));
    for (const [q, name] of [
      [p - W, 'marketOffice'],
      [p - W + 1, 'marketBerth'],
      [p + 1, 'marketDoor'],
    ]) {
      const f = g.get(q);
      assert.equal(f.k, name);
      assert.equal(f.vendor, z);
      assert.equal(f.action, undefined);
      assert.equal(f.items, undefined);
      assert(!g.pass(q) && !g.movable(f) && !g.canAlter(q));
      // Clear a neighbouring tree if this seed has overgrown the back
      // alley. Access rules must hold even within arm's reach.
      const beside = q === p - W ? p - 1 : q === p + 1 ? p + W : q - W;
      if (['tree', 'rock', 'bush'].includes(g.get(beside)?.k)) g.change(beside, null);
      g.s.p = beside;
      g.reveal();
      assert(!g.canBuild(q, null, 'bed'));
      assert(!g.haulFixture(q) && !g.salvage(q) && !g.openStorage(q));
      assert.notEqual(g.near('bed', 1)?.[0], q);
      assert.notEqual(g.near('bench', 1)?.[0], q);
      assert.equal(g.get(q), f);
    }
  }
});

test('Existing vendor lots and saved furniture survive a legacy save reload', () => {
  const g = new Journey(3, undefined, undefined, 3);
  const p = g.world.marks[2];
  const old = g.create('wire', 'Old market chest', 100, 100, 0, false);
  g.change(p + 1, { k: 'chest', action: 'store', items: [old] });
  const loaded = new Journey(3, structuredClone(g.snapshot()));
  assert.equal(loaded.get(p + 1).items[0].n, old.n);
  assert(loaded.canAlter(p + 1));
  assert.equal(loaded.get(p).action, 'trade');
  const pub = loaded.world.lots[10];
  assert.equal(pub.owner, loaded.merchant(0));
  assert(!loaded.canAlter(pub.tiles[0]));
});
