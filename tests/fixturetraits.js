// Run during a simulation check phase with node tests/fixturetraits.js.
(() => {
  'use strict';
  if (typeof Journey === 'undefined') require('./model');
  const assert = require('node:assert/strict');
  const { W, id } = Coast;
  const close = (a, b) => assert(Math.abs(a - b) < 1e-8, a + ' differs from ' + b);
  const part = (i, ...traits) => ({ i, traits });
  const preview = (k, ...parts) => Traits.preview({ k }, parts);

  // No traits for empty selections, no transfer to unrelated recipes and
  // no double reward when a second matching part goes into a fitting.
  for (const k of Object.keys(Stock.structures)) {
    assert.deepEqual(preview(k), { traits: [], bonuses: {} });
  }
  const fluffy = part('cloth', 'fluffy');
  assert.deepEqual(preview('pump', fluffy).bonuses, {});
  assert.deepEqual(preview('bed', fluffy, fluffy), { traits: ['fluffy'], bonuses: { bunkRest: 10 } });
  const mill = preview('mill', part('belt', 'resilient'), part('saw', 'sharp'));
  assert.deepEqual(mill.bonuses, { batchGrade: 5 });
  assert.equal(Traits.describe(mill).length, 1);

  // Work in the open, away from generated equipment. Confirm a deliberate
  // choice can be used even when the automatic plan favours plain wood.
  let g = new Journey(3);
  g.s.beasts = [];
  g.s.rules = { peace: true };
  // Leave the yard between the two northern rows of buildings.
  const p = (g.s.p = id(30, 69));
  for (let y = -2; y <= 2; y++)
    for (let x = -2; x <= 2; x++) {
      const q = p + x + y * W;
      g.world.ground[q] = 'g';
      g.change(q, null);
    }
  g.reveal();
  function give(i, ...traits) {
    const o = g.create(i, 'Fixture test', 100, 100);
    o.traits = traits;
    assert(g.give(o));
    return o;
  }
  const plain = give('wood');
  const wood = give('wood', 'straight');
  const stock = [wood, give('wood'), give('nails')];
  assert(!g.ingredients(Stock.structures.chest[2]).includes(wood));
  const serials = stock.map((o) => o.n);
  wood.protected = true;
  assert(!g.build('chest', p - 1, null, serials));
  assert(stock.every((o) => g.item(o.n) === o));
  delete wood.protected;
  assert(g.build('chest', p - 1, null, serials));
  assert.equal(g.item(plain.n), plain);
  assert(!g.item(wood.n));
  close(g.storageRate(g.get(p - 1)), 0.85);
  assert(g.haulFixture(p - 1) && g.setDown(p + 1));
  const state = JSON.parse(JSON.stringify(g.snapshot()));
  g = new Journey(state.seed, state);
  g.world.ground[p + W + 1] = 'g';
  assert.deepEqual(g.get(p + 1).traits, ['straight']);
  close(g.storageRate(g.get(p + 1)), 0.85);

  function place(k, q, item) {
    const f = Traits.apply({ k, action: k, items: [], built: true }, preview(k, item));
    g.change(q, f);
    g.service(q, f);
    return f;
  }
  const battery = place('battery', p - 1, part('accumulator', 'efficient'));
  assert.equal(Almanac.bankCapacity(battery), 70);
  assert.equal(Almanac.bankCapacity({ ...battery, up: true }), 130);
  place('machinery', p - W, part('dynamo', 'efficient'));
  give('charcoal');
  assert.equal(g.powerInfo('machinery', p - W).units, 7);
  assert(g.runGenerator(p - W));
  close(battery.charge, 7);

  // Check actual draw, net output, station grade and the cold-start limit.
  const sky = { ...g.climate(), weather: 'storm', wind: 4, sun: false, phase: 0, temp: 10 };
  const heater = place('heater', p + W, part('coil', 'insulated'));
  assert(Almanac.heaterReady(0.85, 60, heater));
  assert(!Almanac.heaterReady(0.84, 60, heater));
  const turbine = place('windmill', p - 2, part('rotor', 'balanced'));
  g.tickBase(60, sky);
  close(battery.charge, 7 + 4 * 1.15 - 0.85);
  delete turbine.bonuses;
  g.tickBase(60, sky);
  close(battery.charge, 7 + 4 * 1.15 + 4 - 2 * 0.85);
  const station = place('mill', p - W - 1, part('belt', 'supple'));
  const recipe = Stock.plans.find((r) => r.i === 'plank' && r.at === 'Mill');
  const baseline = g.project(recipe, null, null).q;
  const improved = g.project(recipe, null);
  assert.equal(improved.q, baseline + 5);
  assert(!('time' in improved));
  // Stations in older saves retain the benefit of their fitted parts.
  station.bonuses = { batchTime: 15 };
  assert.equal(g.project(recipe, null).q, improved.q);
  assert.deepEqual(Traits.describe(station), Traits.describe(mill));
  place('relay', p + 2, part('wire', 'conductive'));
  assert.equal(g.links().find((n) => n.p === p + 2).r, 113);
  place('clothesRack', p + W + 1, part('cord', 'strong'));
  close(HomeLife.rackEnvironment(g, p + W + 1, { weather: 'clear' }).airflow, 2.4);
  close(HomeLife.rackEnvironment(g, p + W + 1, sky).airflow, 1);

  // A seed packet's benefit lasts for one planting, even after the
  // packet has been consumed. The plot's own improvement is permanent.
  const garden = place('garden', p + W - 1, part('wood', 'dense'));
  const packet = give('seeds', 'fertile');
  packet.bonuses = { growth: 15 };
  assert(g.farm(p + W - 1, 'plant', 'potato'));
  assert.equal(garden.seedGrowth, 15);
  assert(!g.item(packet.n));
  garden.growth = 100;
  assert(g.farm(p + W - 1, 'reap'));
  assert.equal(garden.seedGrowth, undefined);
  assert.equal(garden.bonuses.soilCover, 15);
  console.log('ok · fitting selection, storage, power, work, mesh, drying and seed qualities');
})();
