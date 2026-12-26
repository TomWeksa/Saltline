// Run with node tests/districts.js during a simulation check phase.
(function districts() {
  'use strict';
  if (typeof Journey === 'undefined') require('./model');
  const assert = require('node:assert/strict');
  const { W, id, x, y, neighbours, range, danger } = Coast;
  const reload = (g) => new Journey(g.s.seed, JSON.parse(JSON.stringify(g.snapshot())));
  const point = (lot) => id(lot.X + Math.floor(lot.width / 2), lot.Y + Math.floor(lot.height / 2));

  function geography(g) {
    const w = g.world;
    assert.equal(w.version, 3);
    assert.equal(w.marks.filter(Number.isInteger).length, 7);
    for (const f of Object.values(w.objects))
      assert(f.k && f.k !== 'sign' && f.action !== 'log' && f.action !== 'wayfinding');
    assert.equal(danger(w, w.start), 0);
    for (let z = 0; z < 7; z++) {
      const [mill, homes, quay, flats] = w.home.slice(z * 4, z * 4 + 4);
      assert(y(mill) < y(homes) && y(homes) < y(quay) && y(quay) < y(flats), 'District order ' + z);
      const market = w.marks[z * 4 + 2];
      assert.equal(g.get(market)?.action, 'trade');
      assert.equal(g.get(market).s, z * 4 + 2);
      const uses = [mill, homes, quay, flats].map((p) => Districts.district(w, p));
      assert.deepEqual(uses, ['Industrial', 'Residential', 'Quayside', 'Salt marsh']);
      const buildings = Array.from({ length: 16 }, (_, i) => w.lots[z * 16 + i]);
      const [yard, street, harbour, marsh] = [0, 4, 8, 12].map((i) => buildings.slice(i, i + 4));
      assert.deepEqual(yard.map((l) => l.kind).sort(), ['lab', 'shed', 'works', 'works']);
      assert.equal(street.filter((l) => l.kind === 'house').length, 2);
      assert(street.some((l) => l.kind === 'clinic'));
      assert(street.some((l) => l.kind === 'store' || l.kind === 'inn'));
      assert.equal(harbour.filter((l) => l.owner).length, 1);
      assert(harbour.some((l) => l.owner && l.phase === 'working' && ['inn', 'store'].includes(l.kind)));
      for (const block of [harbour, marsh]) assert(block.some((l) => l.kind === 'boat'));
      for (const centre of [quay, flats]) {
        const shore = Array.from({ length: 21 }, (_, i) => w.ground[centre - 10 + i + 4 * W]);
        assert(
          shore.some((k) => 'wmu'.includes(k)),
          'Missing landing in district ' + z
        );
      }
      const chest = g.get(homes + 2 - 2 * W);
      assert(chest?.k === 'chest' && chest.relief && chest.renew && !chest.lock);
      // Compare one meridian, so the eastward gradient cannot mask a reversal.
      const ranks = [];
      for (let p = quay; y(p) >= 2; p -= W) {
        const tier = danger(w, p);
        assert(Number.isInteger(tier) && tier >= (ranks.at(-1) ?? 0) && tier <= 6);
        ranks.push(tier);
      }
      assert(ranks[0] < 3 && ranks.at(-1) === 6);
    }
    assert(
      w.ground.some(
        (k, p) =>
          k === 'a' && Districts.district(w, p) === 'Scrub' && neighbours(p).every((q) => w.ground[q] === 'a')
      ),
      'Missing continuous scrub'
    );
  }

  // Flood only within the walls. A route through a second building does
  // not count, but a diagonal interaction beside a cupboard is legitimate.
  function room(g, lot) {
    const w = g.world;
    const where = 'Seed ' + g.s.seed + ', ' + lot.label + ' #' + lot.key;
    const centre = point(lot);
    assert(g.pass(centre, false), where);
    const floor = new Set([centre]);
    for (const p of floor)
      for (const q of neighbours(p)) if (g.lotAt(q) === lot && g.pass(q, false)) floor.add(q);
    const props = [];
    for (const p of lot.tiles) {
      if (w.ground[p] === 'h') continue;
      if (x(p) === x(centre) || y(p) === y(centre)) {
        assert(floor.has(p) && !'jt'.includes(w.ground[p]), where + ' obstructed crossing at ' + p);
      }
      const f = g.get(p);
      if (!f) continue;
      assert(
        [...floor].some((q) => range(q, p) === 1),
        where + ' unreachable ' + f.k + ' at ' + p
      );
      if (f.pool) assert(Coast.pools[f.pool]?.length, where + ' invalid pool ' + f.pool);
      if (f.bonus) for (const i of f.bonus.split(' ')) assert(Stock.defs[i], where + ' unknown ' + i);
      props.push(f);
    }
    assert(
      props.some((f) => f.pool && g.movable(f) && Stock.cabinets.includes(f.k)),
      where + ' no cabinet'
    );
    if (lot.phase === 'refuge') {
      assert(
        props.some((f) => f.action === 'bed'),
        where + ' no bunk'
      );
      if (lot.key !== 8)
        assert(
          props.some((f) => f.k === 'chest' && f.bonus?.includes('water')),
          where
        );
    }
    if (lot.hazards) assert(['lab', 'works', 'shed'].includes(lot.kind), where + ' domestic spill');
    if (lot.key >= 200) {
      const outpost = w.remote[lot.key - 200];
      const locker = g.get(centre + 1 - W);
      assert.equal(outpost.p, centre);
      assert.equal(outpost.code, lot.kind);
      assert.equal(locker?.k, 'locker', where);
      assert.equal(!!locker.lock, outpost.n % 3 !== 0, where);
      assert(locker.bonus.includes(Districts.outpost(outpost.n).specialty), where);
    }
    assert(!Object.hasOwn(lot, 'notebook'), where);
    const cabinet = g.supplyCabinets.get(lot.key);
    if (lot.owner) assert.equal(cabinet, undefined, where);
    else assert(lot.tiles.includes(cabinet) && g.get(cabinet).pool && !g.get(cabinet).renew, where);
  }

  function wildlife(g) {
    const { world: w, s } = g;
    const hunters = s.beasts.filter((b) => b.type !== 'hare');
    assert(hunters.some((b) => danger(w, b.home) >= 5));
    assert(hunters.some((b) => danger(w, b.home) <= 1));
    for (const b of hunters) {
      assert.equal(b.max, (b.type === 'dog' ? 23 : 38) + danger(w, b.home) * 3);
      assert(
        neighbours(b.home).some((q) => g.pass(q, false)),
        'Trapped animal at ' + b.home
      );
    }
    s.rules = { peace: true };
    g.advance(90);
    assert(
      hunters.some((b) => range(b.home, w.start) > 50 && range(b.p, b.home) > 5),
      'Distant predators stayed at their dens'
    );
    assert.equal(new Set(s.beasts.map((b) => b.p)).size, s.beasts.length);
    assert(s.beasts.every((b) => g.pass(b.p, false) && range(w.start, b.p) > 5));
  }

  function delivery(g) {
    const p = g.world.home[1] + 2 - 2 * W;
    g.s.p = p - 1;
    g.reveal();
    const f = g.get(p);
    assert(g.search(p) && f.items.length === 3 && f.items.some((o) => o.i === 'water'));
    const first = f.items.map((o) => o.n);
    for (const n of first) assert(g.take(p, n));
    g.s.t = f.opened + 4319;
    assert(!g.canSearchAgain(f) && g.search(p) && !f.items.length);
    const bottle = g.item(first[0]);
    assert(g.stash(p, bottle));
    g.s.t++;
    assert(!g.canSearchAgain(f) && g.search(p));
    assert.deepEqual(
      f.items.map((o) => o.n),
      [bottle.n],
      'A delivery replaced a deposit'
    );
    assert(g.take(p, bottle.n) && g.canSearchAgain(f) && g.search(p));
    const ids = f.items.map((o) => o.n);
    assert(ids.length === 3 && ids.every((n) => !first.includes(n)));
    assert(g.haulFixture(p));
    const place = g.buildSites().find((q) => q !== p);
    assert(place != null && g.setDown(place));
    const moved = g.get(place);
    assert(!moved.renew && !moved.relief && moved.action === 'store');
    assert.deepEqual(
      moved.items.map((o) => o.n),
      ids
    );
  }

  function reserves(g, bands) {
    assert(g.give(g.create('pick', 'Test supplies', 100, 100)));
    for (const site of g.world.remote) {
      const p = site.p + 1 - W;
      const tier = danger(g.world, p);
      const extra = tier < 2 ? 0 : tier < 5 ? 1 : 2;
      if (bands.has(extra)) continue;
      const f = g.get(p);
      const roll = Coast.rand(Coast.hash(g.s.seed + p));
      const ordinary = f.bonus.split(' ').length + 2 + Math.floor(roll() * 3) + (f.lock ? 2 : 0);
      g.s.p = site.p;
      g.reveal();
      assert(g.search(p));
      const loot = f.items.filter((o) => !o.cabinetStock);
      assert.equal(loot.length, ordinary + extra, 'Wrong reserve at tier ' + tier);
      const expected = Coast.rand(Coast.hash(g.s.seed ^ p ^ 0x8335));
      for (const o of loot.slice(ordinary)) assert.equal(o.i, Districts.windfall(site.code, expected));
      const ids = f.items.map((o) => o.n);
      assert(g.search(p));
      assert.deepEqual(
        f.items.map((o) => o.n),
        ids,
        'Locker restocked twice'
      );
      bands.add(extra);
    }
  }

  // Relative layouts ignore differences in town coordinates between seeds.
  const layouts = (g) =>
    Object.values(g.world.lots).map((lot) => lot.tiles.map((p) => g.get(p)?.k || '').join('/'));
  const bands = new Set();
  const arrangements = new Set();
  for (const seed of [3, 47, 0xffffffff]) {
    // Keep the original district composition, relief bays and reserve rolls.
    const g = new Journey(seed, null, undefined, 3);
    geography(g);
    for (const lot of Object.values(g.world.lots)) room(g, lot);
    const rooms = layouts(g);
    arrangements.add(JSON.stringify(rooms));
    wildlife(g);
    const saved = reload(g);
    assert.deepEqual(saved.s.beasts, g.s.beasts);
    assert.deepEqual(layouts(saved), rooms);
    assert.deepEqual(saved.world.landUse, g.world.landUse);
    assert.deepEqual(saved.supplyCabinets, g.supplyCabinets);
    saved.s.beasts = [];
    reserves(saved, bands);
    if (seed === 3) delivery(saved);
    console.log('ok · districts, rooms, cabinet stock and roaming on seed ' + seed);
  }
  assert.equal(arrangements.size, 3);
  assert.deepEqual([...bands].sort(), [0, 1, 2]);
})();
