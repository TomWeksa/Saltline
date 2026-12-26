// Inland geography. Town and packet-radio IDs still follow the seven historic
// coastal districts. Northern destinations have a separate discovery index.
const North = (() => {
  const { W, SX, x, y, id, hash, rand } = Coast;
  const regions = ['', 'The Lowlands', 'The Midlands', 'Industrial Belt', 'Exclusion Zone', 'Far North'];
  function region(world, p) {
    return regions[world.belts?.[p]] || '';
  }
  function place(world, p) {
    if (!world.landmarks || y(p) > 216) return null;
    // One district per 104 columns with the complete yard inside its strip.
    const col = Math.floor(x(p) / SX);
    for (let row = 0; row < 3; row++) {
      const a = world.landmarks[col + row * 7];
      if (a && Math.abs(y(p) - y(a.p)) <= 24 && Math.abs(x(p) - x(a.p)) <= 28) return a;
    }
    return null;
  }
  function direction(from, to) {
    if (from === to) return 'Here';
    const angle = Math.atan2(x(to) - x(from), y(from) - y(to));
    return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][(Math.round((angle * 4) / Math.PI) + 8) % 8];
  }

  // The trader carries his own set. It is outside the survivor's inventory
  // and does not announce a gateway or issue a serial from the shared stock.
  const radio = Object.freeze({ i: 'radio', battery: 100 });
  const routes = new WeakMap();
  function traderRoute(world, seed) {
    const { ground, landmarks, home, buildings } = world;
    const limit = W * Math.floor(world.height / 2);
    // Trace both halves of the walk from an upland junction. On the older,
    // shorter coasts the junction is in the northern row of towns.
    const column = 2 + (hash(seed ^ 0x418e) % 3);
    const junction = landmarks ? landmarks[14 + column].p : home[4 * column];
    const west = landmarks ? landmarks[0].p : home[0];
    const east = landmarks ? landmarks[6].p : home[24];
    const parent = new Int32Array(limit);
    const queue = new Int32Array(limit);
    queue[0] = parent[junction] = junction;
    let left = junction,
      right = junction,
      count = 1;
    // Use only the permanent street layout. Moving a crate or encountering
    // wildlife must not re-roll the rest of the trip on the next load.
    for (let head = 0; head < count; head++) {
      const p = queue[head];
      if (Coast.dist(p, west) < Coast.dist(left, west)) left = p;
      if (Coast.dist(p, east) < Coast.dist(right, east)) right = p;
      if (left === west && right === east) break;
      for (const d of Coast.directions) {
        const q = p + d;
        if (q <= 0 || q >= limit || parent[q] || Math.abs(x(q) - x(p)) > 1) continue;
        if (buildings[q] != null || !'rdbc'.includes(ground[q])) continue;
        parent[q] = p;
        queue[count++] = q;
      }
    }
    const leg = (p) => {
      const tiles = [];
      for (; p !== junction; p = parent[p]) tiles.push(p);
      return tiles;
    };
    const road = [...leg(left), junction, ...leg(right).reverse()];
    return road.concat(road.slice(1, -1).reverse());
  }

  function trader(g) {
    const { world, s } = g;
    let route = routes.get(world);
    if (!route) {
      route = traderRoute(world, s.seed);
      routes.set(world, route);
    }
    // One tile per three game minutes. Sleep and co-op time jumps use the
    // same clock as walking, without having to replay any intervening steps.
    const step = Math.floor(s.t / 3) + hash(s.seed ^ 0x715e);
    for (let i = 0; i < route.length; i++) {
      const p = route[(step + i) % route.length];
      if (world.buildings[p] != null || g.get(p) || !g.autoPass(p, false)) continue;
      if (g.beast(p) || Restoration.occupies(g, p)) continue;
      return { p, hand: radio };
    }
    return null;
  }

  // Each record describes a walkable compound, its approach, and the actual
  // buildings on the site. The first entry is the largest building.
  const sites = [
    [
      [
        'Mere Retail Park',
        'wool fluffy',
        'cart',
        'parking',
        'The freezers are warm. Look behind the tills for the loading yard.',
        'supermarket:County Foods',
        'stores:Dispatch shed',
        'garage:Tyre fitters',
      ],
      [
        'St Aldwyn’s Hospital',
        'spirit pure',
        'cross',
        'hospital',
        'The outpatient entrance leads to the wards. Check the dispensary for a locked case.',
        'hospital:Outpatients',
        'ward:West ward',
        'lab:Pathology',
        'canteen:Staff canteen',
      ],
      [
        'Bracken Junction',
        'bearings precise',
        'rail',
        'rail',
        'The freight line crosses the passenger platforms. Check the sheds for tools and bearings.',
        'rail:Booking hall',
        'depot:Goods shed',
        'workshop:Carriage shop',
      ],
      [
        'Nine Mile Drain',
        'filter clean',
        'pump',
        'sluice',
        'A towpath skirts the settling ponds. Both pump halls have water and spare fittings.',
        'pump:East engine house',
        'pump:West engine house',
        'office:Water board',
      ],
      [
        'Old Maltings',
        'seeds fertile',
        'grain',
        'field',
        'Check the grain floor and the loading shed for food and seed.',
        'grain:Drying floor',
        'farm:Mill cottage',
        'stores:Sack warehouse',
      ],
      [
        'Fallowglass Nursery',
        'glass clear',
        'tree',
        'field',
        'Propagation houses and a farm shop beyond the windbreak. Look for seed and live plants.',
        'glasshouse:Propagation house',
        'farm:Market garden',
        'glasshouse:Winter beds',
      ],
      [
        'Blackwater Services',
        'belt resilient',
        'fuel',
        'parking',
        'A lorry stop with a bunk room, maintenance bays and a roadside kitchen.',
        'garage:Lorry bays',
        'canteen:All-night café',
        'dorm:Drivers’ lodge',
        'stores:Parts counter',
      ],
    ],
    [
      [
        'Hawthorn Aerodrome',
        'rotor balanced',
        'plane',
        'runway',
        'Follow the faded runway between the hangars. The repair shop still has a bench.',
        'hangar:Hangar No. 2',
        'workshop:Engine shop',
        'office:Flight control',
      ],
      [
        'Fen Command',
        'fabric waxy',
        'shield',
        'guard',
        'The checkpoint opens onto a parade ground. Bring picks for the barracks lockers.',
        'barracks:Guard block',
        'depot:Quartermaster',
        'office:Operations room',
        'ward:Sick bay',
      ],
      [
        'Trent Relay Works',
        'dynamo efficient',
        'power',
        'power',
        'The cable trenches lead to two turbine halls. Check the switchgear for spares.',
        'power:Main turbine house',
        'power:Standby hall',
        'workshop:Rewinding shop',
      ],
      [
        'Old County Showground',
        'linen fluffy',
        'tent',
        'camp',
        'The livestock sheds shelter a row of bunks beside a field hospital.',
        'refuge:Registration shed',
        'ward:Field hospital',
        'dorm:Overnight shelter',
        'canteen:Mess tent',
      ],
      [
        'Grange Polytechnic',
        'circuit precise',
        'flask',
        'hospital',
        'There is a workshop behind the labs and a dormitory across the yard.',
        'lab:Materials lab',
        'workshop:Prototype shop',
        'dorm:Student hall',
      ],
      [
        'North Cut Sidings',
        'ingot pure',
        'rail',
        'rail',
        'The tracks end at a fenced transfer yard. The freight office overlooks the army stores.',
        'rail:Transfer shed',
        'barracks:Escort quarters',
        'vault:Bonded stores',
      ],
      [
        'Saltwick Reservoir',
        'cable insulated',
        'pump',
        'sluice',
        'Find filters by the water intakes and electrical parts in the generating hall.',
        'pump:Intake house',
        'power:Generator hall',
        'refuge:Keeper’s cottage',
      ],
    ],
    [
      [
        'Grey Fell Array',
        'panel efficient conductive',
        'dish',
        'aerial',
        'Survey cables run between the listening stations and the receiver shop.',
        'array:Receiver hall',
        'lab:Signal processing',
        'refuge:Weather shelter',
      ],
      [
        'Carrick Seed Reserve',
        'sheet light tough',
        'grain',
        'guard',
        'Seeds in the glasshouse. The heavy stores beyond it are locked.',
        'glasshouse:Growing house',
        'vault:Reserve vault',
        'farm:Seed cleaning room',
      ],
      [
        'Deep Beck Dam',
        'accumulator efficient conductive',
        'power',
        'sluice',
        'Approach by the narrow maintenance paths. Electrical and pump parts lie on opposite banks.',
        'power:Hydro hall',
        'pump:Spillway controls',
        'vault:Emergency stores',
      ],
      [
        'North Head Station',
        'lens precise clear',
        'flask',
        'aerial',
        'An isolated field laboratory. The clean room has its own locked equipment.',
        'lab:Clean room',
        'array:Weather station',
        'ward:Isolation ward',
      ],
      [
        'White Tor Airstrip',
        'rotor strong balanced',
        'plane',
        'runway',
        'A supply runway cut through the pines. Search the hangar and its locked stores.',
        'hangar:North hangar',
        'vault:Flight stores',
        'barracks:Search and rescue',
      ],
      [
        'Red Scar Quarry',
        'ingot hard tough',
        'kiln',
        'rail',
        'The mineral line runs past the workshops to the head of the quarry.',
        'workshop:Cutting shed',
        'rail:Mineral platform',
        'vault:Survey stores',
      ],
      [
        'Long Silence',
        'dynamo efficient precise',
        'dish',
        'aerial',
        'Two listening halls face one another across the moor. The service bunker is locked.',
        'array:West listening hall',
        'array:East listening hall',
        'vault:Service bunker',
      ],
    ],
  ];

  // Reuse road stops with dry foundations. The timber yard favours a high
  // site, the computer shop a short walk from a residential high street.
  function businesses(plan) {
    const choose = (eligible, score) => {
      let best = Infinity,
        choice;
      plan.camps.forEach((p, n) => {
        const s = Math.floor(n / 3);
        if (!eligible(s) || Districts.outpost(n).code === 'boat') return;
        // Keep every premises with a second, specialised locked cabinet.
        if (['lab', 'power'].includes(premises[n]?.[0])) return;
        const cost = score(p, plan.towns[s]);
        if (cost < best) {
          best = cost;
          choice = n;
        }
      });
      return choice;
    };
    const diner = choose(
      (s) => s === 1 || s === 2,
      (p) => Coast.dist(plan.towns[2], p)
    );
    const net = choose((s) => s > 1 && s % 4 === 1, Coast.dist);
    const mill = choose((s) => s % 4 === 0, y);
    const shops = {
      [diner]: ['diner', 'diner', 'The Last Turn'],
      [net]: ['net', 'net', 'Byte Back'],
      [mill]: ['mill', 'mill', 'Rookery Timber'],
    };
    return { shops, wood: plan.camps[mill] };
  }

  // Each ridge has its own line of strike and a sequence of low saddles.
  // Sample once per column, then break up the edges with the local heath
  // noise. The first slopes are wooded and the tops are almost bare.
  function ridges(seed) {
    const rnd = rand(hash(seed ^ 0x6f7265));
    return [15, 69, 137, 201, 241].map((base) => {
      const phase = rnd() * 24,
        interval = 21 + 14 * rnd();
      return Array.from({ length: W }, (_, i) => {
        const crest = base + 10 * Math.sin(i / 39 + phase) + 4 * Math.sin(i / 11 - phase);
        const saddle = Math.abs(Math.sin(i / interval + phase));
        return { crest, saddle };
      });
    });
  }
  function uplands(north, surface, p, i, j, f, u, trim) {
    // Leave dry foundations and established field boundaries intact.
    if (!surface.vegetation || trim[p]) return;
    if (Coast.dist(p, north.wood) < 24 + 14 * u) {
      surface.k = 'g';
      surface.grove = true;
      surface.vegetation = 0.18 + 0.28 * f;
      return;
    }
    if (j >= 268) return;
    const rise = (268 - j) / 268;
    for (const ridge of north.ridges) {
      const { crest, saddle } = ridge[i];
      const slope = j - crest + (f - 0.5) * 7 + (u - 0.5) * 13;
      const width = (6 + 11 * rise) * saddle;
      if (Math.abs(slope) >= width) continue;
      // A narrow rock face above a broader fan of loose stone. Boulders
      // use the brush mask, so tracks can still cut through every ridge.
      if (Math.abs(slope) < width * rise * 0.22) {
        surface.k = 'a';
        surface.rock = true;
        surface.vegetation = 0.3 + 0.56 * rise;
        trim[p] = 'scree';
      } else if (slope > 0 && slope < width * rise) {
        surface.k = 'a';
        surface.rock = true;
        surface.vegetation = 0.08 + 0.12 * rise;
        if (hash(north.seed ^ p) % 13 > slope) trim[p] = 'scree';
      } else {
        surface.grove = u > 0.27 + 0.44 * rise;
        surface.k = surface.grove ? 'g' : 'a';
        surface.vegetation = surface.grove ? 0.22 + f * 0.13 : 0.07;
      }
      return;
    }
  }

  function specialise(a) {
    if (a.name === 'St Aldwyn’s Hospital') {
      a.service = 'hospital';
      a.description = 'Follow the waiting room chairs to the outpatient desk. The dispensary case is locked.';
    } else if (a.name === 'Trent Relay Works') {
      a.name = 'Trent Power Station';
      a.service = 'power';
      a.description =
        'Cable trenches lead to the main turbine house. The control desk faces the central aisle.';
    } else if (a.name === 'White Tor Airstrip') {
      a.service = 'rescue';
      a.buildings[2] = 'rescue:White Tor Rescue';
      a.description =
        'The rescue team keeps watch across the runway from the hangar. Flight stores are locked.';
    }
  }

  // Shuffle within the appropriate climate. Keep every destination in each
  // seed, with different neighbours and road approaches on successive runs.
  function survey(seed, plan, coastline, version) {
    const rnd = rand(hash(seed ^ 0x2a941));
    const landmarks = [];
    for (let row = 0; row < 3; row++) {
      const choices = sites[row].slice();
      for (let col = 0; col < 7; col++) {
        const [name, shipment, emblem, yard, description, ...buildings] = choices.splice(
          Math.floor(rnd() * choices.length),
          1
        )[0];
        const cx = col * SX + 34 + Math.floor(rnd() * 36);
        const cy = [174, 105, 36][row] + Math.floor(rnd() * 17) - 8;
        const p = id(cx, cy);
        landmarks.push({
          p,
          name,
          emblem,
          yard,
          description,
          shipment,
          buildings,
          n: landmarks.length,
          column: col,
          band: row,
          mirror: rnd() < 0.5,
          crossLink: rnd() < (row === 1 ? 0.72 : 0.38),
        });
      }
    }
    const belts = new Uint8Array(plan.height * W);
    const fields = new Int16Array(W);
    for (let i = 0; i < W; i++) {
      const port = coastline[i];
      const ridge = Math.round(6 * Math.sin(i / 41 + (seed % 29)) + 4 * Math.sin(i / 13));
      fields[i] = 2 * Math.floor(i / 42) + Math.floor(hash(seed ^ Math.floor(i / 42)) % 7);
      for (let j = 0; j < port - 19; j++) {
        belts[id(i, j)] =
          j < 69 + ridge
            ? 5
            : j < 139 + ridge
              ? 4
              : j < Math.max(209, port - 122) + ridge
                ? 3
                : j < port - 69 + ridge
                  ? 2
                  : 1;
      }
    }
    // Keep a whole site on the same side of the colour and risk boundary.
    for (const a of landmarks) {
      for (let j = -23; j <= 23; j++) {
        const p = a.p + j * W;
        belts.fill(a.band + 3, p - 28, p + 29);
      }
    }
    const north = { landmarks, belts, fields, seed };
    if (version >= 5) {
      landmarks.forEach(specialise);
      Object.assign(north, businesses(plan), { services: {}, ridges: ridges(seed) });
    }
    return north;
  }
  function landscape(north, surface, p, i, j, f, u, trim) {
    const belt = north.belts[p];
    if (!belt || !'gad'.includes(surface.k)) return;
    if (belt === 1 && surface.vegetation) {
      const strip = (j + north.fields[i]) % 25;
      const edge = strip === 0 || i % 42 === 0;
      const pasture =
        hash(north.seed ^ (Math.floor(i / 42) * 971) ^ Math.floor((j + north.fields[i]) / 25)) % 3 === 0;
      // Hedgerows have irregular gates. Roads cut cleanly through afterwards.
      surface.k = 'g';
      surface.grove = false;
      surface.vegetation = edge ? 0.62 : 0.007;
      if (!pasture && !edge && i % 3 === 0 && strip > 2 && strip < 22) trim[p] = 'furrow';
    } else if (belt === 2) {
      surface.vegetation *= 0.64;
    } else if (belt === 4) {
      if (u > 0.61 && f > 0.24) {
        surface.grove = true;
        surface.vegetation = 0.31;
      } else if (u < 0.42) {
        surface.k = 'a';
        surface.vegetation = 0.06;
      }
    } else if (belt === 5) {
      surface.grove = u > 0.56;
      surface.vegetation = surface.grove ? 0.41 : 0.07;
      if (!surface.grove) surface.k = f < 0.28 ? 'd' : 'a';
    }
    if (north.ridges) uplands(north, surface, p, i, j, f, u, trim);
  }

  const uses = {
    diner: 'inn',
    net: 'store',
    mill: 'shed',
    rescue: 'house',
    supermarket: 'store',
    hospital: 'clinic',
    rail: 'shed',
    pump: 'works',
    grain: 'shed',
    farm: 'house',
    power: 'lab',
    array: 'lab',
    lab: 'lab',
    depot: 'shed',
    hangar: 'works',
    barracks: 'house',
    refuge: 'inn',
    garage: 'works',
    canteen: 'inn',
    office: 'lab',
    glasshouse: 'store',
    vault: 'works',
    workshop: 'works',
    stores: 'shed',
    ward: 'clinic',
    dorm: 'house',
  };
  const colours = { works: 3, lab: 1, house: 0, inn: 2, store: 2, shed: 3, clinic: 1 };
  // Several local high streets and existing works also receive a specialised
  // business. Preserve the street layout and restoration addresses.
  const industries = [
    ['kiln', 'workshop', 'depot', 'stores'],
    ['flask', 'workshop', 'lab', 'stores'],
    ['rail', 'rail', 'workshop', 'depot'],
    ['pump', 'pump', 'power', 'stores'],
    ['works', 'workshop', 'hangar', 'depot'],
    ['flask', 'lab', 'pump', 'stores'],
    ['dish', 'array', 'workshop', 'lab'],
  ];
  function refit(block, s, c, seed) {
    const row = s % 4,
      z = s >> 2;
    if (row > 1) return;
    const [badge, ...specials] = industries[z];
    const rnd = rand(hash(seed ^ s ^ 0x7d371));
    for (let b = 0; b < block.length; b++) {
      const lot = block[b];
      if (row === 1) {
        if (lot.kind === 'clinic') lot.emblem = 'cross';
        if (lot.kind === 'store') lot.emblem = 'cart';
        continue;
      }
      lot.emblem = badge;
      if (lot.wallGap || s * 4 + b === 96) continue;
      delete lot.phase;
      const plan = specials.shift();
      // Expand outwards from the original street edge. The reserved town
      // footprint ends at +/-20 tiles, before the outpost exclusion margin.
      const west = lot.X < x(c),
        top = lot.Y < y(c);
      const width = 11 + 2 * Math.floor(rnd() * 3),
        height = 9 + 2 * Math.floor(rnd() * 3);
      if (west) lot.X += lot.width - width;
      if (top) lot.Y += lot.height - height;
      const kind = uses[plan];
      const labels = {
        workshop: 'Maintenance shop',
        depot: 'Dispatch depot',
        stores: 'Parts store',
        lab: 'Test laboratory',
        rail: 'Mineral platform',
        pump: 'Main pump hall',
        power: 'Generator house',
        hangar: 'Assembly hall',
        array: 'Receiver workshop',
      };
      lot.label = labels[plan];
      Object.assign(lot, { width, height, kind, colour: colours[kind], plan });
    }
  }

  // Existing outposts use their names and their local trade. Preserve the
  // offshore crossings, strongboxes and the supply caches of older maps.
  const premises = {
    0: ['workshop', 'kiln', 'Clay cutters’ shop'],
    2: ['farm', 'grain', 'Coppice smallholding'],
    4: ['glasshouse', 'tree', 'School growing house'],
    5: ['rail', 'rail', 'Platform stores'],
    12: ['workshop', 'flask', 'Glass sorting shed'],
    13: ['rail', 'rail', 'Silica loading bay'],
    16: ['dorm', 'tent', 'Temporary lodgings'],
    17: ['power', 'power', 'Gas turbine hall'],
    24: ['depot', 'shield', 'Pithead stores'],
    26: ['power', 'power', 'Winder room'],
    27: ['canteen', 'cart', 'Club kitchen'],
    28: ['ward', 'cross', 'First aid post'],
    29: ['farm', 'grain', 'Orchard house'],
    36: ['pump', 'pump', 'Engine house'],
    37: ['glasshouse', 'tree', 'Reed nursery'],
    38: ['pump', 'pump', 'Drainage pumps'],
    39: ['refuge', 'tent', 'Parish shelter'],
    40: ['supermarket', 'cart', 'Butter Cross Co-op'],
    48: ['workshop', 'works', 'Proofing shop'],
    49: ['depot', 'works', 'Steel store'],
    50: ['garage', 'works', 'Forge garage'],
    51: ['supermarket', 'cart', 'Covered market'],
    53: ['office', 'cart', 'Arcade office'],
    60: ['lab', 'flask', 'Sampling station'],
    61: ['pump', 'pump', 'Flush pumps'],
    62: ['grain', 'grain', 'Salt bagging room'],
    64: ['dorm', 'tent', 'School dormitory'],
    65: ['ward', 'cross', 'Convalescent ward'],
    66: ['office', 'anchor', 'Excise office'],
    72: ['array', 'dish', 'Mast service room'],
    73: ['array', 'dish', 'Relay hut'],
    74: ['garage', 'fuel', 'Fire engine shed'],
    77: ['power', 'power', 'Battery house'],
  };
  function refitOutpost(lot, n, shops) {
    const shop = shops?.[n];
    if (!shop && !premises[n]) return;
    const [plan, emblem, label] = shop || premises[n],
      kind = uses[plan];
    if (shop) lot.service = plan;
    Object.assign(lot, { plan, emblem, label, kind, colour: colours[kind] });
    delete lot.phase;
  }
  function furnish(north, args, anchor, column) {
    const p = Blueprints.furnish(args);
    const { lot, key } = args;
    if (lot.service) north.services[lot.service] = { p, key, anchor, column };
  }
  // Corner relative to the public square, width, depth. The four approaches
  // meet at the centre of each lot. Changing its handedness also moves its
  // service yard. Gaps are wide enough for hauling furniture around corners.
  const layouts = {
    plaza: [
      [-11, -19, 23, 15],
      [-22, 4, 15, 13],
      [5, 4, 17, 11],
    ],
    wings: [
      [-24, -18, 21, 15],
      [4, -17, 19, 13],
      [-22, 4, 15, 11],
      [5, 4, 17, 15],
    ],
    platform: [
      [-17, -18, 23, 13],
      [-24, 5, 15, 11],
      [7, 5, 17, 13],
    ],
    strip: [
      [4, -17, 21, 15],
      [-21, 5, 17, 13],
      [-20, -15, 15, 11],
    ],
    terraces: [
      [-24, -16, 21, 13],
      [6, -20, 13, 15],
      [1, 4, 19, 11],
    ],
    range: [
      [-24, -18, 19, 13],
      [4, -18, 19, 13],
      [-7, 6, 15, 11],
    ],
  };
  const layout = {
    rail: 'platform',
    runway: 'strip',
    sluice: 'range',
    aerial: 'range',
    power: 'terraces',
    field: 'terraces',
  };
  function build(north, { seed, ground, trim, lots, style, roof, put, pave, reserve }) {
    for (const a of north.landmarks) {
      const form = a.buildings.length === 4 ? 'wings' : layout[a.yard] || 'plaza';
      const footprints = layouts[form];
      const sign = a.mirror ? -1 : 1;
      // Level the pad and keep a fringe of the original landscape. No road
      // or landing already exists in this northern strip at this point.
      for (let dy = -22; dy <= 22; dy++)
        for (let dx = -26; dx <= 26; dx++) {
          const p = a.p + dx * sign + dy * W;
          const avenue = Math.abs(dx) < 2 || Math.abs(dy) < 2;
          const soft = ['field', 'camp', 'aerial'].includes(a.yard);
          const path = !soft || Math.abs(dy) < 4 || Math.abs(dx) < 4;
          let k = avenue ? 'd' : path ? 'c' : 'g';
          // Two reed-filled settling basins with a central raised towpath.
          if (a.yard === 'sluice' && dy >= 5 && dy <= 19 && Math.abs(dx) >= 11 && Math.abs(dx) <= 23)
            k = dy === 5 || dy === 19 || Math.abs(dx) === 11 || Math.abs(dx) === 23 ? 'm' : 'w';
          if (a.yard === 'runway' && Math.abs(dx) <= 2) k = 'r';
          pave(p, k);
        }
      a.buildings.forEach((entry, b) => {
        const [plan, label] = entry.split(':');
        const [dx, dy, width, height] = footprints[b];
        const X = x(a.p) + (a.mirror ? 1 - dx - width : dx),
          Y = y(a.p) + dy;
        const key = 300 + 4 * a.n + b;
        const kind = uses[plan];
        const colour = colours[kind];
        const lot = { X, Y, width, height, kind, label, colour, plan, emblem: a.emblem, landmark: a.n };
        if (a.service === plan && (b === 0 || plan === 'rescue')) {
          lot.service = plan;
          if (plan === 'rescue') lot.emblem = 'rescue';
        }
        lots[key] = lot;
        for (let j = 0; j < height; j++)
          for (let i = 0; i < width; i++) {
            const p = id(X + i, Y + j);
            const wall = !i || !j || i === width - 1 || j === height - 1;
            const gate = i === (width - 1) / 2 || j === (height - 1) / 2;
            pave(p, wall && !gate ? 'h' : kind === 'house' ? 'f' : 'c');
            style[p] = colour;
            roof(p, key);
          }
        // The original manifest names one real cabinet in the principal
        // building. Search still consumes time and respects locks normally.
        const cabinets = [];
        const fit = (p, k, f) => {
          if (b === 0 && f?.pool && Stock.cabinets.includes(k)) cabinets.push({ p, k, f });
          put(p, k, f);
        };
        furnish(north, { lot, key, put: fit, ground, trim, seed }, a.p, a.column);
        if (b === 0 && cabinets.length) {
          const locker = cabinets.find((o) => o.f.lock) || cabinets[hash(seed ^ a.p) % cabinets.length];
          a.store = label;
          a.cabinet = locker.k;
          a.locked = !!locker.f.lock;
          a.cache = locker.p;
          put(locker.p, locker.k, { ...locker.f, shipment: a.shipment });
        }
      });
      // Keep road generation identical on existing seeds and leave the square clear.
      reserve(a.p - 2 + 2 * W);
      put(a.p + 2 - 2 * W, 'lamp', { decor: true });
    }
  }

  // All paint on a road is passable. Only place solid yard furniture in
  // reserved bays away from the approach, the road network and doorways.
  function finish(north, { seed, ground, trim, objects, roofs, roadLines, put }) {
    for (const a of north.landmarks) {
      const loc = (i, j) => a.p + i * (a.mirror ? -1 : 1) + j * W;
      const mark = (i, j, k) => {
        const p = loc(i, j);
        if (roofs[p] == null && !objects[p] && !'wm'.includes(ground[p])) trim[p] = k;
      };
      const stock = (i, j, k, pool) => {
        const p = loc(i, j);
        if (objects[p] || roofs[p] != null || roadLines[p] || !'cg'.includes(ground[p])) return;
        if (Coast.neighbours(p).some((q) => roofs[q] != null || objects[q])) return;
        put(p, k, pool ? { pool } : { decor: true });
        delete trim[p];
      };
      const span = (y, x1, x2, k) => {
        for (let i = x1; i <= x2; i++) mark(i, y, k);
      };
      const line = (x, y1, y2, k) => {
        for (let j = y1; j <= y2; j++) mark(x, j, k);
      };
      const weathered = (i, j) => hash(loc(i, j) ^ seed) % 5;
      switch (a.yard) {
        case 'field':
          for (let i = -24; i <= -3; i += 2) {
            line(i, 5, 19, 'furrow');
            if (weathered(i, 20)) stock(i, 20, 'bush');
          }
          for (let i = 1; i <= 22; i += 3) stock(i, 19, i % 2 ? 'barrel' : 'pallet');
          break;
        case 'rail':
          for (const j of [-2, 2]) {
            span(j, -26, 26, 'railEW');
            for (let i = -1; i <= 1; i++) mark(i, j, 'crossing');
          }
          for (let i = -6; i <= 4; i += 2)
            stock(i, 10, i === 2 ? 'crates' : 'pallet', i === 2 ? 'works' : null);
          stock(13, -8, 'drum', 'works');
          break;
        case 'runway':
          line(0, -22, 22, 'runway');
          for (const j of [-21, -19, 19, 21]) span(j, -2, 2, 'bayline');
          if (a.service === 'rescue') {
            mark(-4, -10, 'helipad');
            line(-5, -14, -6, 'conduit');
            mark(-5, -14, 'wirepost');
          }
          for (let j = 5; j <= 17; j += 3) stock(7, j, j % 2 ? 'drum' : 'tyre', j === 11 ? 'works' : null);
          break;
        case 'sluice':
          for (const sign of [-1, 1]) {
            line(9 * sign, 4, 20, 'conduit');
            for (let i = 11; i <= 23; i++) {
              mark(i * sign, 4, 'hazard');
              if (weathered(i, 5) < 2) trim[loc(i * sign, 5)] = 'reeds';
            }
            stock(25 * sign, 9, 'tank');
            stock(25 * sign, 13, 'drum', 'works');
          }
          break;
        case 'aerial':
          for (const i of [-18, 0, 18]) {
            line(i, -3, 18, 'conduit');
            for (const j of [5, 11, 17]) {
              if (i !== 0) {
                mark(i, j, 'wirepost');
                mark(i + 3, j, 'wirepost');
              }
            }
          }
          stock(-23, 15, 'crates', 'lab');
          break;
        case 'power':
          for (const i of [-19, -14, -9, -4]) {
            line(i, 2, 20, 'conduit');
            for (const j of [6, 15]) {
              mark(i, j, 'wirepost');
              stock(i + 1, j, 'tank');
            }
          }
          span(3, -22, -4, 'hazard');
          break;
        case 'parking':
          for (let j = -17; j <= 17; j += 4) {
            span(j, -26, -24, 'bayline');
            if (weathered(-25, j) > 1) stock(-25, j + 1, 'car', 'car');
            if (a.buildings.length === 3) {
              span(j, 15, 21, 'bayline');
              if (j < -4 && weathered(17, j)) stock(17, j + 1, 'car', 'car');
            }
          }
          span(1, -18, 18, 'crossing');
          break;
        case 'hospital':
          for (let j = -10; j <= 10; j += 2) mark(0, j, 'crossing');
          mark(0, 4, 'helipad');
          stock(-25, 9, 'car', 'car');
          stock(25, 12, 'bin', 'dump');
          break;
        case 'camp':
          for (const i of [-16, -11, -6, 7, 12, 17]) {
            mark(i, 0, 'bayline');
            if (weathered(i, 0)) stock(i, 2, 'barrel');
          }
          stock(1, -9, 'suitcase', 'house');
          break;
        case 'guard':
          for (const j of [-21, 21]) {
            span(j, -9, 9, 'hazard');
            for (const i of [-9, -7, -5, 5, 7, 9]) stock(i, j, 'fence');
          }
          stock(1, 11, 'car', 'car');
          break;
      }
    }
  }
  // A manifest is a clue, never a separate source of items. On subsequent
  // visits the emptied cabinet stays empty, even when moved into a base.
  function supplies(g, f, origin) {
    const [i, ...traits] = f.shipment.split(' ');
    const piece = g.create(i, origin, traits.length === 2 ? 120 : 110, 96, 0, false);
    piece.traits = traits;
    if (i === 'seeds') piece.bonuses = { growth: 15 };
    f.items.push(piece);
  }
  function cargoLabel(a) {
    const [i, ...traits] = a.shipment.split(' ');
    return Stock.defs[i].name + ' · ' + traits.map(Traits.label).join(' · ');
  }
  return {
    trader,
    supplies,
    cargoLabel,
    survey,
    landscape,
    refit,
    refitOutpost,
    furnish,
    build,
    finish,
    place,
    region,
    direction,
  };
})();
