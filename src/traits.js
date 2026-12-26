'use strict';

// A property belongs to the individual component. Grade and condition still
// describe workmanship and damage. An unmarked piece uses the original rules.
const Traits = (() => {
  const words = (s) => s.split(' ');
  const names = {
    straight: 'Straight-grained',
    fine: 'Fine',
    fluffy: 'Fluffy',
    pure: 'Pure',
    insulated: 'Well insulated',
    tough: 'Tough',
    efficient: 'Efficient',
    buoyant: 'Buoyant',
    precise: 'Precision-made',
    clean: 'Clean',
    springy: 'Springy',
    rich: 'Rich',
  };
  const label = (k) => names[k] || k[0].toUpperCase() + k.slice(1);
  // Possibilities for a find, and the properties that can survive processing
  // into that component. For example, hot steel cannot inherit a textile finish.
  const sources = {
    wood: 'strong straight dense springy light',
    plank: 'strong straight light dense',
    handle: 'straight strong springy light',
    bat: 'strong balanced dense',
    pipe: 'tough strong hard',
    scrap: 'hard tough strong pure',
    ingot: 'hard tough pure strong',
    nails: 'hard strong tough',
    tinlid: 'reflective smooth hard',
    wire: 'conductive strong fine pure',
    chain: 'strong tough smooth',
    glass: 'clear pure reflective',
    lens: 'clear pure precise',
    pot: 'hard dense',
    shard: 'sharp hard',
    brick: 'dense hard',
    brickwork: 'dense',
    file: 'hard tough',
    spring: 'springy tough strong',
    parts: 'precise smooth tough',
    bearings: 'precise smooth hard',
    belt: 'resilient supple strong',
    cable: 'conductive insulated tough',
    coil: 'conductive insulated fine',
    fuse: 'precise pure',
    cell: 'efficient insulated',
    circuit: 'efficient precise conductive',
    panel: 'efficient conductive clear',
    accumulator: 'efficient conductive',
    rotor: 'balanced strong precise',
    dynamo: 'efficient precise conductive',
    charcoal: 'dense porous pure',
    oil: 'pure',
    filter: 'porous fine clean',
    rubber: 'resilient springy supple',
    resin: 'adhesive waxy pure',
    wax: 'waxy pure',
    tape: 'adhesive strong waxy',
    foam: 'warm springy light',
    sheet: 'light tough supple',
    leather: 'supple tough warm waxy',
    linen: 'clean absorbent fine fluffy strong',
    cloth: 'strong absorbent fine fluffy warm',
    wool: 'fluffy warm fine strong',
    fabric: 'strong waxy fine warm tough',
    cord: 'strong fine supple',
    rope: 'strong supple tough',
    bone: 'hard dense',
    hook: 'sharp hard fine strong',
    strandfloat: 'buoyant light balanced',
    trap: 'springy precise strong',
    saw: 'hard sharp',
    bandage: 'absorbent clean fine',
    salve: 'potent pure',
    spirit: 'pure potent',
    pills: 'potent',
    tea: 'potent aromatic clean',
    herb: 'aromatic potent',
    water: 'clean pure',
    brine: 'rich clear',
    salt: 'pure fine',
    fish: 'oily rich',
    perch: 'rich',
    eel: 'oily rich',
    cod: 'rich',
    crab: 'sweet rich',
    smoked: 'oily rich sweet',
    meat: 'rich',
    apple: 'juicy sweet',
    tins: 'oily rich',
    beans: 'rich',
    milk: 'rich sweet',
    oats: 'rich fine',
    potato: 'rich',
    wheat: 'rich fertile',
    honey: 'sweet aromatic',
    berries: 'sweet juicy',
    mushroom: 'aromatic rich',
    onion: 'sweet aromatic',
    kelp: 'rich',
    kale: 'rich',
    carrot: 'sweet juicy',
    seeds: 'fertile',
    seaglass: 'clear smooth',
    cabochon: 'clear smooth',
  };
  const pools = Object.fromEntries(Object.entries(sources).map(([i, list]) => [i, words(list)]));

  // Never advance the coast's random stream. A reload, a new view, or a
  // different crafting order cannot change the properties of an existing copy.
  function discover(seed, o) {
    const pool = pools[o.i];
    if (!pool || o.traits || o.from || !o.n) return;
    const roll = Coast.hash(seed ^ Math.imul(o.n, 0x53a751) ^ 0x421db15);
    if (roll % 100 >= 24) return;
    const index = Coast.hash(roll + 1) % pool.length;
    o.traits = [pool[index]];
    if (o.i === 'seeds') o.bonuses = { growth: 15 };
    if (pool.length > 1 && roll % 100 < 2)
      o.traits.push(pool[(index + 1 + (Coast.hash(roll + 2) % (pool.length - 1))) % pool.length]);
  }
  // Conversion only at a specific processing step. Otherwise a property
  // passes through unchanged if it makes sense in the new material.
  const conversions = {
    cloth: { clean: 'fine' },
    cord: { fluffy: 'supple' },
    rope: { fine: 'supple' },
    fabric: { adhesive: 'tough', fluffy: 'warm', pure: 'waxy' },
    tape: { fine: 'strong', pure: 'adhesive' },
    charcoal: { light: 'porous' },
    filter: { absorbent: 'fine', pure: 'clean' },
    ingot: { dense: 'hard' },
    shard: { dense: 'sharp' },
    hook: { dense: 'hard', pure: 'fine' },
    nails: { pure: 'strong' },
    spring: { hard: 'springy', fine: 'springy' },
    parts: { hard: 'precise', strong: 'tough', pure: 'smooth' },
    bearings: { pure: 'smooth', tough: 'hard' },
    belt: { tough: 'strong', springy: 'resilient', adhesive: 'strong' },
    circuit: { fine: 'precise', pure: 'conductive', insulated: 'efficient' },
    cable: { pure: 'conductive', resilient: 'insulated', supple: 'insulated', strong: 'tough' },
    coil: { pure: 'conductive', adhesive: 'insulated', waxy: 'insulated' },
    fuse: { fine: 'precise', clear: 'pure' },
    lens: { pure: 'clear' },
    panel: { pure: 'clear', precise: 'efficient', insulated: 'efficient' },
    rotor: { smooth: 'balanced', tough: 'strong' },
    dynamo: { smooth: 'efficient', fine: 'precise' },
    accumulator: { pure: 'conductive', insulated: 'efficient' },
    trap: { fine: 'precise', smooth: 'precise', tough: 'strong' },
    saw: { pure: 'hard', strong: 'tough' },
    pot: { pure: 'hard' },
    brickwork: { hard: 'dense' },
    tea: { pure: 'clean' },
    bandage: { fluffy: 'absorbent' },
    salve: { aromatic: 'potent' },
    seeds: { rich: 'fertile', potent: 'fertile', juicy: 'fertile', sweet: 'fertile' },
    water: { clear: 'clean', fine: 'clean', porous: 'clean' },
    salt: { rich: 'pure' },
  };
  // Each rule describes a working contribution, not a generic grade bump.
  // Different copies with the same property confer it only once per batch.
  const rules = new Map();
  function use(products, properties, stat, value) {
    for (const i of words(products)) {
      if (!rules.has(i)) rules.set(i, []);
      rules.get(i).push({ accept: words(properties), stat, value });
    }
  }
  const arms =
    'club knife shiv staff nailbat maul flail billhook catapult bar spear axe bow blade cleaver pike repeater';
  const wear = 'boots waders jumper coat vest hood poncho cardigan socks oilcoat snowboots';
  const packs = 'sling pack frame satchel drybag';
  const tools =
    'pick saw rod tent raft motor toolkit lamp mask watering mug handlamp boxcamera phone laptop radio wireless reelTape tidepost buoyreader creel';
  use(arms, 'hard sharp dense springy', 'damage', 3);
  use('spear staff pike bow repeater catapult', 'straight precise balanced', 'damage', 2);
  use('nailbat', 'balanced', 'damage', 2);
  use('flail', 'smooth', 'damage', 2);
  use('pike maul billhook flail repeater cleaver', 'light', 'handling', 1);
  use(arms + ' ' + tools, 'tough strong resilient adhesive', 'durability', 14);
  use('pick saw toolkit watering mug motor boxcamera', 'hard precise smooth pure', 'durability', 15);
  use('bolt pellet', 'hard precise straight dense smooth', 'ammo', 3);
  use('torch', 'dense waxy adhesive', 'fuel', 25);
  use('flare', 'pure waxy fine', 'scare', 8);
  use('rod', 'springy strong', 'catch', 1);
  use('rod lure floatrig leger', 'sharp fine reflective buoyant balanced light', 'tackle', 6);
  use('rod lure floatrig leger', 'hard', 'durability', 14);
  use('creel', 'straight fine strong', 'crab', 20);
  use('mask', 'porous fine clean', 'filter', 8);
  use('lamp', 'clear reflective pure', 'light', 1);
  use('compass sextant', 'clear pure precise fine', 'survey', 1);
  use('radio wireless', 'efficient conductive pure fine', 'efficiency', 15);
  use(
    'radio wireless phone laptop lamp handlamp buoyreader reelTape',
    'insulated precise efficient',
    'durability',
    15
  );
  use('handlamp', 'efficient conductive reflective clear', 'fuel', 20);
  use('pendant', 'clear smooth fine', 'trade', 1);
  use('seeds', 'fertile', 'growth', 15);
  use(wear, 'fluffy warm', 'warm', 6);
  use('oilcoat snowboots', 'fine', 'warm', 3);
  use(wear + ' ' + packs + ' harness tent raft', 'strong tough resilient waxy adhesive', 'durability', 14);
  use('jumper cardigan socks hood boots tent pack frame sling', 'fine light', 'drying', 20);
  use('boots vest coat waders hood snowboots oilcoat', 'hard dense springy', 'armour', 3);
  use(packs, 'strong supple light', 'litres', 1);
  use('harness', 'strong supple resilient', 'kg', 1);
  use('tent', 'warm fluffy', 'bedding', 6);
  use('raft', 'buoyant light supple', 'durability', 16);
  use('bandage firstaid', 'absorbent fine', 'bleed', 8);
  use('bandage salve firstaid tonic', 'clean pure potent', 'hp', 6);
  use('salve firstaid tonic', 'potent aromatic', 'sick', 6);
  use('water tea', 'clean pure', 'water', 4);
  use('tea', 'potent aromatic', 'energy', 6);
  use('tea', 'rich sweet', 'hunger', 4);
  use('tea', 'juicy', 'water', 5);
  use('bread smoked jerky stew porridge ration saltfish supper', 'rich oily', 'hunger', 6);
  use('bread stew porridge ration smoked saltfish supper', 'sweet aromatic', 'energy', 5);
  use('stew porridge ration', 'juicy', 'water', 4);
  use('bread stew porridge', 'pure clean fine', 'hp', 3);
  use('saltfish', 'pure fine', 'fresh', 25);
  use('ration', 'pure fine', 'energy', 5);

  function preview(r, items = []) {
    if (!r.i) return FittingQualities.preview(r.k, items || []);
    const i = r.i,
      pool = pools[i],
      bonuses = {},
      carried = new Set(),
      applied = new Set();
    for (const item of items || []) {
      for (const key of item.traits || []) {
        const trait = conversions[i]?.[key] || key;
        if (pool?.includes(trait)) carried.add(trait);
        for (const rule of rules.get(i) || []) {
          if (!rule.accept.includes(trait)) continue;
          // Apply a given effect once per matching rule, even when a large
          // batch contains many copies. A second property can earn a
          // different benefit, but duplicate components never multiply it.
          if (!applied.has(rule)) {
            bonuses[rule.stat] = (bonuses[rule.stat] || 0) + rule.value;
            applied.add(rule);
          }
          carried.add(trait);
        }
      }
    }
    return { traits: [...carried], bonuses };
  }
  function apply(o, result) {
    if (result.traits.length) o.traits = result.traits.slice();
    if (Object.keys(result.bonuses).length) o.bonuses = { ...result.bonuses };
    if (o.i === 'torch') o.fuel = Stock.burnMinutes(o);
    return o;
  }
  const effects = {
    handling: '{n} less energy per attack',
    trade: '+{n} dry cell at Mill Wharf',
    damage: '+{n} strike',
    ammo: '+{n} shot damage',
    armour: '+{n} armour',
    warm: '+{n} insulation',
    kg: '+{n} kg carry limit',
    litres: '+{n} L capacity',
    catch: '+{n} m per reel',
    light: '+{n} light range',
    survey: '+{n} survey range',
    filter: '+{n} filtration',
    durability: '{n}% less wear',
    drying: '{n}% faster drying',
    efficiency: '{n}% less battery use',
    fresh: '{n}% longer shelf life',
    fuel: '{n}% longer burn',
    tackle: '+{n} points to bite chance',
    crab: '{n}% chance of an extra crab',
    growth: '{n}% faster crop growth',
    scare: '+{n} scare turns',
    bedding: '+{n} tent insulation',
    hunger: '+{n} food',
    energy: '+{n} energy',
    water: '+{n} hydration',
    hp: '+{n} health',
    bleed: '+{n} clotting',
    sick: '+{n} illness relief',
  };
  function describe(o) {
    const keys = Object.keys(o.bonuses || {});
    if (keys.some((k) => !effects[k])) return FittingQualities.describe(o);
    return keys.map((k) => effects[k].replace('{n}', o.bonuses[k]));
  }
  // Derive suggestions from the actual recipes and effects. Only a few
  // examples are shown on the item. The chooser previews any combination.
  function hints(o) {
    if (!o.traits?.length) return [];
    const effects = new Map(),
      parts = new Map();
    function add(name, r) {
      const result = preview(r, [o]);
      const benefits = describe(result);
      if (benefits.length) {
        const effect = benefits.join(' · ');
        if (!effects.has(effect)) effects.set(effect, name + ' · ' + effect);
      } else if (result.traits.length) {
        const carried = result.traits.map(label).join(' · ');
        if (!parts.has(carried)) parts.set(carried, name + ' · ' + carried);
      }
    }
    for (const r of Stock.plans) if (r.req[o.i]) add(Stock.defs[r.i].name, r);
    for (const [k, [name, , req]] of Object.entries(Stock.structures)) if (req[o.i]) add(name, { k });
    if (o.i === 'seeds' && o.traits.includes('fertile')) return ['Kitchen plot · 15% faster growth'];
    if (o.i === 'seaglass') add('Polished sea glass', { i: 'cabochon' });
    if (o.i === 'cabochon' || o.i === 'wire') add('Glass pendant', { i: 'pendant' });
    if (o.i === 'fuse' || o.i === 'panel') add('Quayside lighting', { k: 'quayside' });
    return [...effects.values(), ...parts.values()].slice(0, 3);
  }
  function reference(o) {
    const qualities = o.traits?.map(label).join(' · ');
    return Stock.defs[o.i].name + ' #' + o.n + (qualities ? ' (' + qualities + ')' : '');
  }
  return { label, pools, discover, preview, apply, describe, hints, reference };
})();
