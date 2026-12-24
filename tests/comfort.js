// Run with node tests/comfort.js during a simulation check phase.
(function comfort() {
  'use strict';
  if (typeof Journey === 'undefined') require('./model');
  const assert = require('node:assert/strict');
  const { W } = Coast;
  const fire = (g) => g.world.start + 1 - W;
  function climate(g, weather) {
    const sky = { ...g.climate(), temp: 9, weather, sun: true };
    g.climate = () => sky;
  }
  function quay(weather = 'clear') {
    const g = new Journey(3);
    g.s.beasts = [];
    g.change(fire(g), null);
    climate(g, weather);
    return g;
  }
  function wear(g, kind) {
    const o = g.create(kind, 'Comfort fixture', 100, 100);
    assert(g.give(o) && g.equip(o), 'Could not wear ' + kind);
    return o;
  }
  const state = (g) => JSON.parse(JSON.stringify(g.snapshot()));

  // Wet belongings and exposed tools do not soak the person carrying them.
  const g = quay('storm');
  g.equipped('body').d = 97;
  const hood = wear(g, 'hood');
  const socks = wear(g, 'socks');
  const blade = g.equipped('hand');
  const mass = g.load().kg;
  assert(g.itemWeather(hood).shield && g.itemWeather(socks).shield);
  assert(!g.itemWeather(blade).shield);
  g.advance(60);
  assert(blade.w > 0 && g.tool('sling').w > 0);
  assert(!hood.w && !socks.w && !g.s.damp && !g.comfort().wetting);
  assert.equal(g.comfort().moisture, 'Dry');
  assert.equal(g.load().kg, mass);
  assert(!Stock.hardSoles(socks));
  const boots = wear(g, 'waders');
  assert(Stock.hardSoles(boots));
  g.world.ground[g.s.p] = 'm';
  g.world.coastal.top[g.s.p] = -200;
  g.advance(15);
  assert(!g.s.damp && !hood.w, 'Rain while wading defeated both protective layers');
  assert(g.equip(boots));
  assert(g.comfort().wetting);
  g.advance(15);
  assert.equal(g.comfort().moisture, 'Wet through');

  // A soaked jumper transmits moisture even under cover. Dry clothes
  // relieve that contact, but the dampness on the skin persists.
  const home = quay();
  home.world.roofs[home.s.p] = 0;
  const knit = wear(home, 'jumper');
  knit.w = 100;
  assert.equal(home.comfort().moisture, 'Wet through');
  assert(home.comfort().drying);
  home.advance(15);
  const skin = home.s.damp;
  assert(skin > 0 && knit.w < 100);
  const wetSave = state(home);
  const indoors = wear(home, 'cardigan');
  assert.equal(home.s.damp, skin);
  assert.equal(home.comfort().moisture, 'Damp');
  assert(!indoors.w && knit.w > 0 && !home.worn(knit));
  const other = new Journey(wetSave.seed, wetSave);
  climate(other, 'clear');
  other.world.roofs[other.s.p] = 0;
  home.advance(60);
  other.advance(60);
  assert(home.s.damp < other.s.damp);
  assert.equal(home.comfort().moisture, 'Dry');
  assert.equal(home.comfort().warmth, 'Snuggly');
  assert(knit.w > 0, 'Changing dried the jumper instantly');
  const legacy = state(other);
  delete legacy.damp;
  const migrated = new Journey(legacy.seed, legacy);
  assert(Number.isFinite(migrated.s.damp) && migrated.s.damp > 0);
  const reload = new Journey(migrated.s.seed, state(migrated));
  assert.equal(reload.s.damp, migrated.s.damp);

  // The fire warms the person and chest on its own side of the wall.
  const camp = quay();
  camp.s.damp = 90;
  camp.s.heat = 32;
  assert.equal(camp.comfort().warmth, 'Cold');
  camp.change(fire(camp), { k: 'fire', action: 'fire' });
  const coat = camp.create('jumper', 'At the hearth', 100, 100, 85);
  const box = { k: 'chest', action: 'store', items: [coat], wet: 0 };
  camp.change(camp.s.p + 2, box);
  camp.world.buildings[fire(camp)] = 9;
  const cold = camp.itemWeather(coat, null, box);
  assert(!camp.conditions().hot);
  delete camp.world.buildings[fire(camp)];
  const hot = camp.itemWeather(coat, null, box);
  assert(camp.conditions().hot && hot.wet < cold.wet);
  camp.advance(60);
  camp.freshen(box);
  assert(Math.abs(coat.w - hot.wet) < 1e-8);
  assert.equal(camp.comfort().moisture, 'Dry');
  assert.equal(camp.comfort().warmth, 'Comfortable');

  // Previewing uses a copy, and both sleep and recovery run the dampness clock.
  const rest = quay('storm');
  rest.s.p = rest.world.start - 1;
  rest.s.damp = 70;
  const layer = wear(rest, 'cardigan');
  rest.world.roofs[rest.s.p - 1] = 0;
  const before = state(rest);
  const forecast = rest.previewRest(1);
  assert.deepEqual(state(rest), before);
  assert(forecast && forecast.damp < rest.s.damp && rest.sleep(1));
  assert.equal(rest.s.damp, forecast.damp);
  assert.equal(rest.s.heat, forecast.heat);
  assert.equal(layer.w, 0, 'Weather reached a covered bunk');
  climate(rest, 'clear');
  rest.s.damp = 100;
  rest.rescue();
  assert.equal(rest.comfort().moisture, 'Dry');
  // A wet traveller must dry off, even under a sound roof. Warm, dry
  // sleep cures a food illness without medicine and predicts the same result.
  const recovery = quay();
  recovery.s.p = recovery.world.start - 1;
  const bed = recovery.near('bed', 1)[0];
  recovery.world.roofs[bed] = 0;
  Object.assign(recovery.s, { sick: 36, heat: 96, damp: 80, hp: 45, energy: 10, water: 100, hunger: 100 });
  const dampNight = recovery.previewRest(1);
  assert(dampNight.sick === 36 && dampNight.damp < 80);
  assert.equal(dampNight.hp, 40, 'Wet sleep must neither cure illness nor protect against it');
  assert.equal(recovery.s.damp, 80);
  recovery.s.damp = 0;
  const beforeNap = state(recovery);
  const warmNight = recovery.previewRest(4);
  assert.deepEqual(state(recovery), beforeNap);
  assert.equal(warmNight.sick, 0);
  assert(recovery.sleep(4));
  for (const field of ['hp', 'energy', 'sick', 'heat', 'damp'])
    assert.equal(recovery.s[field], warmNight[field]);
  assert(recovery.s.hp > beforeNap.hp);
  const traveller = quay();
  traveller.s.energy = 80;
  traveller.s.heat = 85;
  const walkCost = (damp) => {
    traveller.s.energy = 80;
    traveller.s.damp = damp;
    traveller.advance(1, 'walk');
    return 80 - traveller.s.energy;
  };
  assert(Math.abs(walkCost(0) / walkCost(55) - 0.85) < 1e-6);
  // Keep all other needs full. A normal food illness must matter, even
  // when its severity falls below the old 32-point threshold.
  const ill = quay();
  const cost = (sick, activity) => {
    Object.assign(ill.s, { sick, energy: 90, hp: 100, heat: 92, damp: 0 });
    ill.advance(1, activity);
    return 90 - ill.s.energy;
  };
  for (const activity of ['walk', 'work']) {
    const healthy = cost(0, activity);
    assert(Math.abs(cost(36, activity) / healthy - 1.38) < 1e-7);
    assert(Math.abs(cost(100, activity) / healthy - 1.7) < 1e-7);
  }
  assert.equal(cost(0, 'sit'), cost(36, 'sit'));
  ill.s.sick = 36;
  assert(Math.abs(ill.attackEnergy(3) - 4.14) < 1e-7);
  ill.advance(60);
  assert(ill.s.hp < 90 && ill.s.hp > 89);
  Object.assign(ill.s, { sick: 18, hp: 41 });
  ill.advance(30);
  assert.equal(ill.s.hp, 40);
  ill.advance(5);
  assert.equal(ill.s.hp, 40);
  ill.s.hp = 26;
  ill.advance(5);
  assert.equal(ill.s.hp, 26, 'The illness floor must never heal an injury');
  Object.assign(ill.s, { hp: 40, bleed: 5 });
  ill.advance(1);
  assert(ill.s.hp < 40, 'Bleeding must still hurt at the illness floor');
  Object.assign(ill.s, { hp: 40, bleed: 0, energy: 0 });
  ill.advance(1);
  assert(ill.s.hp < 40, 'Exhaustion must still hurt at the illness floor');
  console.log('Personal dampness, walking, clothing, fire, sleep, illness, migration and recovery checked');
})();
