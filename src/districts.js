// Buildings share an economy with their neighbours. Keep this survey separate
// from the original coast generators so a saved tile never changes its use.
const Districts = (() => {
  const { W, H, N, id, x, y, hash, range } = Coast;
  const outposts = [
    'works works shed house clinic shed boat store shed house boat shed',
    'works shed lab house house lab store boat works boat boat lab',
    'works shed lab inn clinic house shed boat store boat shed boat',
    'lab shed works inn store house house boat shed boat boat shed',
    'works shed works store house inn works boat boat boat shed boat',
    'lab works shed house clinic house shed house store boat lab boat',
    'lab lab shed house house works boat lab inn boat boat lab',
  ]
    .join(' ')
    .split(' ');
  const trade = [
    ['Clay mill', 'Kiln house', 'Glaze store', 'Kiln switch room'],
    ['Bottle furnace', 'Mould shop', 'Packing shed', 'Furnace controls'],
    ['Winding shed', 'Rail workshop', 'Lamp room', 'Winding controls'],
    ['Pump house', 'Valve workshop', 'Drainage stores', 'Sluice controls'],
    ['Chain forge', 'Riveting shop', 'Pattern store', 'Crane switch room'],
    ['Bleach plant', 'Mixing house', 'Salt warehouse', 'Ventilation controls'],
    ['Aerial workshop', 'Mast workshop', 'Cable store', 'Transmitter hall'],
  ];
  const role = {
    works: ['Repair yard', 'Machine shop', 'Tool shop'],
    lab: ['Relay station', 'Switch house', 'Control room'],
    shed: ['Freight shed', 'Storehouse', 'Supply depot'],
    clinic: ['Surgery', 'Dispensary', 'District clinic'],
    inn: ['Public house', 'Boarding house', 'Taproom'],
    boat: ['Net loft', 'Sail loft', 'Boat shed'],
    house: ['Cottage', 'Terrace house', 'Lodgings'],
    store: ['Grocer', 'Provision shop', 'Co-op'],
  };
  const stock = {
    works: ['works', 'ingot bearings spring'],
    house: ['house', 'fabric wool seeds'],
    lab: ['lab', 'radio cell wire'],
    boat: ['boat', 'rod lure hook'],
    shed: ['timber', 'plank oil belt'],
    clinic: ['clinic', 'pills tonic glass'],
    store: ['food', 'seeds seeds apple'],
    inn: ['food', 'manual honey glass'],
  };
  // Keep high-end finds tied to the premises. A sheltered exchange box
  // never rolls workshop parts, even if the high ground around it is dangerous.
  const reserve = {
    works: 'ingot bearings toolkit spanner',
    lab: 'circuit cable laptop coil',
    clinic: 'firstaid filter tonic mask',
    house: 'wool fabric manual watch',
    store: 'honey ration tea seeds',
    inn: 'manual honey ration phone',
    boat: 'drybag rope lure rod',
    shed: 'belt saw bearings pick',
  };
  function windfall(kind, rng) {
    const options = reserve[kind].split(' ');
    return options[Math.floor(rng() * options.length)];
  }

  // Measure the climb from a continuous line through the working quays.
  // A northern journey in Lampwick can be as dangerous as one at Last Light.
  function profile(home) {
    const coast = new Float32Array(W);
    for (let i = 0, z = 0; i < W; i++) {
      while (z < 6 && i > x(home[z * 4 + 6])) z++;
      const a = home[z * 4 + 2],
        b = home[Math.min(6, z + 1) * 4 + 2];
      const t = a === b ? 0 : Math.max(0, (i - x(a)) / (x(b) - x(a)));
      coast[i] = y(a) + (y(b) - y(a)) * t;
    }
    return coast;
  }
  function danger(world, p) {
    const i = x(p),
      port = world.coastline[i];
    if (world.belts) {
      const inland = Math.max(0, port - y(p));
      // The eastern shore is exposed but still offers a way into the world.
      // The severe band is reached from every approach to the high moor.
      const belt = world.belts[p];
      return Math.min(6, Math.max(belt, Math.floor(inland / 61 + (i / W) * 1.65), belt === 5 ? 6 : 0));
    }
    const rise = Math.max(0, (port - y(p)) / Math.max(1, port - 22));
    const east = Math.max(0, (i - 85) / (W - 85));
    return Math.min(6, Math.floor(rise * 6 + east * 2.8));
  }
  function risk(world, p) {
    return ['Low', 'Low', 'Moderate', 'Moderate', 'High', 'High', 'Severe'][danger(world, p)];
  }
  const industries = [
    'Clay and brick',
    'Bottle making',
    'Coal mining',
    'Drainage and pumping',
    'Ironworking',
    'Bleaching and salt',
    'Wireless and signals',
  ];
  const districtTypes = ['Industrial', 'Residential', 'Quayside', 'Salt marsh'];
  function district(world, p) {
    if (world.landmarks) {
      if (North.place(world, p)) return 'Built-up area';
    }
    const site = world.site(p);
    if (world.landUse?.[p]) return districtTypes[world.landUse[p] - 1];
    if (world.ground[p] === 'a') return 'Scrub';
    if ('swmu'.includes(world.ground[p])) return site % 4 < 2 ? 'Riverbank' : 'Foreshore';
    if (world.ground[p] === 'r' || world.ground[p] === 'b') return 'Trade route';
    return 'Open country';
  }
  // Dry foundations fade into fields, scrub and breaks of pine. Preserve
  // the sea-facing edge of each harbour and a channel around island sites.
  function survey(seed, plan) {
    const H = plan.height,
      N = W * H;
    const grade = new Uint8Array(N),
      landUse = new Uint8Array(N);
    function raise(c, w, h, kind) {
      for (let j = Math.max(2, y(c) - h - 9); j <= Math.min(H - 3, y(c) + h + 9); j++)
        for (let i = Math.max(2, x(c) - w - 9); i <= Math.min(W - 3, x(c) + w + 9); i++) {
          const p = id(i, j);
          const edge = Math.max(0, Math.abs(i - x(c)) - w, Math.abs(j - y(c)) - h);
          const fade = Math.max(0, 10 - edge);
          if (fade <= grade[p]) continue;
          grade[p] = fade;
          if (fade >= 6) landUse[p] = kind + 1;
        }
    }
    // Preserve the creek behind each working waterfront. Industrial sites
    // and housing can reclaim flat land, but slips must lead back to water.
    const creek = new Float32Array(N);
    function inlet(c, side) {
      const distance = side ? 12 : 22;
      const sign = hash(c + seed) % 2 ? 1 : -1;
      for (let j = 0; j < distance; j++) {
        const width = side ? 2 + Math.floor(j / 4) : 3 + Math.floor(j / 3);
        const bend = Math.round(Math.sin(j / 4) * 2);
        for (let i = -width - 1; i <= width + 1; i++) {
          const u = x(c) + (side ? sign * (j + 10) : bend + i);
          const v = y(c) + (side ? bend + i : j + 4);
          if (u < 2 || u >= W - 2 || v < 2 || v >= H - 2) continue;
          const q = id(u, v);
          if (side && grade[q] === 10 && j > 2) continue;
          creek[q] = Math.max(creek[q], 0.29 + 0.07 * Math.min(0, width - 2 - Math.abs(i)));
        }
      }
    }
    plan.towns.forEach((c, s) => raise(c, 19, 17, s % 4));
    plan.camps.forEach((c, n) => {
      const k = outposts[n];
      const type = k === 'boat' ? 3 : ['lab', 'works', 'shed'].includes(k) ? 0 : 1;
      if (n % 12 !== 11) raise(c, 11, 8, type);
    });
    plan.towns.forEach((c, s) => {
      if (s % 4 >= 2) inlet(c, false);
    });
    plan.camps.forEach((c, n) => {
      if (outposts[n] === 'boat' && n % 12 !== 11) inlet(c, true);
    });
    function surface(p, sea, u, f, n) {
      const built = grade[p] / 10;
      if (built > 0) sea -= built * Math.max(0, sea + 0.082);
      if (creek[p]) sea = Math.max(sea, creek[p]);
      // Upland heaths form broad bands. The little patches inside them
      // follow drainage, instead of placing a single random tree per tile.
      const heath = 0.62 * u + 0.27 * n + 0.11 * f;
      const scrub = heath < 0.405 && built < 0.65;
      const grove = heath > 0.56;
      const vegetation = (1 - built) * (scrub ? 0.15 : grove ? 0.24 : 0.047);
      const k =
        sea > 0.245
          ? 'w'
          : sea > 0.17
            ? 'm'
            : sea > 0.104
              ? 'u'
              : sea > 0.06
                ? 's'
                : scrub
                  ? 'a'
                  : f < 0.17 && built < 0.5
                    ? 'd'
                    : 'g';
      return { k, vegetation, grove };
    }
    return { surface, landUse };
  }

  const colour = { works: 3, lab: 1, house: 0, inn: 2, store: 2, shed: 3, clinic: 1, boat: 1 };
  function town(s, c, seed) {
    const z = s >> 2,
      row = s % 4;
    const random = Coast.rand(hash(seed ^ ((s + 1) * 9743)));
    const int = (n) => Math.floor(random() * n);
    const tenant = row === 2 ? (z === 0 ? 2 : hash(seed + 41 * z) % 4) : -1;
    const kinds = [
      ['works', 'works', 'shed', 'lab'],
      ['house', 'house', 'clinic', int(2) ? 'inn' : 'store'],
      ['boat', 'house', int(2) ? 'store' : 'inn', 'shed'],
      ['boat', 'shed', 'boat', int(2) ? 'house' : 'shed'],
    ][row];
    if (s === 2) kinds[2] = 'inn';
    else if (row === 2) [kinds[tenant], kinds[2]] = [kinds[2], kinds[tenant]];
    else if (row === 0 || row === 3) {
      for (let a = 3; a > 0; a--) {
        const b = int(a + 1);
        [kinds[a], kinds[b]] = [kinds[b], kinds[a]];
      }
      if (s === 24) {
        const b = kinds.indexOf('lab');
        [kinds[0], kinds[b]] = [kinds[b], kinds[0]];
      }
    }
    const notebook =
      row === 2 ? -1 : row === 0 ? kinds.indexOf(z === 6 ? 'lab' : 'works') : row === 1 ? 2 : int(4);
    const shelter = row === 2 ? -1 : int(4);
    const frontage = 3 + int(3),
      depth = 3 + int(3);
    const street = row === 1 ? (z + hash(seed)) % 3 : 0;
    let mill = 0;
    return kinds.map((kind, b) => {
      const phase = b === tenant ? 'working' : b === shelter || (s === 2 && b === 0) ? 'refuge' : 'abandoned';
      // Close terraces share a building line. The mills face a wide loading
      // yard, while fishermen leave gaps for slipways between sheds.
      const w = row === 0 ? 10 + int(2) : row === 1 ? 8 + int(2) : 7 + int(4);
      const h = row === 0 ? 8 + int(3) : row === 1 ? 7 + int(2) : 6 + int(4);
      const a = row === 1 ? frontage : row === 0 ? 6 + int(3) : 4 + int(6);
      const d = row === 1 ? depth : row === 0 ? 4 + int(4) : 4 + int(6);
      const label =
        row === 0
          ? trade[z][kind === 'works' ? mill++ : kind === 'shed' ? 2 : 3]
          : s === 2
            ? ['Net loft', 'Cottage', 'Public house', 'Stores'][b]
            : row === 1 && b < 2
              ? 4 + z * 4 + b * 2 + ' ' + Tales.sites[s][0]
              : role[kind][int(3)];
      const lot = {
        X: x(c) + (b % 2 ? a : 1 - a - w),
        Y: y(c) + (b > 1 ? d : 1 - d - h),
        width: w,
        height: h,
        kind,
        label,
        colour: colour[kind],
        phase,
        notebook: b === notebook ? s : null,
      };
      // Some streets follow a single continuous high street, others
      // run down the hill, leaving the far side open for allotments.
      if (street === 1) {
        lot.width = 8;
        lot.X = x(c) + [-20, -11, 3, 12][b];
        lot.Y = y(c) - depth - h + 1;
      } else if (street === 2) {
        lot.height = 7;
        lot.X = x(c) + (z % 2 ? frontage : 1 - frontage - w);
        lot.Y = y(c) + [-18, -10, 4, 12][b];
      }
      if (s === 2) {
        const [i, j, width, height] = [
          [-11, -9, 9, 7],
          [4, -10, 9, 8],
          [-13, 9, 10, 8],
          [5, 9, 9, 7],
        ][b];
        Object.assign(lot, { X: x(c) + i, Y: y(c) + j, width, height });
      }
      return lot;
    });
  }

  function outpost(n) {
    const code = outposts[n],
      [pool, specialty] = stock[code];
    return { code, pool, specialty };
  }
  // Leave an actual landing on the south bank. Keeps the boat sheds near
  // water even where the original terrain rolled a grass bank or a sand bar.
  function landing(c, ground, objects, roofs, trim, pave) {
    for (let j = 3; j <= 6; j++)
      for (let i = -12; i <= 12; i++) {
        const p = c + i + j * W;
        if (roofs[p] != null || (objects[p] && !['tree', 'rock', 'bush'].includes(objects[p].k))) continue;
        if (Math.abs(i) < 2) pave(p, 'b');
        else if (Math.abs(i) > 3) {
          pave(p, j === 3 ? 'u' : j === 4 ? 'm' : 'w');
          if (j === 4 && Math.abs(i) % 4 === 0) trim[p] = 'post';
        }
      }
  }
  const yards = {
    works: ['machinery:works', 'tank', 'pipe', 'pipe', 'drum:works', 'tyre', 'car:car'],
    lab: ['tank', 'pipe', 'drum:works', 'pipe', 'crates:lab', 'barrel'],
    boat: ['net:boat', 'wheel', 'anchor', 'barrel', 'crates:boat', 'bollard'],
    house: ['bush', 'tree', 'fence', 'bush', 'bin:house', 'fence'],
    inn: ['barrel', 'barrel', 'crates:food', 'chair', 'table'],
    store: ['pallet', 'crates:food', 'pallet', 'car:car', 'bin:dump'],
    clinic: ['bin:dump', 'car:car', 'lamp', 'bush', 'tree'],
    shed: ['crates:timber', 'pallet', 'tyre', 'bin:dump', 'pallet'],
  };
  // Grow one yard on the service side, opposite the street entrance.
  // Keep it clear of the public right of way and the one-tile path around a lot.
  function frontage(w, lot, key, put) {
    const { X, Y, width, height, kind } = lot;
    const seq = yards[kind],
      remote = key >= 200;
    const left = remote ? key % 2 === 1 : X < x(w.home[Math.floor(key / 4)]);
    const edge = left ? X - 2 : X + width + 1;
    const dir = left ? -1 : 1;
    const open = (q) => !w.objects[q] && !w.trim[q] && w.roofs[q] == null && 'ag'.includes(w.ground[q]);
    for (let i = 0; i < seq.length; i++) {
      const j = 1 + Math.floor((i * (height - 2)) / seq.length);
      const p = id(edge, j + Y);
      if (!open(p) || !open(p + dir) || (key < 112 && range(w.start, p) < 12)) continue;
      if (Coast.neighbours(p).some((q) => w.roofs[q] != null)) continue;
      const [k, pool] = seq[i].split(':');
      if (pool) put(p, k, { pool, renew: true });
      else if (['tree', 'bush'].includes(k)) put(p, k);
      else put(p, k, { decor: true });
      if (kind === 'works' || kind === 'lab') w.ground[p] = 'c';
      if (kind === 'house' && i % 2 === 0) {
        // Old fruit rows continue past the back fence.
        const q = p + dir * 3;
        if (range(p, q) === 3 && open(q)) put(q, 'bush');
      }
    }
  }
  // A spill spreads out from an actual tank or loading bay. Keep departures,
  // marked through routes and the central aisle safe.
  function spill(w, key, lot, tier, seed) {
    if (tier < 2 || !['works', 'lab', 'shed'].includes(lot.kind) || lot.phase === 'working') return;
    const { X, Y, width, height } = lot;
    const corner = hash(seed + key * 1877);
    let leak;
    for (let j = 1; j < height - 1 && leak == null; j++)
      for (let i = 1; i < width - 1; i++) {
        const q = id(X + i, Y + j);
        if (['tank', 'machinery', 'pipe', 'crates'].includes(w.objects[q]?.k)) {
          leak = q;
          break;
        }
      }
    if (leak == null) return;
    const dx = x(leak) < X + width / 2 ? 1 : -1,
      dy = y(leak) < Y + height / 2 ? 1 : -1;
    const p = id(X + (dx > 0 ? 1 : width - 2), Y + (dy > 0 ? 1 : height - 2));
    const stain = lot.kind === 'lab' || (lot.kind === 'works' && tier > 3 && !(corner % 3)) ? 't' : 'j';
    const open = (q) => !w.objects[q] && !w.trim[q] && !w.roadLines[q];
    for (let i = 0; i < Math.floor(width / 2) - 1; i++)
      for (let j = 0; j < Math.floor(height / 2) - 1; j++) {
        const q = p + i * dx + j * dy * W;
        if (
          Coast.dist(q, leak) > 1 + Math.floor(tier / 2) ||
          !open(q) ||
          x(q) === X + Math.floor(width / 2) ||
          y(q) === Y + Math.floor(height / 2)
        )
          continue;
        if ((i === 1 && j === 1) || hash(q ^ seed) % 7 < tier) w.ground[q] = stain;
      }
    const source = id(X + (dx > 0 ? -2 : width + 1), y(leak));
    for (let i = -2; i <= 2; i++)
      for (let j = -3; j <= 3; j++) {
        const q = source + i + j * W;
        if (
          range(source, q) <= 3 &&
          w.roofs[q] == null &&
          open(q) &&
          'ag'.includes(w.ground[q]) &&
          i * i + j * j < tier + (hash(q ^ seed) % 4)
        )
          w.ground[q] = stain;
      }
  }
  function settle(w, seed, put) {
    const H = w.height;
    for (const [id, lot] of Object.entries(w.lots)) {
      // Authored campuses already have their own service roads and yards.
      if (lot.landmark != null) continue;
      const key = +id;
      const district = key < 112 ? key >> 2 : Math.floor((key - 200) / 3);
      const centre = Coast.id(lot.X + Math.floor(lot.width / 2), lot.Y + Math.floor(lot.height / 2));
      const tier = danger(w, centre);
      if (key >= 200 && w.remote[key - 200].island) {
        for (let j = 0; j < lot.height; j++)
          w.landUse.fill(4, Coast.id(lot.X, lot.Y + j), Coast.id(lot.X + lot.width, lot.Y + j));
      }
      if (district !== 2 || key >= 200) frontage(w, lot, key, put);
      spill(w, key, lot, tier, seed);
    }
    // Populate only after roads, landing stages and buildings have settled.
    // Choose open ground near dens, not the centre of someone’s sitting room.
    const occupied = new Set();
    function pack(c, count, radius, offshore = false) {
      const rng = Coast.rand(hash(c ^ seed ^ 0xaa21f34));
      for (let i = 0; i < count; i++)
        for (let t = 0; t < 80; t++) {
          const offset = () => Math.floor(rng() * (2 * radius + 1)) - radius;
          const u = x(c) + offset(),
            v = y(c) + offset();
          if (u < 2 || u >= W - 2 || v < 2 || v >= H - 2) continue;
          const p = id(u, v),
            r = range(c, p);
          if (
            occupied.has(p) ||
            w.objects[p] ||
            r < (offshore ? 3 : radius > 18 ? 12 : 6) ||
            range(p, w.start) < 14
          )
            continue;
          if (!offshore && (w.roofs[p] != null || !'gadrs'.includes(w.ground[p]))) continue;
          if (offshore && !'cafds'.includes(w.ground[p])) continue;
          if (!Coast.neighbours(p).some((q) => !w.objects[q] && 'gadrfcbs'.includes(w.ground[q]))) continue;
          const tier = danger(w, p);
          const wild = w.ground[p] === 'a' || !w.landUse[p];
          const type =
            rng() < 0.45 - 0.055 * tier
              ? 'hare'
              : rng() < (wild ? 0.32 : 0.12) + 0.07 * tier
                ? 'boar'
                : 'dog';
          const hp = type === 'hare' ? 9 : (type === 'dog' ? 23 : 38) + tier * 3;
          w.beasts.push({ p, type, hp, max: hp, home: p, anger: 0, scared: 0 });
          occupied.add(p);
          break;
        }
    }
    for (const a of w.landmarks || []) pack(a.p, a.n < 7 ? 4 : 5, 29);
    w.home.forEach((p, s) => pack(p, s === 2 ? 2 : 3 + danger(w, p), 23));
    for (const a of w.remote)
      pack(a.p, a.island ? 2 : 1 + Math.floor(danger(w, a.p) / 2), a.island ? 5 : 15, a.island);
  }
  return { profile, danger, risk, district, industries, survey, town, outpost, landing, settle, windfall };
})();
