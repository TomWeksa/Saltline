'use strict';

// Save plain item records. Compose their behaviour here. The clock and the
// inspector both use these rules. No rule needs a DOM, a timer or a world.
class ItemSimulation {
  constructor(rules) {
    this.rules = rules;
    this.catalog = Object.assign({}, ...rules.map((rule) => rule.types));
  }
  context(item, environment) {
    const def = Stock.defs[item.i];
    return { item, def, material: Stock.materials[def.material], environment };
  }
  advance(item, now, environment) {
    if (now <= item.t) return item;
    const step = this.context(item, environment);
    step.minutes = now - item.t;
    step.now = now;
    for (const rule of this.rules) rule.advance?.(step);
    item.t = now;
    return item;
  }
  inspect(item, now, environment) {
    const state = this.context(item, environment);
    state.now = now;
    state.next = this.advance({ ...item, t: now }, now + 60, environment);
    const effects = [];
    const add = (id, detail) => {
      const { label, tone, advice } = this.catalog[id];
      effects.push({ id, label, detail, tone, advice });
    };
    for (const rule of this.rules) rule.describe?.(state, add);
    return { next: state.next, effects };
  }
}

// Lighting and the field guide share the same per-copy eligibility check.
function ignitionBlock(item) {
  if (!item.fuel) return 'spent';
  if (item.w >= Stock.defs[item.i].burn.maxWet) return 'tooWet';
  return null;
}

const ItemEffects = (() => {
  const type = (label, tone, advice) => ({ label, tone, advice });
  const duration = (minutes) => {
    const whole = Math.ceil(minutes);
    return whole < 60
      ? whole + ' min'
      : Math.floor(whole / 60) + ' h' + (whole % 60 ? ' ' + (whole % 60) + ' min' : '');
  };
  const rate = (n) => (n < 0.01 ? 'under 0.01' : String(Number(n.toFixed(2))));

  const moisture = {
    types: {
      wetting: type(
        'Getting wetter',
        'water',
        'Get under cover, leave the shallows or put the item in a waterproof bag.'
      ),
      drying: type(
        'Drying out',
        'good',
        'Fire and powered heaters speed drying. Rain and drying leave condition unchanged.'
      ),
      sealed: type(
        'Sealed',
        'good',
        'The seal protects this item for three days. Use a waterproof bag to protect its contents.'
      ),
    },
    advance(step) {
      const { item, material, environment, minutes } = step;
      step.wetMinutes = 0;
      if (Stock.waterproof(item) || !material.wetWear) {
        item.w = 0;
        return;
      }
      const protectedTime = Math.min(minutes, Math.max(0, (item.seal || 0) - item.t));
      const dt = minutes - protectedTime;
      if (protectedTime) item.w = 0;
      if (!dt) return;
      // Approach equilibrium continuously. Integrate moisture over the
      // interval so a long wait causes the same wear as many short ones.
      const target = Math.max(0, environment.wet - (environment.heat ? 42 : 0));
      // Air can circulate on both sides of a hanging garment. Airflow
      // speeds evaporation without accelerating rain or shortening seals.
      const k =
        target > item.w
          ? 1 / 65
          : ((environment.airflow ?? 1) * (1 + (item.bonuses?.drying || 0) / 100)) /
            (environment.heat ? 42 : 190);
      const diff = item.w - target;
      step.wetMinutes = Math.max(0, target * dt - (diff * Math.expm1(-dt * k)) / k);
      item.w = Stock.clamp(target + diff * Math.exp(-dt * k));
    },
    describe({ item, material, now, next, environment }, add) {
      if (Stock.waterproof(item) || !material.wetWear) return;
      if (item.seal > now) return add('sealed', duration(item.seal - now) + ' remaining');
      const change = next.w - item.w;
      if (Math.abs(change) < 0.5) return;
      const cause = change < 0 && environment.heat ? 'Near heat' : environment.source || 'Conditions here';
      add(change > 0 ? 'wetting' : 'drying', cause);
    },
  };
  const surface = {
    types: {
      rusting: type(
        'Rusting',
        'warn',
        'Salt water attacks exposed steel and iron. Leave the shallows or use a waterproof bag.'
      ),
      corroding: type(
        'Corroding',
        'warn',
        'Salt water attacks copper. Leave the shallows or keep it in a waterproof bag.'
      ),
      contactWear: type(
        'Contact damage',
        'warn',
        'Salt water damages electronics. Use a waterproof bag or seal the device with machine oil.'
      ),
      softening: type(
        'Softening',
        'warn',
        'Submerged paper loses condition quickly. Keep it in a waterproof bag while wading.'
      ),
      wetWear: type(
        'Water damage',
        'warn',
        'Salt water damages exposed material. Leave the shallows or use waterproof gear.'
      ),
    },
    advance({ item, material, wetMinutes, environment }) {
      if (!environment.saltwater) return;
      const loss = Math.min(
        item.d,
        (material.wetWear * Stock.wearRate(item) * Landmarks.wetFactor(item) * wetMinutes) / (100 * 1440)
      );
      if (loss > 0) {
        item.d -= loss;
        // A repair restores condition but keeps the copy's exposure history.
        item.waterWear = (item.waterWear || 0) + loss;
      }
    },
    describe({ item, material, now, environment }, add) {
      if (!environment.saltwater) return;
      if (!item.d || Stock.waterproof(item) || item.seal > now || item.w < 0.5 || !material.wetWear) return;
      const daily = (material.wetWear * Stock.wearRate(item) * Landmarks.wetFactor(item) * item.w) / 100;
      add(material.damage, rate(daily) + '% condition lost per day in salt water');
    },
  };
  const freshness = {
    types: {
      spoiling: type(
        'Spoiling',
        'food',
        'Eat, cook or preserve perishable food before it spoils. A fridge or upgraded store slows decay.'
      ),
      spoiled: type('Spoiled', 'warn', 'Compost spoiled food in a kitchen plot or destroy it from the inventory.'),
    },
    advance({ item, def, minutes, environment }) {
      if (def.hours)
        item.d = Stock.clamp(item.d - (minutes * 100 * (environment.chill ?? 1)) / (Stock.hours(item) * 60));
    },
    describe({ item, def, environment }, add) {
      if (!def.hours) return;
      if (!item.d) return add('spoiled', 'Unfit to eat');
      const speed = environment.chill ?? 1;
      const life = (Stock.hours(item) * 60 * item.d) / (100 * speed);
      add(
        'spoiling',
        'Up to ' +
          duration(life) +
          ' left' +
          (speed < 1 ? ' · ' + Math.round(100 * (1 - speed)) + '% slower' : '')
      );
    },
  };
  const combustion = {
    types: {
      burning: type(
        'Burning',
        'flame',
        'A burning torch extends sight. Snuff it to conserve fuel. Storms, wading and stowing put the flame out.'
      ),
      spent: type(
        'Burnt out',
        'muted',
        'The pitch has burned away. Strip the handle for wood or keep it as a club.'
      ),
      tooWet: type('Too wet to light', 'water', 'Dry the torch near a campfire before trying to light it.'),
    },
    advance({ item, def, environment, minutes }) {
      if (!def.burn || !item.lit) return;
      if (environment.quench || !item.d) item.lit = false;
      else {
        item.fuel = Math.max(0, item.fuel - minutes);
        if (!item.fuel) item.lit = false;
      }
    },
    describe({ item, def }, add) {
      if (!def.burn) return;
      if (item.lit) add('burning', duration(item.fuel) + ' fuel · +' + def.burn.light + ' sight');
      else {
        const block = ignitionBlock(item);
        if (block === 'spent') add(block, 'No pitch left');
        if (block === 'tooWet') add(block, 'Dry it before lighting.');
      }
    },
  };
  const durability = {
    types: {
      leaky: type(
        'Leaky seams',
        'water',
        'Rain seeps through the lining into your clothes. Patch the jacket with a canvas strip or change into a sound one.'
      ),
      broken: type(
        'Broken',
        'warn',
        'Repair this item to restore its performance or strip it for materials.'
      ),
      damaged: type('Badly worn', 'warn', 'This item is close to breaking. Inspect it for repair materials.'),
    },
    describe({ item, def }, add) {
      if (Stock.leaky(item))
        add('leaky', 'Repair with a canvas strip to at least ' + Stock.seamLimit + '% condition.');
      if (!def.slot || item.d >= 25) return;
      add(item.d ? 'damaged' : 'broken', Math.ceil(item.d) + '% condition');
    },
  };
  return new ItemSimulation([moisture, surface, freshness, combustion, durability]);
})();
