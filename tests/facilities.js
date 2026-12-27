// Run with node tests/facilities.js. No browser, installed packages or real saves needed.
// The route and test yard use absolute positions on the v3 coast of seed 3.
(function facilities() {
  'use strict';
  if (typeof Journey === 'undefined') require('./model');
  const assert = require('node:assert/strict');
  const { W, id, neighbours, range } = Coast;
  let passed = 0;
  function test(name, run) {
    const g = new Journey(3, null, undefined, 3);
    g.s.beasts = [];
    g.s.rules = { peace: true };
    run(g);
    console.log('ok ' + ++passed + ' · ' + name);
  }
  function reload(g) {
    const data = JSON.parse(JSON.stringify(g.snapshot()));
    return new Journey(data.seed, data);
  }
  function give(g, i) {
    const item = g.create(i, 'Workshop supplies', 100, 100, 0, false);
    assert(g.give(item), 'No room for ' + i);
    return item;
  }
  function supply(g, req) {
    for (const [i, count] of Object.entries(req)) for (let j = 0; j < count; j++) give(g, i);
  }
  function collect(g, p) {
    for (const o of [...g.get(p).items]) if (!o.bagId) assert(g.take(p, o.n), 'Cannot collect ' + o.i);
    assert.equal(g.get(p)?.items.length ?? 0, 0);
  }
  function walk(g, p, near = false) {
    const route = g.path(p, near);
    assert(route, 'No path to ' + p);
    for (const q of route) {
      const t = g.s.t,
        from = g.s.p;
      assert(g.step(q) && g.s.p === q);
      assert.equal(g.s.t - t, g.s.haul ? 2 : 1, 'Unexpected cost on the quay');
      if (g.s.haul) assert.equal(g.s.haul.trail, from);
    }
    assert.equal(range(g.s.p, p), Number(near));
  }
  function close(actual, expected) {
    assert(Math.abs(expected - actual) < 1e-8, 'Expected ' + expected + ', got ' + actual);
  }
  // Isolate equipment from the generated buildings. Use service() so each
  // installed machine has the same state and registration as a fresh build.
  function yard(g) {
    const p = (g.s.p = id(30, 12));
    for (let dy = -3; dy <= 3; dy++)
      for (let dx = -14; dx <= 14; dx++) {
        const q = p + dy * W + dx;
        assert(!g.lotAt(q));
        g.world.ground[q] = 'g';
        g.change(q, null);
      }
    // Teleporting a fixture bypasses the survey triggered by walking.
    g.reveal();
    return p;
  }
  function install(g, k, p) {
    const f = { k, built: true, action: Stock.cabinets.includes(k) ? 'store' : k, items: [] };
    g.change(p, f);
    g.service(p, f);
    return f;
  }
  function build(g, k, p) {
    supply(g, Stock.structures[k][2]);
    assert(g.build(k, p), 'Cannot build ' + k);
    return g.get(p);
  }

  test('Drag the cottage chair and table to the net loft, then rest and strip a piece', (g) => {
    const seat = id(64, 200);
    const rest = (bonus) => {
      assert.equal(g.restMode(), 'sit');
      g.s.energy = 30;
      const preview = g.previewRest(1);
      assert(g.sleep(1));
      close(g.s.energy, 30 + 5.7 + bonus);
      close(preview.energy, g.s.energy);
    };
    walk(g, seat);
    rest(0);
    for (const [k, destination, bonus] of [
      ['chair', seat - 1, 3],
      ['table', seat + 1, 6],
    ]) {
      const p = g.world.lots[9].tiles.find((q) => g.get(q)?.k === k);
      assert.equal(g.moveBlock(p), 'Move closer');
      assert(!g.haulFixture(p));
      walk(g, p, true);
      const time = g.s.t;
      g.s.pin = p;
      assert(g.haulFixture(p));
      assert.equal(g.s.haul.trail, p);
      assert.equal(g.s.t, time);
      assert(!g.get(p));
      g = reload(g);
      assert(!g.get(p) && g.s.haul.source === p);
      walk(g, seat);
      const arrival = g.s.t;
      assert(g.buildSites().includes(destination));
      assert(g.setDown(destination));
      assert.equal(g.s.t, arrival);
      g = reload(g);
      assert(!g.get(p) && !g.s.haul && !g.setDown(p));
      assert.equal(g.get(destination).k, k);
      assert.equal(g.get(destination).variant, Coast.hash(p));
      assert.equal(g.s.pin, destination);
      assert(g.s.journal.some((entry) => entry.text.includes('set down')));
      rest(bonus);
    }
    const bar = give(g, 'bar');
    const before = g.s.t;
    assert(g.salvage(seat - 1));
    assert(!g.get(seat - 1) && !g.s.haul && g.tool('wood') && g.tool('nails') && bar.d < 100);
    assert.equal(g.s.t, before);
    rest(0);
  });

  test('Occupied buildings, blocked exits and invalid tiles leave the load and clock intact', (g) => {
    const owned = g.world.lots[10],
      loft = g.world.lots[8];
    const chair = owned.tiles.find((q) => g.get(q)?.k === 'chair');
    g.s.p = chair + W;
    give(g, 'bar');
    assert(!g.haulFixture(chair) && !g.salvage(chair));
    const p = id(64, 200);
    g.s.p = p;
    g.reveal();
    const f = build(g, 'sofa', p - 1);
    assert(g.haulFixture(p - 1));
    const load = g.s.haul,
      t = g.s.t;
    const blocked = (q, from) => {
      g.s.p = from;
      g.reveal();
      assert(!g.canBuild(q) && !g.setDown(q), 'Invalid target accepted at ' + q);
      assert.equal(g.s.haul, load);
      assert.equal(g.s.t, t);
    };
    blocked(chair + 1, chair + W);
    const door = loft.gates[0];
    blocked(door, door - 1);
    blocked(door - W, door - 1);
    // Block the other entrance. An empty tile directly inside the remaining
    // doorway would now trap everyone in the building.
    g.change(loft.gates[1] - W, { k: 'fence' });
    assert(g.blocksExit(door - 1));
    blocked(door - 1, door - 2);
    g.change(loft.gates[1] - W, null);
    blocked(id(67, 202), id(67, 201));
    assert(!g.haulFixture(id(67, 202)) && g.s.haul === load);
    const water = g.world.ground.findIndex((k, q) => k === 'w' && !g.get(q) && g.pass(q + 1, false));
    assert(water >= 0);
    blocked(water, water + 1);
    g.s.beasts.push({ p: p + 1, type: 'hare', hp: 1 });
    blocked(p + 1, p);
    g.s.beasts = [];
    blocked(p, p);
    blocked(p + 2, p);
    // Seal all but the one remaining open square of a side alcove.
    const corner = id(61, 199);
    assert(g.pass(corner));
    g.change(corner + W, { k: 'fence' });
    assert(g.blocksExit(corner + 1));
    blocked(corner + 1, corner + 2);
    g.s.p = p;
    assert(g.setDown(p + 1) && g.get(p + 1) === f);
  });

  test('A loaded icebox keeps salvage, nested bags, cooling and supply access after placement', (g) => {
    const p = id(82, 197),
      destination = id(64, 200);
    const fridge = g.get(p);
    g.s.p = p - 1;
    assert(!g.haulFixture(p));
    fridge.lock = true;
    fridge.renew = true;
    assert(!g.search(p) && !g.haulFixture(p));
    give(g, 'key');
    assert(g.search(p) && fridge.items.length);
    const serials = fridge.items.map((o) => o.n);
    fridge.nickname = 'Provisions';
    const searches = g.s.searches;
    assert(g.haulFixture(p));
    g = reload(g);
    assert(!g.get(p));
    assert.deepEqual(
      g.s.haul.object.items.map((o) => o.n),
      serials
    );
    g.s.p = destination - 1;
    g.reveal();
    assert(g.fitBase('claim'));
    supply(g, g.basePlans().roof.req);
    assert(g.fitBase('roof') && g.setDown(destination));
    g = reload(g);
    const store = g.get(destination);
    assert.equal(store.nickname, 'Provisions');
    assert.equal(store.action, 'store');
    assert.equal(store.wet, 0);
    assert(!store.pool && !store.renew && !store.lock);
    assert.deepEqual(
      store.items.map((o) => o.n),
      serials
    );
    collect(g, destination);
    g.s.t += 3 * 1440;
    assert(g.search(destination) && g.s.searches === searches && !store.items.length);
    const bag = give(g, 'drybag'),
      nested = give(g, 'sling'),
      fish = give(g, 'fish');
    assert(g.moveItem(fish, nested));
    assert(g.stash(destination, bag) && g.stash(destination, nested, bag));
    assert.equal(store.items.length, 3);
    assert(g.haulFixture(destination) && !g.ingredients({ fish: 1 }));
    assert(!g.setDown(g.s.p) && g.s.haul.object === store);
    assert.deepEqual(g.parents(fish, store.items), [nested, bag]);
    const beforePreview = JSON.stringify(g.s.haul);
    assert(g.previewRest(1));
    assert.equal(JSON.stringify(g.s.haul), beforePreview);
    g.advance(48);
    assert(g.setDown(destination));
    g.freshen(store);
    close(fish.d, 100 - 42 / Stock.defs.fish.hours);
    const wood = give(g, 'wood');
    assert(g.stash(destination, wood));
    const handle = Stock.plans.findIndex((r) => r.i === 'handle' && r.req.wood);
    g.s.p = destination + 5 * W;
    assert(!g.ingredients({ fish: 1 }) && !g.craft(handle));
    g.s.p -= W;
    assert.equal(g.ingredients({ fish: 1 })[0], fish);
    assert(g.craft(handle) && !store.items.includes(wood) && g.tool('handle'));
    g.s.p = destination + 1;
    assert(!g.take(destination, bag.n));
    assert(g.take(destination, nested.n) && g.take(destination, bag.n));
    assert.deepEqual(g.parents(fish), [nested]);
    assert(g.haulFixture(destination));
  });

  test('Dragging a heavy chest keeps its load separate and applies weather through bag layers', (g) => {
    const p = yard(g);
    g.s.t = 6600;
    const chest = install(g, 'chest', p - 1);
    const bag = give(g, 'drybag'),
      inside = give(g, 'wire'),
      loose = give(g, 'wire');
    assert(g.moveItem(inside, bag));
    assert(g.stash(p - 1, bag) && g.stash(p - 1, loose));
    for (let i = 0; i < 32; i++) assert(g.stash(p - 1, give(g, 'wood')));
    assert(g.grams(chest.items) > g.maxKg * 1000 && g.conditions().rain);
    chest.dryUntil = g.s.t + 180;
    assert(g.haulFixture(p - 1));
    assert(!chest.dryUntil && !g.get(p - 1) && !g.ingredients({ wood: 1 }));
    g.world.roofs[p + 1] = 0;
    assert(g.step(p + 1) && g.s.haul.trail === p);
    assert(g.conditions().sheltered && chest.wet === 36);
    assert(!inside.w && loose.w > 0 && loose.t === g.s.t && !g.item(inside.n));
    assert(g.load().ratio < 1 && g.setDown(p + 2));
    assert.equal(g.ingredients({ wood: 32 }).length, 32);
    assert.deepEqual(g.parents(inside, g.get(p + 2).items), [bag]);
  });

  test('Only the selected bunk moves home, including across saves', (g) => {
    const p = g.world.start;
    build(g, 'bed', p - 1);
    build(g, 'bed', p + 1);
    g.s.homeBunk = p - 1;
    g.s.home = p;
    assert(g.haulFixture(p + 1) && !g.s.haul.home && g.setDown(p + W));
    assert.equal(g.s.homeBunk, p - 1);
    assert(g.haulFixture(p - 1) && g.s.haul.home);
    g = reload(g);
    assert.equal(g.s.home, p);
    assert.equal(g.s.homeBunk, undefined);
    const target = id(64, 200);
    walk(g, target);
    assert(g.setDown(target + 1));
    assert.equal(g.s.home, target);
    assert.equal(g.s.homeBunk, target + 1);
    g = reload(g);
    assert.deepEqual(g.structures('bed').sort(), [target + 1, p + W].sort());
    assert(g.homeBunk(target + 1) && !g.homeBunk(p + W));
    // Selecting another home while the old bunk is in transit takes priority.
    assert(g.haulFixture(target + 1));
    walk(g, p);
    g.s.homeBunk = p + W;
    assert(g.setDown(p + 1));
    assert.equal(g.s.homeBunk, p + W);
  });

  test('Collapse retains a loaded chest in keep mode or restores it under a fallen pack', (g) => {
    const p = g.world.start;
    build(g, 'chest', p + 1);
    const supplies = give(g, 'wire');
    assert(g.stash(p + 1, supplies));
    assert(g.haulFixture(p + 1));
    walk(g, id(64, 200));
    const fall = g.s.p;
    const old = g.create('wire', 'Earlier drop');
    assert.equal(g.spill([old]), fall);
    g.s.rules.keep = true;
    g.s.hp = 0;
    g.advance(1);
    assert(g.s.haul && g.s.falls === 1 && !g.s.piles.length);
    assert.equal(g.s.haul.object.items[0], supplies);
    walk(g, fall);
    g.s.rules.keep = false;
    g.s.hp = 0;
    g.advance(1);
    assert(!g.s.haul && g.s.falls === 2 && g.s.pin === fall);
    assert.deepEqual(g.s.piles, [fall]);
    g = reload(g);
    assert(!g.recoverCart(fall));
    walk(g, fall);
    assert(!g.recoverCart(fall) && g.get(fall).items.length);
    collect(g, fall);
    assert(g.get(fall).cargo && g.s.piles.includes(fall));
    g = reload(g);
    assert(g.recoverCart(fall) && !g.recoverCart(fall));
    assert(!g.s.piles.length && g.s.haul.object.k === 'chest' && g.s.haul.trail === fall);
    assert.deepEqual(
      g.s.haul.object.items.map((o) => o.n),
      [supplies.n]
    );
    assert.equal(g.get(fall).items[0].n, old.n);
    assert(g.setDown(fall + 1));
    assert.deepEqual(g.structures('chest'), [fall + 1]);
    assert(g.take(fall + 1, supplies.n) && !g.take(fall + 1, supplies.n));
  });

  test('Moving upgraded equipment suspends work and restores state, timers and relay coverage', (g) => {
    const p = yard(g);
    const bench = build(g, 'bench', p - 1);
    supply(g, Stock.improvements.bench[1]);
    assert(g.improve(p - 1) && g.boosted('bench'));
    assert(g.haulFixture(p - 1) && !g.station('Bench') && g.setDown(p + 1));
    assert(bench.up && g.boosted('bench'));
    const j = Stock.plans.findIndex((r) => r.at === 'Bench' && r.i === 'scrap');
    give(g, 'pipe');
    const t = g.s.t;
    assert(g.craft(j));
    assert.equal(g.s.t, t);
    give(g, 'radio');
    const relay = install(g, 'relay', p - 1);
    const expiry = relay.powerUntil;
    const link = () => g.links().find((n) => n.relay);
    assert.equal(link().hop, 1);
    assert(g.haulFixture(p - 1) && !link() && g.setDown(p + W));
    assert.equal(relay.powerUntil, expiry);
    assert.equal(link().p, p + W);
    relay.up = true;
    assert(g.haulFixture(p + W) && !link() && g.setDown(p - 1));
    assert.equal(link().r, 150);
    const hive = install(g, 'beehive', p + W);
    hive.honey = 18;
    assert(g.haulFixture(p + W));
    g.advance(60);
    assert.equal(hive.honey, 18);
    assert(g.setDown(p - W));
    close(hive.honey, 18);
    g.advance(6);
    close(hive.honey, 18 + 6 / 57.6);
    const pump = install(g, 'pump', p + W);
    pump.up = true;
    pump.last = g.s.t;
    assert(g.haulFixture(p + W) && g.setDown(p + W + 1));
    assert.equal(g.harvestWait(pump), 720);
    g.advance(12);
    assert.equal(g.harvestWait(pump), 720 - 12);
  });

  test('A planted bed and baited snare move with their catch or harvest still inside', (g) => {
    const p = yard(g);
    const plot = build(g, 'garden', p - 1);
    give(g, 'seeds');
    assert(g.farm(p - 1, 'plant', 'potato') && !g.haulFixture(p - 1));
    plot.growth = 100;
    assert(g.farm(p - 1, 'reap'));
    const harvest = plot.items.map((o) => o.n);
    assert(harvest.length);
    const fertile = plot.fertile;
    assert(g.haulFixture(p - 1) && g.setDown(p + 1));
    assert.equal(g.get(p + 1).fertile, fertile);
    assert.deepEqual(
      g.get(p + 1).items.map((o) => o.n),
      harvest
    );
    collect(g, p + 1);
    const snare = build(g, 'net', p - 1);
    assert(g.setTrap(p - 1, 'potato') && !g.haulFixture(p - 1));
    snare.trap.roll = 0;
    g.advance(snare.trap.due - g.s.t, 'sleep');
    assert(!g.haulFixture(p - 1));
    assert(g.checkTrap(p - 1));
    const catchItems = snare.items.map((o) => o.n);
    assert(catchItems.length);
    assert(g.haulFixture(p - 1) && g.setDown(p + W));
    assert(g.get(p + W) === snare && !snare.trap);
    assert.deepEqual(
      g.get(p + W).items.map((o) => o.n),
      catchItems
    );
    collect(g, p + W);
  });

  test('Salvaged and newly built generators use one fuel and the bank with the most room', (g) => {
    const p = yard(g);
    const source = Object.keys(g.world.objects)
      .map(Number)
      .find((q) => g.get(q).k === 'machinery' && g.canAlter(q) && !g.get(q).lock);
    g.s.p = neighbours(source).find((q) => g.pass(q));
    assert(!g.repairGenerator(source));
    assert(g.search(source));
    const salvage = g.get(source).items.map((o) => o.n);
    assert(salvage.length);
    assert(g.haulFixture(source));
    g.s.p = p;
    const a = p - 1,
      b = p + 1;
    assert(g.setDown(a));
    assert.equal(g.get(a).action, 'offline');
    assert.deepEqual(
      g.get(a).items.map((o) => o.n),
      salvage
    );
    assert(!g.powerInfo('machinery', a) && !g.runGenerator(a));
    supply(g, Stock.generatorRepair);
    const repairTime = g.s.t;
    assert(g.repairGenerator(a) && !g.repairGenerator(a));
    assert.deepEqual(
      g.get(a).items.map((o) => o.n),
      salvage
    );
    assert.equal(g.get(a).variant, Coast.hash(source));
    assert.equal(g.s.t, repairTime);
    build(g, 'machinery', b);
    assert.deepEqual(g.structures('machinery'), [a, b]);
    assert(!g.runGenerator(b));
    for (const o of [...g.s.bag]) if (o.i === 'charcoal') g.remove(o);
    const left = install(g, 'battery', p - 3),
      right = install(g, 'battery', p + 3);
    left.charge = 57.75;
    right.charge = 52;
    assert(!g.runGenerator(a));
    const box = install(g, 'cupboard', p + 4);
    const bag = give(g, 'drybag');
    const fuel = give(g, 'charcoal');
    assert(g.moveItem(fuel, bag));
    g.s.p = p + 3 + W;
    assert(g.stash(p + 4, bag) && g.stash(p + 4, give(g, 'fish')));
    box.dryUntil = g.s.t + 1;
    g.s.p = p;
    g.advance(3);
    const before = JSON.stringify(box),
      clock = g.s.t;
    const plan = g.powerInfo('machinery', a);
    assert(plan.online && plan.target === p + 3 && plan.units === 6);
    assert.equal(JSON.stringify(box), before);
    assert(g.runGenerator(a) && !g.runGenerator(a));
    assert.equal(g.s.t - clock, 15);
    assert.equal(left.charge, 57.75);
    assert.equal(right.charge, 58);
    assert(!box.items.includes(fuel));
    give(g, 'charcoal');
    assert.equal(g.powerInfo('machinery', b).units, 2.25);
    assert(g.runGenerator(b) && left.charge === 60 && right.charge === 58);
    give(g, 'charcoal');
    assert(g.runGenerator(a) && right.charge === 60);
    const spare = give(g, 'charcoal'),
      full = g.s.t;
    assert(!g.powerInfo('machinery', a).online && !g.runGenerator(a));
    assert(g.s.bag.includes(spare) && g.s.t === full);
  });

  test('Power reach is measured from each machine, including a second reachable mill', (g) => {
    const p = yard(g),
      mill = p + 9;
    const battery = install(g, 'battery', p);
    battery.charge = 12;
    give(g, 'satchel');
    for (const k of ['mill', 'forge', 'still', 'heater', 'windmill', 'machinery']) {
      assert.deepEqual(g.powerInfo(k, mill).links, [p]);
      assert.deepEqual(g.powerInfo(k, mill + 1).links, []);
    }
    install(g, 'mill', mill);
    install(g, 'mill', mill + 2);
    assert.deepEqual(g.powerInfo('battery', p).links, [mill]);
    const j = Stock.plans.findIndex((r) => r.at === 'Mill');
    for (const from of [mill - 3, mill + 1, mill + 3]) {
      g.s.p = from;
      supply(g, Stock.plans[j].req);
      const before = battery.charge;
      assert.equal(g.craftBank('Mill'), battery);
      assert(g.craft(j));
      assert.equal(battery.charge, before - 4);
    }
    supply(g, Stock.plans[j].req);
    assert(!g.powerInfo('mill', mill).online && !g.craft(j));
    battery.charge = 9;
    g.s.p = p + 1;
    assert(g.haulFixture(p) && !g.setDown(p - W + 1), 'Outdoor bank placement');
    assert.equal(battery.charge, 9);
    // Test the cable reach from a legacy field bank one tile farther away.
    const q = p - W - 1;
    g.change(q, battery);
    g.s.stations.push(q);
    delete g.s.haul;
    g.s.p = mill - 3;
    assert(g.bank() === battery && !g.craftBank('Mill') && !g.craft(j));
    assert(g.ingredients(Stock.plans[j].req) && battery.charge === 9);
  });

  test('The kiln, loom and dryer need no power while the forge and still draw by batch', (g) => {
    const p = yard(g);
    const battery = install(g, 'battery', p - 1);
    battery.charge = 8;
    let q = p + W - 2;
    for (const [k, at] of [
      ['kiln', 'Kiln'],
      ['loom', 'Loom'],
      ['dryer', 'Dryer'],
      ['forge', 'Forge'],
      ['still', 'Still'],
    ]) {
      install(g, k, q);
      const n = Stock.plans.findIndex((r) => r.at === at);
      const draw = Almanac.watts[at] || 0;
      assert.equal(!!g.powerInfo(k, q), !!draw);
      supply(g, Stock.plans[n].req);
      const before = battery.charge;
      assert(g.craft(n), at);
      assert.equal(battery.charge, before - draw);
      q++;
    }
    assert.equal(battery.charge, 0);
  });

  test('Solar stops at sunset and starts at dawn during long actions, wind works at night', (g) => {
    const p = yard(g);
    const bank = install(g, 'battery', p - 1);
    bank.up = bank.expanded = true;
    install(g, 'solar', p + W);
    const forecast = g.climate.bind(g);
    g.climate = (t) => ({ ...forecast(t), weather: 'clear', wind: 1.25 });
    for (const [day, dawn, dusk] of [
      [1, 6, 20],
      [21, 8, 17],
      [42, 6, 19],
      [63, 5, 21],
    ]) {
      for (const [hour, minutes] of [
        [dawn, 29],
        [dusk, 1],
      ]) {
        g.s.t = day * 1440 + hour * 60 - 1;
        bank.charge = 0;
        g.advance(30);
        close(bank.charge, (2 * minutes) / 60);
      }
      g.advance(30);
      close(bank.charge, 2 / 60);
    }
    const turbine = p + 1;
    install(g, 'windmill', turbine);
    const before = bank.charge;
    const rate = Almanac.windOutput(g.weather);
    assert(g.powerInfo('windmill', turbine).online);
    g.advance(10);
    close(bank.charge, before + rate / 6);
    assert(g.haulFixture(p - 1) && g.powerInfo('windmill', turbine).online);
    assert(g.gridLive(p), 'A turbine must supply live power with no bank');
    const carried = bank.charge;
    g.advance(30);
    assert.equal(bank.charge, carried);
    assert(!g.setDown(p - 1), 'A battery bank needs an indoor floor');
    const lot = g.world.lots[9];
    const tile = lot.tiles.find((q) => g.pass(q) && g.placementClear(q, lot, 'battery') &&
      neighbours(q).some((a) => g.lotAt(a) === lot && g.pass(a)));
    g.s.p = neighbours(tile).find((a) => g.lotAt(a) === lot && g.pass(a));
    g.reveal();
    assert(g.setDown(tile));
    assert(bank.up && bank.charge === carried && g.bank() === bank);
  });

  test('Heater previews share wind and finite reserves in installation order', (g) => {
    const p = yard(g);
    const weather = { ...g.climate(), wind: 1.25 };
    g.climate = () => weather;
    install(g, 'windmill', p - W);
    const first = install(g, 'heater', p - 1);
    assert(!g.powerInfo('heater', p + 1).online, 'Proposed heater double-counted turbine output');
    const second = install(g, 'heater', p + 1);
    assert(g.powerInfo('heater', p - 1).online && !g.powerInfo('heater', p + 1).online);
    g.tickBase(1, weather);
    assert(first.active && !second.active);
    first.on = false;
    assert(g.powerInfo('heater', p + 1).online);
    first.on = true;
    weather.wind = 0;
    const bank = install(g, 'battery', p + W);
    bank.charge = 1 / 60;
    assert(!g.powerInfo('heater', p + 1).online, 'Both heaters claimed the last stored minute');
    close(bank.charge, 1 / 60);
    bank.charge = 2 / 60;
    assert(g.powerInfo('heater', p + 1).online && !second.active);
    close(bank.charge, 2 / 60);
    g.tickBase(1, weather);
    assert(first.active && second.active);
    close(bank.charge, 0);
  });

  test('Heater switches persist and a partial charge heats as long as in live play', (g) => {
    const p = yard(g);
    const bank = install(g, 'battery', p - 1);
    const heater = install(g, 'heater', p + 1);
    bank.charge = 1;
    for (let minute = 0; minute < 60; minute++) {
      assert(g.powerInfo('heater', p + 1).online, 'Heater stopped at minute ' + minute);
      g.advance(1);
    }
    assert(g.heated(p));
    close(bank.charge, 0);
    g.advance(1);
    assert(!g.heated(p) && !g.powerInfo('heater', p + 1).online);
    bank.charge = 0.25;
    g.s.heat = 20;
    const rate = g.conditions().heatRate;
    const preview = g.previewRest(1);
    assert.equal(bank.charge, 0.25);
    assert(g.sleep(1));
    close(g.s.heat, 20 + 15 * 0.56 + 45 * rate);
    close(g.s.heat, preview.heat);
    close(bank.charge, 0);
    bank.charge = 1;
    heater.on = false;
    assert(g.haulFixture(p + 1) && g.setDown(p + W));
    assert(!heater.on && !g.heated(p) && bank.charge === 1);
    heater.on = true;
    g.advance(1);
    assert(g.heated(p));
    assert(g.haulFixture(p + W) && !g.heated(p) && !heater.active);
    assert(g.setDown(p + 1) && g.heated(p));
    close(bank.charge, 1 - 7 / 60);
  });
  test('Powered heat follows one building and responds to its doors, walls, roof and windows', (g) => {
    const lot = g.world.lots[9];
    const start = id(lot.X + 1, lot.Y + 1),
      far = id(lot.X + lot.width - 2, lot.Y + 1);
    const base = (g.s.bases[lot.key] = { roof: true, quarters: { 0: {}, 1: {} } });
    g.restoreBase(lot);
    const bank = install(g, 'battery', start + W);
    const heater = install(g, 'heater', start);
    bank.charge = 1;
    g.s.p = far;
    g.reveal();
    g.advance(1);
    assert(heater.active && range(start, far) > 5 && !g.heaterAt(far));
    assert(g.heaterAt(start + 5) && !g.heaterAt(start - 2), 'Heater reached through the outer wall');
    base.shutters = true;
    assert(g.enclosed(lot) && lot.tiles.every((q) => g.heaterAt(q)));
    assert(HomeLife.air(g, far).heater && g.conditions('work', g.climate(), null, far).hot);
    base.quarters[0].open = true;
    assert(!g.enclosed(lot) && !g.heaterAt(far) && g.heaterAt(start));
    base.quarters[0].open = false;
    const wall = lot.tiles.find((p) => g.world.ground[p] === 'h');
    g.world.ground[wall] = 'f';
    assert(!g.enclosed(lot) && !g.heaterAt(far));
    g.world.ground[wall] = 'h';
    delete g.world.roofs[start + W + 1];
    assert(!g.enclosed(lot) && !g.heaterAt(far));
    g.restoreBase(lot);
    assert(g.heaterAt(far));
    const saved = reload(g);
    assert(saved.heaterAt(far));
    saved.get(start).on = false;
    assert(!saved.heaterAt(far));
  });
  test('Partial electric heat dries distant gear only while powered, including across reload', (g) => {
    const lot = g.world.lots[9],
      corner = id(lot.X + 1, lot.Y + 1);
    const far = id(lot.X + lot.width - 2, lot.Y + 1);
    g.s.bases[lot.key] = { roof: true, shutters: true };
    g.restoreBase(lot);
    g.s.p = far + W;
    g.reveal();
    install(g, 'heater', corner);
    install(g, 'battery', corner + W).charge = 0.25;
    const chest = install(g, 'chest', far);
    const knit = g.create('jumper', 'Stored', 100, 100, 80);
    chest.items.push(knit);
    const shelf = install(g, 'mantel', far + 2 * W);
    shelf.items.push({ ...g.create('jumper', 'Displayed', 100, 100, 80), displaySlot: 1 });
    g.change(far + 2 * W, shelf);
    const start = g.s.t;
    const expected = { ...knit };
    ItemEffects.advance(expected, start + 15, { wet: 0, heat: true });
    ItemEffects.advance(expected, start + 30, { wet: 0, heat: false });
    const split = reload(g);
    const prior = JSON.stringify(chest);
    g.previewRest(1);
    assert.equal(JSON.stringify(chest), prior, 'Preview warmed the real cabinet');
    g.advance(30);
    split.advance(10);
    const saved = reload(split);
    for (let i = 0; i < 20; i++) saved.advance(1);
    for (const game of [g, saved]) {
      const store = game.get(far);
      assert(!game.heaterAt(far));
      game.freshen(store);
      close(store.items[0].w, expected.w);
      close(store.items[0].d, expected.d);
    }
    const shown = g.get(far + 2 * W).items[0];
    assert(shown.w < 80 && shown.w > 0, 'Display should dry gradually');
    close(shown.w, saved.get(far + 2 * W).items[0].w);
  });
  test('Legacy clothing rails retain named, protected display items on shelves and in transit', (g) => {
    const p = yard(g);
    const old = { k: 'pegRail', action: 'pegRail', built: true, nickname: 'Coats', items: [] };
    const knit = { ...g.create('jumper', 'Saved', 100, 100, 66), displaySlot: 3, protected: true };
    old.items.push(knit);
    g.change(p + 1, old);
    const saved = reload(g);
    const f = saved.get(p + 1);
    assert(!Stock.structures.pegRail && Stock.structures.dryer);
    assert(f.k === 'mantel' && f.action === 'mantel' && f.nickname === 'Coats' && saved.displayed.has(p + 1));
    assert.deepEqual(f.items, [knit]);
    g.change(p + 1, null);
    g.s.haul = { object: old, source: p + 1, trail: p };
    const haul = reload(g).s.haul.object;
    assert.equal(haul.k, 'mantel');
    assert.deepEqual(haul.items, [knit]);
  });
  test('Solar reaches exact crafting thresholds and feeds heaters at capacity during long jobs', (g) => {
    const p = yard(g);
    const bank = install(g, 'battery', p - 1);
    bank.up = bank.expanded = true;
    install(g, 'solar', p + 2);
    const forecast = g.climate.bind(g);
    g.climate = (t) => ({ ...forecast(t), weather: 'clear' });
    install(g, 'mill', p + 1);
    for (let minute = 0; minute < 119; minute++) g.advance(1);
    assert(g.powered('Mill') && bank.charge < 4, 'Live solar should power the mill directly');
    g.advance(1);
    assert.equal(bank.charge, 4);
    assert(g.powered('Mill') && g.powerInfo('mill', p + 1).online);
    bank.charge = 120;
    install(g, 'heater', p + W);
    g.advance(30);
    close(bank.charge, 120);
    g.advance(60);
    close(bank.charge, 120);
    // Two equally charged banks should share the load once the sun sets.
    g.s.t = 21 * 60;
    bank.up = false;
    bank.charge = 4;
    const second = install(g, 'battery', p - W);
    second.charge = 4;
    g.advance(30);
    close(bank.charge, 3.75);
    close(second.charge, 3.75);
  });
  test('Wall generation spans a whole building and two banks split the surplus once', (g) => {
    const lot = Object.values(g.world.lots).find((l) => !l.owner && l.width > 11 && l.height >= 5);
    assert(lot);
    const wall = lot.tiles.find((p) => g.wallMount(p) && Coast.x(p) === lot.X);
    const far = id(lot.X + lot.width - 2, lot.Y + 2);
    assert(range(wall, far) > Almanac.gridRange);
    assert(!g.fittingSite('battery', wall) && !g.fittingSite('solar', far));
    assert(g.fittingSite('solar', wall) && g.fittingSite('windmill', wall));
    assert(g.fittingSite('relay', wall) && !g.fittingSite('relay', far));
    const array = install(g, 'solar', wall);
    const sky = { ...g.climate(), weather: 'clear', sun: true, wind: 0 };
    g.climate = () => sky;
    assert(g.gridLive(far) && g.drawPower(far, 6) && !g.bank(far));
    const a = install(g, 'battery', far);
    const b = install(g, 'battery', far - 1);
    g.tickBase(60, sky);
    close(a.charge, 1);
    close(b.charge, 1);
    assert(!('charge' in array));
    sky.weather = 'rain';
    assert(!g.gridLive(far) && !g.drawPower(far, 3));
    assert(g.drawPower(far, 2));
    close(a.charge + b.charge, 0);
    sky.weather = 'clear';
    sky.sun = false;
    assert(!g.gridLive(far));
  });
  console.log(passed + ' facility scenarios passed.');
})();
