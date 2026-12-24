// Run with node tests/bonuses.js during a simulation check phase.
// Trait routing gets tested separately. Here equal grade and condition
// isolate the effect each crafted copy has after it leaves the bench.
(() => {
  'use strict';
  if (typeof Journey === 'undefined') require('./model');
  const assert = require('node:assert/strict');
  const g = new Journey(3);
  g.s.beasts = [];
  const close = (a, b) => assert(Math.abs(a - b) < 1e-8, a + ' differs from ' + b);
  function copy(i, bonuses = {}) {
    const o = g.create(i, 'Control sample', 100, 100);
    o.bonuses = bonuses;
    return o;
  }
  function carry(i, bonuses) {
    const o = copy(i, bonuses);
    assert(g.give(o));
    return o;
  }

  // Broken equipment stops contributing stats. Broken bags retain volume.
  const knife = copy('knife', { damage: 3, durability: 30 });
  const plain = copy('knife');
  assert.equal(Stock.effective(knife, 'damage'), Stock.effective(plain, 'damage') + 3);
  g.wear(knife);
  g.wear(plain);
  close(100 - knife.d, (100 - plain.d) * 0.7);
  knife.d = 0;
  assert.equal(Stock.effective(knife, 'damage'), 0);
  const bag = copy('sling', { litres: 1 });
  bag.d = 0;
  assert.equal(g.bagLoad(bag).capacity, 6000);
  assert.equal(g.bagLoad(copy('sling')).capacity, 5000);
  const coat = copy('coat', { armour: 3, warm: 5 });
  assert.equal(Stock.effective(coat, 'warm'), Stock.defs.coat.stats.warm + 5);
  assert.equal(Stock.effective(coat, 'armour'), Stock.defs.coat.stats.armour + 3);
  assert.equal(Stock.effective(copy('mask', { filter: 15 }), 'filter'), 100);
  assert.equal(Stock.effective(copy('harness', { kg: 1 }), 'kg'), 7);
  assert.equal(Stock.effective(copy('lamp', { light: 1 }), 'light'), Stock.defs.lamp.stats.light + 1);

  // Airflow and heat speed evaporation. Drying bonuses must never speed saturation.
  const quick = copy('jumper', { drying: 25 });
  const control = copy('jumper');
  const start = quick.t;
  const rain = { wet: 80 };
  const indoors = { wet: 0, airflow: 2, heat: true };
  for (const o of [quick, control]) ItemEffects.advance(o, start + 60, rain);
  close(quick.w, control.w);
  const forecast = ItemEffects.inspect(quick, start + 60, indoors);
  const split = { ...quick };
  ItemEffects.advance(quick, start + 120, indoors);
  ItemEffects.advance(control, start + 120, indoors);
  for (let dt = 70; dt <= 120; dt += 10) ItemEffects.advance(split, start + dt, indoors);
  assert(quick.w < control.w);
  close(quick.w, forecast.next.w);
  close(quick.d, split.d);
  close(quick.w, split.w);
  const iron = copy('bar');
  const treated = copy('bar', { durability: 25 });
  for (const o of [iron, treated]) ItemEffects.advance(o, o.t + 1440, rain);
  assert(iron.waterWear > 0);
  close(treated.waterWear, iron.waterWear * 0.75);

  // The inspector and the simulation must agree on remaining life.
  const fish = copy('smoked', { fresh: 20 });
  const fullLife = Stock.defs.smoked.hours * 60;
  close(Stock.hours(fish), Stock.defs.smoked.hours * 1.2);
  ItemEffects.advance(fish, fish.t + fullLife, { wet: 0 });
  close(fish.d, 100 - 100 / 1.2);
  const foodEffect = ItemEffects.inspect(fish, fish.t, { wet: 0, chill: 0.5 }).effects.find(
    (a) => a.id === 'spoiling'
  );
  assert(foodEffect?.detail.includes('40 h'));
  Object.assign(g.s, { hp: 25, bleed: 45, sick: 50, hunger: 15, energy: 30, water: 40 });
  const hot = copy('stew', { hunger: 5, water: 2, energy: 1 });
  const after = g.previewUse(hot);
  assert.deepEqual(after, g.consumedVitals(hot, false));
  assert.equal(after.hunger, g.s.hunger + Stock.defs.stew.hunger + 5);
  assert.equal(after.water, g.s.water + Stock.defs.stew.water + 2);
  assert.equal(after.energy, g.s.energy + Stock.defs.stew.energy + 1);
  const salve = g.previewUse(copy('salve', { hp: 4, bleed: 3, sick: 5 }));
  assert.equal(salve.hp, 25 + 24 + 4);
  assert.equal(salve.bleed, 45 - 12 - 3);
  assert.equal(salve.sick, 50 - 16 - 5);
  Object.assign(g.s, { hp: 100, bleed: 0, sick: 0, hunger: 95, energy: 90, water: 90 });

  const rod = carry('rod');
  const lure = carry('lure');
  const line = carry('leger');
  g.s.coast.rig = line.n;
  const chance = () => CoastLife.shoal(g, [], 'lure');
  const bites = chance(),
    reel = g.reelDistance();
  rod.bonuses = { catch: 1, tackle: 2 };
  lure.bonuses = { tackle: 3 };
  line.bonuses = { tackle: 4 };
  assert.equal(g.reelDistance(), reel + 1);
  assert.equal(chance(), bites + 9);
  line.protected = true;
  const unfitted = chance();
  line.bonuses = {};
  assert.equal(chance(), unfitted);

  // Fractional charges must allow the last affordable transmission.
  assert.equal(Stock.chargeCost(copy('wireless', { efficiency: 15 }), 5), 4.25);
  const radio = carry('radio', { efficiency: 15 });
  carry('phone');
  radio.battery = 6.8;
  assert(g.packet('weather', 0));
  assert.equal(radio.battery, 3.4);
  assert(g.packet('weather', 0));
  assert.equal(radio.battery, 0);
  assert(!g.packet('weather', 0));

  // New lanterns and replacements use the same model-specific capacity.
  const torch = copy('torch', { fuel: 25 });
  assert.equal(Stock.burnMinutes(torch), 150);
  const p = g.s.p + 1;
  g.change(p, { k: 'table', action: 'table', built: true, items: [] });
  const lamp = carry('handlamp', { fuel: 25 });
  assert(HomeLife.place(g, p, lamp.n));
  const t = g.s.t;
  assert(HomeLife.operateLamp(g, p, lamp.n, false));
  assert.equal(lamp.lanternUntil, t + 900);
  assert(HomeLife.operateLamp(g, p, lamp.n, false));
  assert.equal(lamp.remainingLight, 899);
  lamp.remainingLight = 0;
  carry('cell');
  assert(HomeLife.operateLamp(g, p, lamp.n, true));
  assert.equal(lamp.remainingLight, 900);
  // Better padding only helps inside the tent. The instrument bonus adds
  // to existing surveyed range while the player carries a working copy.
  const bivvy = carry('tent');
  const outside = g.conditions().warm;
  assert(g.pitchTent(bivvy));
  const camp = g.conditions('bivvy').warm;
  bivvy.bonuses = { bedding: 6 };
  assert.equal(g.conditions('bivvy').warm, camp + 6);
  assert.equal(g.conditions().warm, camp + 6);
  assert(g.packTent());
  assert.equal(g.conditions().warm, outside);
  const compass = carry('compass');
  const view = g.visualRange();
  compass.bonuses = { survey: 1 };
  assert.equal(g.visualRange(), view + 1);
  g.remove(bivvy);

  // Hold combat randomness and elapsed time fixed around these two actions.
  const bow = carry('bow'),
    shot = carry('bolt', { ammo: 3 });
  assert(g.equip(bow));
  const animal = { p: g.s.p + 1, type: 'boar', hp: 100, max: 100 };
  g.s.beasts = [animal];
  g.random = () => 0;
  g.advance = () => {};
  const strike = Math.round(g.stat('damage') * 0.9) + g.tier('fight') * 2;
  assert(g.attack(animal));
  assert.equal(animal.hp, 100 - strike - 3);
  assert(!g.item(shot.n));
  assert(g.use(carry('flare', { scare: 8 })));
  assert.equal(animal.scared, 33);
  console.log('Equipment, exposure, food, first aid, tackle, radios and light sources checked.');
})();
