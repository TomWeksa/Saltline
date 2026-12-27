// Run with node tests/coastlife.js. Use real item, time and save methods.
// Fixtures move the observer between sites and provide known test materials.
// The command hooks below skip rendering, audio and animation only.
(() => {
  'use strict';
  if (typeof Journey === 'undefined') require('./model');
  const assert = require('node:assert/strict');
  const { neighbours, range } = Coast;
  const caption = 'Nell <3 "M" & Len\'s pin';
  let checks = 0,
    failed = 0,
    g;
  const test = (name, run) => {
    try {
      run();
      console.log('ok · ' + name);
    } catch (e) {
      failed++;
      console.error('FAIL · ' + name + '\n' + e.stack);
    }
    checks++;
  };
  const install = (game) => {
    globalThis.G = g = game;
    globalThis.S = g.s;
    g.s.rules = { peace: true, slow: true };
    g.s.beasts = [];
  };
  const clone = (a) => JSON.parse(JSON.stringify(a));
  const save = () => clone(g.snapshot());
  const release = () => {
    globalThis.G = g = null;
    globalThis.S = null;
  };
  const reload = (data = save()) => {
    release();
    install(new Journey(data.seed, data));
  };
  const go = (p) => {
    assert(Number.isInteger(p));
    g.s.p = p;
    g.reveal();
  };
  const gear = (i, traits = []) => {
    const o = g.create(i, 'Fixture', 100, 100, 0, false);
    if (traits.length) o.traits = traits;
    assert(g.give(o), 'Cannot carry ' + i);
    return o;
  };
  const stock = (spec) =>
    Object.entries(spec).flatMap(([i, count]) => Array.from({ length: count }, () => gear(i)));
  const clearPack = () => {
    g.s.bag = [];
    g.s.kit = {};
    gear('frame');
    Object.assign(g.s, { hp: 100, hunger: 100, water: 100, heat: 94, energy: 100 });
  };
  const beside = (p) => go(neighbours(p).find((q) => g.pass(q, false)));
  Object.assign(globalThis, {
    finish: () => true, // commands should stop before redrawing the menu
    Sound: { shortwave() {} },
    play: () => {},
    note: () => {},
    Work: { custom: (_scene, action) => action() },
    when: (t) => String(t),
    day: (t) => 1 + Math.floor(t / 1440),
  });

  function upgrade(version) {
    release();
    install(new Journey(3, null, undefined, version));
    const lot = g.world.lots[9];
    const cupboard = g.supplyCabinets.get(lot.key);
    const other = [...g.supplyCabinets.values()].find((q) => !g.visible(q) && q !== cupboard);
    assert(cupboard && other);
    go(g.world.start);
    // Simulate a save predating the shore, archival and restoration systems.
    const migrated = save();
    for (const key of ['archive', 'restorations', 'coast', 'houseBook', 'entered', 'traitVersion'])
      delete migrated[key];
    if (version === 1) delete migrated.worldVersion;
    for (const [p, f] of Object.entries(migrated.changes)) if (f?.heirloom) delete migrated.changes[p];
    const obj = g.get(cupboard);
    migrated.changes[cupboard] = { ...obj, opened: 417, items: [], nickname: caption };
    migrated.slotNames = { '-1': caption };
    const ids = migrated.bag.map((o) => o.n);
    const time = migrated.t;
    reload(migrated);
    assert.equal(g.world.version, version);
    assert.equal(g.s.t, time);
    assert.equal(g.s.serial, ids.length);
    assert.deepEqual(
      g.s.bag.map((o) => o.n),
      ids
    );
    assert.equal(g.s.slotNames[-1], caption);
    assert.equal(g.get(cupboard).nickname, caption);
    assert.deepEqual(g.get(cupboard).items, []);
    assert(!g.canSearchAgain(g.get(cupboard)));
    assert(g.visible(cupboard));
    assert(!g.visible(other));
    const sites = Object.values(g.s.restorations.sites);
    assert.equal(new Set(sites.map((a) => a.p)).size, 4);
    for (const a of sites) {
      assert.equal(g.world.site(a.p), { cycle: 1, tumbler: 5, cutter: 18, light: 26 }[a.key]);
      assert(!g.get(a.p) && neighbours(a.p).some((q) => g.pass(q, false)));
      assert(!g.known(a.p));
    }
    assert.equal(g.world.coastal.wrecks.size, 2);
    assert(Object.keys(g.s.coast.parcels).length > 0);
    assert.deepEqual(
      Object.values(g.world.objects)
        .filter((f) => f.heirloom)
        .map((f) => f.heirloom)
        .sort(),
      ['piano']
    );
    const directory = g.world.marks.filter((_, idx) => idx % 4 === 2);
    const seen = new Uint8Array(g.seen);
    const radio = gear('radio');
    assert.equal(g.timeSource(), 'radio');
    g.recordSurvey();
    radio.battery = 0;
    assert.equal(g.timeSource(), 'estimate');
    const watch = gear('watch');
    assert.equal(g.timeReading().minutes, g.s.t);
    watch.d = 0;
    assert.equal(g.timeSource(), 'estimate');
    assert.equal(directory.length, 7);
    assert(directory.every((p) => g.known(p)));
    assert.deepEqual(g.seen, seen);
    const bed = Object.entries(g.world.objects).find(([, f]) => f?.action === 'bed');
    beside(+bed[0]);
    assert.equal(g.restMode(), 'sleep');
    const before = JSON.stringify(g.s);
    assert(g.previewRest(8));
    assert(JSON.stringify(g.s) === before, 'Sleep preview changed save data');
  }
  for (const v of [1, 2, 3])
    test(
      'Generation ' + v + ' · old save, emptied cabinet, four projects, radio bearings and sleep preview',
      () => upgrade(v)
    );

  test('Cabinet stock has a place of origin and survives migration without rerolling', () => {
    const [key, p] = [...g.supplyCabinets].find(([, at]) => {
      const f = g.get(at);
      return (
        !f.lock && !f.opened && neighbours(at).some((q) => g.pass(q, false) && g.lotAt(q) === g.lotAt(at))
      );
    });
    go(neighbours(p).find((q) => g.pass(q, false) && g.lotAt(q) === g.lotAt(p)));
    assert(g.search(p));
    const original = g.get(p).items;
    const extra = original.find((o) => o.cabinetStock && o.i !== 'cutkey');
    assert(extra && extra.h === g.world.lots[key].label && !('resident' in extra));
    const ids = original.map((o) => o.n);
    const state = save();
    const items = state.changes[p].items;
    const old = items.find((o) => o.n === extra.n);
    delete old.cabinetStock;
    Object.assign(old, { resident: key, marking: 'Test owner', h: 'Test owner · ' + extra.h });
    const relic = (i) => ({ n: ++state.serial, i, d: 100, copy: 'Generated text' });
    const card = { ...relic('postcard'), personal: caption };
    const image = relic('print');
    items.push(image, relic('negative'));
    state.bag.push(card, relic('blankfilm'), relic('boxcamera'));
    state.archive.clippings = [clone(card), clone(image)];
    state.archive.filed = [image.n];
    state.archive.undated = true;
    state.houseBook.push(clone(image));
    const serial = state.serial;
    reload(state);
    assert.equal(g.s.serial, serial);
    const kept = g.get(p).items.find((o) => o.n === extra.n);
    assert.equal(kept.h, extra.h);
    assert(kept.cabinetStock && !kept.resident && !kept.marking);
    assert(!g.s.archive.clippings && !g.s.archive.filed);
    assert(!('undated' in g.s.archive));
    assert(!g.s.houseBook.some((o) => o.n === image.n));
    assert(g.s.bag.every((o) => Stock.defs[o.i]));
    assert(g.search(p));
    assert.deepEqual(
      g.get(p).items.map((o) => o.n),
      ids
    );
    reload();
    assert.equal(g.s.archive.notes.filter((entry) => entry.copy === caption).length, 1);
    assert(!g.s.archive.notes.some((entry) => entry.copy === card.copy));
  });

  test('A shortwave broadcast survives a reload, station closure and independent mesh activity', () => {
    clearPack();
    go(g.world.start);
    const radio = gear('radio');
    const receiver = gear('wireless');
    receiver.bonuses = { efficiency: 15 };
    const protectedTape = gear('reelTape');
    protectedTape.protected = true;
    const tape = gear('reelTape');
    assert(!g.night);
    g.s.restorations.air.frequency = 5290;
    Airwaves.handle('swRecord');
    assert(tape.recording);
    assert(!protectedTape.recording);
    assert.equal(receiver.power, 95.75);
    assert.equal(radio.battery, 100);
    assert(g.listen(true));
    const mail = clone(g.s.messages);
    const label = tape.recording.copy;
    g.s.restorations.sites.cutter.name = caption;
    g.s.archive.notes.push({ p: g.s.p, copy: caption });
    reload();
    assert.equal(g.s.restorations.sites.cutter.name, caption);
    assert.equal(g.s.archive.notes.at(-1).copy, caption);
    const t = g.s.t;
    Airwaves.handle('swRecord');
    assert.equal(g.s.t, t);
    g.s.t = 22 * 60;
    assert(g.night);
    Airwaves.handle('swListen');
    assert.equal(g.s.t, 22 * 60);
    Airwaves.handle('swPlay', tape.n);
    assert.equal(g.s.restorations.air.last.copy, label);
    assert(g.s.restorations.air.last.playback);
    assert.equal(g.item(receiver.n).power, 94.05);
    assert.equal(g.item(radio.n).battery, 100);
    assert.deepEqual(g.s.messages, mail);
  });

  test('Tumbler repairs respect protection, preserve sea glass qualities and pay out at Mill Wharf', () => {
    clearPack();
    const a = g.s.restorations.sites.tumbler;
    go(a.p);
    const [bearings, wire] = stock({ bearings: 1, wire: 1 });
    wire.protected = true;
    Restoration.handle('rstFix', 'tumbler');
    assert.equal(a.parts.length, 0);
    assert(g.item(bearings.n));
    wire.protected = false;
    Restoration.handle('rstFix', 'tumbler');
    assert.deepEqual(a.parts[0].serials, [bearings.n, wire.n]);
    stock({ rubber: 1, resin: 1, plank: 1 });
    Restoration.handle('rstFix', 'tumbler');
    assert.equal(a.parts.length, 2);
    const glass = gear('seaglass', ['clear']);
    glass.colour = 'Cobalt blue';
    glass.marking = caption;
    const t = g.s.t;
    Restoration.handle('rstGlass');
    assert.equal(g.s.t, t);
    const stone = g.s.bag.find((o) => o.i === 'cabochon');
    assert.equal(stone.q, Math.round(100 * Stock.quality(glass)));
    assert(stone.traits.includes('clear'));
    assert(stone.from.includes('#' + glass.n));
    gear('wire');
    Restoration.handle('rstWire');
    const pendant = g.s.bag.find((o) => o.i === 'pendant');
    assert.equal(pendant.marking, caption);
    assert.equal(pendant.colour, glass.colour);
    assert.equal(pendant.bonuses.trade, 1);
    assert(pendant.from.includes('#' + stone.n));
    Restoration.handle('rstTrade');
    assert(g.item(pendant.n));
    go(g.world.marks[6]);
    pendant.protected = true;
    Restoration.handle('rstTrade');
    assert(g.item(pendant.n));
    pendant.protected = false;
    Restoration.handle('rstTrade');
    assert(!g.item(pendant.n));
    assert.equal(g.s.bag.filter((o) => o.i === 'cell').length, 2);
    assert.equal(g.s.bag.filter((o) => o.i === 'oil').length, 1);
  });

  // Jump only the tidal simulation, isolating it from hunger and thirst.
  const tide = (t) => {
    const previous = g.s.t;
    assert(t > previous);
    g.s.t = t;
    CoastLife.advance(g, previous);
  };
  const spring = () => {
    let low = CoastLife.nextLow(g);
    for (let n = 0; n < 40 && CoastLife.level(g, low) > -104; n++) low += 744;
    assert(CoastLife.level(g, low) <= -104);
    tide(low);
  };
  test('Both wrecks surface once and floodwater permits escape but stops new crossings', () => {
    clearPack();
    const shore = g.world.coastal;
    const p = [...shore.bars][0];
    spring();
    assert.equal(g.groundAt(p), 'u');
    go(p);
    tide(g.s.t + 372);
    assert.equal(g.groundAt(p), 'm');
    go(g.world.start);
    assert.equal(g.groundAt(p), 'w');
    for (const q of shore.wrecks) {
      spring();
      go(q);
      assert.equal(g.groundAt(q), 'u');
      CoastLife.handle('coastOpen', q);
      assert(g.s.coast.wrecks[q]);
      assert.equal(g.get(q).items.length, 3);
      const serial = g.s.serial;
      g.change(q, null);
      CoastLife.handle('coastOpen', q);
      assert.equal(g.s.serial, serial);
      assert(!g.get(q));
    }
  });
  test('Tide gauge needs power away from shore and creels wait for high tide without taking protected bait', () => {
    clearPack();
    tide(g.s.t + 372);
    const q = g.world.coastal.pools[0].find(
      (p) => !g.get(p) && g.groundAt(p) === 'm' && !g.s.coast.parcels[p] && !Restoration.occupies(g, p)
    );
    go(q);
    const pole = gear('tidepost'),
      dial = gear('buoyreader');
    CoastLife.handle('coastFit', q, 'tidepost');
    assert(!CoastLife.hasGauge(g));
    CoastLife.handle('coastFit', q, 'buoyreader');
    assert(CoastLife.hasGauge(g));
    go(g.world.home[0]);
    assert(!CoastLife.hasGauge(g));
    const radio = gear('radio');
    assert(CoastLife.hasGauge(g));
    go(g.world.marks[6]);
    assert(!CoastLife.hasGauge(g));
    radio.battery = 0;
    go(g.world.home[0]);
    assert(!CoastLife.hasGauge(g));
    go(q);
    CoastLife.handle('coastTake', q);
    assert(g.item(pole.n) && g.item(dial.n));
    const pot = gear('creel');
    pot.bonuses = { crab: 100 };
    const bait = gear('bait');
    bait.protected = true;
    CoastLife.handle('coastFit', q, 'creel');
    assert(!g.s.coast.pots[q]);
    const worm = gear('bait');
    CoastLife.handle('coastFit', q, 'creel');
    assert(!g.item(worm.n) && g.item(bait.n));
    CoastLife.handle('coastTake', q);
    assert(!g.item(pot.n));
    const due = g.s.coast.pots[q].due;
    tide(due);
    CoastLife.handle('coastTake', q);
    assert(g.item(pot.n));
    const catchItems = g.s.bag.filter((o) => o.i === 'crab');
    assert(catchItems.length >= 2 && catchItems.every((o) => o.b === due));
  });
  test('Player drift bundles survive six tides and reload with dry and soaked contents distinguished', () => {
    clearPack();
    const parcels = [];
    tide(g.s.t + 744);
    go(g.world.coastal.pools[0].find((q) => g.groundAt(q) === 'm'));
    assert(g.onWater());
    for (const i of ['pack', 'drybag']) {
      const pack = gear(i),
        rag = gear('cloth');
      if (rag.bagId !== pack.n) assert(g.moveItem(rag, pack));
      rag.protected = true;
      assert(!CoastLife.canDrift(g, pack));
      rag.protected = false;
      assert(CoastLife.castOff(g, pack));
      assert(!g.item(pack.n) && !g.item(rag.n));
      parcels.push({ bag: pack.n, contents: rag.n, i, mass: Stock.mass(rag) });
    }
    tide(g.s.t + 6 * 744);
    reload();
    for (const { bag, contents, i, mass } of parcels) {
      const [q] = Object.entries(g.s.coast.parcels).find(([, v]) => v.items?.some((o) => o.n === bag));
      spring();
      go(+q);
      CoastLife.handle('coastOpen', +q);
      assert(!g.s.coast.parcels[q]);
      const bundle = g.get(+q).items;
      assert.equal(bundle.length, 2);
      const rag = bundle.find((o) => o.n === contents);
      assert.equal(rag.bagId, bag);
      assert.equal(Stock.mass(rag), mass);
      assert.equal(rag.w > 0, i === 'pack');
    }
  });

  test('All three stages of piano restoration survive reloading', () => {
    clearPack();
    const p = +Object.entries(g.world.objects).find(([, f]) => f?.heirloom === 'piano')[0];
    beside(p);
    for (const supplies of [
      { wood: 2, cloth: 1 },
      { wire: 3, parts: 1 },
      { bone: 1, resin: 1 },
    ]) {
      stock(supplies);
      HistoryBook.handle('piano', p);
    }
    reload();
    assert.equal(g.get(p).tuned, 3);
    const before = g.s.t;
    HistoryBook.handle('piano', p);
    assert.equal(g.s.t - before, 4);
  });

  const hour = (h) => {
    g.s.t = 1440 * (Math.floor(g.s.t / 1440) + 1) + 60 * h;
  };
  test('Displayed lantern carries its longer runtime and switches off without wasting the rest', () => {
    clearPack();
    go(g.world.start);
    const p = g.s.p + 1;
    g.change(p, { k: 'table', decor: true });
    const light = gear('handlamp');
    light.bonuses = { fuel: 20 };
    assert(HomeLife.place(g, p, light.n));
    assert(!g.item(light.n));
    const start = g.s.t;
    assert(HomeLife.operateLamp(g, p, light.n, false));
    assert.equal(light.lanternUntil - start, 864);
    g.advance(23);
    assert(HomeLife.operateLamp(g, p, light.n, false));
    assert.equal(light.remainingLight, 840);
  });

  let switchboard;
  test('All three quay projects preserve component bonuses, consume the fullest bank at nine tiles and recharge in daylight', () => {
    clearPack();
    hour(8);
    const p = g.world.marks[2];
    go(p);
    const standing = g.s.standing[0];
    stock({ cable: 2, wood: 3, nails: 2 });
    HistoryBook.handle('powerQuay');
    const a = g.s.archive.grid[0];
    assert.equal(a.stage, 1);
    gear('fuse', ['precise']);
    stock({ circuit: 1, lamp: 1 });
    HistoryBook.handle('powerQuay');
    assert.equal(a.stage, 2);
    assert.equal(a.bonuses.boardTime, 60);
    switchboard = clone(a);
    assert.equal(g.s.standing[0], standing + 1);
    gear('panel', ['clear']);
    stock({ panel: 1, wire: 3, parts: 2 });
    HistoryBook.handle('powerQuay');
    HistoryBook.handle('powerQuay');
    assert.equal(a.stage, 3);
    assert.equal(a.bonuses.solarGain, 20);
    assert.equal(a.inputs.length, 17);
    assert.equal(g.s.bag.filter((o) => o.i === 'pennant').length, 1);
    const bank = (distance, charge) => {
      const q = p + distance;
      assert.equal(range(p, q), distance);
      g.change(q, { k: 'battery', charge, built: true, items: [] });
      g.s.stations.push(q);
      return g.get(q);
    };
    const far = bank(10, 5),
      b = bank(9, 3),
      c = bank(1, 1);
    hour(22);
    const advance = (dt) => {
      const from = g.s.t;
      g.s.t += dt;
      HistoryBook.advance(g, from);
    };
    advance(60);
    assert.equal(a.reserve, 240);
    assert.equal(far.charge, 5);
    assert.equal(b.charge, 2);
    assert.equal(c.charge, 1);
    hour(12);
    advance(60);
    assert.equal(a.reserve, 348);
  });

  test('East Pier beacon needs reserve, adds sight locally in darkness and recharges by day', () => {
    clearPack();
    const a = g.s.restorations.sites.light;
    go(a.p);
    const steps = [
      { brickwork: 2, ingot: 1, plank: 3 },
      { bearings: 2, parts: 2, oil: 2 },
      { lens: 3, resin: 2, glass: 2 },
      { accumulator: 1, cable: 2, fuse: 2, coil: 1 },
      { circuit: 2, wire: 2, cable: 1 },
      { panel: 2, cable: 2, ingot: 1 },
    ];
    for (const parts of steps) {
      stock(parts);
      Restoration.handle('rstFix', 'light');
    }
    assert.equal(a.parts.length, 6);
    hour(21);
    const radio = gear('wireless');
    g.s.restorations.air.frequency = 7180;
    a.reserve = 0;
    Airwaves.handle('swListen');
    assert.equal(radio.power ?? 100, 100);
    assert.equal(Restoration.light(g), 0);
    const battery = a.p + 1;
    g.change(battery, { k: 'battery', charge: 2, built: true, items: [] });
    g.s.stations.push(battery);
    const start = g.s.t;
    g.advance(60);
    assert.equal(g.s.t, start + 60);
    assert.equal(g.get(battery).charge, 1);
    assert.equal(a.reserve, 300);
    assert.equal(Restoration.light(g), 4);
    Airwaves.handle('swListen');
    assert.equal(g.s.restorations.air.last.khz, 7180);
    go(g.world.marks[22]);
    assert.equal(Restoration.light(g), 0);
    hour(12);
    const before = a.reserve;
    g.advance(60);
    assert.equal(a.reserve, before + 120);
    go(a.p);
    assert.equal(Restoration.light(g), 0);
  });

  test('East Pier backup cells retain their serial and remaining charge independently of the bank', () => {
    clearPack();
    const lamp = g.s.restorations.sites.light;
    go(lamp.p);
    hour(12);
    lamp.reserve = 1440;
    const first = gear('cell'),
      other = gear('cell');
    first.cellCharge = 50;
    const change = (expected, n) =>
      Restoration.perform(g, { action: 'rstFill', key: 'light', part: 6, expected, n });
    assert.equal(lamp.fittedCell, null);
    assert(change(0, first.n));
    assert(!g.item(first.n));
    assert.equal(lamp.reserve, 1440);
    assert.equal(Restoration.lightReserve(lamp), 1800);
    assert(!change(0, other.n));
    assert(g.item(other.n));

    hour(21);
    lamp.reserve = 5;
    g.get(lamp.p + 1).charge = 0;
    g.advance(185);
    assert.equal(lamp.reserve, 0);
    assert.equal(Restoration.light(g), 4);
    assert.equal(Math.round(Restoration.lightReserve(lamp)), 180);
    reload();
    assert(change(first.n, other.n));
    assert.equal(Stock.cellPercent(g.item(first.n)), 25);
    assert(!change(first.n, 0));
    assert(change(other.n, 0));
    assert(Stock.cellCharge(g.item(other.n)) < 100);
    assert.equal(Restoration.light(g), 0);
  });

  test('All service records persist, including cycle dynamo, parked dinghy and powered polisher', () => {
    clearPack();
    const { cycle, cutter, tumbler } = g.s.restorations.sites;
    go(cycle.p);
    for (const req of [
      { oil: 1, chain: 1 },
      { rubber: 1, tape: 1 },
      { leather: 2, cord: 2, wire: 1 },
      { coil: 1, bearings: 1, wire: 1 },
    ]) {
      stock(req);
      Restoration.handle('rstFix', 'cycle');
    }
    assert.equal(cycle.parts.length, 4);
    const receiver = gear('wireless');
    receiver.power = 20;
    const road = (q) => 'drbc'.includes(g.world.ground[q]);
    const p = [cycle.p, ...neighbours(cycle.p)].find(road);
    go(p);
    Restoration.handle('rstRide', 'cycle');
    assert(Restoration.riding(g));
    const q = neighbours(p).find(road);
    assert(Number.isInteger(q));
    for (let n = 0; n < 10; n++) Restoration.move(g, n % 2 ? p : q);
    assert.equal(receiver.power, 21);
    receiver.fittedCell = null;
    receiver.power = 0;
    for (let n = 0; n < 10; n++) Restoration.move(g, n % 2 ? p : q);
    assert.equal(receiver.power, 0);
    const off = neighbours(p).find((v) => !road(v)) ?? neighbours(q).find((v) => !road(v));
    Restoration.move(g, off);
    assert(!Restoration.riding(g));
    assert.equal(cycle.p, p);
    clearPack();
    go(cutter.p);
    for (const req of [
      { plank: 3, nails: 2 },
      { resin: 3, cloth: 2, rope: 1 },
      { plank: 2, scrap: 1, parts: 1 },
    ]) {
      stock(req);
      Restoration.handle('rstFix', 'cutter');
    }
    assert.equal(cutter.parts.length, 3);
    Restoration.handle('rstRide', 'cutter');
    assert(Restoration.boat(g));
    Restoration.handle('rstRide', 'cutter');
    assert(!Restoration.boat(g));
    go(tumbler.p);
    Restoration.handle('rstStrip');
    stock({ coil: 1, belt: 1, fuse: 1 });
    Restoration.handle('rstFix', 'tumbler');
    assert.equal(tumbler.parts.length, 3);
    assert(g.s.bag.some((o) => o.i === 'coil'));
    assert(!g.s.bag.some((o) => o.i === 'motor'));
    const b = tumbler.p + 1;
    g.change(b, { k: 'battery', charge: 1, built: true, items: [] });
    g.s.stations.push(b);
    const glass = gear('seaglass');
    const start = g.s.t;
    Restoration.handle('rstGlass');
    assert.equal(g.s.t, start);
    const polished = g.s.bag.find((o) => o.i === 'cabochon' && o.from.includes('#' + glass.n));
    assert.equal(polished.q, Math.round(100 * Stock.quality(glass)) + 5);
    assert.equal(g.get(b).charge, 0);
    const saved = clone(g.s.restorations.sites);
    reload();
    assert.deepEqual(g.s.restorations.sites, saved);
  });

  test('An escaped trophy can be caught again after two hours, retaining its measurements and marking', () => {
    clearPack();
    const p = g.world.coastal.pools[0].find((q) => neighbours(q).some((v) => g.world.ground[v] === 'w'));
    go(p);
    const rod = gear('rod'),
      rig = gear('leger'),
      lure = gear('lure');
    g.s.coast.rig = rig.n;
    const cast = () => {
      const f = { target: 'cod', dist: 38, rig: 'leger', force: 8, strain: 38 };
      CoastLife.hooked(g, f, 'lure');
      return f;
    };
    // Look for a trophy by sampling the deterministic bite stream.
    let f;
    for (let j = 0; j < 300; j++) {
      f = cast();
      if (f.specimen.trophy) break;
      g.advance(1);
    }
    assert(f.specimen.trophy);
    g.s.line = f;
    g.reel('cut');
    const lost = Object.values(g.s.coast.escaped)[0];
    assert.equal(lost.due, g.s.t + 120);
    assert.equal(lost.times, 1);
    g.advance(119);
    assert(!cast().specimen.trophy);
    reload();
    g.advance(1);
    for (let n = 0; n < 20; n++) {
      if (!g.cast('lure')) continue;
      if (g.s.line.specimen.trophy) break;
      g.reel('cut');
    }
    assert.equal(g.s.line.specimen.marking, f.specimen.marking);
    assert.equal(g.s.line.specimen.escapes, 1);
    for (const id of [rod.n, rig.n, lure.n]) assert(g.item(id).d < 100);
    for (let j = 0; j < 80 && g.s.line; j++) {
      const tension = g.s.line.force + g.s.line.strain;
      g.reel(tension < 76 ? 'reel' : tension < 100 ? 'hold' : 'ease');
    }
    const record = g.s.coast.records.cod;
    assert.equal(record.mark, f.specimen.marking);
    assert.equal(g.s.coast.ledger[0].n, record.n);
    const catchItem = g.item(record.n);
    assert.equal(Stock.mass(catchItem), f.specimen.catchGrams);
    assert.equal(Stock.volumeOf(catchItem), f.specimen.catchMl);
    assert.equal(Object.keys(g.s.coast.escaped).length, 0);
    assert.match(CoastLife.fishingInfo(g, false), /Recently fished/);
    tide(g.s.t + 600);
    assert.match(CoastLife.fishingInfo(g, false), /Rested water/);
  });

  // One action may consume multiple units. The fullest linked bank can change
  // during the night, so the original bank cannot be used for every draw.
  function overnight(site, banks, advance, expected) {
    hour(21);
    const t = g.s.t;
    const trial = (step) => {
      g.s.t = t;
      for (const bank of banks) bank.charge = 1;
      site.reserve = 0;
      for (let n = 0; n < 480; n += step) {
        g.s.t += step;
        advance(g, g.s.t - step);
      }
      return { charge: banks.reduce((sum, b) => sum + b.charge, 0), reserve: Math.round(site.reserve) };
    };
    const short = trial(1);
    assert.deepEqual(short, { charge: 0, reserve: expected });
    assert.deepEqual(trial(480), short);
  }

  test('A stage-two quay draws from both banks during an eight-hour night', () => {
    const p = g.world.marks[2];
    const roof = g.s.archive.grid[0];
    try {
      g.s.archive.grid[0] = switchboard;
      overnight(switchboard, [g.get(p + 9), g.get(p + 1)], HistoryBook.advance, 120);
    } finally {
      g.s.archive.grid[0] = roof;
    }
  });

  test('A stage-three quay draws from both banks during an eight-hour night', () => {
    const p = g.world.marks[2];
    overnight(g.s.archive.grid[0], [g.get(p + 9), g.get(p + 1)], HistoryBook.advance, 120);
  });

  test('An eight-hour night at East Pier uses both linked banks just like minute steps', () => {
    const lamp = g.s.restorations.sites.light;
    g.change(lamp.p + 2, { k: 'battery', charge: 1, built: true, items: [] });
    g.s.stations.push(lamp.p + 2);
    overnight(lamp, [g.get(lamp.p + 1), g.get(lamp.p + 2)], Restoration.advance, 240);
  });

  console.log(checks + ' checks, ' + failed + ' failed');
  process.exitCode = failed ? 1 : 0;
})();
