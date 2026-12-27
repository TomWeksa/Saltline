'use strict';

// Each fixture gets one improvement from a good fit between a part and
// its job. Matching more than one component never multiplies the reward.
const FittingQualities = (() => {
  const upgrades = {
    boardTime: [60, (n) => '+' + n + ' minutes of light per bank unit'],
    solarGain: [20, (n) => '+' + n + '% daylight charging'],
    bankSpace: [10, (n) => '+' + n + ' units of usable power storage'],
    chargeSpeed: [20, (n) => '+' + n + '% charging speed for both cells'],
    windGain: [15, (n) => '+' + n + '% wind generation'],
    extraPower: [1, (n) => '+' + n + ' unit per charcoal'],
    heaterSaving: [15, (n) => 'Uses ' + n + '% less power while heating'],
    relayRange: [12, (n) => '+' + n + ' tiles of relay range'],
    batchGrade: [5, (n) => '+' + n + ' grade on items made here'],
    snareOdds: [8, (n) => '+' + n + ' points to catch chance, up to 96%'],
    bunkRest: [10, (n) => '+' + n + '% rest bonus under cover'],
    seatRest: [1.5, (n) => '+' + n + ' energy per hour during seated rest'],
    rackAir: [20, (n) => '+' + n + '% drying speed out of rain'],
    preserve: [15, (n) => 'Food inside spoils ' + n + '% more slowly'],
    bottles: [1, (n) => '+' + n + ' bottle per refill'],
    soilCover: [15, (n) => 'Loses ' + n + '% less moisture to evaporation'],
    nesting: [15, (n) => '+' + n + '% honey production outside winter'],
  };
  const timber = 'straight dense';
  const gears = 'precise smooth';
  const copper = 'conductive pure';
  const wiring = 'conductive insulated';
  const padding = 'fluffy warm';
  const profiles = {
    // Power and communications
    solar: ['solarGain', { panel: 'efficient conductive clear', circuit: 'efficient precise conductive', glass: 'clear' }],
    battery: ['bankSpace', { accumulator: 'efficient conductive' }],
    charger: ['chargeSpeed', { wire: copper, circuit: 'efficient precise conductive' }],
    windmill: [
      'windGain',
      { rotor: 'balanced strong precise', dynamo: 'precise efficient conductive', cable: wiring },
    ],
    machinery: ['extraPower', { dynamo: 'efficient precise conductive', parts: gears, cable: wiring }],
    relay: ['relayRange', { wire: copper, circuit: 'efficient precise conductive', wood: 'straight' }],
    heater: ['heaterSaving', { brickwork: 'dense', coil: wiring, cable: wiring }],
    // A stable frame, a cleanly running drive or heat-retaining lining
    // improves the quality of the finished items at that station.
    fire: ['batchGrade', { wood: 'dense' }],
    bench: ['batchGrade', { wood: 'straight strong dense', nails: 'hard strong', scrap: 'hard strong tough' }],
    loom: ['batchGrade', { plank: 'straight', parts: gears, cord: 'fine strong' }],
    mill: [
      'batchGrade',
      { saw: 'sharp hard', parts: gears, belt: 'resilient supple strong', wood: 'straight' },
    ],
    kiln: ['batchGrade', { brick: 'dense', wood: 'dense' }],
    forge: ['batchGrade', { brickwork: 'dense', parts: gears }],
    still: ['batchGrade', { coil: 'conductive fine', pot: 'dense' }],
    dryer: ['batchGrade', { cloth: 'fine absorbent', rope: 'strong', plank: 'straight' }],
    // Home and food production
    bed: ['bunkRest', { cloth: padding, wood: 'straight springy', cord: 'strong supple' }],
    sofa: ['seatRest', { cloth: padding, foam: 'warm springy', spring: 'springy' }],
    chair: ['seatRest', { wood: 'straight springy' }],
    table: ['seatRest', { wood: 'straight' }],
    clothesRack: ['rackAir', { wood: 'straight', cord: 'strong' }],
    chest: ['preserve', { wood: timber }],
    cupboard: ['preserve', { plank: timber }],
    pump: ['bottles', { cloth: 'fine', filter: 'porous fine clean' }],
    garden: ['soilCover', { wood: timber }],
    beehive: ['nesting', { herb: 'aromatic', cloth: padding, plank: timber }],
    net: ['snareOdds', { trap: 'springy precise strong' }],
  };

  function preview(k, items) {
    if (k === 'quayside') {
      const panel = items.some((o) => o.i === 'panel');
      const key = panel ? 'solarGain' : 'boardTime';
      const tags = [
        ...new Set(items.filter((o) => o.i === (panel ? 'panel' : 'fuse')).flatMap((o) => o.traits || [])),
      ];
      return { traits: tags, bonuses: tags.length ? { [key]: upgrades[key][0] } : {} };
    }
    const rule = profiles[k];
    const traits = new Set();
    const bonuses = {};
    if (rule) {
      const [bonus, accepts] = rule;
      for (const item of items || []) {
        if (!item.traits || !accepts[item.i]) continue;
        const relevant = accepts[item.i].split(' ');
        for (const key of item.traits) if (relevant.includes(key)) traits.add(key);
      }
      if (traits.size) bonuses[bonus] = upgrades[bonus][0];
    }
    return { traits: [...traits], bonuses };
  }
  // A station built with precision parts before the clock change retains
  // its craftsmanship bonus when placed, moved or restored from a save.
  function batchGrade(station) {
    const b = station?.bonuses;
    return b?.batchGrade ?? (b?.batchTime ? upgrades.batchGrade[0] : 0);
  }
  function describe(product) {
    const bonuses = product?.bonuses || {};
    const grade = batchGrade(product);
    return Object.entries(grade ? { ...bonuses, batchGrade: grade } : bonuses)
      .filter(([key, value]) => Object.hasOwn(upgrades, key) && value > 0)
      .map(([key, value]) => upgrades[key][1](value));
  }
  return { preview, describe, batchGrade };
})();
