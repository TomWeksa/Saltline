'use strict';

// Height is measured in centimetres from local mean water. Only the chart and
// observed objects are persistent. The seabed and offshore bars are regenerated.
const CoastLife = (() => {
  const { x, y, W, range, hash, neighbours, id } = Coast;
  const { round, min, max, abs, floor, PI, sin, cos } = Math;
  const period = 744,
    day = 1440,
    firstLow = 738,
    firstHigh = 366;
  function item(i, name, material, m, v, desc, req, time, at = 'Bench') {
    Stock.defs[i] = { i, name, material, m, v, desc, cat: req ? 'Tools' : 'Salvage' };
    if (req) Stock.plans.push({ i, req, time, at, n: 1 });
  }
  item(
    'seaglass',
    'Sea glass',
    'glass',
    38,
    32,
    'A worn lip of bottle glass. Look for a maker’s stamp. A barrel polisher brings back the colour.'
  );
  item(
    'strandfloat',
    'Painted fishing float',
    'wood',
    112,
    240,
    'A sanded cork float with a painted band. Still buoyant enough for a rig.'
  );
  item(
    'seashell',
    'Shell specimen',
    'stone',
    47,
    64,
    'The edge of the last whorl still catches the light. Find shells along the wrack line.'
  );
  item(
    'tidepost',
    'Tide staff',
    'wood',
    590,
    720,
    'Set a graduated staff beside tidal water in Coast. Read the local depth or clip on a gauge.',
    { wood: 1, cord: 1, nails: 1 },
    12,
    'Hand'
  );
  item(
    'buoyreader',
    'Tide gauge',
    'electrical',
    480,
    390,
    'Clips to a tide staff. Its solar cell powers a coastal forecast and the local radio feed.',
    { panel: 1, circuit: 1, wire: 2, cell: 1 },
    38
  );
  item(
    'creel',
    'Shore creel',
    'wood',
    1320,
    2760,
    'A slatted crab pot. Bait it on the strand, then check it after high water.',
    { wood: 2, wire: 2, cord: 1 },
    29
  );
  Stock.plans.push({ i: 'lure', req: { strandfloat: 1, hook: 1, wire: 1 }, time: 7, at: 'Hand', n: 1 });

  item(
    'floatrig',
    'Cork float rig',
    'fibre',
    61,
    102,
    'A balanced suspend-and-drift rig for shallows. Tie on under Catches. Gains two metres per reel.',
    { strandfloat: 1, hook: 1, cord: 1 },
    11,
    'Hand'
  );
  item(
    'leger',
    'Ledger rig',
    'steel',
    103,
    74,
    'A weighted line for deeper water or eels at night. Reduces sudden pulls.',
    { scrap: 1, hook: 1, cord: 1 },
    13,
    'Hand'
  );
  Stock.defs.saltfish = {
    ...Stock.defs.smoked,
    i: 'saltfish',
    name: 'Salt-cured fish',
    m: 260,
    v: 310,
    hours: 230,
    hunger: 32,
    water: -8,
    hp: 3,
    energy: 1,
    desc: 'Packed in sea salt. A durable meal for long crossings. Take a spare bottle of water.',
  };
  for (const i of ['fish', 'eel', 'perch', 'cod'])
    Stock.plans.push({
      i: 'saltfish',
      req: { [i]: 1, salt: 1 },
      time: 19,
      at: 'Hand',
      n: i === 'cod' ? 2 : 1,
    });

  const lowAfter = (t) => firstLow + period * (floor((t - firstLow) / period) + 1);
  const highAfter = (t) => firstHigh + period * (floor((t - firstHigh) / period) + 1);
  const nextLow = (g) => lowAfter(g.s.t);
  function level(g, t = g.s.t) {
    // A fortnight of springs and neaps. Surge is a separate weather term.
    const m = g.world.coastal;
    if (m && m.at === t) return m.cm;
    const swing = 88 + 24 * cos((2 * PI * (t + (g.s.seed % 7) * day)) / (day * 14));
    const cm =
      round(swing * sin(((t - 180) * PI) / 372)) +
      (Almanac.forecast(g.s.seed, t).weather === 'storm' ? 13 : 0);
    if (m && t === g.s.t) {
      m.at = t;
      m.cm = cm;
    }
    return cm;
  }
  function tide(g) {
    return level(g) > 10;
  }
  function rising(g) {
    return (g.s.t - firstHigh + period) % period > period / 2;
  }
  const salt = (g, p) => g.world.site(p) % 4 >= 2;
  const localKey = (p) => floor(y(p) / 7) * W + floor(x(p) / 7);
  function survey(g) {
    const { ground, home, remote, start } = g.world;
    const bars = new Set(),
      wrecks = new Set(),
      top = new Int16Array(ground.length);
    const beaches = Array.from({ length: 7 }, () => []);
    const pools = Array.from({ length: 7 }, () => []);
    const perches = Array.from({ length: 7 }, () => []);
    for (let p = 0; p < ground.length; p++) {
      const k = ground[p];
      if (!'wums'.includes(k)) continue;
      const d = hash(floor(x(p) / 4) + floor(y(p) / 4) * W + g.s.seed) % 49;
      const grade = d + (hash(g.s.seed ^ p) % 17) - 8;
      top[p] =
        k === 's'
          ? 130 + grade
          : k === 'u'
            ? grade - 17
            : k === 'm'
              ? floor(grade * 0.85) - 78
              : -170 - grade;
      if (k === 'w' || !salt(g, p)) continue;
      const z = g.world.site(p) >> 2;
      if ((k === 's' || k === 'u') && neighbours(p).some((q) => 'muw'.includes(ground[q])))
        beaches[z].push(p);
      if (k === 'm' || k === 'u') pools[z].push(p);
      if (range(home[z * 4 + 2], p) <= 13) perches[z].push(p);
    }
    // Cardinal runs between the two landings keep the path walkable without
    // diagonal moves. Keep the other five islands accessible by boat only.
    for (const port of remote.filter((v) => v.island && [1, 4].includes(v.s >> 2))) {
      const start = home[port.s],
        end = port.p;
      let a = x(start),
        b = y(start);
      const ridge = [];
      const dx = x(end) - a,
        dy = y(end) - b;
      const n = max(1, abs(dx), abs(dy));
      for (let j = 1; j <= n; j++) {
        const u = x(start) + round((dx * j) / n),
          v = y(start) + round((dy * j) / n);
        while (a !== u || b !== v) {
          if (a !== u) a += Math.sign(u - a);
          else b += Math.sign(v - b);
          for (const q of [id(a, b), id(a + 1, b)]) {
            if (ground[q] === 'w') {
              top[q] = -104 - (hash(q) % 6);
              bars.add(q);
              ridge.push(q);
            }
          }
        }
      }
      // A single wreck on each crossing breaks surface on spring lows.
      if (ridge.length) {
        const p = ridge[floor(ridge.length * 0.6)];
        wrecks.add(p);
        top[p] = -104;
      }
    }
    for (let z = 0; z < 7; z++) {
      const hub = z === 0 ? start : home[z * 4 + 2];
      if (!perches[z].length) perches[z].push(...pools[z].slice(0, 12));
      perches[z].sort((a, b) => range(hub, a) - range(hub, b));
    }
    return { bars, wrecks, top, beaches, pools, perches, visitors: new Map() };
  }
  function terrain(g, p) {
    const k = g.world.ground[p],
      m = g.world.coastal;
    if (!m) return k;
    if (k === 'u' || k === 'm') return level(g) > m.top[p] ? 'm' : 'u';
    if (k === 'w' && m.bars.has(p)) {
      const cm = level(g);
      if (cm <= m.top[p]) return 'u';
      // Flooding closes entry. Someone on the bank without a boat can
      // fight the incoming water to either end at normal wading penalties.
      if (cm <= -56 || (m.bars.has(g.s.p) && !g.tool('raft'))) return 'm';
    }
    return k;
  }
  const bankOpen = (g, t = g.s.t) => level(g, t) <= -56;
  function crossing(g, t = g.s.t) {
    let next = t;
    const open = bankOpen(g, t);
    for (; next < t + period * 3; next += 10) if (bankOpen(g, next) !== open) break;
    if (next >= t + period * 3) return null;
    while (next > t + 1 && bankOpen(g, next - 1) !== open) next--;
    return next;
  }
  function init(g) {
    g.world.coastal = survey(g);
    g.s.coast ??= {
      parcels: {},
      visitors: {},
      pressure: {},
      pots: {},
      posts: {},
      observations: [],
      notes: [],
      ledger: [],
      spots: {},
      records: {},
      glossary: {},
    };
    const c = g.s.coast;
    c.escaped ??= {};
    c.wrecks ??= {};
    if (c.round == null) {
      c.round = floor((g.s.t - firstLow) / period);
      beach(g, c.round);
    }
    stations(g);
  }

  // Drift is recorded by tidal interval and district. Contents retain serials
  // and stay together even if the container was packed in several layers.
  const poolByZone = [
    ['hook', 'wood', 'cord', 'cloth', 'strandfloat', 'bait', 'seaglass'],
    ['seaglass', 'seaglass', 'seaglass', 'seaglass', 'strandfloat', 'seashell'],
    ['scrap', 'charcoal', 'nails', 'wood', 'wire', 'hook', 'seaglass'],
    ['kelp', 'wood', 'cord', 'seashell', 'bait', 'strandfloat'],
    ['wire', 'hook', 'strandfloat', 'scrap', 'rope', 'nails'],
    ['cloth', 'tinlid', 'rope', 'sheet', 'seashell', 'wood'],
    ['seashell', 'hook', 'wire', 'glass', 'wood', 'strandfloat', 'seaglass'],
  ];
  function shoreAt(g, z, s) {
    const m = g.world.coastal;
    const list = m.beaches[z].length ? m.beaches[z] : m.pools[z];
    if (!list.length) return null;
    for (let j = 0; j < list.length; j++) {
      const q = list[(s + j) % list.length];
      if (
        !g.get(q) &&
        !Restoration.occupies(g, q) &&
        !g.s.coast.parcels[q] &&
        !g.s.coast.pots[q] &&
        !g.s.coast.posts[q]
      )
        return q;
    }
    return null;
  }
  function beach(g, k) {
    const c = g.s.coast;
    // A wash-up lingers for three lows. Player items never expire.
    for (const [p, d] of Object.entries(c.parcels)) if (!d.items && d.cycle < k - 2) delete c.parcels[p];
    const t = firstLow + k * period;
    let storm = false;
    for (let time = t - period; time <= t; time += 60)
      if (time >= 0 && Almanac.forecast(g.s.seed, time).weather === 'storm') storm = true;
    for (let z = 0; z < 7; z++) {
      const h = hash(g.s.seed + z * 10039 + k * 97);
      const from = Stock.clamp(z + ((h >> 3) & 1 ? 1 : -1), 0, 6);
      for (let j = 0; j < (storm ? 8 : 3); j++) {
        const src = j % 3 === 2 ? from : z;
        const r = hash(h + j),
          p = shoreAt(g, z, r);
        if (p != null) c.parcels[p] = { cycle: k, src, seed: r, storm: storm && j % 2 === 0 };
      }
    }
  }
  function canDrift(g, o) {
    return (
      !!o &&
      g.s.bag.includes(o) &&
      !g.hull(o) &&
      g.onWater() &&
      salt(g, g.s.p) &&
      !g.bundle(o).some((a) => g.worn(a) || g.reserved(a) || a.lit)
    );
  }
  function castOff(g, o) {
    if (!canDrift(g, o)) return g.fail('Choose an unprotected item by tidal water.');
    const c = g.s.coast;
    const seed = hash(o.n ^ g.s.seed ^ g.s.t);
    const flow = Stock.clamp(g.zone + (seed % 2 ? 1 : -1), 0, 6);
    const p = shoreAt(g, flow, seed) ?? shoreAt(g, g.zone, seed);
    if (p == null) return g.fail('No drift passage here.');
    const items = [];
    if (!g.moveItem(o, null, g.s.bag, items)) return false;
    c.parcels[p] = { items, src: g.zone, seed, cycle: c.round + 1 };
    g.advance(2);
    g.log(
      'The current runs towards ' +
        Tales.districts[g.world.site(p) >> 2] +
        '. Look along the strand after low water.'
    );
    return true;
  }
  const species = ['Common whelk', 'Dog cockle', 'Razor shell', 'Scallop', 'Periwinkle'];
  const col = ['Bottle green', 'Honey amber', 'Cobalt blue', 'Milk white'];
  function identify(g, o, s, z) {
    if (o.i === 'seaglass') {
      o.colour = z === 1 ? 'Bottle green' : col[s % 4];
      o.marking = ['G · WKS / B6', 'Herringby & Sons', 'Lemonade · 6d', 'No deposit', 'Mill Wharf / 11'][
        s % 5
      ];
      o.patina = ['Frosted', 'Cut edge', 'Surf worn', 'Milk rim'][s % 4];
    } else if (o.i === 'seashell') {
      o.marking = species[s % species.length];
      o.colour = ['Rose band', 'Ivory', 'Ochre', 'Slate'][s % 4];
      o.patina = 10 + (s % 88) + ' mm';
    } else if (o.i === 'strandfloat') {
      o.marking = ['J.F.', 'LEN F.', 'A.M. / 7', 'BELL / WK', 'SID C.', 'K.P.'][s % 6];
      o.colour = ['Vermilion', 'Amber', 'Faded blue', 'Cream'][s % 4];
      o.patina = 'Painted cork';
    }
    if (o.colour && ['seaglass', 'strandfloat', 'seashell'].includes(o.i)) {
      const book = g.s.coast.glossary;
      const key = o.i + '-' + o.colour + '-' + o.marking;
      const entry = (book[key] ??= {
        i: o.i,
        colour: o.colour,
        mark: o.marking,
        t: g.s.t,
        site: g.site,
        n: 0,
      });
      entry.n++;
    }
    return o;
  }
  function accessible(g, p) {
    return Number.isInteger(p) && p >= 0 && p < g.world.ground.length && range(g.s.p, p) <= 1 && g.visible(p);
  }
  function exposed(g, p) {
    return ['u', 's'].includes(terrain(g, p));
  }
  function prize(g, p) {
    if (g.world.coastal.wrecks.has(p) && !g.s.coast.wrecks[p] && exposed(g, p) && !g.get(p)) {
      return { src: g.world.site(p) >> 2, seed: hash(p + g.s.seed), wreck: true };
    }
    const d = g.s.coast.parcels[p];
    return d && d.cycle <= g.s.coast.round && exposed(g, p) && !g.get(p) ? d : null;
  }
  function patch(g, p) {
    if (!exposed(g, p) || !salt(g, p) || g.get(p)) return null;
    const s = hash(localKey(p) ^ g.s.seed);
    const pool =
      g.world.ground[p] !== 's' && (s % 3 === 0 || g.world.coastal.bars.has(p) || g.world.ground[p] === 'm');
    return { p, key: localKey(p), pool, empty: g.s.coast.spots[localKey(p)] === g.s.coast.round };
  }
  function comb(g, p, parcel) {
    if (!accessible(g, p)) return false;
    const c = g.s.coast,
      d = prize(g, p),
      a = patch(g, p);
    if (parcel ? !d : !a || a.empty) return g.fail('The tide has moved on.');
    const r = parcel ? d.seed : hash(g.s.seed + a.key + c.round * 3561);
    const src = parcel ? d.src : g.world.site(p) >> 2;
    let bundle = [];
    const storm = ['parts', 'circuit', 'cloth', 'wire', 'cell', 'rubber', 'rope', 'drybag', 'glass', 'lamp'];
    const items = parcel
      ? d.storm
        ? storm
        : poolByZone[src]
      : a.pool
        ? ['crab', 'bait', 'bait', 'kelp', 'seashell', 'bait']
        : poolByZone[src];
    if (parcel && d.wreck) {
      c.wrecks[p] = g.day;
      const name = src === 1 ? 'Abel · the bottle lighter' : 'Rose of the Reach · pilot launch';
      bundle = ['lens', 'bearings', src === 1 ? 'seaglass' : 'radio'].map((i, j) =>
        identify(g, g.create(i, name + ' · spring tide', 112, 62 + j * 5, 70), r + j, src)
      );
      g.log('A brass plate reads ' + name + '.', 'discovery');
    } else if (parcel && d.items) {
      bundle = d.items;
      g.freshen({ items: bundle, wet: 90 });
    } else {
      const i = items[r % items.length];
      const name = parcel ? 'Washed from ' + Tales.districts[src] : a.pool ? 'Rock pool' : 'Strand';
      const h = name + ' · ' + Tales.sites[g.site][0];
      bundle.push(identify(g, g.create(i, h, 86 + (r % 31), 76 + (r % 25), parcel ? 58 : 20), r, src));
      if (parcel && d.storm) bundle.push(g.create('wood', h, 95, 90, 85));
      if (!parcel && a.pool) bundle.push(g.create('bait', h, 97, 100, 22));
    }
    if (parcel) delete c.parcels[p];
    else c.spots[a.key] = c.round;
    g.spill(bundle, p);
    g.gain('field');
    g.advance(parcel ? 6 : 12);
    g.emit('loot');
    return true;
  }

  function install(g, p, i) {
    const c = g.s.coast;
    const part = g.s.bag.find((o) => o.i === i && g.available(o));
    if (!part || !accessible(g, p) || !salt(g, p) || !g.canAlter(p))
      return g.fail('Find a free spot on the strand and check your gear.');
    if (i === 'buoyreader') {
      if (!c.posts[p] || c.posts[p].dial) return false;
      c.posts[p].dial = part;
    } else {
      if (
        !['m', 'u'].includes(g.world.ground[p]) ||
        Restoration.occupies(g, p) ||
        g.get(p) ||
        c.posts[p] ||
        c.pots[p] ||
        c.parcels[p]
      )
        return false;
      if (i === 'creel') {
        const bait = g.s.bag.find((o) => ['bait', 'meat', 'fish'].includes(o.i) && g.available(o));
        if (!bait) return g.fail('Carry worms, raw meat or mullet for the pot.');
        g.remove(bait);
        c.pots[p] = { gear: part, due: highAfter(g.s.t + 45) };
      } else c.posts[p] = { gear: part };
    }
    g.remove(part);
    delete part.bagId;
    g.advance(16);
    g.log(Stock.defs[i].name + ' set.', 'craft');
    return true;
  }
  function haul(g, p) {
    if (!accessible(g, p)) return false;
    const c = g.s.coast,
      pot = c.pots[p],
      node = pot || c.posts[p];
    if (!node) return false;
    if (pot && pot.due > g.s.t) return g.fail('Wait for the next full tide.');
    delete c.posts[p];
    delete c.pots[p];
    g.give(node.gear);
    if (node.dial) g.give(node.dial);
    if (pot) {
      // Set the extra catch by the tide and that particular pot. Returning
      // to the save cannot reroll it or disturb other encounters.
      const bonus = pot.gear.bonuses?.crab || 0;
      const extra = hash(g.s.seed + p + pot.due + 41 * pot.gear.n) % 100 < bonus;
      const catchCount = 1 + (hash(p + pot.due) % 2) + Number(extra);
      for (let j = 0; j < catchCount; j++) {
        const catchItem = g.create('crab', 'Creel · ' + Tales.sites[g.site][0], 100, 100);
        catchItem.t = catchItem.b = pot.due;
        g.give(Stock.age(catchItem, g.s.t, 28));
      }
    }
    g.advance(7);
    g.emit('loot');
    return true;
  }
  function hasGauge(g) {
    return Object.entries(g.s.coast?.posts || {}).some(
      ([p, f]) =>
        f.dial && (range(g.s.p, +p) <= 2 || (g.radio()?.battery > 0 && g.world.site(+p) >> 2 === g.zone))
    );
  }

  // Fishing pressure belongs to a stretch of bank, not a single square.
  // Its depletion and recovery are computed only when somebody casts there.
  function conditions(g) {
    const k = localKey(g.s.p),
      last = g.s.coast.pressure[k];
    const pressure = last ? max(0, last.load - (g.s.t - last.t) / 600) : 0;
    const site = g.waters();
    const temp = round(
      [13, 6, 11, 18][g.climate().phase] + (g.climate().temp - 12) * 0.13 + (site === 0 ? 1 : 0)
    );
    const bed = ['Weed beds', 'Shingle', 'Soft mud', 'Shell reef'][hash(k + g.s.seed) % 4];
    const depth = [1.4, 2.1, 5.7][site] + (site === 0 ? 0 : level(g) / 100) + (hash(k) % 14) * 0.1;
    return { k, temp, bed, depth, pressure };
  }
  function rig(g) {
    const part = g.item(g.s.coast.rig);
    return part && ['leger', 'floatrig'].includes(part.i) && g.available(part) ? part : null;
  }
  function useRig(g) {
    const part = rig(g);
    if (!part) return null;
    g.wear(part, part.i === 'leger' ? 2 : 8);
    return part.i;
  }
  function rigBox(g) {
    const current = rig(g);
    const lines = g.s.bag.filter((o) => ['leger', 'floatrig'].includes(o.i) && g.available(o));
    let output = lines
      .map((o) =>
        btn(
          'coastRig:' + o.n,
          picture(o) +
            '<span>' +
            Stock.defs[o.i].name +
            tag(
              'No. ' +
                o.n +
                ' · ' +
                round(o.d) +
                '% · ' +
                (o.i === 'leger' ? 'Deeper water · softer pulls' : 'Shallows · faster retrieval') +
                (o.bonuses?.tackle ? ' · +' + o.bonuses.tackle + ' pts to bite chance' : '')
            ) +
            '</span>' +
            (current === o ? svg('check') : 'Tie on'),
          'entry',
          current === o
        )
      )
      .join('');
    if (current) output += row(btn('coastRig:0', 'Remove rig'));
    output += row(
      btn('recipe:' + projectId('leger'), 'Tie ledger rig'),
      btn('recipe:' + projectId('floatrig'), 'Tie float rig'),
      btn('recipe:' + projectId('saltfish'), 'Cure fish')
    );
    return section('Fishing tackle', output);
  }
  function shoal(g, fish, bait) {
    const w = conditions(g);
    if (w.bed === 'Soft mud' && bait === 'bait') fish.push('eel');
    if (g.waters() && w.bed === 'Shell reef') fish.push('crab');
    if (w.depth > 4.5 && w.temp < 12) fish.push('cod', 'cod');
    if (!g.waters() && w.bed === 'Weed beds') fish.push('perch');
    // Use the exact three pieces that cast() is about to wear. The
    // fishing menu and the cast share this forecast and its 97% cap.
    const selected = rig(g);
    const kit = selected?.i;
    const tackle =
      (selected?.bonuses?.tackle || 0) +
      (g.tool('rod')?.bonuses?.tackle || 0) +
      (bait === 'lure' ? g.fishingBait(bait)?.bonuses?.tackle || 0 : 0);
    let rigBonus = 0;
    if (kit === 'floatrig') {
      fish.push(g.waters() ? 'fish' : 'perch');
      rigBonus = w.depth < 3.5 ? 11 : -2;
    } else if (kit === 'leger') {
      fish.push(g.night ? 'eel' : g.waters() === 2 ? 'cod' : g.waters() ? 'crab' : 'perch');
      rigBonus = w.depth >= 3.5 || g.night ? 11 : -2;
    }
    return round(rigBonus + tackle + (w.temp >= 8 && w.temp <= 16 ? 3 : 0) - min(31, w.pressure * 6));
  }
  function hooked(g, f, i) {
    const w = conditions(g),
      r = hash(g.s.seed ^ w.k ^ Math.imul(g.s.t, 1101));
    const lost = g.s.coast.escaped[w.k];
    if (lost && lost.due <= g.s.t && lost.specimen.bait === i && r % 3 !== 0) {
      f.specimen = { ...lost.specimen, escapes: lost.times };
      f.target = lost.i;
      f.dist = lost.i === 'cod' ? 46 : 36;
      g.log('That ' + lost.specimen.marking.toLowerCase() + ' again. Watch the line.', 'discovery');
      return;
    }
    const size = ((r % 31) + ((r >>> 12) % 31) + 68) / 100;
    const giant = r % 29 === 1 && !lost;
    const scar = [
      'white nick below the eye',
      'healed tail split',
      'crescent-shaped scar',
      'pale saddle mark',
    ][r % 4];
    const ratio = giant ? 1.43 : size;
    const mark = giant
      ? scar[0].toUpperCase() + scar.slice(1)
      : ['Pale belly', 'Dark bar', 'Flaked silver', 'Gold flecks'][r % 4];
    const d = Stock.defs[f.target];
    f.specimen = {
      length: round({ crab: 12, cod: 47, fish: 34, eel: 63, perch: 28 }[f.target] * ratio),
      catchGrams: round(d.m * ratio ** 2.15),
      catchMl: round(d.v * ratio ** 2.15),
      marking: mark,
      ageYears: round(1 + ratio ** 2 + (r % 4)),
      bait: i,
      waterTemp: w.temp,
      ground: w.bed,
      trophy: giant,
    };
    if (giant) f.dist += 8;
  }
  function escape(g, f) {
    if (!f.specimen?.trophy) return;
    const key = localKey(g.s.p);
    const times = (f.specimen.escapes || 0) + 1;
    g.s.coast.escaped[key] = { p: g.s.p, i: f.target, specimen: f.specimen, due: g.s.t + 120, times };
    g.log(
      'Lost a big ' +
        Stock.defs[f.target].name.toLowerCase() +
        ' · ' +
        f.specimen.marking +
        '. Try the same bait here later.',
      'warn'
    );
  }
  function landed(g, f, o) {
    if (!f.specimen) hooked(g, f, 'bait');
    Object.assign(o, f.specimen);
    const c = g.s.coast,
      w = conditions(g);
    if (o.trophy) delete c.escaped[w.k];
    c.pressure[w.k] = { load: min(6, w.pressure + 1), t: g.s.t };
    const r = {
      i: o.i,
      n: o.n,
      cm: o.length,
      grams: o.catchGrams,
      t: g.s.t,
      p: g.s.p,
      bait: o.bait,
      mark: o.marking,
      depth: round(w.depth * 10),
      water: w.temp,
    };
    c.ledger.unshift(r);
    if (c.ledger.length > 40) c.ledger.length = 40;
    if (!c.records[o.i] || c.records[o.i].grams < r.grams) c.records[o.i] = r;
  }
  function fishingInfo(g, showButton = true) {
    if (!g.onWater()) return '';
    const w = conditions(g);
    return (
      '<div class="tidal-sounding">' +
      w.bed +
      ' · ' +
      w.temp +
      '°C · ' +
      w.depth.toFixed(1) +
      ' m · ' +
      (w.pressure >= 3 ? 'Thinned shoal' : w.pressure >= 1 ? 'Recently fished' : 'Rested water') +
      (showButton ? btn('coast:catch', rig(g) ? Stock.defs[rig(g).i].name : 'Rigs & log', 'small') : '') +
      '</div>'
    );
  }

  // One resident seal and one banded gull use each port. Their daily circuit
  // changes with the water, light and their familiarity with the observer.
  const birds = ['Twine', 'Penny', 'Bead', 'Rowan', 'Pip', 'Salt', 'Violet'];
  const seals = ['Paddle', 'Bottle', 'Soot', 'Whisker', 'Mackerel', 'Midge', 'Archer'];
  function stations(g) {
    const m = g.world.coastal,
      c = g.s.coast;
    m.visitors.clear();
    for (let z = 0; z < 7; z++) {
      const list = m.perches[z];
      if (!list.length || g.night) continue;
      for (let j = 0; j < 2; j++) {
        const key = 2 * z + j;
        const record = c.visitors[key] || {};
        const circuit = hash((g.s.seed + key * 719) ^ floor(g.s.t / 120));
        const offset = (record.trust || 0) >= 3 ? 0 : circuit % min(list.length, 7);
        for (let a = 0; a < list.length; a++) {
          const p = list[(a + offset) % list.length];
          if (g.get(p) || m.visitors.has(p) || c.pots[p] || c.posts[p] || c.parcels[p]) continue;
          if (j && terrain(g, p) !== 'm') continue;
          const tag = hash(key + g.s.seed);
          m.visitors.set(p, {
            key,
            p,
            z,
            seal: !!j,
            name: j ? seals[z] : birds[z],
            mark: j
              ? ['Half-moon scar', 'White flipper', 'Speckled chin', 'Notched ear'][tag % 4]
              : 'Ring ' + String.fromCharCode(65 + z) + ' · ' + (100 + (tag % 896)),
          });
          break;
        }
      }
    }
  }
  function watch(g, p, feed) {
    const v = g.world.coastal.visitors.get(p);
    if (!v || !g.visible(p) || range(p, g.s.p) > 5) return false;
    const c = g.s.coast;
    const r = (c.visitors[v.key] ??= { trust: 0, seen: 0 });
    if (feed) {
      if (r.fed === g.day) return g.fail('Already fed today.');
      const food = g.s.bag.find(
        (o) => (v.seal ? o.i === 'fish' : ['bread', 'biscuit'].includes(o.i)) && g.available(o)
      );
      if (!food) return g.fail(v.seal ? 'Carry fresh raw mullet.' : 'Carry a loaf or ship biscuit.');
      g.remove(food);
      r.fed = g.day;
      r.trust = min(6, r.trust + 2);
    } else {
      if (r.seen === g.day) return g.fail('Already recorded today.');
      r.trust = min(6, r.trust + 1);
    }
    r.seen = g.day;
    const detail =
      r.trust >= 5
        ? 'Waits for you at the landing'
        : v.seal
          ? tide(g)
            ? 'Turning in the current'
            : 'Hunting in the shallows'
          : rising(g)
            ? 'Picking up stranded crabs'
            : 'Following the ebb';
    c.observations.unshift({ t: g.s.t, name: v.name, mark: v.mark, detail, site: g.site });
    if (c.observations.length > 32) c.observations.length = 32;
    g.advance(10);
    g.log(v.name + ' · ' + detail + '.', 'discovery');
    return true;
  }
  function advance(g, previous, survivors = [g]) {
    const c = g.s.coast,
      m = g.world.coastal;
    const cycle = floor((g.s.t - firstLow) / period);
    if (c.round < cycle) {
      for (let i = max(c.round + 1, cycle - 2); i <= cycle; i++) beach(g, i);
      c.spots = {};
      c.round = cycle;
      if (Object.values(c.parcels).some((d) => d.items && d.cycle === cycle))
        g.log('The low tide has passed. Check the strand for lost gear.');
    }
    if (
      floor(previous / 120) !== floor(g.s.t / 120) ||
      bankOpen(g, previous) !== bankOpen(g) ||
      g.night !== !g.climate(previous).sun
    )
      stations(g);
    // The tide only moves once. Warn the survivors standing in its path.
    for (const member of survivors) {
      if (m.bars.has(member.s.p) && !member.tool('raft') && bankOpen(g, previous) && !bankOpen(g))
        member.log('The bank is flooding. Keep wading along the ridge until you reach land.', 'warn');
      if (floor(previous / 300) !== floor(g.s.t / 300) && g.weather === 'storm' && salt(g, member.s.p))
        member.log('Storm surge. Look for stranded cargo after the next low water.');
    }
  }
  function context(g, p) {
    if (!accessible(g, p) || g.get(p)) return false;
    const c = g.s.coast;
    return !!(c.posts[p] || c.pots[p] || prize(g, p));
  }
  function itemInfo(o) {
    if (o.catchGrams)
      return (
        line(o.i === 'crab' ? 'Carapace' : 'Length', o.length + ' cm · ' + o.catchGrams + ' g') +
        line('Estimated age', o.ageYears + ' years') +
        line('Mark', escapedText(o.marking)) +
        line('Taken on', Stock.defs[o.bait]?.name + ' · ' + o.waterTemp + '°C')
      );
    if (['seaglass', 'strandfloat', 'seashell'].includes(o.i) && o.colour)
      return (
        line('Colour', escapedText(o.colour)) +
        line('Mark', escapedText(o.marking)) +
        line('Surface', escapedText(o.patina))
      );
    return '';
  }

  // The additional sprites use the same hard pixel edges as the tile painter.
  function draw(c, g, p, u, v, t) {
    const m = g.world.coastal,
      r = g.world.ground[p],
      k = terrain(g, p);
    const a = hash(p),
      posts = g.s.coast.posts[p],
      pot = g.s.coast.pots[p];
    const life = m.visitors.get(p);
    const d = prize(g, p);
    const ink = '#122a2e',
      cream = '#f2d7a1',
      water = '#89d2c1',
      orange = '#ea7434';
    const rect = (dx, dy, w, h, fill = ink) => {
      c.fillStyle = fill;
      c.fillRect(u + dx, v + dy, w, h);
    };
    if (r !== k && k === 'u') {
      rect(-16, -16, 32, 32, '#877c5d');
      for (let i = 0; i < 12; i++) {
        const s = hash(a + i);
        rect((s % 26) - 14, ((s >>> 10) % 30) - 15, 2 + (s % 3), 1, s % 2 ? '#b2a47e' : '#5d6254');
      }
    }
    if (m.bars.has(p)) {
      if (m.wrecks.has(p) && !g.s.coast.wrecks[p] && k !== 'u') rect(-7, 0, 12, 2, '#88614495');
      if (k === 'w') rect(-8, 5, 17, 2, '#5f9d9466');
      else {
        rect(-13, -6, 26, 10, '#adad7f66');
        rect(-12, -6, 12, 1, cream);
        if (a % 6 === 0) {
          rect(-4, -14, 2, 17);
          rect(-5, -13, 4, 3, orange);
          rect(-4, -10, 2, 3, cream);
        }
      }
    }
    if (k === 'u' && a % 6 === 0 && !d && !life && patch(g, p)?.pool) {
      rect(-10, -3, 20, 7, '#565444');
      rect(-8, -5, 15, 10, '#565444');
      rect(-8, -3, 16, 6, '#477878');
      rect(-5, -4, 9, 8, '#477878');
      rect(-5, -3, 5, 1, water);
      rect(4, 2, 3, 1, water);
      rect(-11, 2, 4, 3, '#c8ab81');
      rect(7, -1, 3, 2, '#c8ab81');
      if (g.s.coast.spots[localKey(p)] !== g.s.coast.round) {
        const leg = round(sin(t * 3));
        rect(-2, 0, 4, 3, orange);
        rect(-3, -1 + leg, 2, 2, orange);
        rect(1, -1 - leg, 2, 2, orange);
      }
    }
    if (posts) {
      rect(-4, -18, 6, 26);
      rect(-3, -17, 4, 23, '#b77e4f');
      for (let i = 0; i < 6; i++) rect(-3, -16 + i * 4, 4, 2, i % 2 ? cream : orange);
      if (k === 'm') rect(-7, 2, 13, 2, water);
      if (posts.dial) {
        rect(-7, -24, 12, 9);
        rect(-6, -23, 10, 5, '#57685e');
        rect(-4, -22, 6, 3, '#a2cdd2');
        rect(3, -30, 1, 6);
        rect(3, -30, 1, 2, sin(t * 6) > 0.5 ? '#ffd080' : orange);
      }
    }
    if (pot || d) {
      const bob = pot && k === 'm' ? round(sin(t * 3)) : 0;
      rect(-10, 4 + bob, 20, 3, '#152c2a8a');
      if (d?.wreck) {
        rect(-13, -4, 26, 8);
        rect(-11, -3, 22, 5, '#996849');
        for (let j = 0; j < 5; j++) {
          const h = 5 + abs(j - 2) * 3;
          rect(j * 5 - 11, -h, 3, h + 4, '#422f27');
          rect(j * 5 - 10, -h, 1, h + 2, '#be905b');
        }
        rect(-7, -20, 2, 19);
        rect(-7, -20, 9, 4, orange);
      } else if (pot || d.storm || d.items) {
        rect(-9, bob - 5, 17, 10);
        rect(-8, bob - 4, 15, 8, '#94623f');
        for (let n = 0; n < 4; n++) rect(-7 + n * 4, bob - 4, 2, 8, '#d59c5d');
        rect(-8, bob - 1, 15, 1);
      }
      rect(-4, bob - 11, 7, 10);
      rect(-3, bob - 10, 5, 8, pot ? cream : orange);
      rect(-3, bob - 8, 5, 3, pot ? orange : cream);
      if (!pot || pot.due <= g.s.t) {
        const j = abs(round(sin(t * 3) * 2));
        rect(6, bob - 12 - j, 1, 5, '#ffdb86');
        rect(4, bob - 10 - j, 5, 1, '#ffdb86');
      }
    }
    if (!life || g.get(p) || d || posts || pot) return;
    const j = round(sin(t * 2 + a));
    if (life.seal) {
      rect(-12, 3, 24, 3, water);
      rect(-10, 2 + j, 18, 3);
      rect(-9, 1 + j, 15, 3, '#70705f');
      rect(0, -6 + j, 8, 10);
      rect(1, -7 + j, 6, 2);
      rect(1, -5 + j, 6, 8, '#979583');
      rect(3, -4 + j, 1, 1);
      rect(6, -4 + j, 1, 1);
      rect(4, -2 + j, 5, 3, cream);
      rect(7, -2 + j, 2, 1);
      rect(-11, 1, 3, 2);
    } else {
      rect(-9, 5, 16, 2, '#18343877');
      rect(-2, 0, 1, 5, orange);
      rect(1, 0, 1, 5, orange);
      rect(-3, 3, 3, 1, '#f1be4c');
      rect(-7, -5, 12, 7);
      rect(-6, -4, 10, 5, '#e5e5ca');
      rect(-9, -5, 10, 3, '#596d71');
      rect(-11, -6, 5, 2);
      rect(1, -9 + j, 6, 8);
      rect(2, -8 + j, 4, 6, '#f5e7c3');
      rect(4, -7 + j, 1, 1);
      rect(6, -5 + j, 4, 2, orange);
    }
  }
  // The line on the chart is a forecast. The inspector reports only the
  // viewed square, never the name or contents of an unseen drift parcel.
  const pos = (p) => x(p) + ' / ' + y(p);
  const humanTime = (t) =>
    String(floor(t / 60) % 24).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
  function at(g, t) {
    const dt = floor(t / day) - floor(g.s.t / day);
    const label = g.timeSource() === 'estimate' ? '≈ ' + g.timeReading(t, true).phase : humanTime(t);
    return label + (dt <= 0 ? '' : dt === 1 ? ' tomorrow' : ' +' + dt + ' days');
  }
  function forecast(g) {
    const low = nextLow(g),
      high = highAfter(g.s.t);
    const events = [
      { t: low, label: 'Low' },
      { t: high, label: 'High' },
    ].sort((a, b) => a.t - b.t);
    let msg = events
      .map((e) => e.label + ' ' + at(g, e.t) + (hasGauge(g) ? ' (' + level(g, e.t) + ' cm)' : ''))
      .join(' · ');
    if (hasGauge(g)) {
      const cut = crossing(g);
      if (cut != null) msg += ' · Banks ' + (bankOpen(g) ? 'close ' : 'open ') + at(g, cut);
    }
    if (level(g, low) <= -104) msg += ' · Wrecks showing at low water.';
    return msg;
  }
  function facts(g, p) {
    const m = g.world.coastal,
      c = g.s.coast,
      raw = g.world.ground[p];
    const present = (name, value, tone = '') =>
      '<span>' + name + '</span><b class="' + tone + '">' + escapedText(value) + '</b>';
    let html = '';
    if (m.bars.has(p))
      html += present(
        'Tidal bank',
        bankOpen(g) ? 'Crossing open' : terrain(g, p) === 'w' ? 'Submerged' : 'Wade to land',
        bankOpen(g) ? 'good' : 'warn'
      );
    const d = prize(g, p),
      a = patch(g, p);
    if (c.posts[p]) html += present('Tide staff', c.posts[p].dial ? 'Telemetry' : 'Manual', 'find');
    else if (c.pots[p])
      html += present('Shore creel', c.pots[p].due <= g.s.t ? 'Ready' : at(g, c.pots[p].due), 'find');
    else if (d)
      html += present(
        'Coast',
        d.wreck ? 'Exposed wreck' : d.items ? 'Flotsam' : d.storm ? 'Storm cargo' : 'Drift parcel',
        'find'
      );
    else if (a)
      html += present(
        a.pool ? 'Rock pool' : 'Strand',
        a.empty ? 'Combed' : 'Coast · search',
        a.empty ? '' : 'good'
      );
    if ('wmu'.includes(raw)) {
      const depth = level(g) - m.top[p];
      if (hasGauge(g) || c.posts[p])
        html += present('Bed / depth', m.top[p] + ' cm / ' + max(0, depth) + ' cm');
      else if (abs(depth) < 16) html += present('Waterline', rising(g) ? 'Rising' : 'Falling', 'warn');
    }
    const v = m.visitors.get(p);
    if (v && !g.get(p))
      html += present(v.seal ? 'Seal' : 'Gull', c.visitors[v.key] ? v.name : 'Coast · observe', 'find');
    return html;
  }
  function graph(g) {
    const has = hasGauge(g),
      t = g.s.t;
    const w = 380;
    const sy = (cm) => round(52 - cm * 0.34);
    const points = Array.from(
      { length: 97 },
      (_, i) => round((i * w) / 96) + ',' + sy(level(g, t + 15 * i))
    ).join(' ');
    const ordinate = (n) => '<line x1="0" y1="' + sy(n) + '" x2="380" y2="' + sy(n) + '" />';
    let svg =
      '<svg class="tidal-chart" viewBox="0 0 380 112" role="img" aria-label="Tide predicted over the next day">' +
      '<rect width="380" height="112" fill="#0f2025"/>' +
      '<polygon fill="#2a5256" points="0,112 ' +
      points +
      ' 380,112"/>' +
      '<g stroke="#8abcb366">' +
      ordinate(0);
    for (let i = 1; i < 8; i++) svg += '<path d="M' + round((i * w) / 8) + ' 0v92"/>';
    svg += '</g><polyline fill="none" points="' + points + '" stroke="#a3ead5" stroke-width="1.8"/>';
    if (has) svg += '<g stroke="#eeae77" stroke-dasharray="4 3">' + ordinate(-56) + '</g>';
    svg += '<circle cx="1.8" cy="' + sy(level(g)) + '" r="3.4" fill="#fbc268"/>';
    for (let i = 0; i <= 4; i++)
      svg +=
        '<text x="' +
        (i === 0 ? 5 : i === 4 ? w - 5 : (i * w) / 4) +
        '" y="' +
        '107' +
        '" fill="#d4dec6" text-anchor="' +
        (i === 0 ? 'start' : i === 4 ? 'end' : 'middle') +
        '">' +
        (i === 0 ? 'NOW' : '+' + i * 6 + 'h') +
        '</text>';
    return svg + '</svg>';
  }
  function neighbouring(g) {
    const a = [];
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const p = g.s.p + i + j * W;
        if (accessible(g, p)) a.push(p);
      }
    return a.sort((a, b) => range(g.s.p, a) - range(g.s.p, b));
  }
  function short(s, word) {
    return '<div class="tidal-note">' + tag(word) + s + '</div>';
  }
  function beachSection(g) {
    const around = neighbouring(g),
      c = g.s.coast;
    const visitors = [...g.world.coastal.visitors.values()].filter(
      (v) => range(v.p, g.s.p) <= 5 && g.visible(v.p) && !g.get(v.p)
    );
    let html = '';
    let ready = false;
    for (const p of around) {
      const d = prize(g, p),
        f = c.posts[p],
        pot = c.pots[p];
      if (d) {
        html += btn(
          'coastOpen:' + p,
          picture(d.items ? 'pack' : d.storm ? 'parts' : 'strandfloat') +
            '<span>' +
            (d.wreck
              ? 'Open the exposed wreck'
              : d.items
                ? 'Lost belongings'
                : d.storm
                  ? 'Storm cargo'
                  : 'Drift parcel') +
            tag('Washed ashore · ' + pos(p) + ' · 6 min') +
            '</span>' +
            svg('next'),
          'entry'
        );
        ready = true;
      }
      if (f) {
        html += short(
          line(f.dial ? 'Tide gauge' : 'Tide staff', level(g) + ' cm · ' + pos(p)) +
            row(
              f.dial
                ? ''
                : btn('coastFit:' + p + ':buoyreader', 'Fit gauge · 16 min', '', !usable(g, 'buoyreader')),
              btn('coastTake:' + p, 'Lift staff · 7 min')
            ),
          'In reach'
        );
      }
      if (pot)
        html += short(
          line('Shore creel', pos(p)) +
            (pot.gear.bonuses?.crab ? line('Extra crab chance', pot.gear.bonuses.crab + '%') : '') +
            row(
              btn(
                'coastTake:' + p,
                pot.due > g.s.t ? 'Check after ' + at(g, pot.due) : 'Haul creel · 7 min',
                '',
                pot.due > g.s.t
              )
            ),
          'In reach'
        );
    }
    const areas = around
      .map((p) => patch(g, p))
      .filter((a) => a && !a.empty && !prize(g, a.p) && !c.posts[a.p] && !c.pots[a.p]);
    for (const pool of [false, true]) {
      const a = areas.find((q) => q.pool === pool);
      if (!a) continue;
      html += btn(
        'coastComb:' + a.p,
        picture(pool ? 'crab' : 'seaglass') +
          '<span>' +
          (pool ? 'Search a rock pool' : 'Comb the strand') +
          tag(pos(a.p) + ' · 12 min · ' + (pool ? 'Worms and shellfish' : 'Wrack and salvage')) +
          '</span>' +
          svg('next'),
        'entry'
      );
      ready = true;
    }
    if (!ready)
      html += text(
        'Walk beside exposed sand or a tidal flat. Watch for the orange floats. Each stretch can be combed again after low water.'
      );
    if (visitors.length) {
      html += section(
        'On the chart',
        visitors
          .map((v) => {
            const r = c.visitors[v.key];
            return short(
              line((r ? v.name + ' · ' : '') + (v.seal ? 'Grey seal' : 'Herring gull'), v.mark) +
                row(
                  btn(
                    'coastObserve:' + v.p,
                    r?.seen === g.day ? 'Seen today' : 'Observe · 10 min',
                    '',
                    r?.seen === g.day
                  ),
                  btn(
                    'coastFeed:' + v.p,
                    r?.fed === g.day ? 'Fed today' : 'Offer ' + (v.seal ? 'mullet' : 'bread') + ' · 10 min',
                    '',
                    r?.fed === g.day
                  )
                ),
              (r?.trust >= 3 ? 'Familiar' : 'Visitor') + ' · ' + pos(v.p)
            );
          })
          .join('')
      );
    }
    const clear = around.find(
      (p) =>
        salt(g, p) &&
        ['u', 'm'].includes(g.world.ground[p]) &&
        !g.get(p) &&
        !c.posts[p] &&
        !c.pots[p] &&
        !c.parcels[p] &&
        g.canAlter(p)
    );
    html += section(
      'Set out equipment',
      text(
        clear == null
          ? 'Stand beside a clear coastal flat or shallows.'
          : 'Set at ' + pos(clear) + ' · Carry each piece and release its protection first.'
      )
    );
    for (const i of ['tidepost', 'creel']) {
      const can = usable(g, i);
      html += btn(
        can ? 'coastFit:' + clear + ':' + i : 'recipe:' + projectId(i),
        picture(i) +
          '<span>' +
          (can ? 'Set ' : 'Craft ') +
          Stock.defs[i].name.toLowerCase() +
          tag(
            i === 'creel'
              ? 'Add worms, mullet or meat · check after high water'
              : 'Add a solar gauge for radio readings'
          ) +
          '</span>' +
          svg('next'),
        'entry',
        can && clear == null
      );
    }
    return (
      html +
      row(btn('recipe:' + projectId('buoyreader'), 'Make tide gauge'), btn('shore', 'Fish or dig bait'))
    );
  }
  function usable(g, i) {
    return g.s.bag.some((o) => o.i === i && g.available(o));
  }
  function table(g) {
    const wired = hasGauge(g),
      c = g.s.coast;
    const post = Object.keys(c.posts).find((q) => range(+q, g.s.p) <= 1);
    let html =
      graph(g) +
      line('Water level', wired || post != null ? level(g) + ' cm' : tide(g) ? 'High' : 'Low') +
      line('Movement', rising(g) ? 'Flood · rising' : 'Ebb · falling') +
      line('Next low', at(g, nextLow(g))) +
      line('Next high', at(g, highAfter(g.s.t)));
    if (wired) {
      const target = crossing(g);
      html += short(
        line('Crossing', bankOpen(g) ? 'Open' : 'Submerged') +
          (target == null ? '' : line(bankOpen(g) ? 'Closes' : 'Opens', at(g, target))) +
          text(
            'The dashed line marks the safe entry limit. Allow time to get back. A spring low below −104 cm exposes two old wrecks on the ridges.'
          ),
        'Automatic gauge'
      );
    }
    html += text(
      wired
        ? 'The local gauge sends water levels over a powered handset throughout the district.'
        : 'The curve shows the next day of water. Read a tide staff up close. Fit a solar gauge for crossing windows and live depths across the district by radio.'
    );
    let t = nextLow(g),
      n = 0;
    while (n < 29 && level(g, t) > -104) {
      t += period;
      n++;
    }
    html += short(
      text(
        'At low water follow the pale shoal between Bell Sands and Chapel Buoy, or from Chain Bank to Anchor Spit. Incoming water closes entry. If overtaken on the ridge, wade along it until you reach land.'
      ) + (n === 29 ? '' : line('Deep spring low', at(g, t))),
      'Passage notes'
    );
    const drift = Object.entries(c.parcels).filter(([, d]) => d.items);
    if (drift.length)
      html += section(
        'Released to the current',
        drift
          .map(([p, d]) => {
            const arrived = d.cycle <= c.round;
            const district = Tales.districts[g.world.site(+p) >> 2];
            const known = g.s.visited.includes(g.world.site(+p));
            const where = arrived
              ? 'Strand near ' + (known ? Tales.sites[g.world.site(+p)][0] : district)
              : 'Drifting towards ' + district;
            const name = Stock.defs[d.items[0].i].name;
            if (arrived && g.visible(+p))
              return btn('point:' + Number(p), name + tag(pos(+p)) + svg('pin'), 'entry');
            return line(name, where);
          })
          .join('')
      );
    const entries = [...Object.entries(c.posts), ...Object.entries(c.pots)];
    if (entries.length)
      html += section(
        'Your moorings',
        entries
          .map(([p, f]) =>
            btn(
              'point:' + Number(p),
              '<span>' +
                Stock.defs[f.gear.i].name +
                (f.dial ? ' · gauge' : '') +
                tag(pos(+p) + (f.due ? ' · Lift after ' + at(g, f.due) : '')) +
                '</span>' +
                svg('pin'),
              'entry'
            )
          )
          .join('')
      );
    return html + row(btn('weather', 'Weather'), btn('radio', 'Handset'));
  }
  function catches(g) {
    const c = g.s.coast;
    const record = (r) =>
      btn(
        'point:' + Number(r.p),
        picture(r.i) +
          '<span>' +
          Stock.defs[r.i].name +
          ' · ' +
          r.cm +
          ' cm · ' +
          r.grams +
          ' g' +
          tag('Day ' + (floor(r.t / day) + 1) + ' · ' + pos(r.p) + ' · ' + Stock.defs[r.bait].name) +
          tag(r.depth / 10 + ' m · ' + r.water + '°C · ' + escapedText(r.mark)) +
          '</span>' +
          svg('pin'),
        'entry'
      );
    const lost = Object.values(c.escaped)
      .map((r) =>
        btn(
          'point:' + Number(r.p),
          picture(r.i) +
            '<span>' +
            escapedText(r.specimen.marking) +
            ' · ' +
            r.specimen.length +
            ' cm' +
            tag(
              'Escapes ' +
                r.times +
                ' · ' +
                pos(r.p) +
                ' · ' +
                Stock.defs[r.specimen.bait].name +
                (r.due <= g.s.t ? ' · Try again' : ' · Rest until ' + at(g, r.due))
            ) +
            '</span>' +
            svg('pin'),
          'entry'
        )
      )
      .join('');
    return (
      fishingInfo(g, false) +
      rigBox(g) +
      (lost ? section('The ones that got away', lost) : '') +
      text(
        'Try a fresh stretch if bites tail off. Each catch thins the shoal for ten hours. Cool deep water favours cod. Worms draw eels over soft mud.'
      ) +
      section(
        'Personal bests',
        Object.values(c.records).map(record).join('') || text('Land a fish to record your first catch.')
      ) +
      section('Recent catches', c.ledger.map(record).join('')) +
      row(btn('shore', 'Go fishing'))
    );
  }
  function memories(g) {
    const c = g.s.coast;
    return (
      '<label for="coast-note">Field note · ' +
      pos(g.s.p) +
      '</label>' +
      '<div class="row"><input type="text" id="coast-note" maxlength="164" placeholder="Mark this spot in your notebook">' +
      btn('coastWrite', 'Write') +
      '</div>' +
      c.notes
        .map((n) =>
          btn(
            'point:' + Number(n.p),
            '<span>' +
              escapedText(n.copy) +
              tag('Day ' + (floor(n.t / day) + 1) + ' · ' + pos(n.p) + ' · ' + escapedText(n.phase)) +
              '</span>' +
              svg('pin'),
            'entry'
          )
        )
        .join('') +
      section(
        'Wildlife',
        c.observations
          .map((r) =>
            short(
              escapedText(r.detail) + ' · ' + Tales.sites[r.site][0],
              'Day ' + (floor(r.t / day) + 1) + ' · ' + escapedText(r.name) + ' / ' + escapedText(r.mark)
            )
          )
          .join('') ||
          text(
            'Watch the landings by day. Come close to a banded gull or seal and look under Strand. Regular visitors grow used to you.'
          )
      ) +
      section(
        'Shore finds',
        Object.values(c.glossary)
          .map((r) =>
            short(
              escapedText(r.colour) + ' · ' + escapedText(r.mark) + ' × ' + r.n,
              Stock.defs[r.i].name + ' / ' + Tales.sites[r.site][0]
            )
          )
          .join('') || text('Shells, sea glass and cork floats are recorded here when you find them.')
      )
    );
  }
  function menu(tab = 'strand') {
    const pages = { strand: beachSection, tides: table, catch: catches, notes: memories };
    if (!Object.hasOwn(pages, tab)) tab = 'strand';
    const headingText =
      Tales.districts[G.zone] + ' · ' + (rising(G) ? 'Flood tide' : 'Ebb tide') + ' · ' + when(S.t);
    show(
      'coast',
      heading('Shore almanac', headingText, 'strandfloat') +
        '<div class="tabs">' +
        [
          ['strand', 'Strand'],
          ['tides', 'Tides'],
          ['catch', 'Catches'],
          ['notes', 'Notebook'],
        ]
          .map(([id, label]) => btn('coast:' + id, label, tab === id ? 'on' : ''))
          .join('') +
        '</div>' +
        '<div class="scroll">' +
        (tab === 'strand' ? short(forecast(G), G.weather === 'storm' ? 'Storm surge' : 'Today’s tide') : '') +
        pages[tab](G) +
        '</div>',
      'guide tidal-guide'
    );
  }
  function handle(k, v, u, command) {
    const p = Number(v);
    const work = (job, action, back) =>
      command ? Work.shared(job, command, back) : Work.custom(job, action, back);
    switch (k) {
      case 'coast':
        menu(v);
        break;
      case 'coastRig': {
        const part = G.item(p);
        if (p && (!part || !G.available(part) || !['leger', 'floatrig'].includes(part.i))) return true;
        if (command) return CrewCoast.send(command, () => menu('catch'));
        S.coast.rig = p;
        G.emit('pack');
        queueSave();
        menu('catch');
        break;
      }
      case 'coastWrite': {
        const message = document.querySelector('#coast-note')?.value.trim().slice(0, 164);
        if (!message) return true;
        if (command) return CrewCoast.send({ ...command, text: message }, () => menu('notes'));
        S.coast.notes.unshift({ p: S.p, t: S.t, phase: when(S.t), copy: message });
        queueSave();
        menu('notes');
        break;
      }
      case 'coastOpen':
      case 'coastComb': {
        if (!accessible(G, p)) break;
        const parcel = k === 'coastOpen';
        work(
          {
            p,
            site: Tales.sites[G.site][0],
            name: parcel ? 'Unpack drift' : 'Search the strand',
            icon: parcel ? 'strandfloat' : 'seaglass',
            kind: parcel ? 'turn' : 'dig',
          },
          () => comb(G, p, parcel),
          () => inventory(0, p)
        );
        break;
      }
      case 'coastFit':
        if (!['tidepost', 'creel', 'buoyreader'].includes(u)) break;
        work(
          {
            p,
            site: 'Shore gear',
            name: 'Set ' + Stock.defs[u].name.toLowerCase(),
            icon: u,
            kind: u === 'tidepost' ? 'hammer' : 'turn',
          },
          () => install(G, p, u),
          () => menu()
        );
        break;
      case 'coastTake':
        if (command) return CrewCoast.send(command, () => menu());
        if (haul(G, p) && !finish()) menu();
        break;
      case 'coastFeed':
      case 'coastObserve':
        if (command) return CrewCoast.send(command, () => menu());
        if (watch(G, p, k === 'coastFeed') && !finish()) menu();
        break;
      default:
        return false;
    }
    return true;
  }
  return {
    init,
    tide,
    terrain,
    level,
    advance,
    draw,
    facts,
    context,
    menu,
    handle,
    canDrift,
    comb,
    install,
    haul,
    watch,
    castOff,
    hasGauge,
    forecast,
    nextLow,
    shoal,
    useRig,
    hooked,
    escape,
    landed,
    fishingInfo,
    itemInfo,
  };
})();

// A coastline and the district's rebuild are shared. Hand the host only the
// requested action and its identifiers, including the stage seen on screen.
const CrewCoast = {
  send(command, back) {
    const panel = ui.firstElementChild;
    if (!panel || panel.getAttribute('aria-busy') === 'true') return true;
    panel.setAttribute('aria-busy', 'true');
    Coop.send(command, (ok) => {
      panel.removeAttribute('aria-busy');
      if (ok && panel === ui.firstElementChild && Coop.active) back();
    });
    return true;
  },
  handle(k, v, u) {
    const command = { op: 'coast', task: k, n: Number(v || 0), item: u };
    if (k.startsWith('coast')) return CoastLife.handle(k, v, u, command);
    if (['protect', 'writeOn'].includes(k)) return false;
    return HistoryBook.handle(k, v, u, command);
  },
};
