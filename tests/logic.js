// Open logic.html or run node tests/logic.js. Add --coasts for a larger
// deterministic sample of map seeds, including low and high seed values.
(() => {
  'use strict';
  if (typeof Journey === 'undefined') require('./model');
  const checks = [];
  const test = (name, run) => checks.push({ name, run });
  const { N, W, H, range, neighbours } = Coast;
  const { defs, plans } = Stock;
  const assert = (condition, why) => {
    if (!condition) throw new Error(why);
  };
  function equal(value, want, why) {
    if (JSON.stringify(value) !== JSON.stringify(want))
      throw new Error(why + ' — expected ' + JSON.stringify(want) + ', got ' + JSON.stringify(value));
  }
  function restore(j) {
    const save = JSON.parse(JSON.stringify(j.snapshot()));
    return new Journey(save.seed, save);
  }
  // Isolate equipment, trips and time costs from animals occupying the next tile.
  function quiet(seed = 83, version) {
    const j = new Journey(seed, null, undefined, version);
    j.s.beasts = [];
    return j;
  }
  function give(j, id, q = 100, d = 100) {
    const o = j.create(id, 'Fixture', q, d, 0, false);
    assert(j.give(o), 'No room in fixture for ' + id);
    return o;
  }
  function supply(j, req) {
    const inputs = [];
    for (const [id, count] of Object.entries(req)) for (let i = 0; i < count; i++) inputs.push(give(j, id));
    return inputs;
  }
  function walk(j, to, near = false) {
    const route = j.path(to, near);
    assert(route?.length, 'No route from ' + j.s.p + ' to ' + to);
    for (const q of route)
      assert(j.step(q) && j.s.p === q, 'Walk interrupted at ' + q + ' on the way to ' + to);
    assert(range(j.s.p, to) === Number(near), 'Wrong arrival tile for ' + to);
    return route;
  }
  function collect(j, p) {
    // Each attempt selects one root serial. Nested items travel with their bag.
    const items = j.get(p).items.filter((o) => !o.bagId);
    return items.length && items.every((o) => j.take(p, o.n));
  }

  function verifyCarry(j) {
    for (const o of j.s.bag) {
      if (j.worn(o) && defs[o.i].slot === 'hand') {
        assert(o.bagId === -3 || o.bagId === -4, 'Active weapon outside a hand');
      } else if (j.worn(o)) assert(!o.bagId, 'Worn clothing packed');
      if (!o.bagId) assert(j.isBag(o) || j.worn(o), 'Missing destination for ' + o.i);
      else assert(j.isBag(j.item(o.bagId)), 'Missing parent for ' + o.i);
    }
    for (const bag of [...j.slots(), ...j.s.bag.filter((o) => j.isBag(o))]) {
      const { used, capacity } = j.bagLoad(bag);
      assert(used >= 0 && used <= capacity, 'Invalid volume for ' + bag.n);
      if (bag.hand) assert(j.contents(bag).length <= 1, 'More than one item in a hand');
      assert(!j.parents(bag).includes(bag), 'Circular bag link');
    }
  }

  const recipe = (i) => plans.findIndex((r) => r.i === i);

  test('The start is playable and every item has an independent identity', () => {
    const j = new Journey(3),
      s = j.s;
    const first = j.world.start - W - 1;
    assert(s.worldVersion === 5 && j.world.version === 5, 'Fresh game uses the wrong generator');
    assert(j.world.ground.length === N && N === W * H, 'Fresh world dimensions');
    verifyCarry(j);
    assert(j.pass(s.p) && !j.beast(s.p), 'Spawn obstructed');
    assert(
      s.p === j.world.start && j.site === 2 && j.day === 1 && !j.night,
      'Unexpected initial position or time'
    );
    equal(s.visited, [2], 'Visited districts');
    assert(j.seen[s.p] && !j.seen[j.world.home[26]], 'Starting survey radius');
    assert(new Set(s.bag.map((o) => o.n)).size === s.bag.length, 'Duplicate serial');
    assert(j.equipped('hand')?.i === 'knife' && j.equipped('body')?.i === 'coat', 'Initial kit');
    assert(j.stat('damage') > 0 && j.conditions().leaky && j.load().ratio < 1, 'Initial stats');
    assert(
      j.get(first)?.first && j.near('store') && j.station('Bench') && j.station('Fire'),
      'Missing camp service'
    );
    assert(!j.path(-1) && !j.path(N) && !j.path(2.5), 'Invalid destination accepted');
    equal(j.path(j.world.start), [], 'Zero-length walk');
    const t = s.t;
    assert(!j.step(j.world.home[7]) && s.t === t && s.p === j.world.start, 'Non-adjacent step accepted');
  });

  test('Every Home Quay offers hand weapons, a breakfast and workshop salvage', () => {
    assert(Object.keys(defs).length >= 145 && plans.length >= 125, 'Stock or recipe list incomplete');
    for (const seed of [3, 13, Coast.hash(2), 0xffffffff]) {
      const j = quiet(seed);
      const first = j.world.start - W - 1;
      const cottage = j.world.lots[2 * 4 + 1];
      const stores = j.world.lots[2 * 4 + 3];
      const inspect = (p, kind, expected) => {
        const f = j.get(p);
        assert(f?.k === kind, 'Missing ' + kind + ' on seed ' + seed);
        if (range(j.s.p, p) > 1) walk(j, p, true);
        if (f.lock) give(j, 'pick');
        assert(j.search(p), 'Cannot open ' + kind + ' on seed ' + seed);
        for (const i of expected)
          assert(
            f.items.some((o) => o.i === i && o.d > 0),
            'Missing ' + i + ' in ' + kind + ' on seed ' + seed
          );
      };
      inspect(first, 'chest', ['wood', 'nails', 'cord']);
      assert(collect(j, first), 'Starter chest inaccessible');
      for (const i of ['staff', 'nailbat'])
        assert(
          plans.some((r) => r.i === i && r.at === 'Hand' && j.ingredients(r.req)),
          'Cannot start with ' + i
        );
      inspect(Coast.id(cottage.X + 1, cottage.Y + 1), 'cupboard', ['pan', 'oats', 'milk']);
      inspect(Coast.id(cottage.X + 1, cottage.Y + cottage.height - 2), 'suitcase', [
        'linen',
        'shard',
        'blanket',
      ]);
      inspect(j.world.start + 3 * W + 3, 'dinghy', ['sheet', 'kelp']);
      inspect(Coast.id(stores.X + stores.width - 2, stores.Y + 1), 'shelf', ['file', 'handle']);
    }
  });

  test('Recipes, structures and improvements can all be sourced', () => {
    const available = new Set([
      ...Object.values(Coast.pools).flat(),
      'water',
      'brine',
      'fish',
      'meat',
      'bone',
      'brick',
      'berries',
      'resin',
      'leather',
      // Field sources outside the ordinary container pools.
      'watch',
      'blanket',
      'carrot',
      'kale',
      'onion',
      'wheat',
      'honey',
      'wax',
      'perch',
      'cod',
      'eel',
      'crab',
      // Wrack, tide pools and numbered keys, outside the loot tables.
      'strandfloat',
      'seaglass',
      'seashell',
      'cutkey',
    ]);
    for (const [i, d] of Object.entries(defs)) {
      assert(
        d.i === i && d.m > 0 && d.v > 0 && Stock.materials[d.material],
        'Invalid physical stock for ' + i
      );
      for (const x of d.recycle || []) assert(defs[x], 'Missing recycling product ' + x);
    }
    for (const i of available) assert(defs[i], 'Unknown scavenged item ' + i);
    // Fixed point from sources, so cycles with no external input cannot pass.
    let prev;
    do {
      prev = available.size;
      for (const r of plans) if (Object.keys(r.req).every((i) => available.has(i))) available.add(r.i);
      // Restoration and the quay use their own work menus.
      if (available.has('seaglass')) available.add('cabochon');
      if (available.has('cabochon') && available.has('wire')) available.add('pendant');
      if (['wood', 'cable', 'nails', 'lamp', 'circuit', 'fuse'].every((i) => available.has(i)))
        available.add('pennant');
    } while (prev !== available.size);
    const requests = [
      ...plans.map((r) => r.req),
      ...Object.values(Stock.structures).map((s) => s[2]),
      ...Object.values(Stock.improvements).map((s) => s[1]),
    ];
    for (const req of requests)
      for (const [i, n] of Object.entries(req)) {
        assert(available.has(i) && Number.isInteger(n) && n > 0, 'Unobtainable ingredient ' + i);
      }
    for (const i of Object.keys(defs)) assert(available.has(i), 'No way to make or find ' + i);
  });

  test('Version 3 moves the quay, settlements, water, roads and industrial sites reproducibly', () => {
    const j = quiet(3, 3);
    const a = j.world;
    const b = quiet(13, 3).world;
    const c = restore(j).world;
    assert(j.s.worldVersion === 3 && a.version === 3 && c.version === 3, 'Version 3 was replaced');
    assert(a.height === 368 && a.ground.length === W * 368, 'Version 3 dimensions changed');
    assert(a.home[2] === a.start && b.home[2] === b.start && a.start !== b.start, 'Fixed starting quay');
    const changed = (filter) => a.ground.filter((k, p) => filter(k) !== filter(b.ground[p])).length;
    assert(changed((k) => 'wmu'.includes(k)) > a.ground.length * 0.05, 'Waterways stay in place');
    assert(changed((k) => k === 'r' || k === 'b') > 2000, 'Road and bridge network stays in place');
    assert(a.home.filter((p, i) => p !== b.home[i]).length >= 24, 'Most settlements stayed in place');
    const works = (w) =>
      Object.values(w.lots)
        .filter((o) => o.kind === 'works' || o.kind === 'lab')
        .map(({ X, Y }) => Coast.id(X, Y));
    const factories = new Set(works(b));
    assert(works(a).filter((p) => !factories.has(p)).length > 5, 'Industrial sites stayed in place');
    assert(
      a.ground.every((k, p) => k === c.ground[p] && a.site(p) === c.site(p)),
      'Terrain drift on reload'
    );
    equal(c.home, a.home, 'Settlements moved on reload');
    equal(c.lots, a.lots, 'Buildings changed on reload');
    equal(c.remote, a.remote, 'Outposts changed on reload');
  });

  test('Unversioned worlds keep their original terrain, position, structures and seed after two reloads', () => {
    const old = JSON.parse(JSON.stringify(quiet(13, 3).snapshot()));
    delete old.worldVersion;
    delete old.seen;
    old.p = old.home = Coast.start;
    const p = Coast.start + 1;
    old.changes[p] = { k: 'fence', built: true };
    const loaded = new Journey(old.seed, old);
    for (const j of [loaded, restore(loaded)]) {
      assert(j.s.worldVersion === 1 && j.world.version === 1 && j.s.seed === 13, 'Legacy save regenerated');
      assert(j.s.p === j.world.start && j.s.p === Coast.start && j.get(p)?.built, 'Legacy home lost');
      // Ground fingerprint of seed 13 captured before the second generator was added.
      const fingerprint = j.world.ground.reduce(
        (h, k) => Math.imul(h ^ k.charCodeAt(0), 16777619) >>> 0,
        2166136261
      );
      equal(fingerprint, 110316810, 'Legacy terrain changed');
      assert(
        j.world.home.every((q, i) => q === Coast.mid(i) && j.world.site(q) === i),
        'Legacy towns moved'
      );
    }
  });

  const seeds = [3, Coast.hash(2), 0xffffffff];
  if (typeof process !== 'undefined' && process.argv.includes('--coasts')) {
    seeds.push(1, 13, 47, 20261223, ...Array.from({ length: 25 }, (_, n) => Coast.hash(n + 100)));
    assert(new Set(seeds).size === 32, 'Map sample contains a duplicate');
  }
  function connections(version) {
    assert(Tales.sites.length === 28 && Tales.districts.length === 7, 'Missing district or site');
    assert(
      Tales.outposts.length === 28 && Tales.outposts.every((a) => a.length === 3),
      'Missing outpost trio'
    );
    assert(new Set(Tales.outposts.flat()).size === 84, 'Duplicate outpost name');
    for (const seed of seeds) {
      const j = new Journey(seed, null, undefined, version),
        world = j.world;
      const where = ' (v' + version + ', seed ' + seed + ')';
      const size = W * (version === 3 ? 368 : 584);
      assert(world.ground.length === size && world.height * W === size, 'Ground dimensions' + where);
      const markets = world.marks.filter(Number.isInteger);
      assert(markets.length === 7 && new Set(markets).size === 7, 'Missing or duplicate market' + where);
      assert(
        !Object.values(world.objects).some((f) => f?.k === 'sign' || f?.action === 'log'),
        'Unexpected board' + where
      );
      assert(new Set(j.s.beasts.map((b) => b.p)).size === j.s.beasts.length, 'Animals share a tile' + where);
      for (const b of j.s.beasts) assert(j.pass(b.p, false), 'Blocked animal spawn' + where);
      // Independent 4-way flood ignores mobile wildlife but no static obstacles.
      // Verify row boundaries separately to catch an accidental map wrap.
      const reached = new Uint8Array(size),
        queue = [j.world.start];
      reached[j.world.start] = 1;
      for (let i = 0; i < queue.length; i++) {
        const p = queue[i];
        for (const q of neighbours(p)) {
          assert(Coast.dist(p, q) === 1, 'World edge wraps horizontally' + where);
          if (!reached[q] && j.pass(q, false)) {
            reached[q] = 1;
            queue.push(q);
          }
        }
      }
      for (let s = 0; s < 28; s++) {
        assert(reached[world.home[s]], 'Inaccessible site ' + s + where);
        if (s % 4 !== 2) continue;
        const p = world.marks[s],
          f = j.get(p);
        assert(world.site(p) === s && f?.s === s && f.action === 'trade', 'Wrong market ' + s + where);
        assert(
          neighbours(p).some((q) => reached[q]),
          'Inaccessible market ' + s + where
        );
      }
      for (const lot of Object.values(world.lots)) {
        const island = world.remote[lot.key - 200]?.island;
        const open = lot.tiles.some((p) => reached[p] && !lot.gates.includes(p));
        assert(open === !island, 'Unexpected land access to building ' + lot.key + where);
      }
      if (version === 5) {
        assert(Object.keys(world.services).length === 6, 'Missing service stop' + where);
        for (const [name, { anchor, p, key }] of Object.entries(world.services)) {
          assert(reached[anchor], 'Unreachable road stop for ' + name + where);
          assert(
            neighbours(p).some((q) => reached[q] && j.lotAt(q)?.key === key),
            'Cannot walk from Home Quay to the ' + name + ' counter' + where
          );
        }
      } else assert(!world.services, 'New counters on an old map' + where);
      assert(
        world.remote.length === 84 && new Set(world.remote.map((a) => a.p)).size === 84,
        'Missing or duplicate outpost' + where
      );
      for (const [index, { p, s, n, island }] of world.remote.entries()) {
        assert(
          index === n && Math.floor(n / 3) === s && world.site(p) === s,
          'Misplaced outpost ' + n + where
        );
        assert(j.pass(p, false), 'Blocked outpost centre ' + n + where);
        assert(
          Boolean(reached[p]) === !island,
          'Unexpected land access to ' + Tales.outposts[s][n % 3] + where
        );
      }
    }
  }
  for (const version of [3, 4, 5])
    test(
      seeds.length +
        ' v' +
        version +
        ' coasts connect settlements, journals, traders and mainland outposts on foot',
      () => connections(version)
    );

  test('Unopened loot is stable and looted chests stay empty after a reload', () => {
    const a = quiet(),
      b = quiet();
    const first = a.world.start - W - 1;
    for (let i = 0; i < 30; i++) b.random();
    assert(a.search(first) && b.search(first), 'Starter search failed');
    equal(a.get(first).items, b.get(first).items, 'Loot depends on unrelated random calls');
    const t = a.s.t;
    const chosen = a.get(first).items[0];
    assert(a.take(first, chosen.n) && a.item(chosen.n) === chosen, 'Single item transfer lost its identity');
    assert(!a.get(first).items.includes(chosen), 'Item duplicated');
    assert(collect(a, first) && !a.get(first).items.length, 'Starter chest did not fit');
    const loaded = restore(a);
    assert(
      loaded.search(first) && !loaded.get(first).items.length && loaded.s.t === t,
      'Reload rerolled the chest'
    );
    equal(loaded.item(chosen.n), chosen, 'Serial or item history changed');
    equal(loaded.random(), a.random(), 'Random stream diverged');
  });

  test('A trip to Ropewalk keeps the survey and drops obsolete notebook data across reloads', () => {
    const j = quiet(3);
    const first = j.world.start - W - 1;
    assert(j.search(first) && collect(j, first) && j.craft(recipe('rope')), 'Open, loot and braid');
    const square = j.world.home[1];
    walk(j, square);
    assert(j.site === 1 && j.visible(square), 'Wrong destination');
    j.s.notes = [1];
    j.s.journal.push({ text: 'Copied notes at Ropewalk.', t: j.s.t });
    const loaded = restore(j);
    assert(loaded.visible(square) && loaded.s.visited.includes(1), 'Lost surveyed centre');
    assert(
      !('notes' in loaded.s) && !loaded.s.journal.some((a) => a.text === 'Copied notes at Ropewalk.'),
      'Restored notebook'
    );
    equal(loaded.s.t, j.s.t, 'Reload cost time');
    const quay = loaded.world.marks[2];
    walk(loaded, quay, true);
    assert(loaded.site === 2 && loaded.get(quay).action === 'trade', 'Failed to reach the quay stall');
    const s = loaded.s;
    assert(s.steps > 100 && !s.falls && s.hp > 0 && s.hunger < 90 && s.water < 92, 'Trip costs or survival');
  });

  test('Wet wear and drying evolve over time without changing carried mass', () => {
    const j = quiet();
    const metal = j.create('scrap', 'Jetty', 100, 100),
      stepped = { ...metal };
    const cloth = j.create('cloth', 'Cottage', 100, 100),
      before = Stock.mass(cloth),
      copy = { ...cloth };
    const t = j.s.t;
    Stock.age(metal, t + 1440, 95);
    for (let m = 10; m <= 1440; m += 10) Stock.age(stepped, t + m, 95);
    assert(
      metal.d < 100 && Math.abs(metal.d - stepped.d) < 1e-8 && Math.abs(metal.w - stepped.w) < 1e-8,
      'Lazy ageing diverged'
    );
    Stock.age(cloth, t + 720, 90);
    const wet = Stock.mass(cloth);
    assert(
      cloth.w > 0 && wet === before && Stock.mass(copy) === before && !copy.w,
      'Rain changed the weight or affected a separate item'
    );
    assert(Stock.quality(cloth) < Stock.quality(copy), 'Moisture had no effect on material quality');
    Stock.age(cloth, t + 2160, 0);
    assert(Stock.mass(cloth) === wet && cloth.w < 1, 'Cloth failed to dry');
    const mug = j.create('mug', 'Cabin');
    const empty = Stock.mass(mug);
    mug.w = 90;
    assert(Stock.mass(mug) === empty, 'Wet enamel added to the load');
    mug.waterMl = 350;
    assert(Stock.mass(mug) === empty + 350, 'Mug contents lost their physical weight');
    const fish = { ...j.create('fish', 'Shore'), catchGrams: 736, w: 100 };
    assert(Stock.mass(fish) === 736, 'Individual catch weight changed with moisture');
    const old = { ...cloth };
    Stock.age(cloth, t + 200, 100);
    equal(cloth, old, 'Rewinding clock changed item');
  });

  test('A cold container slows spoilage and spoiled fish causes illness', () => {
    const j = quiet();
    const raw = give(j, 'fish'),
      cold = { k: 'fridge', items: [{ ...raw }], wet: 0 };
    j.advance(12 * 60 + 1, 'sleep');
    j.freshen(cold);
    assert(raw.d === 0 && cold.items[0].d > 40, 'Cold chain');
    assert(!j.ingredients({ fish: 1 }), 'Rotten ingredient accepted');
    assert(j.use(raw) && j.s.sick > 30 && !j.item(raw.n), 'Rotten food had no cost');
    assert(j.use(give(j, 'pills')) && j.s.sick === 0, 'Medicine failed');
    j.s.water = 20;
    const drinks = j.s.bag.filter((o) => o.i === 'water');
    assert(
      j.use(drinks[0]) && j.s.water > 50 && j.item(drinks[1].n),
      'Water not restored or both bottles spent'
    );
  });

  test('The starter satchel and legacy backpacks become independent containers on load', () => {
    const j = quiet(),
      sling = j.tool('sling');
    assert(j.isBag(sling) && !j.worn(sling) && !j.equip(sling), 'Satchel used an equipment slot');
    assert(j.contents(sling).includes(j.tool('water')), 'Starter water missing from the satchel');
    for (const i of ['pack', 'frame', 'satchel', 'drybag']) {
      const bag = give(j, i);
      assert(j.isBag(bag) && !j.equip(bag) && !j.worn(bag), 'Wearable bag ' + i);
      assert(j.bagLoad(bag).used === 0 && j.bagLoad(bag).capacity > 0, 'No storage space in ' + i);
    }
    supply(j, { wood: 4 });
    // Saves from before bags tracked their own contents have only a back slot.
    const old = JSON.parse(JSON.stringify(j.snapshot()));
    for (const o of old.bag) delete o.bagId;
    old.kit.back = sling.n;
    delete old.carryVersion;
    const migrated = new Journey(old.seed, old);
    assert(migrated.s.carryVersion === 3, 'Unversioned carry layout');
    assert(!('back' in migrated.s.kit) && !migrated.worn(migrated.item(sling.n)), 'Stale back slot');
    const savedBag = migrated.item(sling.n);
    const { used, capacity } = migrated.bagLoad(savedBag);
    assert(used > 0 && used <= capacity, 'Migration failed to pack within the satchel limit');
    assert(
      migrated.s.bag.some((o) => o.i === 'wood' && o.bagId !== sling.n),
      'Expected some wood outside the satchel'
    );
    verifyCarry(migrated);
    equal(
      migrated.s.bag.map((o) => o.n),
      j.s.bag.map((o) => o.n),
      'Migration lost or duplicated items'
    );
    const unpacked = migrated.contents(savedBag)[0];
    assert(migrated.moveItem(unpacked, migrated.item(-1)), 'Could not move supplies to a pocket');
    equal(restore(migrated).s.bag, migrated.s.bag, 'Reload reassigned a pocket item');
  });

  test('Legacy overflow is recoverable without loss or duplication', () => {
    const j = quiet();
    j.s.kit = {};
    j.s.bag = Array.from({ length: 28 }, () => j.create('wood', 'Legacy'));
    const serials = j.s.bag.map((o) => o.n);
    const old = JSON.parse(JSON.stringify(j.snapshot()));
    delete old.carryVersion;
    const migrated = new Journey(old.seed, old);
    for (const game of [migrated, restore(migrated)]) {
      verifyCarry(game);
      const pile = game.get(game.s.p);
      assert(pile?.items.length && game.s.bag.length, 'No recoverable pile for excess wood');
      assert(
        pile.items.every((o) => !o.bagId),
        'Dropped items point at an absent container'
      );
      const found = [...game.s.bag, ...pile.items].map((o) => o.n).sort((a, b) => a - b);
      equal(found, serials, 'Migration lost, duplicated or recreated overflow');
    }
  });

  test('Each pickup chooses one serial and respects hand, pocket and bag capacities', () => {
    const j = quiet();
    const { start } = j.world;
    const left = j.item(-1);
    const right = j.item(-2);
    const hand = j.item(-3);
    // The starter coat leaks. Sound seams protect the pockets but not the hands.
    assert(!j.bagShield(left) && !j.bagShield(right), 'Leaky coat sealed the pockets');
    j.equipped('body').d = 97;
    equal(
      j
        .slots()
        .map((o) => o.n)
        .sort((a, b) => b - a),
      [-1, -2, -3, -4],
      'Carry slots'
    );
    for (const slot of j.slots()) {
      assert(slot.virtual && j.isBag(slot) && !j.s.bag.includes(slot), 'Slot counted as a real item');
      const pocket = slot.n >= -2;
      assert(j.bagLoad(slot).capacity === (pocket ? 1500 : 4000), 'Slot volume');
      assert(j.bagShield(slot) === pocket, 'Slot protection');
    }
    const a = j.create('wood', 'Jetty'),
      b = j.create('wood', 'Jetty'),
      c = j.create('axe', 'Jetty');
    j.spill([a, b, c]);
    assert(!j.take(start) && j.get(start).items.length === 3, 'Serial-free pickup collected items');
    assert(j.take(start, b.n, left) && b.bagId === left.n, 'Selected pickup missed pocket');
    equal(
      j.get(start).items.map((o) => o.n),
      [a.n, c.n],
      'Pickup affected neighbours'
    );
    assert(!j.take(start, a.n, left) && !a.bagId && !j.item(a.n), 'Pickup overfilled a pocket');
    assert(j.take(start, a.n, right) && j.take(start, c.n, hand), 'Alternate destinations rejected');
    assert(!j.get(start) && j.bagLoad(hand).used === defs.axe.v, 'Hand volume or ground cleanup');
    assert(!j.moveItem(c, left) && c.bagId === hand.n, 'Failed transfer removed the axe');
    assert(j.moveItem(b, j.tool('sling')) && j.bagLoad(left).used === 0, 'Pocket-to-bag transfer');
    assert(j.moveItem(c, left) && j.equip(c) && j.bagLoad(left).used === 0, 'Axe did not leave the pocket');
    verifyCarry(j);
    const loaded = restore(j);
    equal(loaded.s.bag, j.s.bag, 'Slot assignments changed after save');
    assert(loaded.drop(loaded.item(a.n)) && !loaded.get(start).items[0].bagId, 'Dropped pocket link');
    verifyCarry(loaded);
  });

  test('A full pair of hands blocks clothing swaps until the old coat has a destination', () => {
    const j = quiet();
    j.s.bag = [];
    j.s.kit = {};
    const coat = give(j, 'coat');
    assert(j.equip(coat) && !coat.bagId, 'Cannot put on coat');
    const poncho = give(j, 'poncho');
    give(j, 'cloth');
    const logs = supply(j, { wood: 3 });
    const otherHand = j.item(logs.at(-2).bagId);
    assert(otherHand.hand && j.item(logs.at(-1).bagId).hand, 'Both hands should be full');
    verifyCarry(j);
    const before = JSON.stringify(j.s.bag);
    assert(!j.equip(poncho) && j.equipped('body') === coat, 'Coat replaced without storage');
    equal(JSON.stringify(j.s.bag), before, 'Blocked change moved an item');
    assert(j.drop(logs.at(-1)) && j.equip(poncho) && j.item(coat.bagId).hand, 'Coat not safely stowed');
    assert(
      j.drop(logs.at(-2)) && j.moveItem(poncho, otherHand) && !j.worn(poncho),
      'Worn poncho remained equipped in hand'
    );
    verifyCarry(j);
  });

  test('Bags and waders stay sealed until broken, while worn rain shells begin to leak', () => {
    const j = quiet();
    for (const i of ['waders', 'snowboots', 'drybag', 'satchel']) {
      const item = j.create(i, 'Rain', 45, 1);
      assert(Stock.waterproof(item) === true, i + ' lost its protection before breaking');
      Stock.age(item, j.s.t + 60, 95);
      assert(!item.w, i + ' got wet while intact');
      item.d = 0;
      assert(Stock.waterproof(item) === false, i + ' stayed waterproof when broken');
    }
    for (const i of ['coat', 'oilcoat', 'poncho']) {
      const shell = j.create(i, 'Rain', 45, Stock.seamLimit);
      assert(Stock.waterproof(shell) && !Stock.rainIngress(shell, 'storm'), i + ' leaked too soon');
      shell.d -= 1;
      const slight = Stock.rainIngress(shell, 'rain');
      assert(
        Stock.leaky(shell) && !Stock.waterproof(shell) && slight > 0 && slight < 0.1,
        i + ' seam failure'
      );
      shell.d = 30;
      const worse = Stock.rainIngress(shell, 'rain');
      assert(worse > slight && worse < Stock.rainIngress(shell, 'storm'), i + ' ignores wear or storm');
      shell.d = 0;
      assert(!Stock.leaky(shell) && Stock.rainIngress(shell, 'rain') === 1, i + ' still sheds rain');
    }
    for (const i of ['jumper', 'vest', 'hood', 'boots', 'sling', 'pack', 'frame'])
      assert(Stock.waterproof(j.create(i, 'Rain', 100, 100)) === false, i + ' gave unintended protection');
    equal(
      [0, 0.5, 35, 70, 100].map((n) => Stock.wetLabel(n)),
      ['Dry', 'Damp', 'Wet', 'Soaked', 'Soaked'],
      'Moisture labels'
    );
  });

  test('The starter oilskin leaks into clothing and pockets until mended, without changing load', () => {
    const j = quiet(3);
    j.change(j.world.start + 1 - W, null);
    const storm = { ...j.climate(), weather: 'storm' };
    j.climate = () => storm;
    const coat = j.equipped('body'),
      cloth = j.tool('cloth'),
      hood = give(j, 'hood'),
      hand = j.equipped('hand'),
      pouch = give(j, 'sling'),
      dry = give(j, 'drybag'),
      damp = give(j, 'knife'),
      safe = give(j, 'knife');
    assert(j.equip(hood), 'Could not wear hood');
    assert(j.moveItem(damp, pouch) && j.moveItem(pouch, j.item(-1)), 'Pouch in pocket');
    assert(j.moveItem(safe, dry) && j.moveItem(dry, j.item(-2)), 'Dry bag in pocket');
    const c = j.conditions(),
      mass = j.load().kg;
    assert(c.leaky && !c.rainproof && c.soak > 0 && c.soak < c.rain && !c.hot, 'Starter seam exposure');
    assert(
      j.itemEffects(coat).some((e) => e.id === 'leaky'),
      'Missing seam warning'
    );
    for (const o of [coat, hood, damp, pouch])
      assert(j.itemEnvironment(o, c).wet === c.soak, o.i + ' missed seepage');
    assert(j.itemEnvironment(hand, c).wet === c.rain && !j.itemEnvironment(safe, c).wet, 'Outer exposure');
    j.advance(60, 'walk');
    assert(j.s.damp > 0 && coat.w > 0 && hood.w > 0 && !safe.w && damp.w > 0 && damp.w < hand.w, 'Wet kit');
    assert(coat.d < 42 && j.load().kg === mass, 'Seam wear or water weight');
    const saved = restore(j);
    equal(saved.equipped('body'), coat, 'Loading altered the wet jacket');
    assert(saved.conditions().leaky && saved.repair(saved.equipped('body')), 'Could not mend starter jacket');
    assert(
      !saved.item(cloth.n) && saved.conditions().rainproof && saved.s.damp > 0,
      'Repair erased skin dampness'
    );
    assert(
      saved.bagShield(saved.item(-1)) &&
        !saved.itemEffects(saved.equipped('body')).some((e) => e.id === 'leaky'),
      'Repair did not seal pockets'
    );
  });

  test('A waterproof coat covers pockets in rain and waders protect them in shallows', () => {
    const j = quiet();
    const p = j.s.p,
      coat = j.equipped('body');
    coat.d = 97;
    const cloth = give(j, 'cloth');
    assert(j.moveItem(cloth, j.item(-1)), 'Cannot assign a pocket');
    const climate = { ...j.climate(), weather: 'rain' };
    j.climate = () => climate;
    j.change(p + 1 - W, null);
    function check(protectedPocket) {
      const c = j.conditions(),
        preview = j.itemWeather(cloth, c);
      const expected = protectedPocket ? 0 : c.shallows && !c.waders ? 90 : c.rain;
      assert(c.water > 0 && c.soak === expected, 'Unexpected body exposure');
      assert(
        j.bagShield(j.item(-1)) === protectedPocket && preview.shield === protectedPocket,
        'Pocket disagrees with body protection'
      );
      assert((preview.wet === 0) === protectedPocket, 'Dry pocket forecast');
    }
    check(true);
    j.world.ground[p] = 'm';
    j.world.coastal.top[p] = -200;
    check(false);
    assert(j.equip(give(j, 'waders')) && j.conditions().waders, 'Cannot use waders');
    check(true);
    assert(j.equip(coat) && !j.conditions().rainproof, 'Could not put the coat away');
    check(false);
    climate.weather = 'clear';
    check(true);
    assert(j.equip(j.equipped('feet')), 'Cannot remove waders');
    check(false);
    j.world.ground[p] = 'g';
    climate.weather = 'rain';
    check(false);
  });

  test('Pockets protect against rain and hands expose their contents to it', () => {
    const j = quiet();
    j.equipped('body').d = 97;
    const a = give(j, 'radio');
    const b = give(j, 'radio');
    j.change(j.world.start + 1 - W, null);
    const storm = { ...j.climate(), weather: 'storm' };
    j.climate = () => storm;
    assert(j.moveItem(a, j.item(-1)) && j.moveItem(b, j.item(-3)), 'Cannot assign radios');
    const sheltered = j.itemWeather(a);
    const held = j.itemWeather(b);
    assert(
      sheltered.shield && !held.shield && !sheltered.wet && held.wet > 0,
      'Pocket forecast ignores protection'
    );
    j.advance(60);
    assert(!a.w && b.w > 0 && a.d > b.d, 'Coat did not keep the pocket dry');
    const before = j.itemWeather(a).shield;
    const pouch = give(j, 'sling');
    assert(j.moveItem(a, pouch) && j.moveItem(pouch, j.item(-2)), 'Pocket nesting');
    assert(j.itemWeather(a).shield === before, 'An unlined pouch blocked the pocket lining');
    const wood = give(j, 'wood');
    const owner = wood.bagId;
    assert(!j.moveItem(wood, pouch) && wood.bagId === owner, 'Nested bag bypassed pocket capacity');
    j.rescue();
    verifyCarry(j);
    const contents = j.get(j.world.start).items;
    assert(
      contents.every((o) => !o.bagId || o.bagId > 0),
      'Lost equipment retained hand or pocket links'
    );
    assert(a.bagId === pouch.n && !pouch.bagId, 'Collapse broke the nested bag');
  });

  test('Bag-to-bag transfers honour exact volume and preserve total mass and item identity', () => {
    const j = quiet();
    const wood = supply(j, { wood: 4 }),
      wire = give(j, 'wire');
    const a = give(j, 'sling'),
      b = give(j, 'sling');
    const mass = j.load().kg;
    for (const o of wood) assert(j.moveItem(o, a), 'Driftwood did not fit');
    assert(j.bagLoad(a).used === 5000 && j.bagLoad(a).capacity === 5000, 'Expected an exact 5 L fit');
    assert(j.moveItem(wire, b) && !j.moveItem(wire, a), 'Overfilled a full bag');
    equal(j.contents(b), [wire], 'Failed transfer removed wire');
    assert(j.moveItem(wood[0], b) && j.moveItem(wire, a), 'Direct transfer failed');
    assert(wire.bagId === a.n && wood[0].bagId === b.n && j.item(wire.n) === wire, 'Item identity changed');
    assert(!j.moveItem(wire, null) && wire.bagId === a.n, 'Allowed unassigned wire');
    assert(j.moveItem(wire, j.item(-1)) && wire.bagId === -1, 'Could not move wire into pocket');
    assert(j.bagLoad(a).used === 3750 && j.bagLoad(b).used === 1250, 'Incorrect free space after transfer');
    assert(j.load().kg === mass && j.load().maxKg === 20, 'Bags changed the carried weight or limit');
    const knife = give(j, 'knife');
    assert(
      j.moveItem(knife, b) && j.equip(knife) && j.item(knife.bagId).hand,
      'A wielded knife stayed in a bag'
    );
    assert(j.bagLoad(b).used === 1250 && !j.recycle(b), 'Equipped item used space or full bag stripped');
  });

  test('Nested bags charge outer space once, enforce every limit and reject cycles', () => {
    const j = quiet();
    const wood = supply(j, { wood: 4 });
    const outer = give(j, 'sling'),
      inner = give(j, 'sling');
    assert(j.moveItem(inner, outer) && j.moveItem(wood[0], outer), 'Could not nest bags');
    assert(j.moveItem(wood[1], inner) && j.moveItem(wood[2], inner), 'Could not pack nested bag');
    const used = defs.sling.v + 3 * defs.wood.v;
    assert(j.bagLoad(outer).used === used, 'Wrong occupied volume in outer bag');
    assert(j.moveItem(wood[0], inner) && j.bagLoad(outer).used === used, 'Same item counted twice');
    const parent = wood[3].bagId;
    assert(!j.moveItem(wood[3], inner) && wood[3].bagId === parent, 'Overfilled outer bag through inner bag');
    assert(!j.moveItem(outer, inner) && !j.moveItem(outer, outer), 'Circular bag link accepted');
    const loaded = restore(j);
    equal(loaded.contents(loaded.item(outer.n)), [inner], 'Nested bag links changed on save');
    assert(loaded.bagLoad(loaded.item(outer.n)).used === used, 'Volume changed after reload');
  });

  test('Rain never overloads a full pack or slows the next step', () => {
    const j = quiet();
    j.s.bag = [];
    j.s.kit = {};
    give(j, 'frame');
    const pile = supply(j, { wood: 1, ingot: 20, scrap: 3, cord: 4 });
    verifyCarry(j);
    assert(j.load().kg === 20 && j.load().ratio === 1, 'Exact weight limit blocked or rounded');
    assert(!j.fits(j.create('hook', 'Overflow')), 'Overweight hook fit at the limit');
    pile[0].w = 100;
    assert(j.load().ratio === 1 && j.load().kg === 20, 'Saturated wood changed carrying capacity');
    assert(j.step(j.world.start + 1) && j.s.t === 451, 'Wet gear slowed movement');
    assert(!j.fits(j.create('hook', 'Overflow')), 'Wet gear bypassed the weight limit');
  });

  test('Hauling belts and overflow piles preserve unique serials and enforce the weight limit', () => {
    const j = quiet(),
      belt = give(j, 'harness');
    assert(j.load().maxKg === 20 && j.equip(belt) && j.load().maxKg === 26, 'Hauling belt capacity');
    j.wear(belt, 100);
    assert(!j.worn(belt) && !belt.d && j.load().maxKg === 20, 'Broken belt still augments load');
    assert(!j.equip(belt), 'Broken belt equipped');
    give(j, 'satchel');
    const overflow = j.create('wood', 'Overflow');
    let tries = 0;
    while (j.fits(overflow) && tries++ < 40) give(j, 'wood');
    assert(!j.give(overflow) && !j.item(overflow.n), 'Overfilled inventory');
    const p = j.s.p,
      loaded = restore(j);
    assert(
      loaded.get(p).items.some((o) => o.n === overflow.n) && !loaded.take(p, overflow.n),
      'Lost or accepted overweight pickup'
    );
    const carried = loaded.tool('wood');
    loaded.drop(carried);
    assert(loaded.take(p, overflow.n) && loaded.item(overflow.n), 'Could not retrieve overflow');
    assert(!loaded.item(carried.n) && loaded.get(p).items.length === 1, 'Dropped copy duplicated');
  });

  test('Dropping and retrieving loaded bags moves whole bundles or leaves them intact', () => {
    const j = quiet();
    j.s.bag = [];
    j.s.kit = {};
    const outer = give(j, 'pack'),
      inner = give(j, 'sling'),
      wood = give(j, 'wood');
    assert(j.moveItem(wood, inner) && j.moveItem(inner, outer), 'Could not pack bundle');
    j.drop(outer);
    assert(j.s.bag.length === 0 && j.get(j.world.start).items.length === 3, 'Drop split the bundle');
    const loaded = restore(j);
    give(loaded, 'pack');
    supply(loaded, { ingot: 19, wood: 3, scrap: 1 });
    verifyCarry(loaded);
    // The empty pack or any one child would fit individually.
    assert(
      !loaded.take(j.world.start, outer.n) && !loaded.take(j.world.start),
      'Overweight bundle partially collected'
    );
    assert(
      loaded.get(j.world.start).items.length === 3 && loaded.s.bag.length === 24,
      'Failed pickup mutated items'
    );
    loaded.drop(loaded.tool('wood'));
    loaded.drop(loaded.tool('wood'));
    assert(loaded.take(j.world.start, outer.n), 'Bundle left behind despite room');
    assert(
      loaded.item(inner.n)?.bagId === outer.n && loaded.item(wood.n)?.bagId === inner.n,
      'Broken nesting'
    );
    assert(loaded.get(j.world.start).items.length === 2 && loaded.s.bag.length === 25, 'Wrong bundle size');
    equal(
      loaded.load().kg,
      (19 * defs.ingot.m + defs.scrap.m + 2 * defs.wood.m + defs.sling.m + 2 * defs.pack.m) / 1000,
      'Bundle weight'
    );
  });

  test('Loot fits the selected bag, and storage and crafting preserve the remaining contents', () => {
    const j = quiet(),
      p = j.near('store')[0];
    assert(j.step(j.world.start + 1), 'Approach store');
    const pack = give(j, 'pack'),
      sling = give(j, 'sling');
    const wire = give(j, 'wire'),
      bottle = give(j, 'water');
    assert(j.moveItem(sling, pack) && j.moveItem(wire, sling) && j.moveItem(bottle, sling), 'Could not pack');
    assert(j.stash(p, pack) && !j.item(pack.n) && !j.item(wire.n) && !j.item(bottle.n), 'Incomplete stash');
    const loaded = restore(j);
    const stored = loaded.get(p);
    const savedSling = stored.items.find((o) => o.n === sling.n);
    assert(
      savedSling?.bagId === pack.n && loaded.contents(savedSling, stored.items).length === 2,
      'Lost contents'
    );
    const hook = plans.findIndex((r) => r.i === 'hook' && r.req.wire);
    assert(loaded.craft(hook) && !loaded.ingredients({ wire: 1 }), 'Stored ingredient ignored or duplicated');
    assert(
      loaded.bagLoad(savedSling, stored.items).used === defs.water.v,
      'Used ingredient did not free space'
    );
    const target = give(loaded, 'sling');
    for (const wood of supply(loaded, { wood: 4 }))
      assert(loaded.moveItem(wood, target), 'Target did not fill');
    assert(!loaded.take(p, bottle.n, target) && !loaded.item(bottle.n), 'Take ignored destination volume');
    assert(loaded.contents(savedSling, stored.items)[0]?.n === bottle.n, 'Failed take unpacked the bottle');
    assert(
      loaded.moveItem(loaded.contents(target)[0], loaded.item(-3)) && loaded.take(p, bottle.n, target),
      'Cannot take into bag'
    );
    assert(
      loaded.item(bottle.n).bagId === target.n && loaded.use(loaded.item(bottle.n)),
      'Packed bottle unusable'
    );
    assert(loaded.bagLoad(target).used === 3750, 'Used bottle still occupies space');
    // Only one of two logs in the stored satchel can fit in the carried one.
    for (const wood of supply(loaded, { wood: 2 }))
      assert(loaded.stash(p, wood, savedSling), 'Could not deposit directly into stored satchel');
    const [log, spare] = loaded.contents(savedSling, stored.items);
    assert(loaded.take(p, log.n, target) && !loaded.take(p, spare.n, target), 'Stored satchel volume');
    assert(
      loaded.bagLoad(target).used === 5000 && loaded.contents(savedSling, stored.items).length === 1,
      'Single item transfer took extra contents'
    );
    assert(
      loaded.take(p, pack.n) &&
        loaded.item(sling.n)?.bagId === pack.n &&
        loaded.bagLoad(savedSling).used === defs.wood.v,
      'Failed to retrieve nested bags'
    );
    assert(!restore(loaded).get(p).items.length, 'Stored items resurrected');
  });

  test('All recipes consume the exact inputs and produce traced, unique outputs', () => {
    const j = quiet();
    // This fixture tests item accounting independently of station placement and power draw.
    j.station = () => true;
    j.powered = () => true;
    j.fireMinutes = () => Infinity;
    for (const [i, r] of plans.entries()) {
      j.s.bag = [];
      j.s.kit = {};
      j.s.hp = j.s.heat = j.s.water = j.s.hunger = j.s.energy = 100;
      const t = j.s.t;
      assert(!j.craft(i) && j.s.t === t, 'Missing ingredients accepted for ' + r.i);
      const pack = give(j, 'frame');
      const vessel = Meals.needs(r) ? give(j, 'pan') : null;
      const inputs = supply(j, r.req);
      assert(j.craft(i), 'Craft failed for ' + r.i);
      verifyCarry(j);
      const outputs = j.s.bag.filter((o) => o !== pack && o !== vessel);
      assert(j.item(pack.n) && (!vessel || j.item(vessel.n)), 'Equipment consumed for ' + r.i);
      assert(j.s.t === t + r.time && outputs.length === r.n, 'Wrong time or quantity for ' + r.i);
      assert(new Set(outputs.map((o) => o.n)).size === r.n, 'Duplicate serials for ' + r.i);
      for (const item of outputs) {
        assert(item.i === r.i && item.d > 0 && item.q > 0, 'Invalid output ' + r.i);
        for (const input of inputs)
          assert(!j.item(input.n) && item.from.includes('#' + input.n), 'Bad provenance for ' + r.i);
      }
    }
    assert(j.s.crafted >= plans.length && !('skills' in j.s), 'Fabrication counter');
  });

  test('A portable tool roll substitutes for the bench and wears down', () => {
    const j = quiet();
    j.s.p = j.world.home[1];
    const inputs = supply(j, { scrap: 2 }),
      idx = recipe('bar');
    assert(
      !j.station('Bench') && !j.craft(idx) && inputs.every((o) => j.item(o.n)),
      'Tool requirement ignored'
    );
    const kit = give(j, 'toolkit');
    assert(j.station('Bench') && j.craft(idx) && kit.d < 100, 'Roll durability');
    const o = j.tool('bar');
    j.wear(o, 6);
    const worn = o.d;
    assert(!j.repair(o) && o.d === worn, 'Free repair');
    const material = give(j, 'scrap');
    assert(
      j.repair(o) && o.d > worn && o.repairs === 1 && !j.item(material.n),
      'Repair failed to consume material'
    );
    assert(j.recycle(o) && !j.item(o.n) && j.ingredients({ scrap: 2 }), 'Stripping item');
  });

  test('Structures block travel, persist after reload and can be dismantled', () => {
    let j = quiet();
    const p = j.world.start + 1;
    for (const [k, plan] of Object.entries(Stock.structures)) {
      j.s.bag = [];
      j.s.kit = {};
      give(j, 'frame');
      supply(j, plan[2]);
      assert(
        !j.build(k, j.world.start) && j.ingredients(plan[2]),
        'Built on player or spent supplies on invalid site'
      );
      assert(j.build(k, p) && !j.pass(p) && j.get(p).built, 'Failed to place ' + k);
      if (k === 'chest') {
        const spare = give(j, 'oil');
        assert(j.stash(p, spare) && !j.dismantle(p), 'Dismantled full storage');
        j = restore(j);
        assert(j.get(p).built && j.take(p, spare.n), 'Player structure was not saved');
      }
      assert(j.dismantle(p) && j.pass(p) && !j.get(p), 'Could not clear ' + k);
    }
    const loaded = restore(j);
    assert(
      !loaded.get(p) && loaded.s.built === Object.keys(Stock.structures).length,
      'Dismantled object returned'
    );
  });

  test('Renewable supplies have a cooldown even across save and load', () => {
    const j = quiet(),
      p = j.near('pump')[0];
    const approach = j.path(p, true);
    for (const q of approach) j.step(q);
    assert(j.harvest(p) && collect(j, p), 'First rain barrel draw');
    assert(!j.harvest(p), 'Infinite barrel');
    const loaded = restore(j);
    assert(!loaded.harvest(p), 'Reload reset cooldown');
    loaded.advance(1440, 'sleep');
    assert(loaded.harvest(p) && loaded.get(p).items.length > 0, 'No refill after one day');
  });

  test('Locked salvage needs a tool, and a one-use key cannot open a second lock', () => {
    const j = quiet(),
      p = j.world.start + 1;
    j.change(p, { k: 'locker', pool: 'rich', lock: true });
    const time = j.s.t;
    assert(!j.search(p) && j.s.t === time && j.get(p).lock, 'Free entry');
    const key = give(j, 'key');
    assert(j.search(p) && !j.get(p).lock && !j.item(key.n), 'Key not spent');
    const opened = restore(j);
    equal(opened.get(p), j.get(p), 'Lock or loot changed on reload');
    const second = j.world.start - 1;
    opened.change(second, { k: 'locker', pool: 'works', lock: true });
    assert(!opened.search(second), 'Key reused');
    const pick = give(opened, 'pick');
    assert(opened.search(second) && pick.d < 100 && opened.item(pick.n), 'Pick wear');
  });

  test('Tides, waders, a coracle and an engine change travel', () => {
    const j = quiet(),
      p = j.world.start + 1;
    function cross(k, expected) {
      j.world.ground[p] = k;
      const t = j.s.t;
      assert(j.step(p) && j.s.t - t === expected, 'Unexpected movement cost for ' + k);
      assert(j.step(j.world.start), 'Return to dry ground');
    }
    assert(j.tide, 'Expected early high tide');
    cross('u', 3);
    j.equip(give(j, 'waders'));
    cross('m', 1);
    j.world.ground[p] = 'w';
    assert(!j.step(p) && !j.path(p), 'Deep water traversed without a boat');
    const hull = give(j, 'raft');
    cross('w', 3);
    const motor = give(j, 'motor');
    cross('w', 1);
    assert(motor.d < 100 && hull.d < 100, 'Boat components never wear');
  });

  test('A top-quality respirator can prevent exposure but cannot cure prior illness', () => {
    const j = quiet(),
      control = quiet(),
      p = j.world.start + 1;
    const mask = give(j, 'mask', 122);
    j.equip(mask);
    j.s.sick = control.s.sick = 25;
    j.world.ground[p] = 't';
    assert(j.step(p) && control.step(p), 'Could not walk through test cells');
    assert(j.s.sick >= control.s.sick, 'Filtration healed illness beyond natural recovery');
    assert(j.s.sick - control.s.sick < 1 && mask.d < 100, 'Filter failed to protect or never wore down');
  });

  test('The last usable coracle cannot be removed at sea', () => {
    const j = quiet(),
      p = j.world.start + 1;
    const store = j.near('store')[0];
    // The knife already occupies one hand. Stow both boats in a real carrier.
    give(j, 'frame');
    const hull = give(j, 'raft'),
      spare = give(j, 'raft');
    j.world.ground[p] = 'w';
    assert(j.step(p) && j.ground === 'w', 'Could not board');
    assert(j.stash(store, spare), 'A spare hull should be transferable');
    assert(!j.stash(store, hull) && j.item(hull.n), 'Stashed last coracle');
    assert(!j.recycle(hull) && j.item(hull.n), 'Recycled last coracle');
    j.drop(hull);
    assert(j.item(hull.n) && !j.get(p), 'Dropped last coracle');
    const pack = give(j, 'pack');
    assert(j.moveItem(hull, pack) && !j.stash(store, pack), 'Stashed packed hull at sea');
    j.drop(pack);
    assert(j.item(hull.n) && j.item(pack.n), 'Dropped packed hull at sea');
    assert(j.step(j.world.start) && j.recycle(hull) && !j.item(hull.n), 'Hull still protected once ashore');
  });

  test('Two falls in the same square keep a map marker until both bags are recovered', () => {
    let j = quiet();
    const p = j.world.start - 1,
      first = j.tool('cloth');
    assert(j.step(p), 'First approach');
    j.rescue();
    const second = j.tool('water');
    assert(j.step(p), 'Second approach');
    j.rescue();
    j = restore(j);
    equal(j.s.piles, [p], 'Duplicate or missing pack markers');
    assert(j.step(p) && collect(j, p) && j.item(second.n), 'Newest bag lost');
    if (!j.item(first.n)) {
      assert(j.s.piles.includes(p), 'Marker disappeared with a bag outstanding');
      assert(collect(j, p) && j.item(first.n), 'Older bag lost');
    }
    assert(!j.s.piles.includes(p) && !j.get(p), 'Recovered marker still present');
  });

  test('Weapons honour reach, solid cover and ammunition, then leave salvage', () => {
    const j = quiet();
    const p = j.world.start + 3;
    const enemy = { p, home: p, type: 'dog', hp: 5, max: 5, anger: 0, scared: 0 };
    j.s.beasts.push(enemy);
    assert(!j.attack(enemy), 'Knife at range');
    const bow = give(j, 'bow');
    j.equip(bow);
    assert(!j.attack(enemy), 'Shot through a chest');
    j.change(j.world.start + 2, null);
    assert(!j.attack(enemy), 'Shot without ammunition');
    const shot = give(j, 'bolt');
    assert(j.attack(enemy) && !j.item(shot.n) && bow.d < 100, 'Ranged attack costs');
    assert(!enemy.hp && j.s.kills === 1 && j.get(p).items.some((o) => o.i === 'leather'), 'No carcass loot');
    assert(restore(j).s.kills === 1, 'Lost combat record');
  });

  test('A catapult rejects bolts and spends one pellet per shot', () => {
    const j = quiet();
    supply(j, plans[recipe('catapult')].req);
    assert(j.craft(recipe('catapult')), 'Catapult cannot be made by hand');
    const sling = j.tool('catapult');
    j.equip(sling);
    const p = j.world.start + 3 * W;
    const enemy = { p, home: p, type: 'hare', hp: 5, max: 5, anger: 0, scared: 0 };
    const bolt = give(j, 'bolt');
    assert(!j.attack(enemy) && enemy.hp === 5 && j.item(bolt.n), 'Catapult accepted a bolt');
    give(j, 'tinlid');
    assert(j.craft(recipe('pellet')), 'Tin lid did not yield pellets');
    const pellets = () => j.s.bag.filter((o) => o.i === 'pellet').length;
    const before = pellets();
    j.s.beasts.push(enemy);
    assert(before > 0 && j.attack(enemy) && !enemy.hp, 'No ranged hit with pellets');
    assert(j.item(bolt.n) && pellets() === before - 1 && sling.d < 100, 'Wrong ammunition or wear');
  });

  test('A billhook supplies timber and pitch and wears with use', () => {
    const j = quiet();
    supply(j, plans[recipe('billhook')].req);
    assert(j.craft(recipe('billhook')), 'Billhook recipe failed at the quay bench');
    const hook = j.tool('billhook');
    const tree = j.world.start + 1;
    j.change(tree, { k: 'tree' });
    assert(j.harvest(tree) && hook.d < 100, 'Billhook did not cut timber');
    const drops = j.get(tree).items.map((o) => o.i);
    equal(drops.filter((i) => i === 'wood').length, defs.billhook.stats.chop, 'Wrong timber yield');
    assert(drops.includes('resin') && collect(j, tree) && !j.harvest(tree), 'No pitch or missing cooldown');
  });

  test('Bleeding, treatment, sleep and pack recovery persist', () => {
    const j = quiet();
    j.hit(35, 'Test', 7);
    const afterHit = j.s.hp;
    assert(afterHit > 65 && j.s.bleed > 0, 'Armour or wound');
    j.advance(25);
    assert(j.s.hp < afterHit, 'Bleeding did not cost health');
    j.use(j.tool('bandage'));
    assert(j.s.bleed === 0, 'Dressing failed');
    j.s.energy = 10;
    assert(!j.sleep(6), 'Slept without shelter');
    j.step(j.world.start - 1);
    assert(j.sleep(6) && j.s.energy > 60, 'Bunk did not restore energy');
    const lost = j.tool('cloth'),
      equipped = j.equipped('body'),
      p = j.s.p;
    j.s.hp = 0.1;
    j.s.water = 0;
    j.advance(5);
    assert(j.s.falls === 1 && j.s.p === j.s.home && j.s.hp > 0, 'Did not recover at camp');
    assert(!j.item(lost.n) && j.item(equipped.n) && j.s.piles.includes(p), 'Wrong inventory after a fall');
    const loaded = restore(j);
    assert(
      collect(loaded, p) &&
        loaded.contents(loaded.tool('sling')).some((o) => o.n === lost.n) &&
        !loaded.s.piles.includes(p),
      'Could not recover lost bag'
    );
  });

  test('Walking between outlying sites keeps discoveries and explored terrain across saves', () => {
    const j = quiet(13462, 3);
    const [a, b] = j.world.remote.filter((r) => r.s === j.site && !r.island);
    assert(a && b && !j.s.explored.includes(a.n), 'Expected two undiscovered outposts near home');
    walk(j, a.p);
    assert(j.s.explored.includes(a.n) && j.seen[a.p], 'First outpost did not register');
    const loaded = restore(j);
    equal(loaded.s, j.s, 'Journey changed on reload');
    assert(
      loaded.seen.every((seen, i) => j.seen[i] === seen),
      'Explored terrain changed on reload'
    );
    walk(loaded, b.p);
    walk(loaded, a.p);
    const finish = restore(loaded);
    const discoveries = finish.s.explored;
    assert(discoveries.includes(a.n) && discoveries.includes(b.n), 'Lost an outpost discovery');
    assert(new Set(discoveries).size === discoveries.length, 'Revisiting an outpost counted twice');
    assert(!finish.s.falls && finish.seen[b.p] && finish.s.p === a.p, 'Return trip lost progress');
  });

  test('Every vacant building can be claimed, while occupied lots and open ground cannot', () => {
    const j = quiet(83, 3);
    const lots = Object.values(j.world.lots);
    assert(lots.length === 112 + 84, 'Missing building footprints');
    assert(lots.some((lot) => lot.owner) && lots.some((lot) => !lot.owner), 'No ownership distinction');
    assert(!j.lotAt() && !j.fitBase('claim') && !Object.keys(j.s.bases).length, 'Claimed open ground');
    const t = j.s.t;
    for (const lot of lots) {
      // Check eligibility independently of the walking routes tested above.
      const p = lot.tiles.find((q) => j.pass(q, false) && !lot.gates.includes(q) && j.lotAt(q) === lot);
      assert(p != null, 'No accessible interior for ' + lot.key);
      j.s.p = p;
      assert(Boolean(j.projectBlock(lot, 'claim')) === !!lot.owner, 'Wrong eligibility for ' + lot.key);
      assert(j.canAlter(p) === !lot.owner, 'Wrong permission to build at ' + lot.key);
      if (lot.owner) {
        assert(!j.fitBase('claim') && !j.baseAt(), 'Claimed occupied property ' + lot.key);
        const side = neighbours(p).find((q) => j.lotAt(q) === lot);
        assert(side != null && !j.canBuild(side), 'Can build inside an occupied property');
      }
    }
    equal(j.s.t, t, 'Inspection or failed ownership check took time');
  });

  test('A leaking cottage becomes a secure, warm and dry base, including its stored supplies', () => {
    const j = quiet(3, 3);
    const cottage = j.world.lots[9];
    const interior = (p) => j.lotAt(p) === cottage && !cottage.gates.includes(p) && j.pass(p);
    const leak = cottage.tiles.find(
      (p) => interior(p) && j.world.roofs[p] == null && neighbours(p).filter(interior).length >= 3
    );
    assert(leak != null, 'No accessible gap in the roof');
    walk(j, leak);
    const [box, bed] = neighbours(leak).filter(interior);
    const storm = { ...j.climate(), weather: 'storm', temp: -4, sun: false };
    const weather = () => j.conditions('work', storm);
    assert(!j.baseAt() && weather().rain > 0 && !weather().sheltered, 'Cottage already weatherproof');
    const dog = { p: box, home: box, type: 'dog', hp: 10, anger: 1 };
    j.s.beasts.push(dog);
    assert(!j.fitBase('claim'), 'Claimed a building with a hostile animal inside');
    j.s.beasts = [];
    function improve(op) {
      const plan = j.basePlans()[op];
      supply(j, plan.req);
      const before = j.s.t;
      assert(j.fitBase(op) && j.s.t - before === plan.time, 'Failed project or time cost ' + op);
    }
    improve('claim');
    assert(j.baseAt()?.p === leak && !j.fitBase('claim'), 'Claim missing or repeated');
    assert(!j.fitBase('roof') && !j.baseAt().roof, 'Free roof upgrade');
    improve('shutters');
    assert(
      cottage.tiles.every((p) => j.protectedAt(p)),
      'Incomplete perimeter'
    );
    assert(!j.protectedAt(j.world.start), 'Shutters affected another location');
    const outside = (p) => !j.lotAt(p) && j.pass(p);
    const gate = cottage.gates.find((p) => j.pass(p) && neighbours(p).some(outside));
    walk(j, gate);
    dog.p = neighbours(gate).find(outside);
    j.s.beasts.push(dog);
    const hp = j.s.hp;
    j.animals();
    assert(!j.threat && j.s.hp === hp && !j.attack(dog), 'Shutters allow attacks through the door');
    j.s.beasts = [];
    walk(j, leak);
    assert(j.projectBlock(cottage, 'insulation') && j.projectBlock(cottage, 'stove'), 'Skipped roof repair');
    supply(j, Stock.structures.chest[2]);
    assert(j.build('chest', box), 'Could not place indoor storage');
    improve('roof');
    const sealed = weather();
    assert(!sealed.soak && sealed.sheltered && !j.get(box).wet, 'Rain got through a repaired roof');
    assert(
      cottage.tiles.every((p) => j.world.roofs[p] === cottage.key),
      'Partial roof'
    );
    improve('insulation');
    assert(weather().warm > sealed.warm && weather().heatRate > sealed.heatRate, 'Insulation had no effect');
    improve('stove');
    assert(!weather().hot, 'Unfuelled stove heats the room');
    supply(j, Stock.structures.bed[2]);
    assert(j.build('bed', bed) && j.restMode() === 'sleep', 'Indoor bunk unavailable');
    const wet = give(j, 'cloth');
    wet.w = 95;
    assert(j.stash(box, wet), 'Could not store damp clothing');
    j.s.heat = 20;
    const timber = give(j, 'wood');
    const dryBurn = j.logMinutes(timber);
    timber.w = 80;
    const dampBurn = j.logMinutes(timber);
    assert(dampBurn < dryBurn && dryBurn === 720, 'Damp or insulated fuel duration');
    assert(j.fitBase('stoke') && !j.item(timber.n), 'Failed to light stove or retained fuel');
    assert(weather().hot && j.stoveMinutes() === dampBurn, 'Incorrect fuel reserve');
    const loaded = restore(j);
    assert(loaded.protectedAt() && loaded.inside && loaded.heated(bed), 'Lost completed works');
    const storage = loaded.get(box);
    assert(!storage.wet && storage.dryUntil === loaded.baseAt().heatUntil, 'Store not heated');
    const away = restore(loaded);
    walk(away, away.world.start);
    assert(!away.heated(away.s.p) && away.heated(box), 'Stove heat followed the player');
    loaded.advance(60);
    loaded.freshen(storage);
    assert(loaded.s.heat > 40 && storage.items[0].w < 40, 'Stove did not warm player and dry storage');
    checkRest(loaded, 1);
    loaded.advance(loaded.stoveMinutes());
    assert(!loaded.conditions().hot && loaded.baseAt().insulation, 'Stove burned forever or walls degraded');
    loaded.freshen(storage);
    assert(!storage.dryUntil, 'Store stayed heated after stove went out');
    loaded.advance(30);
    loaded.freshen(storage);
    away.advance(loaded.s.t - away.s.t);
    const distant = away.get(box);
    away.freshen(distant);
    assert(
      !away.heated(box) && Math.abs(distant.items[0].w - storage.items[0].w) < 1e-8,
      'Distant locker ignored the change of temperature at stove expiry'
    );
    verifyCarry(loaded);
  });

  test('A player can claim more than one site and remove dangerous flooring permanently', () => {
    const j = quiet();
    const lot = Object.values(j.world.lots).find((v) => !v.owner && v.hazards);
    assert(lot, 'Missing derelict sites');
    j.s.p = lot.tiles.find((q) => j.pass(q, false));
    assert(j.fitBase('claim'), 'Unable to claim derelict site');
    supply(j, j.basePlans().clear.req);
    assert(j.fitBase('clear') && !lot.hazards, 'Hazard cleanup failed');
    const other = j.world.lots[9];
    j.s.p = other.tiles.find((p) => j.pass(p, false));
    assert(j.fitBase('claim'), 'Second base unavailable');
    const loaded = restore(j);
    equal(Object.keys(loaded.s.bases).length, 2, 'Lost a base after reload');
    assert(
      lot.tiles.every((p) => !'jt'.includes(loaded.world.ground[p])),
      'Hazards reappeared'
    );
    assert(!loaded.baseAt().clear, 'Project applied to the wrong building');
  });

  test('Base improvements persist and change workshop, storage and production rules', () => {
    for (const [k, upgrade] of Object.entries(Stock.improvements)) {
      let g = quiet();
      const p = g.world.start + 1;
      supply(g, Stock.structures[k][2]);
      assert(g.build(k, p), 'Cannot build ' + k);
      supply(g, upgrade[1]);
      assert(g.improve(p), 'Cannot improve ' + k);
      g = restore(g);
      assert(g.get(p).up && !g.improve(p), 'Lost or duplicate upgrade ' + k);
      if (k === 'bench') {
        supply(g, { scrap: 1 });
        const r = plans[recipe('nails')],
          sim = g.project(r, g.ingredients(r.req));
        assert(sim.time < r.time && sim.q > 110, 'Mill has no effect');
      }
      if (k === 'chest') {
        const fish = give(g, 'fish');
        g.stash(p, fish);
        g.advance(720, 'sleep');
        g.freshen(g.get(p));
        assert(fish.d > 75, 'Insulated chest did not preserve fish');
      }
      if (k === 'fire') {
        give(g, 'fish');
        assert(g.craft(recipe('smoked')), 'Cannot smoke');
        equal(g.s.bag.filter((o) => o.i === 'smoked').length, 2, 'Double batch');
      }
      if (k === 'pump') {
        assert(g.harvest(p) && g.get(p).items.length === 5, 'Cistern output');
      }
    }
  });

  test('Sleep follows the bunk roof, bedding and fuel instead of bypassing the weather', () => {
    const j = quiet(3);
    const bed = j.world.start - 2;
    j.change(j.world.start + 1 - W, null);
    j.s.p = bed + 1;
    const storm = { ...j.climate(), weather: 'storm', temp: -6, sun: false };
    j.climate = () => storm;
    assert(j.equip(give(j, 'jumper')), 'Could not put on the knit before sleeping');
    const outside = j.conditions('sleep');
    assert(outside.heatRate < 0 && outside.soak > 0, 'Outdoor bunk blocked storm');
    j.world.roofs[bed] = 0;
    const covered = j.conditions('sleep');
    assert(!covered.soak && covered.heatRate > outside.heatRate, 'Bunk ignores its own roof');
    delete j.world.roofs[bed];
    j.s.heat = 80;
    checkRest(j, 1);
    assert(j.s.heat < 80 && j.equipped('body').w > 0, 'Weather stopped at bedtime');
  });

  test('Storm exposure exceeds rain, shelter blocks it and a nearby fire dries clothes', () => {
    const j = quiet();
    const storm = { ...j.climate(), weather: 'storm', temp: 0, sun: false };
    const knit = give(j, 'jumper');
    assert(j.equip(knit), 'Could not swap the oilskin for a knit');
    knit.w = 40;
    const warm = j.conditions('work', storm);
    j.change(j.world.start + 1 - W, null);
    const cold = j.conditions('work', storm);
    const rain = j.conditions('work', { ...storm, weather: 'rain' });
    assert(warm.hot && warm.heatRate > 0 && !cold.hot && cold.heatRate < 0, 'Fire has no thermal effect');
    assert(j.itemWeather(knit, warm).wet < j.itemWeather(knit, cold).wet, 'Fire did not help the knit dry');
    assert(
      cold.soak > rain.soak && rain.soak > 0 && cold.heatRate < rain.heatRate,
      'Rain and storm exposure'
    );
    j.world.roofs[j.world.start] = 0;
    const roof = j.conditions('work', storm);
    assert(roof.sheltered && !roof.soak && roof.heatRate > cold.heatRate, 'Roof leaks');
    j.world.ground[j.world.start] = 'm';
    j.world.coastal.top[j.world.start] = -200;
    assert(j.conditions('work', storm).soak > 0, 'A roof prevented contact with shallow water');
    const roll = give(j, 'tent');
    assert(!j.pitchTent(roll) && j.item(roll.n) === roll, 'Tent pitched in shallow water');
  });

  test('A dry bag protects its contents, and item forecasts respect wear, seals and storage', () => {
    const j = quiet();
    j.change(j.world.start + 1 - W, null);
    const storm = { ...j.climate(), weather: 'storm', sun: true };
    j.climate = () => storm;
    const held = j.equipped('hand');
    const spare = give(j, 'knife');
    const sealed = give(j, 'knife');
    sealed.seal = j.s.t + 120;
    const unlined = give(j, 'knife');
    const ordinary = give(j, 'knife');
    const bag = give(j, 'drybag');
    assert(j.moveItem(unlined, j.item(-3)), 'Cannot put second exposed knife in hand');
    assert(j.moveItem(spare, bag) && j.moveItem(ordinary, j.tool('sling')), 'Could not stow knives');
    const protection = j.conditions();
    const before = JSON.stringify(j.s);
    const packed = j.itemWeather(spare);
    const worn = j.itemWeather(held);
    const treated = j.itemWeather(sealed);
    const stored = j.itemWeather(unlined, protection, { k: 'chest', wet: 90, items: [unlined] });
    assert(JSON.stringify(j.s) === before, 'Inspecting an object changed its state');
    assert(
      worn.worn && !worn.shield && !packed.worn && packed.shield === true,
      'Missing protection or liner applied to held equipment'
    );
    assert(stored.wet > 0 && worn.wet > 0 && !packed.wet && !packed.loss, 'Unexpected material exposure');
    assert(
      j.itemWeather(unlined).wet === worn.wet && j.itemWeather(ordinary).wet === worn.wet,
      'Liner leaked into other inventory'
    );
    assert(
      treated.sealed && treated.shield === true && !treated.wet && !treated.loss,
      'Seal ignored in preview'
    );
    const load = j.load();
    j.advance(60);
    assert(held.w > 0 && !spare.w && !sealed.w && sealed.d === 100, 'Wrong item aged during storm');
    equal(j.load(), load, 'Rain altered carried mass');
    assert(unlined.w === held.w && ordinary.w === unlined.w, 'A dry bag protected an unrelated knife');
    bag.d = 15;
    assert(j.itemWeather(spare).shield, 'Protection changed at low condition');
    bag.d = 0;
    assert(
      !j.itemWeather(spare).shield && j.itemWeather(spare).wet > 0,
      'Broken bag still protected its contents'
    );
    bag.w = 60;
    assert(j.repair(bag) && j.itemWeather(spare).shield && !bag.w, 'Repair failed to restore bag protection');
    assert(
      j.moveItem(unlined, bag) &&
        j.moveItem(spare, j.item(-3)) &&
        j.itemWeather(spare).shield === j.itemWeather(held).shield,
      'Liner persisted after unpacking'
    );
  });

  test('A waterproof outer bag protects a nested pouch even in damp storage', () => {
    const j = quiet();
    const outer = give(j, 'drybag'),
      pouch = give(j, 'sling'),
      inner = give(j, 'cloth');
    assert(j.moveItem(inner, pouch) && j.moveItem(pouch, outer), 'Could not pack the nested pouch');
    assert(j.bagShield(pouch) && j.bagCover(inner), 'Water reached a nested pouch');
    const box = { k: 'chest', wet: 90, items: [] };
    assert(j.moveItem(outer, null, j.s.bag, box.items), 'Could not store a loaded dry bag');
    assert(
      j.itemWeather(inner, null, box).shield && j.storedWet(inner, box) === 0,
      'Stored pouch lost outer protection'
    );
    assert(j.moveItem(pouch, null, box.items, box.items), 'Could not unpack the inner bag');
    assert(
      !j.itemWeather(inner, null, box).shield && j.storedWet(inner, box) > 0,
      'Contents kept stale protection'
    );
    box.wet = 7;
    assert(j.storedWet(inner, box) === 0, 'Ordinary dry storage wets gear');
  });

  test('A temporary seal protects only the treated surface', () => {
    const j = quiet(),
      sling = j.tool('sling'),
      cloth = j.tool('cloth');
    const storm = { ...j.climate(), weather: 'storm' };
    j.climate = () => storm;
    j.change(j.world.start + 1 - W, null);
    const resin = give(j, 'resin');
    assert(!j.treat(j.equipped('body')) && j.item(resin.n), 'A surface seal was offered for leaking seams');
    j.equipped('body').d = 97;
    assert(!j.treat(j.equipped('body')) && j.item(resin.n), 'Waterproof coat used up sealant');
    assert(j.moveItem(cloth, sling) && j.treat(sling), 'Could not seal a canvas satchel');
    assert(!sling.w && cloth.w > 0 && !j.bagShield(sling), 'Surface seal affected the contents');
  });

  test('Legacy moisture clears only on intact waterproof gear and preserves the wear ledger', () => {
    const j = quiet(),
      coat = j.equipped('body');
    const drybag = j.create('drybag', 'Cache'),
      broken = j.create('poncho', 'Cache', 85, 0, 40);
    const knit = j.create('jumper', 'Cache', 85, 88, 55);
    coat.d = 97;
    coat.w = 70;
    coat.waterWear = 2;
    drybag.w = 80;
    const p = j.s.p - 1;
    j.change(p, { k: 'chest', items: [drybag, broken, knit], wet: 7 });
    const saved = restore(j);
    const loaded = saved.item(coat.n);
    assert(
      !loaded.w && loaded.d === coat.d && loaded.waterWear === 2,
      'Loading lost an oilskin’s wear history'
    );
    const items = saved.get(p).items;
    assert(!items[0].w && items[0].n === drybag.n, 'A stored waterproof bag retained moisture');
    equal(items.slice(1), [broken, knit], 'Loading changed wet or broken clothing');
  });

  test('Dry bags keep protecting only their contents in a wet stash after reload', () => {
    const g = quiet();
    const bag = give(g, 'drybag'),
      exposed = give(g, 'radio'),
      covered = give(g, 'radio');
    assert(g.moveItem(covered, bag), 'Could not pack radio');
    g.drop(bag);
    g.drop(exposed);
    const j = restore(g);
    const pile = j.get(j.world.start);
    pile.wet = 95;
    j.advance(60);
    j.freshen(pile);
    const radio = (n) => pile.items.find((o) => o.n === n);
    assert(
      !radio(covered.n).w && radio(exposed.n).w > 0 && radio(covered.n).d > radio(exposed.n).d,
      'Stored liner ignored'
    );
    assert(
      j.take(j.world.start, covered.n, j.item(-2)) && j.item(covered.n).bagId === -2,
      'Taking out a radio preserved a stale parent'
    );
    assert(pile.items.length === 2 && !j.item(bag.n), 'Taking out the radio also took its bag');
  });

  function active(j, o, container = null) {
    const effects = j.itemEffects(o, j.conditions(), container);
    const ids = new Set(effects.map((e) => e.id));
    assert(ids.size === effects.length, 'Duplicate property on ' + o.i);
    assert(
      effects.every((e) => e.id && e.label && e.detail),
      'Incomplete property on ' + o.i
    );
    assert(!(ids.has('drying') && ids.has('wetting')), 'Contradictory moisture trends');
    return ids;
  }

  test('Properties combine material damage and moisture direction without changing the world', () => {
    const j = quiet();
    j.change(j.world.start + 1 - W, null);
    const storm = { ...j.climate(), weather: 'storm' };
    j.climate = () => storm;
    const blade = give(j, 'knife'),
      spare = give(j, 'knife'),
      wire = give(j, 'wire'),
      scrap = give(j, 'scrap'),
      bag = give(j, 'drybag');
    assert(j.moveItem(spare, bag), 'Dry bag fixture failed');
    blade.w = spare.w = 35;
    wire.w = scrap.w = 80;
    const before = JSON.stringify(j.s);
    const outside = active(j, blade),
      packed = active(j, spare),
      copper = active(j, wire);
    assert(outside.has('wetting') && outside.has('rusting'), 'Wet steel missing a property');
    assert(packed.has('drying') && packed.has('rusting'), 'Packed blade still gaining water');
    assert(copper.has('corroding') && !copper.has('rusting'), 'Copper treated as iron');
    assert(active(j, scrap).has('rusting'), 'Iron ignored moisture');
    assert(JSON.stringify(j.s) === before, 'Viewing properties changed the world');
    j.advance(30);
    assert(
      blade.w > 35 && spare.w < 35 && spare.d < 100 && wire.d < 100,
      'Displayed trends disagreed with play'
    );
    give(j, 'oil');
    assert(j.treat(blade), 'Could not protect knife');
    const treated = active(j, blade);
    assert(treated.has('sealed') && !treated.has('wetting') && !treated.has('rusting'), 'Seal ignored');
    assert(active(j, spare).has('rusting'), 'Sealing one knife affected another');
  });

  test('Stored properties use the container climate and stop reporting spoilage once food spoils', () => {
    const j = quiet();
    const knife = j.create('knife', 'Cache', 100, 100, 40),
      fish = j.create('fish', 'Cache', 100, 100);
    const cache = { k: 'chest', wet: 95, items: [knife, fish] };
    const before = JSON.stringify(cache);
    const metal = active(j, knife, cache);
    assert(metal.has('wetting') && metal.has('rusting'), 'Stored blade used the nearby fire');
    assert(active(j, fish, cache).has('spoiling'), 'Raw fish lost its spoilage property');
    assert(JSON.stringify(cache) === before, 'Property lookup aged stored supplies');
    j.advance(12 * 60 + 1, 'sleep');
    j.freshen(cache);
    assert(knife.w > 40 && knife.d < 100, 'Stored blade did not age');
    const rotten = active(j, fish, cache);
    assert(!fish.d && rotten.has('spoiled') && !rotten.has('spoiling'), 'Rotten fish still spoiling');
  });

  test('A burning torch grants light and spends the same fuel across clock steps and reloads', () => {
    const j = quiet();
    const night = { ...j.climate(), sun: false };
    j.climate = () => night;
    const i = recipe('torch');
    assert(i >= 0, 'Missing torch recipe');
    supply(j, plans[i].req);
    assert(j.craft(i), 'Could not make torch at camp');
    const torch = j.tool('torch');
    const dark = j.visibility;
    assert(!active(j, torch).has('burning') && !j.burningTorch(), 'Torch lit itself at camp');
    assert(j.ignite(torch) && j.equipped('hand') === torch && torch.lit, 'Lighting failed');
    assert(j.visibility > dark && active(j, torch).has('burning'), 'Flame did not provide light');
    const fuel = torch.fuel;
    assert(fuel === Stock.burnMinutes(torch), 'Wrong starting fuel');
    j.advance(17);
    assert(torch.fuel === fuel - 17, 'Elapsed time did not consume fuel');
    const loaded = restore(j);
    loaded.climate = () => night;
    const copy = loaded.item(torch.n);
    assert(copy.lit && loaded.burningTorch() === copy && copy.fuel === torch.fuel, 'Lost flame on reload');
    for (let i = 0; i < 31; i++) loaded.advance(1);
    j.advance(31);
    assert(copy.fuel === torch.fuel && copy.fuel === fuel - 48, 'Different costs for live and action time');
    loaded.advance(copy.fuel);
    assert(!loaded.burningTorch() && loaded.visibility === dark, 'Spent torch still emits light');
    assert(loaded.item(copy.n) === copy && active(loaded, copy).has('spent'), 'Missing spent handle');
    assert(!copy.fuel && !copy.lit && !loaded.ignite(copy), 'Spent torch relit');
  });

  test('Long actions and live ticks meet a storm at the same minute', () => {
    const j = quiet();
    j.s.t = 2 * Almanac.weatherPeriod - 10;
    for (const o of j.s.bag) o.t = j.s.t;
    const torch = give(j, 'torch');
    const sky = j.climate();
    const atBoundary = (game) => () => ({
      ...sky,
      weather: game.s.t < 2 * Almanac.weatherPeriod ? 'clear' : 'storm',
    });
    j.climate = atBoundary(j);
    assert(j.ignite(torch), 'Could not light before the storm');
    const short = restore(j);
    short.climate = atBoundary(short);
    j.advance(20);
    for (let i = 0; i < 20; i++) short.advance(1);
    const other = short.item(torch.n);
    assert(
      !torch.lit && !other.lit && torch.fuel === 110 && torch.fuel === other.fuel,
      'Storm missed a time boundary'
    );
  });

  test('Wet damage recorded on a copy survives drying, repair and a reload', () => {
    const j = quiet();
    const blade = give(j, 'knife', 100, 70);
    const twin = give(j, 'knife');
    blade.w = 80;
    j.advance(30);
    const loss = blade.waterWear;
    assert(loss > 0 && Math.abs(70 - blade.d - loss) < 1e-8 && !twin.waterWear, 'Wrong wet wear ledger');
    give(j, 'oil');
    give(j, 'scrap');
    assert(j.treat(blade) && j.repair(blade), 'Could not seal and repair blade');
    assert(blade.d > 70 && !blade.w && blade.waterWear === loss, 'Repair lost exposure history');
    assert(restore(j).item(blade.n).waterWear === loss, 'Save lost exposure history');
  });

  test('A new burnable item can set its own ignition threshold, fuel and light in data', () => {
    const j = quiet();
    const night = { ...j.climate(), sun: false };
    j.climate = () => night;
    const dark = j.visibility;
    const id = 'fixtureLight';
    defs[id] = { ...defs.torch, i: id, name: 'Test light', burn: { minutes: 11, maxWet: 9, light: 2 } };
    try {
      const light = give(j, id);
      light.w = 9;
      assert(active(j, light).has('tooWet') && !j.ignite(light), 'Custom wetness threshold ignored');
      light.w = 8;
      assert(j.ignite(light) && j.visibility === dark + 2 && light.fuel === 11, 'Custom light failed');
      j.advance(10);
      assert(active(j, light).has('burning') && light.fuel === 1, 'Custom fuel rate ignored');
      j.advance(1);
      assert(active(j, light).has('spent') && j.visibility === dark, 'Custom flame did not expire');
    } finally {
      delete defs[id];
    }
  });

  test('Lighting and stowing respect dampness, ignition sources, equipment and rest', () => {
    const j = quiet(),
      knife = j.equipped('hand'),
      torch = give(j, 'torch');
    torch.w = 100;
    assert(!j.ignite(torch) && j.equipped('hand') === knife, 'Saturated torch displaced knife');
    torch.w = 0;
    const [p, fire] = j.near('fire');
    j.change(p, null);
    assert(!j.ignite(torch) && !torch.lit, 'Ignition without a flame');
    j.change(p, fire);
    assert(j.ignite(torch) && j.extinguish(torch) && !torch.lit, 'Manual extinguishing failed');
    const saved = torch.fuel;
    j.advance(10);
    assert(torch.fuel === saved, 'Unlit torch consumed fuel');
    assert(j.ignite(torch) && j.equip(knife) && !torch.lit, 'Weapon swap left a flame');
    assert(j.ignite(torch) && j.moveItem(torch, j.tool('sling')) && !torch.lit, 'Flame packed in bag');
    assert(j.moveItem(torch, j.item(-3)) && j.ignite(torch), 'Could not relight after unpacking');
    const before = JSON.stringify(j.s);
    assert(j.previewRest(1) && JSON.stringify(j.s) === before, 'Rest preview extinguished live torch');
    assert(j.sleep(1) && !torch.lit, 'Rest kept torch lit');
    assert(j.ignite(torch) && j.drop(torch) && !torch.lit, 'Dropped torch kept burning');
  });

  test('Storms and wading put out a flame, while a roof blocks the storm', () => {
    const j = quiet(),
      torch = give(j, 'torch');
    assert(j.ignite(torch), 'Could not start torch');
    const storm = { ...j.climate(), weather: 'storm' };
    const roof = j.world.roofs[j.world.start];
    j.world.roofs[j.world.start] = 0;
    j.climate = () => storm;
    j.advance(1);
    assert(torch.lit, 'Storm got through the roof');
    j.world.roofs[j.world.start] = roof;
    j.advance(1);
    assert(!torch.lit && !active(j, torch).has('burning'), 'Exposed torch survived storm');
    storm.weather = 'clear';
    const other = give(j, 'torch');
    assert(!j.ignite(other), 'Replacement displaced an occupied hand');
    assert(j.moveItem(torch, j.tool('sling')), 'Could not stow the extinguished torch');
    assert(j.ignite(other), 'Could not light replacement');
    j.world.ground[j.world.start] = 'm';
    j.advance(1);
    assert(!other.lit && !j.burningTorch(), 'Wading left the torch lit');
  });

  function checkRest(j, hours) {
    const saved = JSON.stringify(j.snapshot());
    const preview = j.previewRest(hours);
    assert(preview && !preview.falls, 'Expected safe rest');
    assert(JSON.stringify(j.snapshot()) === saved, 'Preview changed the save');
    assert(j.sleep(hours), 'Projected rest was unavailable');
    for (const k of ['hp', 'energy', 'water', 'hunger', 'heat'])
      equal(j.s[k], preview[k], 'Rest forecast mismatch for ' + k);
  }

  test('Bunk, trail tent and short rest previews match play without advancing crops or wearing equipment', () => {
    const j = quiet();
    const p = j.world.start + W;
    supply(j, Stock.structures.garden[2]);
    assert(j.build('garden', p), 'Garden for preview');
    give(j, 'seeds');
    assert(j.farm(p, 'plant', 'kale'), 'Crop for preview');
    const initial = j.get(p).growth;
    Object.assign(j.s, { hp: 30, energy: 15, heat: 20 });
    assert(j.restMode() === 'sit' && j.previewRest(4) === null, 'No bed or tent for long rest');
    checkRest(j, 1);
    assert(j.s.hp === 30 && j.get(p).growth > initial, 'Short rest regenerated health or stopped growth');
    const tent = give(j, 'tent');
    assert(j.restMode() === 'sit' && !j.previewRest(4), 'Packed tent granted shelter');
    assert(j.pitchTent(tent) && j.restMode() === 'bivvy', 'Pitched tent ignored');
    checkRest(j, 4);
    assert(j.s.hp > 30 && !j.item(tent.n) && j.campAt().roll === tent, 'Tent lost or duplicated');
    assert(j.packTent() && tent.uses === 1 && j.item(tent.n) === tent, 'Tent packing or wear');
    assert(j.step(j.world.start - 1) && j.restMode() === 'sleep', 'Bunk should take precedence');
    checkRest(j, 8);
    assert(tent.uses === 1, 'Bunk consumed the tent');
  });

  test('Camp cover, tree and indoor bonuses, saved tent identity and rejected packing', () => {
    const j = quiet(3);
    const p = j.s.p;
    const storm = { ...j.climate(), temp: 2, weather: 'storm', sun: false };
    j.climate = () => storm;
    j.change(p + 1 - W, null);
    const roll = give(j, 'tent');
    const parent = roll.bagId;
    const kg = j.grams(j.s.bag);
    assert(j.pitchTent(roll) && j.pass(p) && !j.item(roll.n));
    assert(j.grams(j.s.bag) < kg && !j.pitchTent(roll), 'A tent was counted twice');
    const open = j.conditions();
    assert(open.camp && !open.water && !open.soak, 'Rain penetrating pitched tent');
    j.change(p + 1, { k: 'tree' });
    const pine = j.conditions();
    assert(pine.camp.pine && pine.warm > open.warm, 'Pine windbreak missing');
    j.change(p + 1, { k: 'tree', last: j.s.t });
    assert(!j.conditions().camp.pine, 'Cut pine still blocks wind');
    j.world.roofs[p] = 0;
    assert(j.conditions().warm > pine.warm, 'Roof insulation missing');
    delete j.world.roofs[p];
    j.advance(60);
    assert(roll.w > 0 && j.s.damp < 4, 'Canvas did not take the rain');
    const loaded = new Journey(3, JSON.parse(JSON.stringify(j.snapshot())));
    loaded.s.beasts = [];
    assert(loaded.camps.has(p) && loaded.campAt().roll.n === roll.n);
    const time = loaded.s.t;
    assert(!loaded.packTent(p, 999999) && loaded.s.t === time && loaded.campAt());
    assert(loaded.packTent(p, parent) && loaded.item(roll.n).bagId === parent);
    assert(!loaded.get(p) && !loaded.camps.size && loaded.grams(loaded.s.bag) === kg);
    assert(!loaded.packTent(p), 'Retrieved a second copy');
  });

  test('Cold exposure drains energy, shelter stops shivering and a torn fly ends sleep', () => {
    const g = quiet(3);
    const sky = { ...g.climate(), weather: 'storm', temp: 0, sun: false };
    g.climate = () => sky;
    g.change(g.s.p + 1 - W, null);
    Object.assign(g.s, { heat: 32, damp: 76, hp: 60, energy: 80 });
    assert(g.conditions().shivering && g.conditions().heatRate < 0);
    g.advance(10);
    assert(g.s.energy < 79.5, 'Shivering used no extra energy');
    const roll = give(g, 'tent');
    assert(g.pitchTent(roll) && !g.conditions().shivering);
    roll.w = 95;
    roll.d = 0.0001;
    const preview = g.previewRest(4);
    assert(preview.torn && roll.d === 0.0001, 'Missing tear warning or destructive preview');
    checkRest(g, 4);
    assert(!roll.d && !g.conditions().sheltered && g.restMode() === 'sit');
    assert(g.packTent() && g.item(roll.n) === roll);
  });

  test('Rest previews include hunger, thirst, bleeding, threats and collapse risk', () => {
    const j = quiet();
    j.step(j.world.start - 1);
    j.s.hp = 60;
    assert(j.previewRest(4).hp > 60, 'Healthy sleeper failed to recover');
    for (const [stat, value] of [
      ['hunger', 0],
      ['water', 0],
      ['bleed', 7],
    ]) {
      Object.assign(j.s, { hp: 60, hunger: 90, water: 90, bleed: 0, [stat]: value });
      assert(j.recovery().length === 1, 'Missing recovery blocker for ' + stat);
      checkRest(j, 4);
      assert(j.s.hp < 60, stat + ' failed to reduce health');
    }
    j.s.beasts.push({ type: 'dog', hp: 10, p: j.world.start, anger: 1 });
    assert(j.previewRest(1) === null, 'Offered rest while under attack');
    j.s.beasts = [];
    j.s.hp = 1;
    j.s.water = 0;
    const saved = JSON.stringify(j.snapshot());
    assert(
      j.previewRest(4).falls && JSON.stringify(j.snapshot()) === saved,
      'Preview triggered or missed collapse'
    );
    assert(j.sleep(4) && j.s.falls === 1, 'Predicted collapse did not occur');
  });

  test('Sealant protects gear for three days and then expires', () => {
    const g = quiet(),
      knife = g.equipped('hand');
    const oil = give(g, 'oil');
    assert(g.treat(knife) && !g.item(oil.n), 'Oil was not used');
    const condition = knife.d;
    Stock.age(knife, knife.seal, 95);
    assert(knife.w === 0 && knife.d === condition, 'Protected blade rusted');
    Stock.age(knife, knife.seal + 720, 95);
    assert(knife.w > 50 && knife.d < condition, 'Seal never expired');
  });

  test('An axe can strip a fixture once and the change survives a reload', () => {
    const g = quiet(),
      p = g.world.start + 1;
    g.change(p, { k: 'sofa', decor: true });
    assert(!g.salvage(p), 'Salvaged without a tool');
    const axe = give(g, 'axe');
    assert(g.salvage(p) && axe.d < 100 && g.tool('leather') && g.tool('spring'), 'Parts or wear missing');
    assert(!restore(g).get(p), 'Dismantled furniture returned');
  });

  test('An offshore outpost can be discovered after obtaining a coracle', () => {
    const j = quiet();
    const island = j.world.remote.find((a) => a.island);
    // Automatic routes cannot enter flooded mud. Depart when the bank is
    // exposed, choosing an island without a tidal foot crossing.
    j.advance(CoastLife.nextLow(j) - j.s.t);
    assert(island && !j.path(island.p), 'Expected an offshore destination');
    const boat = give(j, 'raft');
    const route = walk(j, island.p);
    assert(route.some((p) => j.world.ground[p] === 'w') && boat.d < 100, 'No open water or hull wear');
    assert(j.site === island.s && j.s.explored.includes(island.n), 'Island discovery missing');
  });

  test('Unopened pantry stock ages from the first flood, while tins last', () => {
    const g = quiet(),
      p = g.world.start + 1;
    g.change(p, { k: 'cupboard', pool: 'house', bonus: 'bread tins' });
    g.s.t += 1440 * 6;
    assert(g.search(p), 'Failed search');
    assert(
      g.get(p).items[0].d === 0 && g.get(p).items[1].d > 0,
      'Old bread and tinned fish should age differently'
    );
  });

  test('World rules slow needs, prevent pursuit and retain a fallen pack', () => {
    const g = quiet(),
      standard = quiet();
    g.s.rules = { peace: true, slow: true, keep: true };
    g.s.beasts.push({
      type: 'dog',
      p: g.world.start + 1,
      home: g.world.start + 1,
      hp: 20,
      anger: 0,
      scared: 0,
    });
    standard.advance(30);
    g.advance(30);
    assert(g.s.water > standard.s.water && g.s.hunger > standard.s.hunger, 'Slow needs');
    assert(!g.threat && g.s.hp === 100, 'Peaceful animal attacked');
    const cloth = g.tool('cloth');
    g.rescue();
    assert(g.item(cloth.n) && g.s.piles.length === 0, 'Keep pack after a fall');
  });

  test('All locker supplies are real items and every radio component is obtainable', () => {
    // The previous generator assigned all three devices as fixed extras.
    // The current districts also put them in rolls tied to the premises.
    const devices = ['phone', 'laptop', 'radio'];
    for (const version of [2, 3]) {
      const coast = new Journey(3, null, undefined, version);
      coast.s.beasts = [];
      const drops = new Set();
      for (const [loc, f] of Object.entries(coast.world.objects)) {
        if (!f.bonus) continue;
        for (const i of f.bonus.split(' ')) assert(defs[i], 'Unknown bonus item ' + i);
        if (f.k !== 'locker' || devices.every((i) => drops.has(i))) continue;
        const p = Number(loc);
        coast.s.p = neighbours(p).find((q) => coast.pass(q));
        assert(coast.s.p != null, 'Inaccessible outpost locker ' + p);
        coast.reveal();
        if (f.lock) give(coast, 'key');
        assert(coast.search(p), 'Could not open locker ' + p);
        for (const o of f.items) drops.add(o.i);
      }
      for (const i of devices) assert(drops.has(i), 'Missing outpost drop for ' + i + ' on v' + version);
    }
    const j = quiet(5);
    for (const i of devices) {
      const k = recipe(i);
      supply(j, plans[k].req);
      assert(j.craft(k) && j.tool(i), 'Could not assemble ' + i);
    }
  });

  test('Remote radio bearings survive discharge without surveying the destination', () => {
    const g = quiet(31);
    const remote = g.world.marks[26];
    const start = g.snapshot().seen;
    assert(!g.known(remote) && !g.visible(remote), 'Remote station known before receiving a fix');
    const set = give(g, 'radio');
    g.recordSurvey();
    for (let n = 2; n < 28; n += 4) equal(g.stationBearing(g.world.marks[n]), n, 'Missing harbour bearing');
    assert(g.listen(), 'No packet received');
    const mail = JSON.stringify(g.s.messages);
    g.recordSurvey();
    equal(JSON.stringify(g.s.messages), mail, 'Survey changed a radio packet');
    assert(g.known(remote) && !g.seen[remote], 'The station revealed its surroundings');
    assert(g.path(remote, true, true) === null, 'A radio bearing gave a route across unknown land');
    equal(g.snapshot().seen, start, 'The survey changed while standing still');
    set.battery = 0;
    const saved = restore(g);
    equal(saved.snapshot().seen, start, 'Reload changed the survey');
    equal(saved.stationBearing(remote), 26, 'Lost a recorded station bearing');
    equal(JSON.stringify(saved.s.messages), mail, 'Lost a packet during reload');
  });

  test('Outdoor surveys cross walls and show live changes at any distance', () => {
    const g = quiet(11),
      p = g.s.p;
    g.s.p = g.world.marks[26];
    g.reveal();
    const ground = g.world.ground;
    ground[p + 1] = ground[p + W] = 'h';
    ground[p + 2] = ground[p + W + 1] = 'g';
    g.seen[p + 2] = g.seen[p + W + 1] = 0;
    g.s.p = p;
    g.reveal();
    assert(g.visible(p + 2) && g.visible(p + W + 1), 'Masonry blocked outdoor exploration');
    const fixture = p - 1;
    g.change(fixture, { k: 'chest', items: [] });
    g.s.p = g.world.marks[26];
    g.reveal();
    const before = g.snapshot().seen;
    assert(g.visible(fixture) && g.get(fixture)?.k === 'chest', 'Distant storage faded');
    g.change(fixture, null);
    assert(g.visible(fixture) && !g.get(fixture), 'Removed storage left a stale obstacle');
    equal(restore(g).snapshot().seen, before, 'Survey changed on reload');
  });

  test('A building opens at its threshold and stays visible after departure and reload', () => {
    const g = quiet(11),
      lot = g.world.lots[9],
      door = lot.gates[0];
    const inside = lot.tiles.find((q) => g.hiddenIndoor[q] && g.pass(q));
    g.s.p = neighbours(door).find((q) => !g.lotAt(q) && g.pass(q));
    g.reveal();
    assert(g.visible(door) && inside != null && !g.visible(inside), 'Premature interior reveal');
    const before = g.snapshot().seen;
    assert(g.path(inside, false, true) === null, 'Route entered an unknown room');
    equal(g.snapshot().seen, before, 'Route preview revealed the interior');
    assert(g.step(door) && g.s.p === door, 'Could not step inside');
    assert(
      lot.tiles.every((q) => g.visible(q)),
      'Only part of the room was visible'
    );
    g.s.p = g.world.marks[26];
    g.reveal();
    const saved = restore(g);
    assert(
      lot.tiles.every((q) => saved.visible(q)),
      'Distant building disappeared'
    );
    const legacy = g.snapshot();
    delete legacy.entered;
    const migrated = new Journey(legacy.seed, legacy);
    assert(migrated.s.entered[lot.key] && migrated.visible(inside), 'Legacy survey was lost');
  });

  test('A protected bag reserves its ingredients by serial', () => {
    const g = quiet(31),
      bag = g.tool('sling'),
      item = give(g, 'wire');
    assert(g.moveItem(item, bag), 'No room for wire');
    bag.protected = true;
    assert(!g.ingredients({ wire: 1 }), 'Protected contents entered a recipe');
    bag.protected = false;
    equal(g.ingredients({ wire: 1 })?.[0].n, item.n, 'Wrong serial after releasing a bag');
    item.protected = true;
    assert(!restore(g).ingredients({ wire: 1 }), 'Protection lost during reload');
  });

  test('A radio receives once a watch on its own but every transmission needs a working terminal', () => {
    const g = quiet(31);
    const phone = give(g, 'phone');
    assert(!g.listen() && !g.packet('message', 0, 'Are you there?'), 'Phone sent without a radio');
    const radio = give(g, 'radio');
    phone.d = 0;
    assert(g.listen() && !g.listen(), 'Duplicate or missing bulletin');
    const before = g.s.t,
      bulletin = g.s.messages[0];
    assert(bulletin.channel === 'bulletin' && !bulletin.out, 'No harbour bulletin');
    for (const k of ['message', 'report', 'trade', 'weather', 'farm']) {
      assert(!g.packet(k, 0, 'Any news?'), 'Broken phone sent ' + k);
    }
    assert(
      !g.reply(0, 'Copy') && radio.battery === 100 && g.s.t === before && g.s.messages.length === 1,
      'Receive-only mode consumed resources'
    );
    g.advance(300, 'sleep');
    assert(
      g.s.messages.length === 2 && g.s.messages[0].channel === 'bulletin',
      'Background reception missed the next watch'
    );
    radio.battery = 0;
    g.advance(360, 'sleep');
    assert(g.s.messages.length === 2 && !g.listen(), 'Dead radio picked up traffic');
  });

  test('A typed reply keeps its thread, content and route after the paired device is left behind', () => {
    let g = quiet(11);
    const r = give(g, 'radio'),
      laptop = give(g, 'laptop'),
      bag = give(g, 'drybag');
    assert(g.moveItem(r, bag) && g.moveItem(laptop, bag), 'Could not stow radio and laptop');
    assert(g.listen(), 'Packed radio did not receive a message');
    const original = g.s.messages[0];
    assert(!g.reply(0, '  ') && !g.reply(0, 'a'.repeat(161)), 'Invalid body accepted');
    const copy = 'Mae’s <log> & "notes". Any salvage?';
    assert(g.reply(0, copy), 'Laptop reply failed');
    const [answer, sent] = g.s.messages;
    assert(
      answer.channel === 'report' && !answer.out && answer.parent === sent.id && answer.pin !== original.pin,
      'No salvage response'
    );
    assert(
      sent.out && sent.parent === original.id && sent.copy === copy && r.battery === 96,
      'Outgoing reply lost'
    );
    assert(!g.reply(1, 'To myself?'), 'Replied to outgoing packet');
    g.remove(laptop);
    assert(g.bagLoad(bag).used === defs.radio.v, 'Removed laptop left stale volume');
    g = restore(g);
    assert(
      !g.terminal() && !g.reply(0, 'Hello') && g.s.messages[1].copy === copy,
      'Reading messages requires a laptop'
    );
    give(g, 'phone');
    assert(
      g.packet('message', 0, 'Is the market open?') && g.s.messages[0].channel === 'trade',
      'Phone could not write a new message'
    );
    assert(g.s.messages[1].parent === null, 'New message accidentally threaded');
    g.s.p = g.world.home[27];
    assert(!g.reply(0, 'Still there?') && g.radio().battery === 92, 'Out of range transmission');
  });

  test('Daylight estimates drift smoothly and respect the daylight of each season', () => {
    const j = quiet(3);
    const before = JSON.stringify(j.snapshot());
    const guess = j.timeReading();
    equal(guess.source, 'estimate', 'Started with a clock');
    equal(restore(j).timeReading(), guess, 'Reload changed the reading');
    let previous = 0,
      misread = false;
    for (let t = 0; t < 1440 * 3; t++) {
      const { minutes, phase } = j.timeReading(t);
      assert(Math.abs(minutes - t) <= 55 && minutes >= previous, 'Estimate jumped at ' + t);
      if (phase !== Almanac.dayPhase(t)) misread = true;
      previous = minutes;
    }
    assert(misread, 'The estimated phase was always exact');
    equal(
      JSON.stringify(j.snapshot()) === before,
      true,
      'Reading the sky changed the world or random stream'
    );
    equal(Almanac.dayPhase(21 * 1440 + 480), 'Dawn', 'Winter sunrise');
    equal(Almanac.dayPhase(63 * 1440 + 480), 'Morning', 'Summer sunrise');
    assert(
      new Set([1, 2, 3, 4, 5].map((seed) => Almanac.estimate(seed, 540))).size > 1,
      'Identical bias across worlds'
    );
  });

  test('The best working timepiece wins without changing the original journal estimate', () => {
    const j = quiet();
    give(j, 'phone');
    j.log('Checking the light.');
    const note = j.s.journal[0];
    assert(note.estimated && j.timeSource() === 'estimate', 'Phone acted as a watch');
    const watch = give(j, 'watch');
    equal(
      j.timeReading(),
      { source: 'watch', minutes: j.s.t, phase: Almanac.dayPhase(j.s.t) },
      'Watch accuracy'
    );
    equal(j.timeReading(note.t, note.estimated).source, 'estimate', 'Invented a precise journal time');
    const flat = give(j, 'radio');
    flat.battery = 0;
    equal(j.timeSource(), 'watch', 'Flat handset obscured watch');
    const charged = give(j, 'radio');
    charged.battery = 1;
    equal(j.timeSource(), 'radio', 'Charged second handset missed');
    charged.d = 0;
    equal(j.timeSource(), 'watch', 'Broken handset gave a reading');
    watch.d = 0;
    equal(restore(j).timeSource(), 'estimate', 'Broken or flat timepiece still gave the time');
  });

  test('Only unread received packets in handset memory count towards the HUD', () => {
    const j = quiet(),
      sender = { z: 0, name: 'Test', hop: 1 };
    j.s.messages.push({ from: 'Legacy', when: 2, copy: 'Old broadcast' });
    j.remember(sender, 'message', 'Sent', null, true);
    const a = j.remember(sender, 'message', 'One');
    const b = j.remember(sender, 'message', 'Two');
    equal(j.unread(), [b, a], 'Unexpected initial inbox');
    assert(j.readMessage(a) && !j.readMessage(a), 'Opening a packet twice counted twice');
    equal(restore(j).unread(), [b], 'Read state did not survive a reload');
    for (let i = 0; i < 40; i++) j.remember(sender, 'message', String(i));
    assert(
      j.unread().length === 40 && j.unread()[0].copy === '39' && !j.readMessage(b),
      'Expired unread packet survived'
    );
  });

  test('Older radio saves and the 40-message memory remain readable', () => {
    const g = quiet();
    give(g, 'phone');
    give(g, 'radio');
    g.s.messages.push({
      when: 123,
      from: g.merchant(0),
      hop: 1,
      channel: 'weather',
      copy: 'Rain expected',
      pin: g.world.start,
    });
    assert(g.reply(0, 'Thanks'), 'Legacy operator address was lost');
    g.listen();
    for (let i = 0; i < 21; i++) assert(g.packet('message', 0, 'Test ' + i), 'No reply to message ' + i);
    assert(
      g.s.messages.length === 40 &&
        g.s.messages[1].copy === 'Test 20' &&
        g.s.messages.at(-1).copy === 'Test 1',
      'History order or cap'
    );
  });

  test('A powered chain can bridge multiple districts and relay a remote farm report', () => {
    let g = quiet(3);
    assert(!g.radio() && !g.packet('weather', 0), 'Can transmit without a handset');
    const radio = plans.findIndex((r) => r.i === 'radio');
    supply(g, plans[radio].req);
    assert(g.craft(radio), 'No way to assemble a handset');
    const via = (z) => g.links().find((n) => n.z === z);
    const radioItem = g.radio();
    give(g, 'phone');
    assert(via(0).hop === 1 && !via(2).hop, 'Unexpected starter coverage');
    assert(
      g.packet('report', 0) &&
        g.s.messages[0].pin &&
        radioItem.battery === 100 - Stock.chargeCost(radioItem, 4),
      'Salvage report'
    );
    // Space the repeaters along the line between the two generated ports.
    const origin = g.s.p;
    const target = via(2).p;
    const dx = Coast.x(target) - Coast.x(origin);
    const dy = Coast.y(target) - Coast.y(origin);
    const distance = Math.hypot(dx, dy);
    const inland = [];
    for (let d = 40; d < distance - 15; d += 50) {
      const p = Coast.id(
        Coast.x(origin) + Math.round((dx * d) / distance),
        Coast.y(origin) + Math.round((dy * d) / distance)
      );
      inland.push(p);
      g.change(p, { k: 'relay', built: true, action: 'relay' });
      g.service(p, g.get(p));
    }
    const base = inland[0];
    const plot = inland.at(-1) + 2;
    g.change(plot, { k: 'garden', built: true, crop: 'kale', items: [], growth: 40, moist: 62, fertile: 64 });
    g.s.stations.push(plot);
    assert(via(2).hop >= 3, 'Message did not need forwarding');
    assert(g.packet('trade', 2) && g.s.messages[0].hop >= 3, 'Remote market unavailable');
    assert(g.packet('farm', inland.at(-1)) && g.s.messages[0].copy.includes('kale'), 'Remote telemetry');
    g = restore(g);
    assert(via(2).hop >= 3 && g.s.messages.length === 6, 'Mailbox or path changed on reload');
    g.get(base).powerUntil = g.s.t;
    const level = g.radio().battery;
    assert(
      !via(2).hop && !g.packet('weather', 2) && g.radio().battery === level,
      'Dead repeater forwarded a packet'
    );
    g.get(base).up = true;
    assert(via(2).hop >= 2, 'Solar relay did not bring link back');
    g.radio().battery = 0;
    assert(!via(0).hop, 'Flat handset can transmit');
    give(g, 'cell');
    assert(g.recharge() && g.radio().battery === 100 && via(0).hop === 1, 'Battery replacement');
  });

  test('Bringing up a local grid powers milling and charging with finite capacity', () => {
    const g = quiet(7);
    give(g, 'frame');
    for (const [i, k] of ['battery', 'windmill', 'mill'].entries()) {
      const p = [g.world.start - 1, g.world.start + 1, g.world.start + W][i];
      supply(g, Stock.structures[k][2]);
      assert(g.build(k, p), 'Placement ' + k);
    }
    const plan = recipe('plank');
    supply(g, plans[plan].req);
    assert(!g.craft(plan) && g.ingredients(plans[plan].req), 'Mill ran before bank charged');
    g.advance(480, 'sleep');
    const startCharge = g.bank().charge;
    assert(g.craft(plan) && g.bank().charge < startCharge && g.tool('plank'), 'Mill did not draw energy');
    g.advance(480, 'sleep');
    const set = give(g, 'radio');
    set.battery = 0;
    const charge = g.bank().charge;
    assert(g.recharge() && set.battery === 100 && g.bank().charge < charge - 5, 'Charging was free');
    assert(restore(g).bank().charge === g.bank().charge, 'Energy changed on reload');
  });

  test('Trap catch depends on location, bait and time and the roll survives a reload', () => {
    let g = quiet(3);
    const p = g.world.start + W;
    give(g, 'trap');
    assert(g.build('net', p), 'Trap site');
    assert(
      g.trapOdds(p, 'bait').animal === 'crab' && g.trapOdds(p, 'carrot').animal === 'hare',
      'Bait selection'
    );
    give(g, 'bait');
    assert(g.setTrap(p, 'bait') && !g.checkTrap(p), 'Trap ready too soon');
    const t = g.get(p).trap;
    g = restore(g);
    equal(g.get(p).trap, t, 'Trap rerolled on load');
    g.advance(720, 'sleep');
    const caught = g.checkTrap(p);
    assert(caught === t.roll < t.chance && !g.get(p).trap, 'Odds ignored');
    if (caught) assert(g.get(p).items.every((o) => o.i === 'crab') && collect(g, p), 'Wrong catch');
    assert(!g.checkTrap(p), 'A trap paid twice');
  });

  test('Planted beds respond to frost, shelter and soil moisture while away', () => {
    let g = quiet(4);
    const p = g.world.start - 1;
    supply(g, Stock.structures.garden[2]);
    assert(g.build('garden', p), 'Kitchen plot');
    give(g, 'seeds');
    assert(g.farm(p, 'plant', 'potato'), 'Seeding failed');
    g.s.t = 1440 * 22;
    const plot = g.get(p),
      cold = plot.growth;
    g.advance(120, 'sleep');
    equal(plot.growth, cold, 'Potato grew in winter frost');
    plot.up = true;
    g.advance(120, 'sleep');
    assert(plot.growth > cold, 'Frost cover did nothing');
    walk(g, g.world.marks[2], true);
    const destination = g.world.remote.find((r) => r.s === 2 && !r.island);
    walk(g, destination.p);
    g = restore(g);
    const before = g.get(p).growth;
    g.advance(120, 'sleep');
    assert(g.get(p).growth > before, 'Distant plot stalled');
    g.get(p).moist = 0;
    g.get(p).fertile = 0;
    const paused = g.get(p).growth;
    g.advance(90, 'sleep');
    equal(g.get(p).growth, paused, 'Barren ground produced crops');
  });

  test('A winter plot needs live heat each step even if the heater was installed later', () => {
    const g = quiet(33);
    const plot = g.world.start - 1,
      heater = g.world.start + 1,
      bank = g.world.start + W;
    for (const [k, p] of [
      ['garden', plot],
      ['heater', heater],
      ['battery', bank],
    ]) {
      supply(g, Stock.structures[k][2]);
      assert(g.build(k, p), 'Could not build ' + k);
    }
    give(g, 'seeds');
    assert(g.farm(plot, 'plant', 'wheat'), 'Could not sow wheat');
    g.s.t = 1440 * 23;
    const bed = g.get(plot),
      before = bed.growth;
    g.get(bank).charge = 2;
    g.advance(30);
    assert(g.heated(plot) && bed.growth > before && g.bank().charge === 1.5, 'Heater startup');
    g.get(heater).on = false;
    const warm = bed.growth;
    g.advance(60);
    assert(
      !g.heated(plot) && bed.growth === warm && g.bank().charge === 1.5,
      'A switched-off heater still ran'
    );
    g.get(heater).on = true;
    g.bank().charge = 0;
    g.advance(60);
    assert(!g.heated(plot) && bed.growth === warm, 'An empty bank heated a plot');
  });

  test('Maintaining a sea rod improves the distance gained with each turn', () => {
    const g = quiet();
    const rod = give(g, 'rod', 100, 20);
    const worn = g.reelDistance();
    rod.d = 100;
    assert(g.reelDistance() > worn, 'Rod condition ignored');
    g.s.line = { target: 'perch', dist: 27, strain: 5, force: 10 };
    const gain = g.reelDistance();
    g.reel('reel');
    equal(g.s.line.dist, 27 - gain, 'Distance preview differs from catch');
  });

  test('A hooked fish survives reload, and an overtight line loses it', () => {
    const g = quiet();
    g.s.p = g.world.start + 4 * W - 1;
    give(g, 'rod');
    give(g, 'lure');
    for (let j = 0; j < 12 && !g.s.line; j++) g.cast('lure');
    assert(g.s.line, 'Expected a bite');
    const other = restore(g);
    equal(other.s.line, g.s.line, 'Lost line state');
    other.s.line.strain = 97;
    assert(!other.reel('reel') && !other.s.line, 'Line did not snap');
    const target = g.s.line.target;
    for (let i = 0; g.s.line && i < 40; i++) g.reel(g.s.line.force + g.s.line.strain < 76 ? 'reel' : 'ease');
    assert(!g.s.line && g.tool(target), 'Did not land catch');
  });
  const browser = typeof document !== 'undefined';
  const started = Date.now();
  let failures = 0;
  for (const { name, run } of checks) {
    let error;
    try {
      run();
    } catch (e) {
      error = e;
      failures++;
    }
    if (browser) {
      const row = document.createElement('li'),
        status = document.createElement('strong');
      row.className = error ? 'fail' : 'pass';
      status.textContent = error ? 'FAIL' : 'PASS';
      row.append(status, name);
      if (error) {
        const detail = document.createElement('pre');
        detail.textContent = error.stack || String(error);
        row.append(detail);
      }
      document.getElementById('checks').append(row);
    } else if (error) console.error('FAIL', name, error);
    else console.log('PASS', name);
  }
  const summary =
    checks.length -
    failures +
    ' of ' +
    checks.length +
    ' checks passed in ' +
    ((Date.now() - started) / 1000).toFixed(2) +
    ' s.';
  if (browser) {
    document.getElementById('summary').textContent = summary;
    document.body.dataset.result = failures ? 'fail' : 'pass';
  } else {
    console.log(summary);
    if (failures) throw new Error('Simulation checks failed');
  }
})();
