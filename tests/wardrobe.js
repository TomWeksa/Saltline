// Run with node tests/wardrobe.js. Each test has its own world and save.
(function wardrobe() {
  'use strict';
  if (typeof Journey === 'undefined') require('./model');
  const assert = require('node:assert/strict');
  const { id, W } = Coast;
  let passed = 0;
  function game(version = 3) {
    const g = new Journey(3, null, undefined, version);
    g.s.beasts = [];
    g.s.rules = { peace: true };
    return g;
  }
  function test(name, run) {
    run();
    console.log('ok ' + ++passed + ' · ' + name);
  }
  const item = (g, kind, wet = 0) => g.create(kind, 'Wardrobe', 100, 100, wet);
  function reload(g) {
    const data = JSON.parse(JSON.stringify(g.snapshot()));
    return new Journey(data.seed, data);
  }
  function rack(g, p) {
    // Timber and the full starter load together exceed the satchel.
    if (g.equipped('bag')?.i !== 'pack') assert(g.give(item(g, 'pack')));
    for (const [kind, n] of Object.entries(Stock.structures.clothesRack[2]))
      for (let i = 0; i < n; i++) assert(g.give(item(g, kind)));
    assert(g.build('clothesRack', p));
    const f = g.get(p);
    assert.equal(f.action, 'clothesRack');
    assert.deepEqual(f.items, []);
    return f;
  }
  function bare(g) {
    g.s.kit = {};
    g.s.bag = [];
  }
  function dressed(g, kind, wet) {
    const o = item(g, kind, wet);
    g.s.bag.push(o);
    g.s.kit[Stock.defs[kind].slot] = o.n;
    return o;
  }
  function store(g, p, ...items) {
    const f = { k: 'chest', action: 'store', items, wet: 0 };
    g.change(p, f);
    return f;
  }
  function inventory(g, ...stores) {
    const { t, serial, kit, bag, piles } = g.s;
    return JSON.stringify([t, serial, kit, bag, piles, ...stores.map((f) => f.items)]);
  }

  test('Searching the cottage unlocks a change of clothes and keeps the original finds', () => {
    const g = game(),
      lot = g.world.lots[9],
      p = id(lot.X + 1, lot.Y + lot.height - 2);
    g.s.p = p + 1;
    g.reveal();
    assert.equal(g.get(p).k, 'suitcase');
    assert(!new Wardrobe(g, p).stores.has(p));
    assert(g.search(p));
    const f = g.get(p);
    const find = (i) => f.items.find((o) => o.i === i);
    for (const i of ['linen', 'shard', 'watch', 'cardigan', 'socks']) assert(find(i), i);
    const body = find('cardigan'),
      feet = find('socks'),
      coat = g.equipped('body'),
      knife = g.equipped('hand');
    const w = new Wardrobe(g, p);
    const home = { ...w.current(), body: Wardrobe.ref(body), feet: Wardrobe.ref(feet) };
    assert.equal(w.destination(home), p);
    assert(w.wear(home));
    assert.equal(g.equipped('body'), body);
    assert.equal(g.equipped('feet'), feet);
    assert.equal(g.equipped('hand'), knife);
    assert(f.items.includes(coat) && coat.deposited);
    assert(!find('cardigan') && !find('socks'));
    const saved = reload(g),
      luggage = saved.get(p);
    const outside = new Wardrobe(saved);
    assert.deepEqual(outside.current(), home);
    const original = luggage.items.find((o) => o.n === coat.n);
    assert(original);
    const outdoors = { ...outside.current(), body: Wardrobe.ref(original), feet: null };
    assert.equal(outside.destination(outdoors), p);
    assert(outside.wear(outdoors));
    assert.equal(saved.equipped('body'), original);
    assert(!original.deposited);
    assert.deepEqual(new Wardrobe(saved).current(), outdoors);
    const replacement = item(saved, 'cardigan');
    luggage.items.unshift(replacement);
    const preview = new Wardrobe(saved, p);
    assert.equal(preview.plan(home).incoming.find(({ o }) => o.i === 'cardigan').o.n, body.n);
    assert.equal(preview.plan(home).error, '');
    // Move the actual cardigan away after the preview. A lookalike must
    // never satisfy the chosen reference, and the socks must stay put too.
    const index = luggage.items.findIndex((o) => o.n === body.n);
    assert(index >= 0);
    luggage.items.splice(index, 1);
    const before = inventory(saved, luggage);
    assert.equal(preview.wear(home, p), false);
    assert.equal(inventory(saved, luggage), before);
    assert(new Wardrobe(saved, p).plan(home).error);
    assert(new Wardrobe(saved, p).wear({ ...home, body: Wardrobe.ref(replacement) }));
    assert.equal(saved.equipped('body'), replacement);
  });

  test('An older save recovers dampness and rejects unavailable garments without changing clothes', () => {
    const g = game(2);
    bare(g);
    const knit = dressed(g, 'jumper', 80);
    const data = JSON.parse(JSON.stringify(g.snapshot()));
    delete data.damp;
    const saved = new Journey(data.seed, data);
    assert.equal(saved.s.worldVersion, 2);
    assert.equal(saved.equipped('body').n, knit.n);
    assert(saved.s.damp > 0 && saved.s.damp < 80);
    assert.equal(saved.comfort().moisture, 'Wet through');
    for (const i of ['cardigan', 'socks']) assert(Stock.plans.some((r) => r.i === i && r.at === 'Hand'));
    const p = saved.s.p + 1;
    const dry = item(saved, 'jumper'),
      wet = item(saved, 'cardigan', 60),
      broken = item(saved, 'cardigan');
    broken.d = 0;
    const f = store(saved, p, broken, wet, dry);
    const w = new Wardrobe(saved, p);
    const home = { ...w.current(), body: Wardrobe.ref(dry) };
    assert(w.plan({ ...home, body: Wardrobe.ref(broken) }).error);
    assert(w.plan({ ...home, feet: home.body }).error);
    assert(w.plan({ body: home.body }).error);
    assert(w.plan({ ...home, body: { n: dry.n, i: 'cardigan' } }).error);
    f.lock = true;
    const before = inventory(saved, f);
    assert.equal(w.wear(home), false);
    assert.equal(inventory(saved, f), before);
    f.lock = false;
    assert(w.wear(home));
    assert.equal(saved.equipped('body'), dry);
    assert(f.items.some((o) => o.n === knit.n));
    assert.equal(saved.comfort().moisture, 'Wet');
    // A dry layer immediately removes wet contact, but Mae needs a few
    // minutes by the fire before she feels dry again.
    const fire = saved.conditions('work', { weather: 'clear', temp: 15, sun: true }, true);
    assert(saved.comfort(fire).drying);
    saved.advanceDamp(fire, 5);
    assert.equal(saved.comfort(fire).moisture, 'Damp');
    saved.advanceDamp(fire, 20);
    assert.equal(saved.comfort(fire).moisture, 'Dry');
    assert.equal(saved.comfort(fire).warmth, 'Snuggly');
    saved.s.heat = 30;
    assert.equal(saved.comfort(fire).warmth, 'Cold');
  });

  test('The equipped bag must fit all clothes coming off after the swap', () => {
    const g = game();
    bare(g);
    const jacket = dressed(g, 'vest'),
      boots = dressed(g, 'boots');
    const bag = dressed(g, 'pack');
    const pack = (o) => {
      assert(g.give(o));
      return o;
    };
    // Variable-sized catches let the test straddle a capacity by just 1 ml.
    const volume = Stock.volumeOf(jacket) + Stock.volumeOf(boots);
    const catchInPack = pack({
      ...item(g, 'fish'),
      catchMl: g.bagLoad(bag).capacity - volume + 1,
      catchGrams: 250,
    });
    const body = pack(item(g, 'cardigan')),
      socks = pack(item(g, 'socks'));
    const w = new Wardrobe(g),
      set = { ...w.current(), body: Wardrobe.ref(body), feet: Wardrobe.ref(socks) },
      before = inventory(g);
    assert(w.plan(set, -1).error);
    assert.equal(w.wear(set, -1), false);
    assert.equal(inventory(g), before);
    catchInPack.catchMl--;
    const grams = g.grams(g.s.bag);
    assert.equal(w.plan(set, -1).error, '');
    assert(w.wear(set, -1));
    assert.equal(g.grams(g.s.bag), grams);
    assert.equal(g.bagLoad(bag).used, g.bagLoad(bag).capacity);
    for (const o of [jacket, boots]) assert.equal(o.bagId, bag.n);
    for (const o of [body, socks]) assert(g.worn(o) && !o.bagId);
  });

  test('A change of clothes can use space freed in three separate bags without moving other contents', () => {
    const g = game();
    bare(g);
    const knit = dressed(g, 'cardigan'), boots = dressed(g, 'boots'), mask = dressed(g, 'mask');
    const bags = ['sling', 'pack', 'drybag'].map((i) => item(g, i));
    for (const bag of bags) assert(g.give(bag));
    // Only the first bag fits the boots. A greedy choice for the smaller
    // cardigan would block the change. The socks free up the third bag.
    const spaces = [Stock.volumeOf(boots), Stock.volumeOf(knit), Stock.volumeOf(mask) - 1];
    const ballast = bags.map((bag, i) => ({
      ...item(g, 'fish'),
      bagId: bag.n,
      catchMl: g.bagLoad(bag).capacity - spaces[i],
      catchGrams: 250,
    }));
    const socks = { ...item(g, 'socks'), bagId: bags[2].n };
    g.s.bag.push(...ballast, socks);
    const w = new Wardrobe(g);
    const set = { body: null, feet: Wardrobe.ref(socks), head: null, face: null };
    const before = inventory(g);
    assert(w.plan(set, -1).error);
    assert(!w.wear(set, -1));
    assert.equal(inventory(g), before);
    ballast[2].catchMl--;
    const plan = w.plan(set, -1);
    assert.equal(plan.error, '');
    assert.equal(plan.bags.get(boots.n), bags[0]);
    assert.equal(plan.bags.get(knit.n), bags[1]);
    assert.equal(plan.bags.get(mask.n), bags[2]);
    assert(w.wear(set, -1));
    assert(g.worn(socks));
    const saved = reload(g);
    for (const [i, o] of [boots, knit, mask].entries()) {
      const bag = saved.item(bags[i].n);
      assert.equal(saved.item(o.n).bagId, bag.n);
      assert.equal(saved.item(ballast[i].n).bagId, bag.n);
      assert.equal(saved.bagLoad(bag).used, saved.bagLoad(bag).capacity);
    }
  });

  test('Exchanging with storage checks net weight, including a pack already at its limit', () => {
    const g = game(),
      p = g.s.p + 1;
    bare(g);
    const top = dressed(g, 'cardigan'),
      socks = dressed(g, 'socks');
    const frame = item(g, 'frame'),
      jacket = item(g, 'vest'),
      waders = item(g, 'waders');
    const f = store(g, p, jacket, waders);
    const limit = g.maxKg * 1000;
    const ballast = item(g, 'fish');
    ballast.bagId = frame.n;
    ballast.catchMl = ballast.catchGrams = limit + 1 - g.grams([frame, jacket, waders]);
    g.s.bag.push(frame, ballast);
    g.s.kit.bag = frame.n;
    const w = new Wardrobe(g, p),
      set = { ...w.current(), body: Wardrobe.ref(jacket), feet: Wardrobe.ref(waders) },
      plan = w.plan(set);
    assert.equal(plan.grams, limit + 1);
    assert(plan.error);
    const before = inventory(g, f);
    assert.equal(w.wear(set), false);
    assert.equal(inventory(g, f), before);
    ballast.catchGrams--;
    assert.equal(w.plan(set).grams, limit);
    assert(w.wear(set));
    assert.equal(g.grams(g.s.bag), limit);
    assert.deepEqual(f.items, [top, socks]);
    const back = new Wardrobe(g, p);
    assert(back.wear({ ...back.current(), body: Wardrobe.ref(top), feet: Wardrobe.ref(socks) }));
    assert.equal(g.equipped('body'), top);
    assert.equal(g.equipped('feet'), socks);
    assert.deepEqual(f.items, [jacket, waders]);
  });

  test('Taking off the last garment leaves the hauling belt and knife in place', () => {
    const g = game(),
      coat = g.equipped('body'),
      knife = g.equipped('hand');
    const belt = dressed(g, 'harness'),
      w = new Wardrobe(g);
    const before = inventory(g);
    assert.equal(w.wear({ body: null }, -1), false);
    assert.equal(w.wear(w.current(), -1), false);
    assert.equal(inventory(g), before);
    const remove = { ...w.current(), body: null };
    assert(w.wear(remove, -1));
    assert.deepEqual(new Wardrobe(g).current(), { body: null, feet: null, head: null, face: null });
    assert(g.s.bag.includes(coat) && g.container(coat.bagId));
    assert.equal(g.equipped('waist'), belt);
    assert.equal(g.equipped('hand'), knife);
  });

  test('A full rack accepts a net swap and refuses a fifth garment without removing anything', () => {
    const g = game(),
      p = g.s.p + 1,
      f = rack(g, p);
    const coat = g.equipped('body'),
      shoes = dressed(g, 'boots'),
      hood = dressed(g, 'hood'),
      mask = dressed(g, 'mask');
    const spare = [item(g, 'cardigan'), item(g, 'socks'), item(g, 'jumper'), item(g, 'poncho')];
    for (const o of spare) {
      assert(g.give(o));
      assert(new Wardrobe(g).transfer(o.n, p, true));
    }
    const w = new Wardrobe(g, p);
    assert.equal(f.items.length, 4);
    assert.equal(w.racks().find(([q]) => q === p)?.[1], f);
    const before = inventory(g, f);
    assert.match(w.transferError(coat.n, p, true), /full/i);
    assert(!w.transfer(coat.n, p, true));
    const change = { ...w.current(), body: Wardrobe.ref(spare[0]) };
    const overflow = { ...change, feet: null };
    assert(w.plan(overflow).error);
    assert(!w.wear(overflow));
    assert.equal(inventory(g, f), before);
    const plan = w.plan(change);
    assert.equal(plan.hanging, 4);
    assert.equal(plan.error, '');
    assert(w.wear(change));
    assert.deepEqual(f.items, [coat, ...spare.slice(1)]);
    assert.equal(g.equipped('body'), spare[0]);
    assert.equal(g.equipped('feet'), shoes);
    assert.equal(g.equipped('head'), hood);
    assert.equal(g.equipped('face'), mask);
    assert(!g.s.bag.includes(coat));
    assert(!g.dismantle(p));
  });

  test('Each rack peg exchanges one garment and rechecks both identities before moving either piece', () => {
    const g = game(),
      p = g.s.p + 1,
      f = rack(g, p);
    const jacket = g.equipped('body'),
      boots = dressed(g, 'boots');
    const socks = item(g, 'socks', 57),
      knit = item(g, 'jumper', 20),
      spare = item(g, 'socks');
    f.items.push(socks, knit, spare);
    const w = new Wardrobe(g, p);
    const before = inventory(g, f);
    assert(!w.exchange(socks.n, p, jacket.n));
    assert(!w.exchange(socks.n, p, 0));
    assert(!w.exchange(boots.n, p, boots.n));
    assert(!w.wear({ ...w.current(), feet: Wardrobe.ref(socks), body: Wardrobe.ref(knit) }, p));
    assert.equal(inventory(g, f), before);
    assert(w.exchange(knit.n, p, jacket.n));
    assert.equal(g.equipped('body'), knit);
    assert.equal(g.equipped('feet'), boots);
    assert.deepEqual(f.items, [socks, jacket, spare]);
    assert(!w.exchange(knit.n, p, jacket.n));
    assert(w.exchange(socks.n, p, boots.n));
    assert.equal(g.equipped('feet').w, 57);
    assert.equal(g.equipped('body').w, 20);
    assert.deepEqual(f.items, [boots, jacket, spare]);
    const hood = item(g, 'hood');
    f.items.push(hood);
    assert(w.exchange(hood.n, p, 0));
    assert.equal(g.equipped('head'), hood);
    assert.equal(f.items.length, 3);
  });

  test('Clothes require a bag, and changing socks can reuse the space the new pair occupied', () => {
    const g = game();
    bare(g);
    const knit = dressed(g, 'cardigan'),
      socks = dressed(g, 'socks'),
      knife = dressed(g, 'knife');
    let w = new Wardrobe(g);
    const remove = { ...w.current(), body: null, feet: null };
    const before = inventory(g);
    assert(!w.wear(remove, -1));
    assert.equal(inventory(g), before);
    const bag = dressed(g, 'sling');
    const spare = item(g, 'socks');
    assert(g.give(spare));
    const { used, capacity } = g.bagLoad(bag);
    assert(g.give({ ...item(g, 'fish'), catchMl: capacity - used }));
    w = new Wardrobe(g);
    assert(w.wear({ ...w.current(), feet: Wardrobe.ref(spare) }, -1));
    assert.equal(socks.bagId, bag.n);
    assert.equal(g.equipped('body'), knit);
    assert.equal(g.equipped('feet'), spare);
    assert.equal(g.equipped('hand'), knife);
    assert.equal(g.bagLoad(bag).used, capacity);
  });

  test('Only garments can hang, worn and packed pieces keep their identity, and taking down uses a bag', () => {
    const g = game(),
      p = g.s.p + 1;
    bare(g);
    const f = rack(g, p),
      pack = g.equipped('bag'),
      knit = dressed(g, 'jumper', 70),
      socks = item(g, 'socks', 35),
      wood = item(g, 'wood');
    for (const o of [socks, wood]) assert(g.give(o));
    assert.equal(socks.bagId, pack.n);
    const w = new Wardrobe(g, p);
    assert.equal(w.transferError(socks.n, p, true), '');
    assert(!w.transfer(wood.n, p, true));
    assert(!w.transfer(pack.n, p, true));
    assert(!g.stash(p, wood));
    assert(!g.stash(p, socks));
    assert(w.transfer(knit.n, p, true));
    assert(!g.equipped('body'));
    assert(w.transfer(socks.n, p, true));
    assert.deepEqual(f.items, [knit, socks]);
    assert(!socks.bagId);
    assert(!g.stock().includes(knit) && !g.ingredients({ socks: 1 }));
    const before = inventory(g, f);
    assert(!g.search(p));
    assert(!g.take(p, socks.n));
    assert(!w.transfer(socks.n, p, true));
    assert(!w.transfer(wood.n, p, false));
    assert.equal(inventory(g, f), before);
    assert(w.transfer(socks.n, p, false));
    assert.equal(g.item(socks.n), socks);
    assert.equal(socks.bagId, pack.n);
    assert(!g.worn(socks));
    assert(!w.transfer(socks.n, p, false));
    assert.deepEqual(f.items, [knit]);
    // Fill every possible destination before taking down the last item.
    for (const b of g.containers()) {
      const { capacity, used } = g.bagLoad(b);
      if (capacity > used)
        g.s.bag.push({ ...item(g, 'fish'), bagId: b.n, catchGrams: 250, catchMl: capacity - used });
    }
    const full = inventory(g, f);
    assert.match(new Wardrobe(g, p).transferError(knit.n, p, false), /more space/i);
    assert(!w.transfer(knit.n, p, false));
    assert.equal(inventory(g, f), full);
    // The same peg can be worn without passing through a full bag.
    assert(w.exchange(knit.n, p, 0));
    assert.equal(g.equipped('body'), knit);
    assert.equal(knit.w, 70);
  });

  test('Taking clothing from a rack uses an available third bag and returns the same garment', () => {
    const g = game(), p = g.s.p + 1;
    bare(g);
    const f = rack(g, p);
    for (const i of ['sling', 'drybag']) assert(g.give(item(g, i)));
    const bags = g.containers();
    for (const bag of bags.slice(0, 2)) {
      const { capacity, used } = g.bagLoad(bag);
      g.s.bag.push({ ...item(g, 'fish'), bagId: bag.n, catchMl: capacity - used, catchGrams: 250 });
    }
    const coat = item(g, 'coat', 43);
    f.items.push(coat);
    const w = new Wardrobe(g, p);
    assert.equal(w.rackMove(coat.n, p, false).bag, bags[2]);
    assert(w.transfer(coat.n, p, false));
    assert.equal(coat.bagId, bags[2].n);
    assert(w.transfer(coat.n, p, true));
    assert.deepEqual(f.items, [coat]);
    assert.equal(coat.bagId, undefined);
  });

  test('A rack can still swap two matching garments when all bags are on the ground', () => {
    const g = game();
    const p = g.s.p + 1;
    const f = rack(g, p);
    const coat = g.equipped('body');
    const knit = item(g, 'cardigan', 48);
    assert(g.give(knit));
    assert(new Wardrobe(g).transfer(knit.n, p, true));
    for (const bag of g.containers()) assert(g.drop(bag));
    const w = new Wardrobe(g, p);
    const before = inventory(g, f);
    assert.match(w.transferError(knit.n, p, false), /equip a bag/i);
    assert(!w.transfer(knit.n, p, false));
    assert.equal(inventory(g, f), before);
    assert(w.exchange(knit.n, p, coat.n));
    assert.equal(g.equipped('body'), knit);
    assert.equal(knit.w, 48);
    assert.deepEqual(f.items, [coat]);
    assert(!g.equipped('bag'));
  });

  test('Dragging a loaded rack through rain and reloading in transit keeps the same clothes', () => {
    const g = game(),
      p = g.s.p + 1,
      f = rack(g, p);
    const socks = item(g, 'socks');
    assert(g.give(socks));
    const preview = new Wardrobe(g, p);
    assert(preview.transfer(socks.n, p, true));
    const weather = { ...g.climate(), weather: 'rain' };
    g.climate = () => weather;
    assert(!HomeLife.rackEnvironment(g, p).sheltered);
    assert(g.haulFixture(p));
    assert.equal(g.s.haul.object, f);
    assert(!g.clothesRacks.has(p));
    assert(!preview.transfer(socks.n, p, false));
    assert(!socks.w && socks.t === g.s.t);
    const saved = reload(g);
    const moving = saved.s.haul.object;
    assert.deepEqual(moving.items, [socks]);
    assert(saved.setDown(p));
    assert.equal(saved.clothesRacks.get(p), moving);
    assert.equal(saved.get(p).action, 'clothesRack');
    const placed = reload(saved),
      w = new Wardrobe(placed, p);
    assert.equal(w.pieces.get(socks.n).p, p);
    assert(w.transfer(socks.n, p, false));
    assert.equal(placed.item(socks.n).n, socks.n);
    assert(placed.dismantle(p));
  });

  test('Warm socks offer no protection against sharp scrap', () => {
    for (const feet of ['socks', 'boots']) {
      const g = game(),
        p = g.s.p + 1;
      bare(g);
      const pair = dressed(g, feet);
      assert.equal(Stock.hardSoles(pair), feet === 'boots');
      assert(!Stock.hardSoles({ ...pair, d: 0 }));
      g.world.ground[p] = 'j';
      g.change(p, null);
      assert(g.step(p));
      assert.equal(g.s.hp < 100, feet === 'socks');
      assert.equal(g.s.bleed > 0, feet === 'socks');
    }
  });

  test('Drying depends on airflow, roof gaps, nearby fire and whole-building heat', () => {
    const g = game(),
      lot = g.world.lots[9];
    g.s.bases[lot.key] = { roof: true, shutters: true };
    g.restoreBase(lot);
    const near = id(lot.X + 1, lot.Y + 1),
      far = id(lot.X + lot.width - 2, lot.Y + 1),
      outside = near - 2 * W;
    g.s.p = far + W;
    g.reveal();
    bare(g);
    const knit = dressed(g, 'jumper', 80),
      distant = item(g, 'jumper', 80),
      acrossWall = item(g, 'jumper', 80);
    const chest = store(g, near, item(g, 'cardigan'), item(g, 'socks'));
    store(g, far, distant);
    const exterior = store(g, outside, acrossWall);
    g.change(near + 1, { k: 'fire', action: 'fire' });
    // Compare identical knits by the same fire, in the far corner and in a leak.
    const hang = (p, wet) => {
      const o = item(g, 'jumper', wet);
      g.change(p, { k: 'clothesRack', action: 'clothesRack', built: true, items: [o] });
      return o;
    };
    const hanging = hang(near + W, 80),
      corner = hang(far - 1, 80),
      gap = near + W + 1;
    const exposed = hang(gap, 40);
    delete g.world.roofs[gap];
    lot.holes++;
    const weather = { ...g.climate(), weather: 'rain' };
    g.climate = () => weather;
    assert(g.dryingFire(near) && !g.dryingFire(far));
    assert(HomeLife.rackEnvironment(g, near + W).heat);
    assert(!HomeLife.rackEnvironment(g, far - 1).heat);
    const leak = HomeLife.rackEnvironment(g, gap);
    assert(!leak.heat && leak.wet > 0 && g.roofGap(gap));
    assert(Coast.range(outside, near + 1) <= 2 && !g.dryingFire(outside));
    const w = new Wardrobe(g, near);
    assert(w.stores.has(near) && w.stores.has(far) && !w.stores.has(outside));
    assert(
      w.wear({ ...w.current(), body: Wardrobe.ref(chest.items[0]), feet: Wardrobe.ref(chest.items[1]) })
    );
    assert.equal(chest.items[0], knit);
    g.advance(30);
    const view = new Wardrobe(g, near);
    g.freshen(exterior);
    assert.equal(view.pieces.get(knit.n).o, knit);
    assert(knit.w < distant.w && knit.w < acrossWall.w);
    assert(distant.w > 0 && distant.w < 80);
    assert.equal(exposed.w, 40);
    assert(hanging.w < knit.w && hanging.w < corner.w && corner.w < distant.w);
    assert.equal(hanging.t, g.s.t);
    g.restoreBase(lot);
    assert(g.enclosed(lot));
    const install = (p, k) => {
      const f = { k, action: k, built: true, items: [] };
      g.change(p, f);
      g.service(p, f);
      return f;
    };
    install(near + 1, 'heater');
    install(near + 2, 'battery').charge = 1;
    const atSeal = exposed.w;
    const expected = { ...distant },
      expectedRack = { ...corner };
    ItemEffects.advance(expected, g.s.t + 30, { wet: 0, heat: true });
    ItemEffects.advance(expectedRack, g.s.t + 30, { wet: 0, heat: true, airflow: 2 });
    g.advance(30);
    assert(g.heaterAt(far));
    assert(exposed.w < atSeal);
    const final = new Wardrobe(g);
    assert.equal(final.pieces.get(distant.n).o, distant);
    assert(Math.abs(distant.w - expected.w) < 1e-8);
    assert(Math.abs(corner.w - expectedRack.w) < 1e-8);
  });
})();
