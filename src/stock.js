// Units for physical stock are grams, millilitres and game minutes. Each copy
// travels through the world independently, including the ones left on shelves.
const Stock = (() => {
  // Wet wear is daily condition loss during saltwater immersion at full saturation.
  const material = (name, wetWear, useWear, damage = 'wetWear') => ({
    name,
    wetWear,
    useWear,
    damage,
  });
  const materials = {
    steel: material('Carbon steel', 6, 3, 'rusting'),
    iron: material('Cast iron', 8, 4, 'rusting'),
    polymer: material('Polymer', 0.18, 2),
    copper: material('Copper', 3, 3, 'corroding'),
    electrical: material('Electronics', 18, 4, 'contactWear'),
    wood: material('Timber', 1, 4),
    fibre: material('Plant fibre', 1.8, 4),
    cotton: material('Cotton', 1, 3),
    wool: material('Wool', 0.6, 3),
    hide: material('Hide', 1.2, 2.5),
    rubber: material('Rubber', 0.1, 1.8),
    glass: material('Glass', 0, 5),
    stone: material('Ceramic', 0, 3),
    liquid: material('Sealed liquid', 0, 0),
    food: material('Provisions', 1, 0),
    paper: material('Paper', 16, 6, 'softening'),
    drug: material('Medicine', 4, 0),
    wax: material('Pitch', 0, 1),
  };
  const defs = {},
    plans = [];
  function def(i, name, material, m, v, desc, options = {}) {
    defs[i] = { i, name, material, m, v, desc, cat: 'Salvage', ...options };
  }
  function food(i, name, m, v, hours, hunger, water, hp, energy, desc, risk = 0) {
    def(i, name, water >= 30 || i === 'brine' ? 'liquid' : 'food', m, v, desc, {
      cat: 'Food',
      hours,
      hunger,
      water,
      hp,
      energy,
      risk,
      use: water >= 30 || i === 'brine' ? 'Drink' : 'Eat',
    });
  }
  food('water', 'Clean water', 550, 600, 0, 0, 48, 0, 0, 'A sealed half litre. Keep two for a long walk.');
  food('brine', 'Ditch water', 530, 580, 0, 0, 28, 0, 0, 'Brown runoff. Boil before drinking.', 60);
  food('tea', 'Nettle tea', 350, 400, 24, 3, 34, 4, 22, 'Hot steeped leaves. Clears the fog of fatigue.');
  food('tins', 'Tinned sprats', 340, 330, 0, 39, -4, 0, 6, 'A pull tab and a century of shelf life.');
  food('apple', 'Russet apple', 160, 235, 94, 14, 11, 1, 0, 'Picked over a flooded garden wall.');
  food('bread', 'Brown loaf', 390, 940, 50, 42, -3, 0, 5, 'The crust still tastes of smoke.');
  food(
    'biscuit',
    'Ship biscuit',
    120,
    230,
    360,
    24,
    -5,
    0,
    3,
    'A little water makes it easier on the teeth.'
  );
  food(
    'stew',
    'Fish chowder',
    630,
    700,
    28,
    62,
    24,
    16,
    14,
    'Enough for two. You eat it straight from the pan.'
  );
  food('fish', 'Raw mullet', 420, 620, 12, 17, 0, 0, 0, 'Fresh from the channel. Smoke it at a fire.', 40);
  food('smoked', 'Smoked mullet', 320, 400, 100, 40, -2, 6, 4, 'Dry smoke preserves the oily flesh.');
  food('berries', 'Bramble fruit', 140, 210, 34, 13, 9, 0, 2, 'Sweet at the cost of a few scratches.');
  food('mushroom', 'Field caps', 155, 260, 42, 11, 3, 0, 0, 'Good in chowder. Risky raw.', 15);
  food('herb', 'Sea nettles', 40, 110, 80, 3, 1, 0, 0, 'Brew into tea or grind into a poultice.');
  food('meat', 'Raw haunch', 610, 660, 15, 24, -2, 0, 0, 'Strip and dry over a low fire.', 55);
  food('jerky', 'Dried strips', 250, 340, 140, 48, -6, 5, 9, 'A meal for the road.');
  function med(i, name, m, hp, bleed, sick, desc) {
    def(i, name, 'drug', m, m * 2, desc, { cat: 'Aid', hp, bleed, sick, use: 'Treat' });
  }
  med('bandage', 'Field dressing', 70, 12, 24, 0, 'Bind a wound before you lose more blood.');
  med('salve', 'Resin salve', 95, 24, 12, 16, 'Pine resin and crushed nettle.');
  med('pills', 'Blue tablets', 20, 5, 0, 75, 'A sealed course for marsh fever.');
  med('tonic', 'Restorative', 190, 40, 28, 50, 'Bitter clinic issue. Worth its weight in wire.');
  const supplies = [
    ['cloth', 'Canvas strip', 'cotton', 160, 320, 'Useful for dressings, slings and shelters.'],
    ['scrap', 'Plate scrap', 'iron', 440, 180, 'Rusted cladding. Hammer it into tools.'],
    ['wood', 'Driftwood', 'wood', 700, 1250, 'Saw marks under the weed. Burns or builds.'],
    ['wire', 'Copper wire', 'copper', 120, 180, 'Salvage for coils and snare loops.'],
    ['tape', 'Sealing tape', 'polymer', 100, 155, 'Patches fabric, rubber and cracked seals.'],
    ['cord', 'Twine', 'fibre', 100, 205, 'Enough to bind a shaft. Braid for strength.'],
    ['resin', 'Pine pitch', 'wax', 135, 140, 'Sticky amber sealant for repairs and salve.'],
    ['leather', 'Hide offcut', 'hide', 240, 500, 'Cut from a seat or stripped from a carcass.'],
    ['rubber', 'Inner tube', 'rubber', 350, 550, 'Patch into watertight boots.'],
    ['glass', 'Clear glass', 'glass', 250, 185, 'No cracks near the centre. Fit for optics.'],
    ['nails', 'Box of nails', 'steel', 155, 100, 'A handful of straight nails.'],
    ['charcoal', 'Charcoal', 'wood', 180, 350, 'For purifying filters and cook fires.'],
    ['spring', 'Coil spring', 'steel', 150, 160, 'Strong enough to trip a trap.'],
    ['oil', 'Machine oil', 'liquid', 275, 300, 'Holds back rust on working parts.'],
    ['cell', 'Dry cell', 'electrical', 185, 135, 'Powers portable equipment. Top up a flat or partly charged cell in a battery charger. Recipes need a full cell.'],
    ['parts', 'Gear set', 'steel', 490, 350, 'Teeth salvaged from a small gearbox.'],
    ['circuit', 'Control board', 'electrical', 190, 310, 'Sensitive to salt. Keep it dry.'],
    ['filter', 'Carbon filter', 'fibre', 210, 425, 'An insert for a respirator or a clean water supply.'],
    ['bolt', 'Steel bolt', 'steel', 65, 80, 'Crossbow ammunition. Spent when fired.'],
    ['hook', 'Barbed hook', 'steel', 15, 20, 'Filed to a point. For a rod or trap.'],
    ['rope', 'Hawser', 'fibre', 690, 1160, 'Braided line for heavy work.'],
    ['cable', 'Armoured cable', 'copper', 460, 405, 'Power cable with a rubber sleeve.'],
    ['fuse', 'Ceramic fuse', 'stone', 95, 80, 'An electrical weak link by design.'],
    ['coil', 'Field winding', 'copper', 435, 390, 'Insulated turns for a magnet or transmitter.'],
    ['lens', 'Fresnel lens', 'glass', 1450, 1800, 'A bright step of glass, polished for a lantern.'],
    ['bone', 'Shin bone', 'stone', 145, 155, 'Carve a hook from its hard white edge.'],
    ['brick', 'Firebrick', 'stone', 870, 680, 'Dense kiln lining. A useful heat shield.'],
    ['key', 'Service key', 'steel', 50, 65, 'Opens a single rusted lock. The bit snaps off inside.'],
  ];
  for (const args of supplies) def(...args);
  def(
    'blanket',
    'Anchor blanket',
    'wool',
    960,
    1740,
    'Cream wool with a little gold anchor woven into the indigo stripe. Spread it on a bunk, sofa or tent bedroll to keep warm while resting. Dry wool works best.',
    { cat: 'Tools', slot: 'tool', stats: {}, recycle: ['wool', 'cloth'] }
  );
  def('flare', 'Distress flare', 'polymer', 250, 350, 'Frightens nearby animals for several turns.', {
    cat: 'Aid',
    use: 'Ignite',
  });
  function gear(
    i,
    name,
    mat,
    m,
    v,
    slot,
    { waterproof = false, hardSoles = false, ...stats },
    desc,
    recycle
  ) {
    def(i, name, mat, m, v, desc, {
      cat: slot === 'hand' ? 'Arms' : slot === 'tool' ? 'Tools' : slot === 'bag' ? 'Bags' : 'Wear',
      slot,
      waterproof,
      hardSoles,
      stats,
      recycle,
    });
  }
  def(
    'torch',
    'Pitch torch',
    'wood',
    465,
    810,
    'Light it at a campfire for two hours of light. Snuff it to save pitch for the return trip.',
    {
      cat: 'Tools',
      slot: 'hand',
      stats: { damage: 9, reach: 1, cost: 3, noise: 2 },
      burn: { minutes: 120, light: 4, maxWet: 35 },
      recycle: ['wood'],
    }
  );
  gear(
    'knife',
    'Belt knife',
    'steel',
    240,
    260,
    'hand',
    { damage: 14, reach: 1, cost: 2, noise: 1 },
    'Fast, quiet and easy to mend.',
    ['scrap']
  );
  gear(
    'club',
    'Cudgel',
    'wood',
    850,
    1050,
    'hand',
    { damage: 18, reach: 1, cost: 4, noise: 3 },
    'A heavy stick with a weighted end.',
    ['wood']
  );
  gear(
    'axe',
    'Boarding axe',
    'iron',
    1590,
    1450,
    'hand',
    { damage: 31, reach: 1, cost: 5, noise: 5, chop: 2 },
    'Fell a tree or split a skull.',
    ['scrap', 'wood']
  );
  gear(
    'spear',
    'Fish spear',
    'wood',
    1190,
    1850,
    'hand',
    { damage: 23, reach: 2, cost: 3, noise: 2 },
    'Keep a tile between you and a hound.',
    ['wood', 'scrap']
  );
  gear(
    'bow',
    'Winch crossbow',
    'steel',
    2190,
    2650,
    'hand',
    { damage: 52, reach: 7, cost: 5, noise: 4, ammo: 'bolt' },
    'Fires one steel bolt per shot.',
    ['parts', 'wood', 'spring']
  );
  gear(
    'blade',
    'Cane knife',
    'steel',
    1030,
    900,
    'hand',
    { damage: 39, reach: 1, cost: 3, noise: 3 },
    'A leaf spring ground to a broad edge.',
    ['scrap', 'leather']
  );
  gear(
    'bar',
    'Wrecking bar',
    'steel',
    1080,
    790,
    'hand',
    { damage: 21, reach: 1, cost: 4, noise: 5, pry: 1 },
    'Pry open locks. Loud, even in rain.',
    ['scrap', 'scrap']
  );
  function tool(i, name, mat, m, v, stats, desc, recycle) {
    gear(i, name, mat, m, v, 'tool', stats, desc, recycle);
  }
  tool('saw', 'Folding saw', 'steel', 510, 560, { chop: 3 }, 'Cuts live timber into usable lengths.', [
    'scrap',
    'wood',
  ]);
  tool('pick', 'Lock picks', 'steel', 80, 85, { pry: 2 }, 'Opens locked containers quietly.', ['wire']);
  tool(
    'rod',
    'Sea rod',
    'wood',
    890,
    940,
    { catch: 2 },
    'A well-kept rod brings in more line with each turn.',
    ['hook', 'cord']
  );
  tool(
    'raft',
    'Folding coracle',
    'rubber',
    2720,
    2750,
    { sail: 1 },
    'Carry it to paddle across deep channels.',
    ['rubber', 'rope']
  );
  tool(
    'motor',
    'Outboard',
    'steel',
    2860,
    2340,
    { engine: 1 },
    'Fitted automatically to a carried coracle. Speeds crossings.',
    ['parts', 'coil', 'wire']
  );
  tool(
    'tent',
    'Trail tent',
    'cotton',
    1640,
    2500,
    { camp: 1 },
    'Pitch from Rest for rain cover. A nearby tree blocks wind. Under a sound roof it holds more warmth.',
    ['cloth', 'rope']
  );
  tool('trap', 'Snare kit', 'steel', 580, 550, { set: 1 }, 'Place near woodland. Bait it after placing it.', [
    'wire',
    'spring',
  ]);
  tool(
    'toolkit',
    'Tool roll',
    'steel',
    1200,
    1280,
    { bench: 1 },
    'Craft bench recipes on the move. Improves repairs.',
    ['scrap', 'parts', 'cloth']
  );
  tool(
    'watch',
    'Wristwatch',
    'steel',
    78,
    75,
    { timepiece: 1, waterproof: true },
    'Carry this mechanical watch to read the exact time. Its sealed case is waterproof.'
  );
  tool(
    'compass',
    'Survey compass',
    'glass',
    155,
    140,
    { survey: 1 },
    'Survey one tile further, even in fog. Walls still block your view.',
    ['glass', 'wire']
  );
  gear(
    'lamp',
    'Head torch',
    'electrical',
    350,
    300,
    'head',
    { light: 5 },
    'Extends survey range at night. Uses charge in darkness.',
    ['cell', 'wire']
  );
  gear(
    'mask',
    'Respirator',
    'rubber',
    520,
    460,
    'face',
    { filter: 90 },
    'Keeps industrial mist out of your lungs.',
    ['rubber', 'filter']
  );
  gear(
    'boots',
    'Work boots',
    'hide',
    850,
    1300,
    'feet',
    { armour: 7, hardSoles: true },
    'Steel caps prevent cuts on broken fittings.',
    ['leather']
  );
  gear(
    'waders',
    'Chest waders',
    'rubber',
    1450,
    1800,
    'feet',
    { armour: 4, waterproof: true, hardSoles: true, wade: 1 },
    'Walk the flooded flats as quickly as a dry road.',
    ['rubber', 'cloth']
  );
  gear(
    'jumper',
    'Fisher’s knit',
    'wool',
    570,
    1050,
    'body',
    { warm: 48, armour: 5 },
    'Warm even when damp.',
    ['cloth', 'cloth']
  );
  gear(
    'coat',
    'Oilskin',
    'polymer',
    930,
    1230,
    'body',
    { warm: 25, waterproof: true, armour: 12 },
    'A hooded rain jacket. Sound seams keep your inner layers dry. Your pack needs its own cover.',
    ['cloth', 'rubber']
  );
  gear(
    'vest',
    'Plated jacket',
    'iron',
    2690,
    2150,
    'body',
    { warm: 24, armour: 45 },
    'Riveted shoulder plates over waxed canvas.',
    ['scrap', 'cloth', 'leather']
  );
  gear(
    'sling',
    'Canvas satchel',
    'cotton',
    350,
    640,
    'bag',
    { litres: 5 },
    'An old mail bag with a wide shoulder strap. Rain passes through the canvas.',
    ['cloth', 'cord']
  );
  gear(
    'pack',
    'Rigger pack',
    'hide',
    890,
    1230,
    'bag',
    { litres: 13 },
    'A roomy hide pack. Rain gets through the flap.',
    ['leather', 'cloth', 'cord']
  );
  gear(
    'frame',
    'Expedition frame',
    'steel',
    1380,
    1720,
    'bag',
    { litres: 23 },
    'A deep canvas hold stretched over a steel frame. Keep it out of the shallows.',
    ['scrap', 'leather', 'rope']
  );
  function plan(i, req, time, at = 'Hand', n = 1) {
    plans.push({ i, req, time, at, n });
  }
  plan('bandage', { cloth: 1 }, 6);
  plan('salve', { herb: 1, resin: 1 }, 12);
  plan('tonic', { pills: 1, tea: 1 }, 10);
  plan('water', { brine: 1 }, 9, 'Fire');
  plan('water', { brine: 1, filter: 1 }, 4);
  plan('tea', { water: 1, herb: 1 }, 10, 'Fire');
  plan('smoked', { fish: 1 }, 16, 'Fire');
  plan('jerky', { meat: 1 }, 23, 'Fire');
  plan('stew', { fish: 1, mushroom: 1, water: 1 }, 22, 'Fire', 2);
  plan('cord', { cloth: 1 }, 6, 'Hand', 2);
  plan('rope', { cord: 2 }, 12);
  plan('tape', { resin: 1, cloth: 1 }, 12, 'Hand', 2);
  plan('nails', { scrap: 1 }, 10, 'Bench', 3);
  plan('hook', { bone: 1 }, 8, 'Hand', 2);
  plan('hook', { wire: 1 }, 5, 'Hand', 2);
  plan('charcoal', { wood: 1 }, 18, 'Fire', 2);
  plan('filter', { charcoal: 1, cloth: 1 }, 8);
  plan('bolt', { wood: 1, scrap: 1 }, 10, 'Hand', 5);
  plan('torch', { wood: 1, cloth: 1, resin: 1 }, 10);
  plan('flare', { cloth: 1, oil: 1, resin: 1 }, 12, 'Hand', 2);
  plan('spring', { scrap: 1, wire: 1 }, 15, 'Bench');
  plan('parts', { scrap: 2, nails: 1 }, 22, 'Bench');
  plan('cable', { wire: 2, rubber: 1 }, 14, 'Bench');
  plan('coil', { wire: 2, tape: 1 }, 21, 'Bench');
  plan('fuse', { wire: 1, glass: 1 }, 12, 'Bench', 2);
  plan('circuit', { scrap: 1, wire: 2, cell: 1 }, 30, 'Bench');
  plan('lens', { glass: 3, resin: 1 }, 48, 'Bench');
  plan('club', { wood: 1 }, 4);
  plan('knife', { scrap: 1, cloth: 1 }, 12);
  plan('bar', { scrap: 2 }, 14, 'Bench');
  plan('spear', { wood: 1, scrap: 1, cord: 1 }, 14);
  plan('axe', { wood: 1, scrap: 2, cord: 1 }, 23, 'Bench');
  plan('bow', { wood: 2, spring: 1, rope: 1, parts: 1 }, 36, 'Bench');
  plan('blade', { spring: 1, scrap: 2, leather: 1 }, 32, 'Bench');
  plan('saw', { scrap: 1, nails: 1, wood: 1 }, 22, 'Bench');
  plan('pick', { wire: 1, scrap: 1 }, 9);
  plan('rod', { wood: 1, cord: 1, hook: 1 }, 12);
  plan('trap', { spring: 1, wire: 1, cord: 1 }, 14);
  plan('tent', { cloth: 3, rope: 1, wood: 1 }, 32);
  plan('raft', { rubber: 2, rope: 1, wood: 2, tape: 1 }, 42, 'Bench');
  plan('motor', { parts: 2, coil: 1, cable: 1, oil: 1 }, 50, 'Bench');
  plan('toolkit', { parts: 1, cloth: 1, scrap: 2 }, 38, 'Bench');
  plan('compass', { glass: 1, wire: 1, scrap: 1 }, 18, 'Bench');
  plan('lamp', { wire: 1, cell: 1, glass: 1 }, 18, 'Bench');
  plan('mask', { rubber: 1, filter: 1, cord: 1 }, 22);
  plan('boots', { leather: 2, cord: 1 }, 18);
  plan('waders', { rubber: 2, tape: 1, cloth: 1 }, 26);
  plan('jumper', { cloth: 3, cord: 1 }, 20);
  plan('coat', { cloth: 2, rubber: 1, resin: 1 }, 28);
  plan('vest', { leather: 2, cloth: 1, scrap: 3, nails: 2 }, 45, 'Bench');
  plan('sling', { cloth: 2, cord: 1 }, 12);
  plan('pack', { leather: 1, cloth: 2, cord: 2 }, 24);
  plan('frame', { scrap: 2, leather: 2, cloth: 2, rope: 1 }, 40, 'Bench');
  for (const args of [
    ['ingot', 'Billet steel', 'steel', 810, 200, 'Remelted rail. Tough enough for a permanent edge.'],
    ['plank', 'Planed timber', 'wood', 570, 940, 'Straight lumber from a powered mill.'],
    ['wool', 'Spun yarn', 'wool', 155, 480, 'For thermal liners and insulating cloth.'],
    ['fabric', 'Waxed sailcloth', 'fibre', 430, 790, 'A tough weather membrane for expedition kit.'],
    ['pot', 'Stoneware pot', 'stone', 750, 1380, 'A glazed vessel for distillation and food preserving.'],
    ['wax', 'Beeswax', 'wax', 170, 170, 'Proofs sailcloth. A by-product of a working hive.'],
    ['salt', 'Sea salt', 'stone', 190, 150, 'For curing rations. Render seawater in a still.'],
    ['brickwork', 'Kiln blocks', 'stone', 1250, 990, 'Heat-resistant facing for furnaces.'],
    ['rotor', 'Rotor blades', 'steel', 1140, 1840, 'A balanced set of turbine blades.'],
    ['belt', 'Drive belt', 'rubber', 365, 410, 'Turns the shaft on a machine.'],
    ['bearings', 'Ball bearings', 'steel', 210, 140, 'Matched rollers for a turbine shaft.'],
    ['panel', 'Solar panel', 'electrical', 1660, 2300, 'Use two to build a wall-mounted solar array.'],
    ['accumulator', 'Deep-cycle cell', 'electrical', 2140, 1190, 'Stores the turbine output in a bank.'],
    ['dynamo', 'Dynamo', 'electrical', 1210, 930, 'A generator salvaged from an old capstan.'],
    ['bait', 'Earthworms', 'food', 60, 105, 'Dig in soft ground. Feed fish or bait a trap.'],
    ['seeds', 'Seed packet', 'fibre', 26, 50, 'Mixed kitchen seeds. Select the crop when sowing.'],
  ])
    def(...args);
  food('honey', 'Heather honey', 330, 330, 0, 30, 2, 4, 17, 'Sealed in its own wax. Keeps indefinitely.');
  food(
    'ration',
    'Trail ration',
    250,
    310,
    0,
    66,
    -4,
    5,
    18,
    'Salted, dried and packed tight. Very little wasted weight.'
  );
  food('potato', 'New potatoes', 280, 410, 360, 31, 1, 1, 4, 'Stores well. Makes a useful bait for boar.');
  food('carrot', 'Carrots', 190, 250, 190, 19, 8, 2, 2, 'Hardy roots. Hares will come a long way for these.');
  food('onion', 'Red onions', 185, 200, 290, 16, 4, 1, 1, 'A little bite to give supper a lift.');
  food('kale', 'Winter kale', 155, 300, 92, 16, 9, 4, 0, 'Keeps growing well into winter.');
  food('wheat', 'Wheat sheaf', 320, 480, 410, 7, 0, 0, 0, 'Mill into bread or use as bait.');
  food('eel', 'Silver eel', 660, 650, 16, 22, 1, 0, 0, 'Most active after dark. Cure on a rack.', 54);
  food('perch', 'River perch', 410, 510, 14, 16, 1, 0, 0, 'Freshwater catch. Smoke before eating.', 38);
  food('cod', 'Coastal cod', 930, 1120, 11, 26, 2, 0, 0, 'A large offshore catch. Yields two fillets.', 46);
  food('crab', 'Shore crab', 320, 480, 8, 14, 1, 0, 0, 'Likes meat and tidal pools. Cook it quickly.', 48);
  tool(
    'radio',
    'Mesh transceiver',
    'electrical',
    420,
    350,
    { mesh: 1 },
    'A powered set shows the time and unread messages. Press V to read them. Carry a phone or laptop to send and reply.',
    ['circuit', 'wire', 'cell']
  );
  tool(
    'phone',
    'Mobile phone',
    'electrical',
    690,
    655,
    { terminal: 1 },
    'A stubby aerial and worn keys. Carry it with a working transceiver to send messages and replies.',
    ['circuit', 'glass']
  );
  tool(
    'laptop',
    'Field laptop',
    'electrical',
    2090,
    2840,
    { terminal: 1 },
    'The harbour engineer’s folding terminal. Carry it with a working transceiver to send messages and replies.',
    ['circuit', 'cable', 'glass', 'scrap']
  );
  tool(
    'sextant',
    'Survey sextant',
    'glass',
    620,
    690,
    { survey: 1 },
    'Survey three tiles further. Walls still block your view.',
    ['glass', 'lens', 'scrap']
  );
  tool(
    'manual',
    'Service handbook',
    'paper',
    190,
    300,
    { read: 1 },
    'Study the diagrams for a better finish on your next bench project.',
    ['cloth']
  );
  tool('lure', 'Casting spoon', 'steel', 58, 40, { lure: 1 }, 'A reusable lure for river and sea fishing.', [
    'hook',
    'wire',
  ]);
  tool(
    'watering',
    'Watering can',
    'steel',
    635,
    1350,
    { water: 1 },
    'A single bottle waters every nearby plot.',
    ['scrap', 'wire']
  );
  gear(
    'harness',
    'Hauling belt',
    'hide',
    630,
    810,
    'waist',
    { kg: 6 },
    'Shifts heavy loads onto the hips. Wear it to carry an extra 6 kg.',
    ['leather', 'belt']
  );
  gear(
    'cleaver',
    'Forge cleaver',
    'steel',
    1760,
    1660,
    'hand',
    { damage: 58, cost: 5, reach: 1, noise: 4, chop: 4 },
    'A broad cutting edge for brush, timber or defence.',
    ['ingot', 'plank']
  );
  gear(
    'pike',
    'Whaler’s pike',
    'steel',
    1550,
    1890,
    'hand',
    { damage: 38, reach: 3, cost: 4, noise: 3 },
    'A long, barbed steel head. Strike from three tiles away.',
    ['ingot', 'plank']
  );
  gear(
    'repeater',
    'Ratchet crossbow',
    'steel',
    3240,
    3200,
    'hand',
    { damage: 76, reach: 10, cost: 3, noise: 5, ammo: 'bolt' },
    'A rack of steel bolts and a geared cocking lever.',
    ['ingot', 'parts', 'spring']
  );
  gear(
    'oilcoat',
    'Polar oilskin',
    'polymer',
    1840,
    2040,
    'body',
    { warm: 72, waterproof: true, armour: 39 },
    'Insulated canvas over spring steel. Made for winter treks.',
    ['fabric', 'wool', 'ingot']
  );
  gear(
    'snowboots',
    'Marsh gaiters',
    'rubber',
    1490,
    1310,
    'feet',
    { armour: 13, warm: 22, waterproof: true, hardSoles: true, wade: 1 },
    'Sealed waders with felt lining.',
    ['rubber', 'wool']
  );
  gear(
    'satchel',
    'Longshore pack',
    'hide',
    1880,
    1850,
    'bag',
    { litres: 37, waterproof: true },
    'A sealed hold on an alloy frame. Keeps everything inside dry on long crossings.',
    ['fabric', 'ingot', 'rope']
  );
  plan('radio', { circuit: 1, cell: 1, wire: 2, scrap: 1 }, 38, 'Bench');
  plan('phone', { circuit: 1, cell: 1, glass: 1, wire: 1, tape: 1 }, 45, 'Bench');
  plan('laptop', { circuit: 1, cell: 1, glass: 1, cable: 1, scrap: 2 }, 52, 'Bench');
  plan('lure', { wire: 1, hook: 1, scrap: 1 }, 12);
  plan('watering', { scrap: 2, wire: 1 }, 18, 'Bench');
  plan('seeds', { wheat: 1 }, 8, 'Hand', 3);
  plan('seeds', { herb: 1, berries: 1 }, 8, 'Hand', 2);
  for (const i of ['eel', 'perch', 'cod', 'crab'])
    plan('smoked', { [i]: 1 }, 15, 'Fire', i === 'cod' ? 2 : 1);
  plan('bread', { wheat: 1, water: 1 }, 25, 'Fire', 2);
  plan('stew', { onion: 1, potato: 1, kale: 1, water: 1 }, 25, 'Fire', 3);
  plan('stew', { meat: 1, carrot: 1, water: 1 }, 22, 'Fire', 2);
  plan('bearings', { scrap: 2, oil: 1 }, 25, 'Bench');
  plan('belt', { rubber: 1, leather: 1, tape: 1 }, 24, 'Bench');
  plan('rotor', { parts: 1, scrap: 2, nails: 1 }, 38, 'Bench');
  plan('dynamo', { bearings: 1, coil: 1, parts: 1 }, 44, 'Bench');
  plan('accumulator', { cell: 2, scrap: 1, wire: 2 }, 38, 'Bench');
  plan('panel', { cell: 1, circuit: 2, glass: 2, cable: 1 }, 56, 'Bench');
  plan('harness', { leather: 2, belt: 1, cord: 1 }, 34, 'Bench');
  plan('pot', { brick: 1, charcoal: 1 }, 22, 'Kiln', 2);
  plan('brickwork', { brick: 2, charcoal: 1 }, 34, 'Kiln', 2);
  plan('plank', { wood: 2 }, 20, 'Mill', 4);
  plan('wool', { cloth: 2 }, 15, 'Loom', 2);
  plan('fabric', { cloth: 2, wax: 1, cord: 1 }, 23, 'Loom', 2);
  plan('fabric', { cloth: 3, resin: 2 }, 26, 'Loom');
  plan('ingot', { scrap: 3, charcoal: 1 }, 30, 'Forge', 2);
  plan('cleaver', { ingot: 2, plank: 1, belt: 1 }, 56, 'Forge');
  plan('pike', { ingot: 1, plank: 2, rope: 1 }, 45, 'Forge');
  plan('repeater', { ingot: 2, bearings: 1, spring: 2, plank: 1 }, 85, 'Forge');
  plan('oilcoat', { fabric: 3, wool: 2, ingot: 1, leather: 1 }, 65, 'Loom');
  plan('snowboots', { fabric: 1, wool: 1, rubber: 2, tape: 1 }, 36, 'Loom');
  plan('satchel', { fabric: 2, rope: 1, ingot: 1, leather: 2 }, 84, 'Loom');
  plan('sextant', { lens: 1, ingot: 1, glass: 1 }, 37, 'Bench');
  plan('salt', { brine: 1 }, 20, 'Still', 3);
  plan('water', { brine: 1 }, 12, 'Still', 2);
  plan('ration', { salt: 1, smoked: 1, potato: 1 }, 34, 'Dryer', 2);
  plan('ration', { salt: 1, meat: 1, honey: 1 }, 34, 'Dryer', 3);
  plan('ration', { salt: 1, wheat: 1, carrot: 1 }, 25, 'Dryer', 2);

  // Household salvage gives the first few miles their own equipment choices.
  for (const args of [
    ['pipe', 'Pipe offcut', 'iron', 910, 485, 'A short section of water main. Heavy enough for a maul.'],
    ['chain', 'Bike chain', 'steel', 340, 235, 'A few links seized solid. Useful for a flail or snare.'],
    ['file', 'Metal file', 'steel', 295, 170, 'The teeth are worn smooth. The steel still takes an edge.'],
    [
      'handle',
      'Ash handle',
      'wood',
      370,
      590,
      'A straight, springy tool handle with the old wedge still in it.',
    ],
    ['shard', 'Pottery shard', 'stone', 115, 90, 'Part of a blue dinner plate. Sharp enough to cut.'],
    [
      'sheet',
      'Plastic sheet',
      'polymer',
      280,
      430,
      'A length of greenhouse film. Folds small and keeps rain out.',
    ],
    ['foam', 'Foam pad', 'polymer', 140, 850, 'Closed cells trap warmth and protect delicate cargo.'],
    ['tinlid', 'Tin lid', 'steel', 48, 55, 'An old jam tin lid. Good for lures or a handful of pellets.'],
    [
      'linen',
      'Bed linen',
      'cotton',
      570,
      1050,
      'Threadbare down the middle. Tear it into cloth or save it for dressings.',
    ],
    ['pellet', 'Catapult pellet', 'steel', 12, 14, 'A small steel ball. Each shot uses one.'],
  ])
    def(...args);
  med(
    'spirit',
    'Antiseptic',
    145,
    7,
    0,
    24,
    'A brown bottle from the surgery. Also a component of first aid kits.'
  );
  med(
    'firstaid',
    'First aid kit',
    475,
    48,
    38,
    34,
    'Dressings and medicines in a hinged case. Treats injury, bleeding and illness together.'
  );
  food(
    'oats',
    'Rolled oats',
    210,
    560,
    1080,
    19,
    -10,
    0,
    3,
    'Dry enough to keep for weeks. A better breakfast hot.'
  );
  food(
    'milk',
    'Milk powder',
    125,
    250,
    720,
    14,
    -8,
    1,
    4,
    'A paper sachet from a school kitchen. Stir into porridge.'
  );
  food(
    'kelp',
    'Sea lettuce',
    120,
    195,
    17,
    10,
    3,
    0,
    1,
    'Green ribbons caught in the mesh of fishing nets. Good in chowder.'
  );
  food(
    'beans',
    'Baked beans',
    425,
    485,
    0,
    36,
    7,
    0,
    4,
    'A dented tin from the grocer. Eat cold or stretch into a stew.'
  );
  food(
    'porridge',
    'Hot porridge',
    390,
    440,
    10,
    37,
    16,
    10,
    19,
    'A hot bowl for cold mornings. Restores warmth and helps you recover.'
  );

  // These three can be picked up and used immediately.
  gear(
    'spanner',
    'Ring spanner',
    'steel',
    590,
    350,
    'hand',
    { damage: 19, reach: 1, cost: 3, noise: 4 },
    'One end still carries a spot of yellow paint from the machine shop.',
    ['scrap']
  );
  gear(
    'pan',
    'Frying pan',
    'iron',
    1230,
    1490,
    'hand',
    { damage: 24, reach: 1, cost: 4, noise: 8 },
    'Cook meals or swing it as a weapon. A good hit rings across the quay.',
    ['scrap', 'handle']
  );
  gear(
    'bat',
    'Cricket bat',
    'wood',
    1150,
    1930,
    'hand',
    { damage: 22, reach: 1, cost: 4, noise: 2 },
    'Willow with an old county badge. Add nails for a heavier swing.',
    ['wood']
  );

  gear(
    'shiv',
    'Shiv',
    'stone',
    195,
    160,
    'hand',
    { damage: 17, reach: 1, cost: 2, noise: 1 },
    'A brittle little edge with a bound grip. Quiet and easy to carry.',
    ['cord']
  );
  gear(
    'nailbat',
    'Nail bat',
    'wood',
    1050,
    1620,
    'hand',
    { damage: 29, reach: 1, cost: 5, noise: 5 },
    'The extra weight at the end makes each swing count.',
    ['wood']
  );
  gear(
    'maul',
    'Pipe maul',
    'iron',
    2340,
    1920,
    'hand',
    { damage: 43, reach: 1, cost: 8, noise: 10 },
    'Good for one hard blow. Save your strength for the walk back.',
    ['pipe', 'scrap']
  );
  gear(
    'flail',
    'Chain flail',
    'steel',
    850,
    920,
    'hand',
    { damage: 27, reach: 2, cost: 5, noise: 6 },
    'Reaches over a gap. The links rattle even on the backswing.',
    ['chain']
  );
  gear(
    'billhook',
    'Billhook',
    'steel',
    750,
    815,
    'hand',
    { damage: 32, reach: 1, cost: 3, noise: 3, chop: 1 },
    'A hedger’s curved blade. Cuts a small amount of timber at a time.',
    ['file']
  );
  gear(
    'staff',
    'Walking staff',
    'wood',
    780,
    1470,
    'hand',
    { damage: 15, reach: 2, cost: 2, noise: 2 },
    'The binding keeps your hands steady. Reach a hound two squares away.',
    ['wood']
  );
  gear(
    'catapult',
    'Catapult',
    'rubber',
    385,
    420,
    'hand',
    { damage: 18, reach: 5, cost: 2, noise: 1, ammo: 'pellet' },
    'A quiet way to hunt at a distance. Carry pellets for ammunition.',
    ['rubber']
  );
  gear(
    'hood',
    'Padded hood',
    'cotton',
    315,
    535,
    'head',
    { warm: 25, armour: 2 },
    'A padded hood with a turned-down brim. Takes the place of your head torch.',
    ['cloth']
  );
  gear(
    'poncho',
    'Rain poncho',
    'polymer',
    430,
    510,
    'body',
    { warm: 7, waterproof: true, armour: 2 },
    'A light rain cape with little protection from cold or teeth.',
    ['sheet']
  );
  gear(
    'drybag',
    'Roll-top dry bag',
    'polymer',
    675,
    980,
    'bag',
    { litres: 10, waterproof: true },
    'Keeps its contents dry on your back or in storage.',
    ['sheet', 'foam']
  );

  // Hand work and easy substitutions come first. All weapon recipes expend
  // some of their inputs even if the result is immediately stripped for parts.
  plan('shiv', { shard: 1, cloth: 1 }, 5);
  plan('shiv', { shard: 1, tape: 1 }, 4);
  plan('staff', { wood: 1, cord: 1 }, 6);
  plan('nailbat', { bat: 1, nails: 1 }, 8);
  plan('nailbat', { wood: 1, nails: 1, cord: 1 }, 13);
  plan('maul', { pipe: 1, handle: 1, scrap: 2 }, 31, 'Bench');
  plan('flail', { chain: 1, handle: 1, wire: 1 }, 18);
  plan('billhook', { file: 1, handle: 1, tape: 1 }, 26, 'Bench');
  plan('catapult', { wood: 1, rubber: 1, leather: 1 }, 16);
  plan('pellet', { tinlid: 1 }, 4, 'Hand', 4);
  plan('pellet', { scrap: 1 }, 10, 'Bench', 12);
  plan('pellet', { bearings: 1 }, 3, 'Hand', 10);
  plan('hood', { cloth: 1, foam: 1, sheet: 1 }, 19);
  plan('poncho', { sheet: 1, cord: 1, tape: 1 }, 14);
  plan('drybag', { sheet: 1, foam: 1, tape: 1, cord: 2 }, 29, 'Bench');
  plan('cloth', { linen: 1 }, 7, 'Hand', 3);
  plan('handle', { wood: 1 }, 12);
  plan('shard', { pot: 1 }, 4, 'Hand', 3);
  plan('scrap', { pipe: 1 }, 9, 'Bench');
  plan('pick', { file: 1, wire: 1 }, 7, 'Bench');
  plan('trap', { chain: 1, wire: 1, spring: 1 }, 13);
  plan('lure', { tinlid: 1, hook: 1, wire: 1 }, 8);
  plan('spear', { handle: 2, scrap: 1, tape: 1 }, 11);
  plan('tent', { sheet: 2, rope: 1, foam: 1 }, 25);
  plan('bandage', { linen: 1 }, 9, 'Hand', 3);
  plan('firstaid', { linen: 1, spirit: 1 }, 16);
  plan('firstaid', { bandage: 2, salve: 1, herb: 1 }, 19);
  plan('porridge', { oats: 1, water: 1 }, 11, 'Fire');
  plan('porridge', { oats: 1, milk: 1, water: 1 }, 14, 'Fire', 2);
  plan('porridge', { wheat: 1, berries: 1, water: 1 }, 20, 'Fire');
  plan('stew', { beans: 1, potato: 1, water: 1 }, 18, 'Fire', 2);
  plan('stew', { fish: 1, kelp: 1, water: 1 }, 15, 'Fire', 2);
  plan('ration', { oats: 1, berries: 1, honey: 1 }, 24, 'Dryer', 2);

  gear(
    'cardigan',
    'Harbour cardigan',
    'wool',
    445,
    810,
    'body',
    { warm: 42 },
    'Soft wool with a shawl collar and brass buttons. Keep it dry to change into after a wet walk.',
    ['wool', 'cloth']
  );
  gear(
    'socks',
    'Wool socks',
    'wool',
    155,
    280,
    'feet',
    { warm: 20 },
    'Thick hand-knit socks for cold floorboards. Change into boots before crossing sharp scrap.',
    ['wool']
  );
  // The wardrobe module runs after the other recipe lists so their indexes stay stable.
  function addHomeRecipes() {
    plan('cardigan', { wool: 2, cloth: 1 }, 36);
    plan('socks', { wool: 1 }, 22);
  }

  const cabinets = [
    'chest',
    'cupboard',
    'shelf',
    'fridge',
    'locker',
    'desk',
    'crates',
    'toolbox',
    'medkit',
    'suitcase',
    'bin',
    'drum',
  ];
  const generatorRepair = { parts: 1, wire: 2, oil: 1 };
  // Only the wardrobe can put garments here. Cabinets also supply crafting.
  const rackCapacity = 4;
  const structures = {
    machinery: [
      'Charcoal generator',
      'dynamo',
      { dynamo: 1, cable: 1, scrap: 3, parts: 1 },
      'Burn one charcoal to supply up to six units to a connected battery bank. You can also restore a generator found in a machine shop.',
    ],
    chair: [
      'Wooden chair',
      'wood',
      { wood: 2, nails: 1 },
      'Rest beside a chair to recover energy faster. Add a table within reach of the same resting spot.',
    ],
    table: [
      'Work table',
      'plank',
      { wood: 3, nails: 2 },
      'Rest within one tile of a table and seat to recover more energy during short breaks.',
    ],
    sofa: [
      'Padded sofa',
      'foam',
      { plank: 2, foam: 2, cloth: 3, spring: 1 },
      'A seat for short rests. A nearby table improves recovery.',
    ],
    cupboard: [
      'Supply cupboard',
      'storeBox',
      { plank: 2, nails: 2 },
      'Craft from its contents within four tiles or throughout your claimed building. Shelter it under a sound roof.',
    ],
    clothesRack: [
      'Clothes rack',
      'clothesRack',
      { wood: 2, cord: 1, nails: 1 },
      'Hang up to ' +
        rackCapacity +
        ' garments to dry. Keep the rack under cover and near heat for faster drying. Clothes stay set aside from crafting.',
    ],

    relay: [
      'Mesh repeater',
      'radio',
      { circuit: 1, wire: 2, cell: 1, wood: 2 },
      'Mount on an outer wall to reach the North Run, or set up on open ground. One dry cell lasts ten days.',
    ],
    windmill: [
      'Wind turbine',
      'rotor',
      { rotor: 1, dynamo: 1, cable: 1, wood: 3 },
      'Mount on an outer wall. Powers the building in wind and charges connected banks with the surplus. Stops in calm air.',
    ],
    solar: [
      'Solar array',
      'panel',
      { panel: 2, circuit: 1, glass: 2 },
      'Mount on an outer wall. Supplies the building in clear daylight. Add indoor batteries to keep surplus energy for later.',
    ],
    battery: [
      'Battery bank',
      'accumulator',
      { accumulator: 1, cable: 1, scrap: 2 },
      'Place indoors. Stores up to 60 units for the whole building. Add more banks to increase total capacity.',
    ],
    charger: [
      'Battery charger',
      'charger',
      { circuit: 1, wire: 2, scrap: 1, rubber: 1 },
      'Two slots for portable dry cells. Uses live generation and connected battery banks. Each flat cell needs six units and takes six hours at full power.',
    ],
    kiln: [
      'Brick kiln',
      'brickwork',
      { brick: 3, wood: 2, scrap: 1 },
      'Fire clay pots and refractory blocks with charcoal.',
    ],
    mill: [
      'Saw mill',
      'plank',
      { saw: 1, belt: 1, parts: 1, wood: 2 },
      'Cut timber to size. Uses live power or 4 stored units per batch.',
    ],
    loom: [
      'Sail loft',
      'fabric',
      { plank: 3, parts: 1, cord: 2 },
      'Weave advanced fabrics and sew insulated gear.',
    ],
    forge: [
      'Steel forge',
      'ingot',
      { brickwork: 3, parts: 1, scrap: 2 },
      'Smelt metal and forge equipment. Uses live power or 6 stored units per batch.',
    ],
    heater: [
      'Space heater',
      'dynamo',
      { brickwork: 1, coil: 1, cable: 1 },
      'Warms tiles within five squares on live or stored power. With continuous walls, secured doors, an intact roof and shut windows, it heats the whole building.',
    ],
    beehive: [
      'Apiary',
      'honey',
      { plank: 2, herb: 2, cloth: 1 },
      'Harvest honey and wax every four days outside winter.',
    ],
    dryer: [
      'Food dryer',
      'ration',
      { plank: 2, rope: 1, cloth: 1 },
      'Dry fish, crops and meat into permanent field rations.',
    ],
    still: [
      'Distillery',
      'pot',
      { pot: 1, coil: 1, scrap: 1 },
      'Produce salt or clean water from runoff. Uses live power or 2 stored units per batch.',
    ],

    chest: [
      'Store chest',
      'pack',
      { wood: 2, nails: 1 },
      'Craft from its contents within four tiles or throughout your claimed building.',
    ],
    fire: [
      'Campfire',
      'wood',
      { wood: 2 },
      'Cook, dry gear and warm a bunk within two tiles. Add driftwood or charcoal to keep it lit.',
    ],
    bench: [
      'Work bench',
      'toolkit',
      { wood: 3, scrap: 2, nails: 1 },
      'Build advanced equipment and components.',
    ],
    bed: [
      'Bunk',
      'jumper',
      { wood: 2, cloth: 2, cord: 1 },
      'Sleep and set your return point. Build under cover to keep bedding dry.',
    ],
    pump: [
      'Rain barrel',
      'water',
      { scrap: 2, cloth: 1, filter: 1 },
      'Collect clean rainwater. Refills each day.',
    ],
    fence: [
      'Barricade',
      'nails',
      { wood: 1, nails: 1 },
      'Blocks movement. Funnel animals past a narrow gap.',
    ],
    net: [
      'Snare',
      'trap',
      { trap: 1 },
      'Set bait for small game, boar, or shellfish. Location and bait both count.',
    ],
    garden: [
      'Kitchen plot',
      'berries',
      { wood: 2, nails: 1 },
      'Choose a crop, sow seeds, irrigate and fertilise the soil.',
    ],
  };
  const improvements = {
    relay: [
      'High-gain relay',
      { cable: 1, coil: 1, panel: 1 },
      'Extends range to 150 tiles and runs on direct sun. Keep a charge for nights and bad weather.',
    ],
    battery: [
      'Expanded battery bank',
      { accumulator: 1, cable: 1, scrap: 2 },
      'Doubles storage to 120 units. Connect a separate solar array, wind turbine or generator to recharge.',
    ],
    chest: [
      'Cold locker',
      { circuit: 1, cell: 1, rubber: 1, cable: 1 },
      'With a charged cell, the locker keeps stored food fresh five times longer.',
    ],
    bench: [
      'Machine shop',
      { parts: 2, oil: 1, wire: 2, spring: 1 },
      'Craft in two thirds the time. Bench products gain 12 grade points. Repairs restore more condition.',
    ],
    pump: ['Cistern', { rubber: 1, filter: 1, parts: 1 }, 'Collect five bottles every twelve hours.'],
    bed: [
      'Warm berth',
      { cloth: 3, leather: 2, resin: 1 },
      'Recover energy and health fifty percent faster while sleeping.',
    ],
    fire: [
      'Smokehouse',
      { brick: 3, scrap: 2, wire: 1 },
      'Produce double the smoked fish or dried meat per batch.',
    ],
    net: [
      'Trap line',
      { trap: 1, rope: 1, nails: 1 },
      'Check after six hours. Better odds and an extra portion on a catch.',
    ],
    garden: [
      'Glasshouse',
      { glass: 3, wood: 2, nails: 1 },
      'Grow all year, shelter crops from frost and retain moisture.',
    ],
  };
  // Scenery is a secondary supply of components, at the cost of time and noise.
  const fittings = {
    chair: 'wood nails',
    table: 'wood wood nails',
    sofa: 'leather cloth spring foam',
    toilet: 'brick scrap shard',
    bath: 'scrap scrap pipe',
    barrel: 'wood scrap',
    pallet: 'wood wood nails',
    tyre: 'rubber',
    fence: 'wood nails',
    post: 'wood',
    pipe: 'pipe wire',
    lamp: 'cell wire glass',
    tank: 'scrap rubber sheet',
    anchor: 'scrap scrap',
    wheel: 'wood scrap',
    plank: 'wood',
    rug: 'cloth cloth',
    bed: 'linen spring',
    bollard: 'scrap',
  };
  for (const k of Object.keys(fittings)) fittings[k] = fittings[k].split(' ');
  const clamp = (n, a = 0, b = 100) => Math.max(a, Math.min(b, n));
  function quality(o) {
    return clamp((o.q / 100) * (0.32 + (0.68 * o.d) / 100) * (1 - 0.002 * o.w), 0.05, 1.25);
  }
  // Keep the intrinsic rating of a copy separate from its mutable grade.
  // A +2 edge is still worth +2 after sharpening. Broken gear stays inert.
  function effective(o, k) {
    const base = defs[o.i].stats?.[k] || 0;
    const bonus = o.bonuses?.[k] || 0;
    if (k === 'litres') return base + bonus;
    if (k === 'light' && o.i === 'lamp' && (o.fittedCell === null || o.battery <= 0)) return 0;
    if (!o.d) return 0;
    if (k === 'cost' && o.bonuses?.handling) return Math.max(1, base - o.bonuses.handling);
    if (k === 'filter') return Math.min(100, Math.round(base * quality(o)) + bonus);
    if (['armour', 'catch', 'warm', 'light', 'damage'].includes(k))
      return Math.round(base * quality(o)) + bonus;
    return k === 'kg' ? base + bonus : base;
  }
  // Cells in older saves were single-use and always carried a full charge.
  const portableDevices = new Set(['lamp', 'handlamp', 'radio', 'wireless', 'phone', 'laptop', 'buoyreader']);
  const cellDevice = (o) => portableDevices.has(o?.i) || o?.k === 'relay' || (o?.k === 'chest' && !!o.up);
  const cellCharge = (o) => clamp(o.cellCharge ?? 100);
  // Use the same whole percent for the readout and the lamps. Compensate for
  // fractional grid ticks, but reserve the full signal for a usable cell.
  function cellPercent(o) {
    const charge = cellCharge(o);
    return charge === 100 ? 100 : Math.min(99, Math.floor(charge + 1e-8));
  }
  function cellLight(o) {
    const percent = cellPercent(o);
    return percent < 34 ? 'red' : percent < 67 ? 'amber' : percent < 100 ? 'green' : 'full';
  }
  const wearRate = (o) => Math.max(0, 1 - (o.bonuses?.durability || 0) / 100);
  const nutrition = (o, k, scale = 1) => (defs[o.i][k] || 0) * scale + (o.bonuses?.[k] || 0);
  const hours = (o) => (defs[o.i].hours || 0) * (1 + (o.bonuses?.fresh || 0) / 100);
  function burnMinutes(o) {
    const base = o.i === 'handlamp' ? 720 : defs[o.i].burn?.minutes || 0;
    return Math.round(base * (1 + (o.bonuses?.fuel || 0) / 100));
  }
  // Use hundredths for both the displayed price and the balance, so
  // repeated fractional deductions never reject the last affordable action.
  function chargeCost(o, base) {
    return Math.round(base * (100 - (o?.bonuses?.efficiency || 0))) / 100;
  }
  const dryMass = (o) =>
    (o.catchGrams ?? (o.species ? Math.round(defs[o.i].m * Landmarks.massFactor(o)) : defs[o.i].m)) -
    (o.fittedCell === null && portableDevices.has(o.i) ? defs.cell.m : 0);
  const volumeOf = (o) => o.catchMl ?? defs[o.i].v;
  // A full mug weighs more. Weather never changes the carrying limit or
  // the projected mass of a transfer.
  const mass = (o) => dryMass(o) + (o.waterMl || 0);
  // Only rain shells rely on a network of stitched seams. Bags and waders
  // retain their full seal until they break, regardless of grade.
  const seamLimit = 60;
  const rainShell = (o) => !!o && defs[o.i]?.slot === 'body' && defs[o.i].waterproof === true;
  const leaky = (o) => rainShell(o) && o.d > 0 && o.d < seamLimit;
  const waterproof = (o) => !!o && o.d > 0 && defs[o.i]?.waterproof === true && !leaky(o);
  function rainIngress(o, weather) {
    if (!leaky(o)) return waterproof(o) ? 0 : 1;
    // Water forced through worn stitching in wind-driven rain reaches the
    // lining faster. At either endpoint this joins the intact or bare case.
    const pressure = weather === 'storm' ? 4 : weather === 'snow' ? 1 : 2;
    return 1 - (o.d / seamLimit) ** pressure;
  }
  // The save holds a short palette key. Never put arbitrary save strings in
  // a CSS value or SVG. Each ramp keeps five levels for stitched pixel art.
  const palette = new Map();
  function swatch(id, name, ramp) {
    const tones = Object.freeze(ramp.split(' ').map((v) => '#' + v));
    palette.set(id, Object.freeze({ id, name, hex: tones[2], tones }));
  }
  swatch('ochre', 'Ochre', '603b22 9a5c26 d69a3d edbd5d ffe3a1');
  swatch('brick', 'Brick red', '4b252b 853638 bb4d42 de7058 f6ac81');
  swatch('claret', 'Claret', '351e2d 60233b 973752 c96077 ed97a0');
  swatch('rust', 'Rust', '512c22 8d442e c56738 ec9252 fbc58b');
  swatch('rose', 'Rose', '573443 975763 ce7c86 eca5a3 ffd1bd');
  swatch('heather', 'Heather', '3b293f 69466d 956c9d c59bc6 ebd2df');
  swatch('indigo', 'Indigo', '19233b 2c3863 465a93 7487b9 b2c0df');
  swatch('harbour', 'Harbour blue', '182e45 245275 397fac 71accb addce4');
  swatch('teal', 'Teal', '15363b 18595d 288987 53b5ad 9cddd0');
  swatch('seafoam', 'Seafoam', '214946 48786d 78b3a0 9fd6bd d7f0d8');
  swatch('pine', 'Pine', '162f2a 204d3c 397558 62956f a8c99a');
  swatch('moss', 'Moss', '303925 505b32 818b48 a9ad6a d0d398');
  swatch('peat', 'Peat', '30211f 52362b 78503b a07553 d3ae82');
  swatch('tan', 'Saddle tan', '483126 77503a af8052 d3a56e f3d09a');
  swatch('oat', 'Oat', '645345 9b8567 cdb286 e8cfaa fff1d2');
  swatch('chalk', 'Chalk', '49505a 858e92 ccd0c3 e1e5d7 fffbea');
  swatch('slate', 'Slate', '202c36 364656 5f7380 879ca4 bfcfcf');
  swatch('tar', 'Tar black', '12171d 222931 363f47 56646b 889297');
  const shade = (o) => palette.get(typeof o === 'string' ? o : o?.colour) || null;

  // The outer material sets the visible colour. Fasteners, insulation
  // and waterproofing still contribute all their usual qualities.
  const colourSources = {
    coat: 'cloth',
    jumper: 'cloth',
    cardigan: 'wool',
    oilcoat: 'fabric',
    vest: 'leather',
    harness: 'leather',
    poncho: 'sheet',
    hood: 'cloth',
    mask: 'rubber',
    lamp: 'wire',
    boots: 'leather',
    socks: 'wool',
    waders: 'rubber',
    snowboots: 'fabric',
    sling: 'cloth',
    pack: 'leather',
    frame: 'cloth',
    satchel: 'fabric',
    drybag: 'sheet',
    cloth: 'linen',
    cord: 'cloth',
    tape: 'cloth',
    fabric: 'cloth',
    wool: 'cloth',
    rope: 'cord',
  };
  const colourSource = (r) => colourSources[r?.i];
  // For a mixed batch the player's chosen piece comes first among the
  // selected serials. The host resolves it against real stock as usual.
  function colourPiece(r, items) {
    const i = colourSource(r);
    return i && items?.find((o) => o.i === i && shade(o));
  }
  const craftColour = (r, items) => colourPiece(r, items)?.colour;
  const related = new Set(Object.values(colourSources));
  for (const recipe of plans) {
    if (colourSource(recipe)) for (const i of Object.keys(recipe.req)) related.add(i);
  }
  const colourRelevant = (o) => !!colourSource(o) || related.has(o?.i);
  const dyes = [...palette.keys()];
  const choices = {};
  function range(kinds, ids) {
    const list = ids.split(' ');
    for (const i of kinds.split(' ')) choices[i] = list;
  }
  range('leather', 'peat tan claret rust tar pine slate ochre');
  range('rubber', 'tar slate pine brick ochre teal indigo');
  range('wire', 'rust brick ochre indigo pine teal chalk tar');
  range('sheet tape cell', 'harbour pine rust slate tar ochre brick seafoam chalk');
  range('glass water', 'seafoam harbour chalk');
  range('scrap ingot nails spring chain parts file tinlid', 'rust slate tar chalk');
  range('wood plank handle', 'peat tan oat slate');
  range('resin honey wax', 'ochre oat rust');
  range('oil charcoal filter', 'tar slate');
  range('salt bone milk bandage', 'chalk');
  range('tea herb', 'moss pine');
  range('meat', 'claret brick rose');
  range('fish mullet', 'slate seafoam');
  range('carrot', 'rust');
  range('wheat oats potato bread', 'oat tan');
  range('pills', 'harbour');
  const natural = {
    cotton: dyes,
    wool: dyes,
    fibre: dyes,
    hide: choices.leather,
    rubber: choices.rubber,
    glass: choices.glass,
    liquid: choices.water,
    copper: choices.wire,
    wax: choices.wax,
    iron: choices.scrap,
    steel: choices.scrap,
    wood: choices.wood,
    food: choices.oats,
    polymer: choices.sheet,
    electrical: choices.sheet,
  };
  // Some plans are added by later scripts. Collect their ingredients on
  // first use, once all of the workshop and household recipes exist.
  let ingredients;
  function colourItem(seed, o) {
    if (!o || shade(o)) return;
    if (!ingredients) {
      ingredients = new Set(plans.flatMap((r) => Object.keys(r.req)));
      for (const [, , req] of Object.values(structures))
        for (const key of Object.keys(req || {})) ingredients.add(key);
    }
    const def = defs[o.i];
    if (!def || (!colourRelevant(o) && !ingredients.has(o.i) && def.cat !== 'Salvage')) return;
    // Collectible tide finds keep their established markings and names.
    if (['seaglass', 'strandfloat', 'seashell', 'cabochon', 'pendant'].includes(o.i)) return;
    const pool = choices[o.i] || (colourRelevant(o) ? dyes : natural[def.material]) || choices.oats;
    // A separate hash leaves weather, loot, combat and rare traits untouched.
    o.colour = pool[Coast.hash(seed ^ Math.imul(o.n, 0x9e3779b1)) % pool.length];
  }
  const hardSoles = (o) => !!o && o.d > 0 && defs[o.i]?.hardSoles === true;
  const wetLabel = (wet = 0) => (wet < 0.5 ? 'Dry' : wet < 35 ? 'Damp' : wet < 70 ? 'Wet' : 'Soaked');
  // Earlier saves recorded trace moisture even in dry cupboards.
  const storageDamp = (f) => f?.wet > 7;
  // Unattended stock catches up in one elapsed-time step.
  function age(o, now, wet = 0, chill = 1) {
    return ItemEffects.advance(o, now, { wet, chill });
  }
  return {
    defs,
    materials,
    plans,
    addHomeRecipes,
    structures,
    rackCapacity,
    improvements,
    fittings,
    cabinets,
    generatorRepair,
    quality,
    effective,
    wearRate,
    nutrition,
    hours,
    burnMinutes,
    chargeCost,
    cellDevice,
    cellCharge,
    cellPercent,
    cellLight,
    dryMass,
    waterproof,
    rainShell,
    seamLimit,
    leaky,
    rainIngress,
    hardSoles,
    shade,
    colourItem,
    colourSource,
    colourPiece,
    craftColour,
    colourRelevant,
    wetLabel,
    storageDamp,
    volumeOf,
    mass,
    age,
    clamp,
  };
})();
