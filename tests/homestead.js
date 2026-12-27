// Run with node tests/homestead.js. No packages or pre-existing saves needed.
//
// Add --standard for normal wildlife and needs. The original routine uses
// peaceful wildlife and slow needs. Both use the starter kit. Travel, supplies,
// time and equipment wear all come from play. The crops and rain
// barrel continue running through four seasonal reloads.
(function homestead() {
  'use strict';
  if (typeof Journey === 'undefined') require('./model');
  const standard = typeof process !== 'undefined' && process.argv.includes('--standard');
  const seed = 13;
  const { W, range, dist, neighbours } = Coast;
  let game = new Journey(seed);
  const { start } = game.world;
  game.s.rules = { peace: !standard, slow: !standard, keep: false, live: false };
  const initialTime = game.s.t;
  const chest = start - W - 1;
  const garden = start + W - 1;
  // At low tide, the inner end of the pier can be one tile too far
  // from the water. Walk out to the first permanent channel instead.
  const pier = start + 4 * W + 1;
  const water = game.near('pump')[0];
  const bunk = game.near('bed')[0];
  const storage = game.near('store')[0];
  const merchant = game.near('trade')[0];
  const bushes = game
    .nearby(11)
    .filter(([p, f]) => game.seen[p] && f.k === 'bush')
    .map(([p]) => p);
  const hearth = start - W;
  const catches = new Set();
  const crops = new Set();
  const seasons = [];
  const stats = {
    meals: 0,
    drinks: 0,
    waterTrips: 0,
    forage: 0,
    digs: 0,
    casts: 0,
    landed: 0,
    smoked: 0,
    trades: 0,
    repairs: 0,
    trees: 0,
    logs: 0,
    clothTrades: 0,
    dressings: 0,
    harvests: 0,
    feeds: 0,
    irrigations: 0,
    nights: 0,
  };
  const count = (id) => game.s.bag.filter((o) => o.i === id && o.d > 0).length;
  const check = (ok, description) => {
    if (!ok) throw new Error(description);
    if (game.s.falls) throw new Error('Unexpected collapse');
  };

  function defend() {
    if (!standard) return;
    const enemy = game.s.beasts.find((b) => game.dangerous(b) && range(game.s.p, b.p) <= 1);
    if (enemy && game.equipped('hand')) check(game.attack(enemy), 'Repel wildlife');
    if (game.s.bleed && game.tool('bandage')) {
      check(game.use(game.tool('bandage')), 'Dress wound');
      stats.dressings++;
    }
  }

  function walk(target, near = false) {
    // Try a direct step in the open. Use the game's pathfinder to go
    // around obstacles or animals. Never walk into a moving animal.
    for (let n = 0; n < 65; n++) {
      defend();
      const p = game.s.p;
      if (range(p, target) <= Number(near)) return;
      const closer = neighbours(p).find(
        (q) => dist(q, target) < dist(p, target) && game.pass(q) && !game.beast(q)
      );
      const route = closer != null ? [closer] : game.path(target, near);
      check(route?.length, 'No path to ' + target);
      for (const q of route) {
        defend();
        if (game.beast(q)) break;
        check(
          dist(game.s.p, q) === 1 && game.step(q) && game.s.p === q,
          'Blocked between ' + p + ' and ' + target
        );
      }
    }
    throw new Error('Stalled approaching ' + target);
  }

  function stoke() {
    walk(start);
    if (!game.ingredients({ wood: 1 })) fell();
    const fuel = game.ingredients({ wood: 1 })?.[0];
    check(fuel && game.stokeFire(hearth, fuel.n), 'Failed to light fire');
    stats.logs++;
  }

  function make(id, from) {
    const recipe = Stock.plans.findIndex((r) => r.i === id && (!from || r.req[from]));
    if (Stock.plans[recipe]?.at === 'Fire' && game.fireMinutes(start, 3) < Stock.plans[recipe].time) {
      stoke();
    }
    check(recipe >= 0 && game.craft(recipe), 'Cannot make ' + id + ' from ' + from);
  }

  function collect(p) {
    const items = game.get(p).items.filter((o) => !o.bagId);
    return items.length && items.every((o) => game.take(p, o.n));
  }

  function gather(p) {
    walk(p, true);
    check(game.harvest(p) && collect(p) && game.get(p).items.length === 0, 'Failed to gather at ' + p);
  }

  function fell() {
    const axe = game.tool('axe');
    if (axe.d < 16) {
      if (!game.ingredients({ scrap: 1 })) {
        const rock = game.nearby(28, start).find(([, f]) => f.k === 'rock' && !game.harvestWait(f));
        check(rock, 'No stone for axe repair');
        gather(rock[0]);
        walk(start);
      }
      check(game.repair(axe), 'Axe repair failed');
      stats.repairs++;
    }
    const tree = game.nearby(32, start).find(([, f]) => f.k === 'tree' && !game.harvestWait(f));
    check(tree, 'No ripe trees in reach');
    gather(tree[0]);
    stats.trees++;
    walk(start);
  }

  function opening() {
    check(
      game.s.p === start && game.day === 1 && !game.s.steps && !game.s.searches,
      'Expected a fresh world'
    );
    check(bushes.length >= 2 && game.station('Bench') && game.station('Fire'), 'Home facilities missing');
    check(game.search(chest), 'Could not search the starter chest');
    const supplies = game.contents(game.equipped('bag')).filter((o) => !['cord', 'cloth'].includes(o.i));
    for (const i of ['cloth', 'cord', 'leather']) {
      const item = game.get(chest).items.find((o) => o.i === i);
      check(item && game.take(chest, item.n), 'Could not pack ' + i);
    }
    // The bunk is three tiles from the original fire, just outside its warmth.
    check(
      game.haulFixture(game.near('fire')[0]) && game.setDown(hearth),
      'Move the fire within reach of the bunk'
    );
    make('pack');
    const pack = game.equipped('bag2');
    check(pack?.i === 'pack' && supplies.every((o) => game.contents(game.equipped('bag')).includes(o)), 'Pack pickup');
    for (const o of supplies) check(game.moveItem(o, pack), 'Transfer supplies to the new pack');
    check(collect(chest), 'Could not take the remaining starter supplies');
    make('cord');
    // Use the steel in the starter knife if this chest yields just one scrap.
    if (!game.ingredients({ scrap: 2 })) check(game.recycle(game.tool('knife')), 'Strip starter knife');
    make('axe');
    if (standard) check(game.equip(game.tool('axe')), 'Wield axe for foraging trips');
    make('hook', 'wire');
    make('rod');
    fell();
    check(game.build('garden', garden), 'Failed to build kitchen plot');
    check(game.farm(garden, 'plant', 'kale'), 'Could not sow the first crop');
  }

  function eat(id) {
    const item = game.tool(id);
    check(item && !Stock.defs[id].risk && game.use(item), 'No safe serving of ' + id);
    if (id === 'water') stats.drinks++;
    else stats.meals++;
  }

  function provisions() {
    if (game.s.water < 66) eat('water');
    if (game.s.hunger < 67) {
      const food = ['berries', 'apple', 'kale', 'potato', 'carrot', 'smoked', 'biscuit', 'tins'].find(count);
      if (food) eat(food);
    }
  }

  function drawWater() {
    // A full rigger pack wears on every step. Use spare canvas at the
    // workbench before the straps break on a later water run.
    const pack = game.tool('pack');
    check(pack, 'Lost the rigger pack');
    if (pack.d < 20) {
      walk(start);
      if (!game.ingredients({ cloth: 1 })) {
        // A log yields the two pieces of charcoal needed for a canvas strip.
        if (game.fireMinutes(start, 3) < 18) stoke();
        if (!game.ingredients({ wood: 1 })) fell();
        make('charcoal');
        const cloth = game.offers(0).find((offer) => offer.i === 'charcoal' && offer.a === 'cloth');
        walk(merchant, true);
        check(cloth && game.barter(0, cloth.key), 'Trade charcoal for canvas');
        stats.clothTrades++;
        walk(start);
      }
      check(game.repair(pack), 'No canvas for the pack');
      stats.repairs++;
    }
    walk(water, true);
    const pump = game.get(water);
    // Leave spare bottles in the barrel for the next morning.
    if (!pump.items?.length) check(game.harvest(water), 'Barrel still empty');
    const bottle = pump.items[0];
    check(game.take(water, bottle.n, pack) && bottle.bagId === pack.n, 'Could not pack drinking water');
    stats.waterTrips++;
  }

  function tend() {
    walk(start);
    const plot = game.get(garden);
    if (plot.growth >= 100) {
      const crop = plot.crop;
      check(game.farm(garden, 'reap') && collect(garden), 'Failed to harvest ' + crop);
      check(count(crop) && count('seeds') && !plot.items.length, 'Missing crop or seed return');
      crops.add(crop);
      stats.harvests++;
      eat(crop);
      const next = ['kale', 'kale', 'carrot', 'potato'][game.climate().phase];
      check(game.farm(garden, 'plant', next), 'Failed to replant ' + next);
    }
    if (plot.fertile < 20) {
      check(game.farm(garden, 'feed'), 'No compost for the plot');
      stats.feeds++;
    }
    if (plot.moist < 60) {
      // Clean water is for drinking. The garden can also use runoff.
      walk(pier);
      check(game.fill(), 'Could not collect runoff');
      walk(start);
      check(game.farm(garden, 'water'), 'Failed irrigation');
      stats.irrigations++;
      if (count('brine')) make('water', 'brine');
    }
  }

  function dig() {
    const worms = count('bait');
    check(game.dig() && count('bait') > worms, 'Failed to dig worms');
    stats.digs++;
  }

  function fish() {
    walk(start);
    const rod = game.tool('rod');
    check(rod, 'Lost the sea rod');
    if (rod.d < 38) {
      if (!game.ingredients({ wood: 1 })) fell();
      check(game.repair(rod), 'Rod repair failed');
      stats.repairs++;
    }
    if (!count('bait')) dig();
    walk(pier);
    check(game.onWater() && count('bait'), 'Invalid cast location or missing bait');
    const worms = count('bait');
    const hooked = game.cast('bait');
    check(count('bait') === worms - 1, 'Cast did not spend one worm');
    stats.casts++;
    if (!hooked) return;
    const packed = new Set(game.s.bag.map((o) => o.n));
    for (let n = 0; game.s.line; n++) {
      check(n < 60, 'Fish never resolved');
      // Keep a margin for the next pull. After ninety game minutes of
      // fighting a fish, commit to hauling it in and risk snapping the line.
      const { strain, force } = game.s.line;
      const pull = strain + force;
      const action = n >= 45 || pull + 24 < 100 ? 'reel' : pull < 100 ? 'hold' : 'ease';
      game.reel(action);
    }
    const fish = game.s.bag.find((o) => !packed.has(o.n));
    if (!fish) return;
    const catchType = fish.i;
    stats.landed++;
    catches.add(catchType);
    walk(start);
    make('smoked', catchType);
    check(count('smoked'), 'Catch did not make a cooked meal');
    stats.smoked++;
  }

  function visitMarket() {
    if (stats.trades >= 4) return;
    const offer = game.offers(0).find((deal) => deal.i === 'bait' && deal.a === 'hook' && deal.left);
    if (!offer) return;
    walk(start);
    while (count('bait') < offer.n) dig();
    walk(merchant, true);
    const hooks = count('hook');
    check(game.barter(0, offer.key), 'Could not trade at Home Quay');
    stats.trades++;
    check(
      count('hook') === hooks + offer.m && game.s.standing[0] === stats.trades + stats.clothTrades,
      'Trade payment or standing'
    );
  }

  function putAway() {
    // Keep reserves in storage. Spoiled produce can fertilise later crops.
    walk(storage, true);
    const limits = {
      water: 3,
      smoked: 2,
      berries: 2,
      apple: 1,
      kale: 2,
      carrot: 2,
      potato: 2,
      hook: 1,
      wood: 1,
      seeds: 1,
      bait: 4,
    };
    for (const o of [...game.s.bag]) {
      const limit = limits[o.i] ?? 0;
      if (game.worn(o) || game.isBag(o) || ['axe', 'rod', 'bandage', 'tins', 'biscuit'].includes(o.i))
        continue;
      if (!o.d || count(o.i) > limit) check(game.stash(storage, o), 'Storage failed for ' + o.i);
    }
  }

  function waitAtFire(until) {
    // Rest by the bunk, tending the fire again if the weather turns cold.
    while (game.s.t < until) {
      walk(bunk, true);
      if (game.s.heat < 50 && game.fireRemaining(hearth) < 60) {
        stoke();
        walk(bunk, true);
      }
      check(game.sleep(1), 'Unable to rest');
      provisions();
    }
  }

  function day() {
    const dawn = game.day;
    const midnight = (dawn - 1) * 1440;
    drawWater();
    // At standard thirst, keep the spare barrel water for the next day.
    if (standard && count('water') < 3) {
      walk(pier);
      check(game.fill(), 'Could not collect water for boiling');
      walk(start);
      make('water', 'brine');
    }
    provisions();
    fish();
    gather(bushes[dawn % 2]);
    stats.forage++;
    visitMarket();
    tend();
    provisions();
    putAway();
    // Smoke the second catch over the same fire before it burns out.
    if (standard || !count('smoked')) fish();
    provisions();
    putAway();
    waitAtFire(midnight + 22 * 60);
    // The starter bunk is exposed. Check the eight-hour forecast before sleeping.
    walk(bunk, true);
    if (game.previewRest(8)?.heat < 30) {
      stoke();
      walk(bunk, true);
    }
    check(game.sleep(8) && game.day === dawn + 1, 'Night did not roll into the next day');
    stats.nights++;
    check(game.s.hp > 0 && game.s.water > 0 && game.s.hunger > 0 && !game.s.sick, 'A need ran out');
    for (const o of game.s.bag) {
      const owner = game.item(o.bagId);
      check(
        owner ? game.containers().includes(owner) : game.worn(o),
        'Unassigned ' + o.i
      );
    }
    check(new Set(game.s.bag.map((o) => o.n)).size === game.s.bag.length, 'Duplicate serial in the pack');
  }

  function report() {
    const s = game.s;
    console.log(
      'Day',
      game.day,
      game.climate().name,
      '•',
      Math.round(s.hp),
      'health •',
      Math.round(s.water),
      'water •',
      Math.round(s.hunger),
      'food •',
      stats.landed,
      'catches •',
      stats.harvests,
      'harvests'
    );
  }

  function reload() {
    const saved = JSON.stringify(game.snapshot());
    game = new Journey(seed, JSON.parse(saved));
    check(game.world.start === start && game.world.site(start) === 2, 'Home Quay moved on reload');
    check(JSON.stringify(game.snapshot()) === saved, 'Save state changed on reload');
    check(game.get(garden).crop && game.tool('rod'), 'Lost farm or sea rod on reload');
    const pack = game.tool('pack');
    check(pack && game.contents(pack).some((o) => o.i === 'tins'), 'Lost packed provisions on reload');
  }

  try {
    opening();
    for (let elapsed = 0; elapsed < 85; elapsed++) {
      const season = game.climate().name;
      if (season !== seasons.at(-1)) {
        seasons.push(season);
        if (elapsed) reload();
        report();
      }
      day();
    }
    check(game.s.t - initialTime >= 84 * 1440 && game.climate().year === 2, 'Did not reach the second year');
    check(seasons.join() === 'Autumn,Winter,Spring,Summer,Autumn', 'Season order changed');
    check(
      stats.digs && stats.drinks && stats.meals && stats.repairs && stats.trades === 4,
      'Missing camp routine'
    );
    check(
      stats.waterTrips === 85 && stats.forage === 85 && stats.casts >= (standard ? 170 : 85),
      'Skipped a daily task'
    );
    check(stats.landed > 45 && stats.smoked === stats.landed && catches.size >= 3, 'Incomplete fishing loop');
    check(
      stats.harvests >= 12 && crops.size === 3 && stats.feeds && stats.irrigations,
      'Incomplete farming loop'
    );
    check(game.s.steps > 1000 && game.s.crafted > 45 && stats.nights === 85, 'Insufficient play');
    console.log('Caught', [...catches].join(', '), '• Grew', [...crops].join(', '));
    console.log(
      standard ? 'Standard' : 'Peaceful and slow',
      'PASS • Seed',
      seed,
      '•',
      game.s.steps,
      'steps •',
      game.s.crafted,
      'items crafted •',
      stats
    );
  } catch (error) {
    report();
    console.error('Position', game.s.p - start, 'pack', game.s.bag.map((o) => o.i).join(' '));
    console.error('Recent events', game.s.journal.slice(0, 5));
    throw error;
  }
})();
