// Run with node tests/north.js during a simulation check phase.
(() => {
  'use strict';
  if (typeof Journey === 'undefined') require('./model');
  const assert = require('node:assert/strict');
  const { W, id, x, y, neighbours } = Coast;
  const reload = (g) => new Journey(g.s.seed, JSON.parse(JSON.stringify(g.snapshot())));
  const centre = (l) => id(l.X + (l.width - 1) / 2, l.Y + (l.height - 1) / 2);
  const plans = [
    'supermarket',
    'hospital',
    'rail',
    'pump',
    'grain',
    'farm',
    'power',
    'array',
    'lab',
    'depot',
    'hangar',
    'barracks',
    'refuge',
    'garage',
    'canteen',
    'office',
    'glasshouse',
    'vault',
    'workshop',
    'stores',
    'ward',
    'dorm',
  ];
  function traderWalk(g) {
    const { s, world } = g;
    const { t, serial, random } = s;
    const before = North.trader(g);
    const visited = new Set();
    assert(before && before.hand.i === 'radio' && before.hand.battery > 0);
    for (let minutes = 0; minutes < 24 * 60; minutes += 3) {
      s.t = t + minutes;
      const { p, hand } = North.trader(g);
      assert.equal(hand.i, 'radio');
      assert(y(p) < world.height / 2 && !g.lotAt(p), 'Trader entered the south or a building');
      assert(g.autoPass(p, false) && !g.get(p) && !g.beast(p) && !Restoration.occupies(g, p));
      visited.add(p);
    }
    assert(visited.size > 50, 'Trader stuck in a small area');
    s.t = t;
    assert.deepEqual(North.trader(g), before);
    const { p } = before;
    world.objects[p] = { k: 'fence' };
    assert.notEqual(North.trader(g).p, p);
    delete world.objects[p];
    assert.deepEqual(North.trader(g), before);
    assert.equal(s.serial, serial);
    assert.equal(s.random, random);
  }

  function dimensions(g, version) {
    const { world: w } = g;
    const height = version >= 4 ? 584 : 368;
    assert.equal(g.s.worldVersion, version);
    assert.equal(w.version, version);
    assert.equal(w.height, height);
    assert.equal(Coast.heightFor(version), height);
    const size = 728 * height;
    for (const a of [w.ground, g.seen, g.hiddenIndoor]) assert.equal(a.length, size);
    assert(!g.pass(size, true) && !g.placementClear(size));
    assert.equal(g.path(size), null);
    assert.equal(g.snapshot().seen.length, Math.ceil(size / 6));
  }

  // Start at the old industrial squares. The first two bands need actual
  // main roads. Above them the last leg can use dirt tracks and hardstanding.
  function network(g, main) {
    const w = g.world;
    const routes = new Set(w.home.filter((_, s) => s % 4 === 0));
    for (const p of routes) {
      for (const q of neighbours(p)) {
        if (routes.has(q) || !g.pass(q, false)) continue;
        if (w.roadLines[q] || (!main && 'rdbcf'.includes(w.ground[q]))) routes.add(q);
      }
    }
    return routes;
  }

  // A path out of one door and in another must not conceal a blocked bay.
  function room(g, lot) {
    const { X, Y, width, height, plan } = lot;
    const where = 'Seed ' + g.s.seed + ', ' + plan + ' #' + lot.key;
    const mid = centre(lot);
    assert(width % 2 === 1 && height % 2 === 1, where);
    assert.equal(lot.tiles.length, width * height, where);
    assert.deepEqual(
      lot.gates,
      [id(x(mid), Y), id(X, y(mid)), id(X + width - 1, y(mid)), id(x(mid), Y + height - 1)],
      where
    );
    assert(g.pass(mid, false), where);
    assert.equal(!!g.projectBlock(lot, 'claim'), !!lot.service, where + ' claim status');
    const floor = new Set([mid]);
    for (const p of floor)
      for (const q of neighbours(p)) if (g.lotAt(q) === lot && g.pass(q, false)) floor.add(q);
    const props = [];
    for (const p of lot.tiles) {
      const f = g.get(p);
      assert.equal(g.lotAt(p), lot, where);
      if (x(p) === x(mid) || y(p) === y(mid))
        assert(floor.has(p) && !f && 'fc'.includes(g.world.ground[p]), where + ' crossing at ' + p);
      if (!f) {
        if (g.world.ground[p] !== 'h') assert(floor.has(p), where + ' isolated floor at ' + p);
        continue;
      }
      assert(
        neighbours(p).some((q) => floor.has(q)),
        where + ' unreachable ' + f.k + ' at ' + p
      );
      if (f.pool) assert(Coast.pools[f.pool]?.length, where + ' pool ' + f.pool);
      if (f.bonus) for (const i of f.bonus.split(' ')) assert(Stock.defs[i], where + ' stock ' + i);
      props.push(f);
    }
    assert(
      props.some((f) => f.pool && !f.lock && Stock.cabinets.includes(f.k)),
      where
    );
    if (['hospital', 'power', 'lab', 'barracks', 'rescue', 'vault'].includes(plan))
      assert(
        props.some((f) => f.k === 'locker' && f.lock && f.bonus),
        where
      );
    const service = {
      refuge: 'bed',
      ward: 'bed',
      dorm: 'bed',
      pump: 'pump',
      canteen: 'fire',
      garage: 'bench',
      hangar: 'bench',
      workshop: 'bench',
      glasshouse: 'bush',
      diner: 'fire',
      mill: 'bench',
      rescue: 'bed',
    }[plan];
    if (service)
      assert(
        props.some((f) => f.action === service),
        where
      );
  }

  function counters(g, roads) {
    const w = g.world;
    const labels = {
      diner: 'The Last Turn',
      net: 'Byte Back',
      mill: 'Rookery Timber',
      hospital: 'Outpatients',
      power: 'Main turbine house',
      rescue: 'White Tor Rescue',
    };
    const campuses = {
      hospital: 'St Aldwyn’s Hospital',
      power: 'Trent Power Station',
      rescue: 'White Tor Airstrip',
    };
    assert.deepEqual(new Set(Object.keys(w.services)), new Set(Object.keys(labels)));
    assert.equal(Object.values(w.objects).filter((f) => f.k === 'service').length, 6);
    assert.equal(Object.values(w.lots).filter((lot) => lot.service).length, 6);
    for (const [name, { p, key, anchor, column }] of Object.entries(w.services)) {
      const where = name + ' on seed ' + g.s.seed;
      const lot = w.lots[key],
        counter = g.get(p);
      assert.equal(g.lotAt(p), lot, where);
      assert.equal(lot.service, name, where);
      assert.equal(lot.plan, name, where);
      assert.equal(lot.label, labels[name], where);
      assert.equal(lot.emblem, name === 'hospital' ? 'cross' : name, where);
      assert.equal(counter.k, 'service', where);
      assert.equal(counter.action, 'service', where);
      assert.equal(counter.place, name, where);
      assert(!g.movable(counter) && !g.pass(p, false), where);
      assert(roads.has(anchor), 'Missing approach to ' + where);
      assert(
        neighbours(p).some((q) => roads.has(q) && g.lotAt(q) === lot && 'fc'.includes(w.ground[q])),
        'No reachable floor beside ' + where
      );
      if (campuses[name]) {
        const a = w.landmarks[lot.landmark];
        assert.equal(a.name, campuses[name], where);
        assert.equal(anchor, a.p, where);
        assert.equal(column, a.column, where);
      } else {
        const stop = w.remote[key - 200];
        assert(!stop.island, where);
        assert.equal(anchor, stop.p, where);
        assert.equal(column, stop.s >> 2, where);
        const box = lot.tiles.map((q) => g.get(q)).find((f) => f?.k === 'locker');
        assert.equal(box.lock, stop.n % 3 !== 0, where);
        assert(box.bonus.includes(Districts.outpost(stop.n).specialty), where);
      }
    }
    assert(Object.keys(w.trim).some((p) => w.belts[p] === 5 && w.trim[p] === 'scree'));
  }

  function geography(g) {
    const w = g.world;
    assert.equal(w.home.length, 28);
    assert.equal(w.remote.length, 84);
    assert.equal(w.landmarks.length, 21);
    assert.equal(new Set(w.landmarks.map((a) => a.name)).size, 21);
    assert.equal(w.belts.length, w.ground.length);
    assert.deepEqual(new Set(w.belts), new Set([0, 1, 2, 3, 4, 5]));
    const main = network(g, true),
      roads = network(g, false);
    const found = new Set();
    let buildings = 0;
    for (const [n, a] of w.landmarks.entries()) {
      const where = a.name + ' on seed ' + g.s.seed;
      assert.equal(a.n, n, where);
      assert.equal(a.band, Math.floor(n / 7), where);
      assert.equal(w.belts[a.p], 3 + a.band, where);
      assert.equal(North.place(w, a.p), a, where);
      assert.equal(Districts.district(w, a.p), 'Built-up area', where);
      assert.equal(g.get(a.cache).shipment, a.shipment, where);
      assert.equal(g.lotAt(a.cache).landmark, n, where);
      const [item, ...traits] = a.shipment.split(' ');
      assert(Stock.defs[item] && traits.every((t) => Traits.pools[item].includes(t)), where);
      assert.equal(traits.length, n >= 14 ? 2 : 1);
      assert.notEqual(g.get(a.p - 2 + 2 * W)?.k, 'sign');
      assert(Coast.danger(w, a.p) >= (a.band === 2 ? 6 : a.band + 3), where);
      assert((n < 14 ? main : roads).has(a.p), 'No road to ' + where);
      assert(a.buildings.length >= 3 && a.buildings.length <= 4, where);
      for (const [b, entry] of a.buildings.entries()) {
        const lot = w.lots[300 + 4 * n + b];
        assert.equal(lot.landmark, n, where);
        assert.equal(lot.plan + ':' + lot.label, entry, where);
        assert.equal(North.place(w, centre(lot)), a, where);
        found.add(lot.plan);
        buildings++;
      }
    }
    if (w.version === 4) {
      assert.deepEqual(found, new Set(plans));
      assert(w.landmarks.some((a) => a.name === 'Trent Relay Works'));
      const strip = w.landmarks.find((a) => a.name === 'White Tor Airstrip');
      assert.equal(strip.buildings[2], 'barracks:Search and rescue');
      assert(!w.services && !Object.values(w.trim).includes('scree'));
    } else {
      assert.deepEqual(found, new Set([...plans, 'rescue']));
      counters(g, roads);
    }
    assert.equal(Object.keys(w.lots).length, 112 + 84 + buildings);
    const lots = Object.values(w.lots).filter((l) => l.plan);
    assert(
      lots.some((l) => l.key < 112),
      'No refitted town buildings'
    );
    for (const lot of lots) room(g, lot);
  }

  function visit(g) {
    const { world: w, s } = g;
    const lot = Object.values(w.lots).find((l) => l.landmark != null && l.plan === 'hospital');
    const site = w.landmarks[lot.landmark];
    const p = lot.tiles.find((q) => g.get(q)?.lock);
    assert.deepEqual(s.landmarks, []);
    assert(!g.visible(site.p) && !g.visible(p));
    s.p = site.p;
    g.reveal();
    assert.deepEqual(s.landmarks, [site.n]);
    assert(!g.visible(p), 'The marker exposed an unentered building');
    g.reveal();
    assert.deepEqual(s.landmarks, [site.n], 'Returning to the same site added a duplicate');
    s.p = lot.gates[0];
    g.reveal();
    assert(s.entered[lot.key] && lot.tiles.every((q) => g.visible(q)));
    s.p = neighbours(p).find((q) => g.pass(q, false));
    g.reveal();
    assert(!g.search(p) && g.get(p).lock);
    const key = g.create('key', 'Fixture');
    assert(g.give(key) && g.search(p));
    assert(!g.item(key.n) && !g.get(p).lock);
    const kit = g.get(p).items.find((o) => o.i === 'firstaid');
    assert(kit && kit.h.includes(site.name), 'Missing dispensary stock or its origin');
    assert.equal(p, site.cache);
    const arrival = g.get(p).items.find((o) => o.i === 'spirit' && o.traits?.includes('pure') && o.q === 110);
    assert(arrival);
    const ids = g.get(p).items.map((o) => o.n);
    assert(g.search(p));
    assert.deepEqual(
      g.get(p).items.map((o) => o.n),
      ids
    );
    assert(g.fitBase('claim'));
    const saved = reload(g);
    dimensions(saved, 4);
    assert.deepEqual(saved.world.landmarks, w.landmarks);
    assert.deepEqual(saved.world.belts, w.belts);
    assert.deepEqual(saved.world.ground, w.ground);
    assert.deepEqual(saved.world.roadLines, w.roadLines);
    assert.deepEqual(saved.seen, g.seen);
    assert(saved.baseAt(p) && saved.s.entered[lot.key]);
    assert.deepEqual(saved.get(p).items, g.get(p).items);
    saved.reveal();
    assert.deepEqual(saved.s.landmarks, [site.n]);
    assert(!('skills' in saved.s));
  }

  assert.equal(Coast.generator, 5);
  assert.equal(W, 728);
  assert.equal(Coast.H, 584);
  assert.equal(Coast.N, W * 584);
  for (const version of [1, 2, 3]) {
    const g = new Journey(3, null, undefined, version);
    dimensions(g, version);
    traderWalk(g);
    // The last packed bit lies beyond all buildings and survives migration.
    g.seen[g.seen.length - 1] = 1;
    const data = JSON.parse(JSON.stringify(g.snapshot()));
    delete data.landmarks;
    if (version === 1) delete data.worldVersion;
    const saved = new Journey(g.s.seed, data);
    dimensions(saved, version);
    assert(!saved.world.landmarks && !saved.world.belts && !saved.world.services);
    assert.deepEqual(saved.s.landmarks, []);
    assert.deepEqual(saved.seen, g.seen);
    assert.deepEqual(saved.world.ground, g.world.ground);
    assert.deepEqual(saved.world.home, g.world.home);
    console.log('ok · original dimensions and survey on v' + version);
  }
  const layouts = new Set();
  for (const seed of [3, 47, 0xffffffff]) {
    const g = new Journey(seed, null, undefined, 4);
    dimensions(g, 4);
    traderWalk(g);
    g.s.beasts = [];
    geography(g);
    layouts.add(g.world.landmarks.map((a) => a.name).join('|'));
    if (seed === 3) visit(g);
    console.log('ok · v4 northern roads, landmarks and rooms on seed ' + seed);
  }
  assert.equal(layouts.size, 3);
  const stops = new Set();
  for (const seed of [3, 47, 0xffffffff]) {
    const g = new Journey(seed);
    dimensions(g, 5);
    traderWalk(g);
    g.s.beasts = [];
    geography(g);
    stops.add(
      Object.values(g.world.services)
        .map((a) => a.p)
        .sort((a, b) => a - b)
        .join('|')
    );
    if (seed === 3) {
      const saved = reload(g);
      dimensions(saved, 5);
      assert.deepEqual(North.trader(saved), North.trader(g));
      assert.deepEqual(saved.world.services, g.world.services);
      assert.deepEqual(saved.world.trim, g.world.trim);
      assert.deepEqual(saved.world.ground, g.world.ground);
    }
    console.log('ok · v5 northern roads, landmarks, rooms and six counters on seed ' + seed);
  }
  assert.equal(stops.size, 3);
})();
