// Run with node tests/wildlife.js. Keep distant routes isolated from player
// decisions, then use two clearings to compare the same encounter inland.
(function wildlife() {
  'use strict';
  if (typeof Journey === 'undefined') require('./model');
  const assert = require('node:assert/strict');
  const { id, W, range } = Coast;
  // The two encounter coordinates below straddle the v3 shoreline.
  const game = new Journey(423, null, undefined, 3);
  const positions = (g) => g.s.beasts.map((b) => b.p);
  const reload = (g) => {
    const save = JSON.parse(JSON.stringify(g.snapshot()));
    return new Journey(save.seed, save);
  };
  function patrol(g, minutes, resting = false) {
    const previous = g.s.t;
    g.s.t += minutes;
    g.animals(previous, resting);
  }

  // No route can reach the player in this interval. Moving remote wildlife
  // must not consume the random rolls used for attacks and illness.
  game.s.beasts = game.s.beasts.filter((b) => range(b.p, game.s.p) > 80);
  let copy = reload(game);
  const random = game.s.random;
  patrol(game, 180);
  for (let i = 0; i < 180; i++) {
    if (i === 73) copy = reload(copy);
    patrol(copy, 1);
    assert.equal(new Set(positions(copy)).size, copy.s.beasts.length, 'Overlapping wildlife');
    for (const b of copy.s.beasts) assert(copy.pass(b.p, false), 'Animal in a wall, fixture or deep water');
  }
  assert.equal(game.s.random, random);
  assert.equal(copy.s.random, random);
  assert.deepEqual(copy.s.beasts, game.s.beasts, 'Patrol changed across a save or shorter turns');
  assert(
    game.s.beasts.some((b) => range(b.p, b.home) > 5),
    'Wildlife stayed within five tiles of home'
  );

  // Forecasting a sleep borrows the live animal list. Only a real rest or
  // eight-hour journey home should advance it.
  game.s.p = game.world.start - 1;
  const before = positions(game);
  assert(game.previewRest(2));
  assert.deepEqual(positions(game), before);
  assert(game.sleep(2));
  const slept = positions(game);
  assert.notDeepEqual(slept, before);
  game.s.rules = { keep: true };
  game.rescue();
  assert.notDeepEqual(positions(game), slept);

  // Two flat clearings away from Home Quay. Preserve the actual coastline
  // and the danger it determines. Fix the combat roll for a definite chase.
  const { s, world } = game;
  game.random = () => 0.9;
  s.bag = [];
  s.kit = {};
  const coast = id(60, 274);
  const uplands = id(60, 24);
  assert(Coast.danger(world, coast) <= 1 && Coast.danger(world, uplands) >= 4);
  function clearing(center, type = 'dog') {
    for (let dx = -10; dx <= 10; dx++) {
      for (let dy = -10; dy <= 10; dy++) {
        const p = center + dx + dy * W;
        world.ground[p] = 'g';
        delete world.objects[p];
        delete world.buildings[p];
        delete world.roofs[p];
      }
    }
    const b = { p: center, home: center, type, hp: 30, max: 30, anger: 0, scared: 0 };
    s.beasts = [b];
    s.p = center + 6;
    s.hp = 100;
    s.bleed = 0;
    s.rules = {};
    s.stealth = false;
    return b;
  }
  function encounter(p) {
    const dog = clearing(p);
    game.noise(5);
    const heard = !!dog.anger;
    s.p = p + 1;
    patrol(game, 1);
    const damage = 100 - s.hp;
    dog.hp = 1;
    assert(game.attack(dog) && !dog.hp);
    const hides = game.get(p).items.filter((o) => o.i === 'leather').length;
    const boar = clearing(p, 'boar');
    s.p = p + 1;
    boar.hp = 1;
    assert(game.attack(boar) && !boar.hp);
    const meat = game.get(p).items.filter((o) => o.i === 'meat').length;
    return { heard, damage, hides, meat };
  }
  const easy = encounter(coast),
    hard = encounter(uplands);
  assert(!easy.heard && hard.heard && hard.damage > easy.damage);
  assert(hard.hides === easy.hides + 1 && hard.meat === easy.meat + 1);

  // The only route towards Mae begins with a step away from her. The
  // animal must go around the wall, water and barred building.
  const dog = clearing(uplands);
  s.p = uplands + 3;
  world.ground[uplands + 1] = 'h';
  world.ground[uplands - W] = 'w';
  world.buildings[uplands + W] = 999;
  s.bases[999] = { shutters: true };
  dog.anger = 12;
  patrol(game, 1);
  assert.equal(dog.p, uplands - 1);
  delete s.bases[999];

  const flare = game.create('flare', 'Trial');
  s.bag.push(flare);
  assert(game.use(flare) && dog.scared && !dog.anger && !game.threat);
  const sneaking = clearing(uplands);
  const notice = Math.min(7, 4 + Number(game.night) + Math.floor(Coast.danger(world, uplands) / 3));
  s.p = uplands + notice;
  s.stealth = true;
  patrol(game, 1);
  assert(!sneaking.anger);
  const walking = clearing(uplands);
  s.p = uplands + notice;
  patrol(game, 1);
  assert(walking.anger);

  const quiet = clearing(uplands);
  s.rules.peace = true;
  s.p = uplands + 1;
  game.noise(10);
  patrol(game, 60);
  assert(!quiet.anger && s.hp === 100);
  const sleeping = clearing(uplands);
  s.p = uplands + 4;
  patrol(game, 480, true);
  assert(!sleeping.anger && range(s.p, sleeping.p) >= 4 && s.hp === 100);
  const dead = clearing(uplands);
  dead.hp = 0;
  dead.dead = s.t - 5760;
  s.p = uplands + 20;
  world.buildings[uplands] = 999;
  s.bases[999] = { shutters: true };
  patrol(game, 1);
  assert(!dead.hp, 'A replacement animal spawned inside the base');
  delete s.bases[999];
  patrol(game, 1);
  assert(dead.hp === dead.max && dead.p === dead.home);

  // Pre-patrol saves only record the den, current position and combat state.
  const legacy = new Journey(73, null, undefined, 2);
  legacy.s.beasts = legacy.s.beasts.filter((b) => range(b.p, legacy.s.p) > 80);
  const old = reload(legacy);
  assert.equal(old.world.version, 2);
  assert.deepEqual(positions(old), positions(legacy));
  patrol(old, 60);
  assert.notDeepEqual(positions(old), positions(legacy));
  console.log('Distant patrols, save continuity, rests, inland encounters and pursuit checked');
})();
