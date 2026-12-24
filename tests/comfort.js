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
  console.log('Personal dampness, clothing, fire, sleep, migration and recovery checked');
})();
