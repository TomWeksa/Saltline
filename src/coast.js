// A single, seamless map. Rebuild immutable terrain from its seed on load.
// Only changes to sites, built objects and explored ground go in the save.
const Coast = (() => {
  const SX = 104,
    SY = 92,
    W = SX * 7,
    generator = 5,
    heightFor = (version) => SY * 4 + (version >= 4 ? 216 : 0),
    H = heightFor(generator),
    N = W * H;
  const id = (x, y) => y * W + x,
    x = (p) => p % W,
    y = (p) => Math.floor(p / W);
  const site = (p) => 4 * Math.floor(x(p) / SX) + Math.floor(y(p) / SY);
  const mid = (s) => id(Math.floor(s / 4) * SX + 26, (s % 4) * SY + 23);
  const start = mid(2);
  const directions = [-W, 1, W, -1];
  const neighbours = (p) =>
    directions.map((d) => p + d).filter((q) => q >= 0 && q < N && Math.abs(x(p) - x(q)) <= 1);
  const dist = (p, q) => Math.abs(x(p) - x(q)) + Math.abs(y(p) - y(q));
  const range = (p, q) => Math.max(Math.abs(x(p) - x(q)), Math.abs(y(p) - y(q)));
  function rand(a) {
    return () => {
      a = (Math.imul(1664525, a) + 1013904223) >>> 0;
      return a / 4294967296;
    };
  }
  function hash(n) {
    n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
    n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
    return (n ^ (n >>> 16)) >>> 0;
  }
  function noise(x, y, size, seed) {
    const a = Math.floor(x / size),
      b = Math.floor(y / size),
      u = x / size - a,
      v = y / size - b;
    const n = (i, j) => hash(i + j * 893 + seed) / 4294967296;
    return (
      (n(a, b) * (1 - u) + n(a + 1, b) * u) * (1 - v) + (n(a, b + 1) * (1 - u) + n(a + 1, b + 1) * u) * v
    );
  }
  const pools = {
    house:
      'cloth cloth tins biscuit water tape pills cord bandage apple bread glass tea jumper leather knife oil wool seeds linen pan bat shard foam',
    clinic:
      'pills water bandage salve bandage cloth tonic glass tape filter mask water spirit linen firstaid',
    boat: 'rubber hook rope wire bait oil cloth cord leather fish wood water tape resin rod tins sheet drybag kelp kelp',
    works:
      'scrap wire nails wood parts cell spring rubber glass tape wire scrap parts oil fuse pipe chain file handle spanner',
    lab: 'wire circuit cell wire glass spring coil circuit fuse pills lamp filter cable radio manual bearings laptop',
    food: 'biscuit tins water water apple bread meat herb tea tins berries mushroom seeds potato oats milk beans tinlid',
    nature: 'herb berries mushroom apple herb berries resin wood',
    car: 'rubber tape cell scrap biscuit wire oil leather parts glass nails phone foam spanner sheet',
    rich: 'toolkit knife tonic mask cell parts circuit rope lamp pick flare pills compass axe leather key spring saw boots coat radio manual belt bearings phone laptop',
    timber: 'wood wood nails wood scrap cord cloth resin',
    dump: 'cloth scrap wire wood glass cord rubber leather tape brick nails brine bone chain shard sheet tinlid pipe',
  };
  for (const k in pools) pools[k] = pools[k].split(' ');
  const themes = {
    house: ['Cottage', 'cupboard:house fridge:food suitcase:house', 'chair sofa table rug'],
    clinic: ['Surgery', 'medkit:clinic locker:clinic desk:lab', 'bed chair table'],
    inn: ['Public house', 'fridge:food cupboard:house crates:food', 'table chair sofa barrel'],
    works: ['Machine shop', 'toolbox:works machinery:works locker:rich', 'tyre barrel pallet tank'],
    lab: ['Substation', 'machinery:lab locker:works desk:lab', 'pipe tank chair'],
    boat: ['Net loft', 'net:boat dinghy:boat crates:timber', 'anchor barrel pallet'],
    shed: ['Stores', 'crates:timber shelf:works bin:dump', 'pallet tyre chair'],
    store: ['Grocer', 'shelf:food fridge:food bin:house', 'table pallet barrel'],
  };
  const priority = [
    'cloth cord wood',
    'wire rubber tape',
    'glass wire cell',
    'wire tape rubber',
    'scrap oil parts',
    'glass wire circuit',
    'glass glass resin',
  ];
  const hazards = [
    'quiet',
    'broken glass',
    'coal dust',
    'marsh fever',
    'sharp metal',
    'chemical mist',
    'cold spray',
  ];
  const names = {
    chest: 'Wooden chest',
    locker: 'Locker',
    cupboard: 'Cupboard',
    clothesRack: 'Clothes rack',
    fridge: 'Icebox',
    shelf: 'Shelves',
    crates: 'Freight crates',
    bin: 'Skip',
    medkit: 'Medical case',
    toolbox: 'Toolbox',
    drum: 'Oil drum',
    car: 'Wrecked car',
    dinghy: 'Old dinghy',
    net: 'Fish traps',
    rubble: 'Rubble',
    desk: 'Writing desk',
    suitcase: 'Luggage',
    machinery: 'Generator',
    bench: 'Work bench',
    stove: 'Iron stove',
    bed: 'Bunk',
    pump: 'Rain barrel',
    trader: 'Trade stall',
    marketOffice: 'Market office',
    marketBerth: 'Sleeping quarters',
    marketDoor: 'Private entrance',
    service: 'Service counter',
    terminal: 'Computer desk',
    logs: 'Stacked logs',
    relay: 'Mesh repeater',
    fire: 'Fire pit',
    buoy: 'Mooring',
    tree: 'Maritime pine',
    tent: 'Trail tent',
    bush: 'Bramble',
    garden: 'Kitchen plot',
    cache: 'Supply chest',
    pile: 'Loose items',
    bag: 'Lost pack',
    rock: 'Limestone',
    corpse: 'Carcass',
    fence: 'Barricade',
  };
  const labels = {
    g: 'Grass',
    d: 'Path',
    s: 'Sand',
    u: 'Tidal flat',
    b: 'Bridge',
    w: 'Deep water',
    m: 'Shallows',
    r: 'Road',
    f: 'Floor',
    c: 'Concrete',
    h: 'Wall',
    a: 'Scrub',
    t: 'Poison mist',
    j: 'Broken scrap',
  };
  // Districts follow the shore from west to east, preserving the history and
  // trade of each place. Their boundaries meander with the landscape. Industrial
  // yards and residential centres can trade places on the inland side of port.
  function survey(seed, modern, H) {
    const offset = H - heightFor(3);
    const rnd = rand(hash(seed ^ 0x46cf252d));
    const between = (a, b) => a + Math.floor(rnd() * (b - a + 1));
    const borders = Array.from({ length: 6 }, (_, z) => {
      const centre = SX * (z + 1) + between(-9, 9);
      return Int16Array.from({ length: H }, (_, j) =>
        Math.round(centre + 20 * noise(j, 0, 108, seed + z * 71) - 10)
      );
    });
    const span = (z, j) => [z ? borders[z - 1][j] : 0, z < 6 ? borders[z][j] : W];
    const point = (z, j, margin) => {
      const [a, b] = span(z, j);
      return id(between(a + margin, b - margin - 1), j);
    };
    const towns = [],
      camps = [];
    for (let z = 0; z < 7; z++) {
      const port = between(161, 230);
      const high = between(25, Math.min(79, port - 98));
      const low = between(high + 48, port - 48);
      const flats = between(port + 48, Math.min(port + 98, 286));
      // Keep the quay RNG stream independent of the new industrial siting.
      const inland = rnd() < 0.4 && !modern ? [low, high] : [high, low];
      for (const j of [...inland, port, flats]) towns.push(point(z, j + offset, 27));
      camps[z * 12 + 11] = point(z, between(Math.max(316, flats + 37) + offset, H - 15), 17);
    }
    // Fit an irregular scattering of smaller settlements into the spaces
    // between the towns. Reserve enough room for walls, streets and dunes.
    const space = (p, q, w, h) => Math.abs(x(p) - x(q)) > w || Math.abs(y(p) - y(q)) > h;
    for (let z = 0; z < 7; z++) {
      const candidates = [];
      for (let j = 12 + offset; j <= 310 + offset; j += 4) {
        const [a, b] = span(z, j);
        for (let i = a + 13; i < b - 16; i += 4) {
          const p = id(i + between(0, 3), j + between(0, 3));
          if (towns.every((q) => space(p, q, 34, 29)) && camps.every((q) => space(p, q, 26, 21))) {
            candidates.push({ p, jitter: between(0, 35) });
          }
        }
      }
      for (let k = 0; k < 11; k++) {
        const n = z * 12 + (k % 4) * 3 + Math.floor(k / 4),
          c = towns[Math.floor(n / 3)];
        let best = Infinity;
        for (const v of candidates) {
          const score = dist(v.p, c) + v.jitter;
          if (score < best) {
            camps[n] = v.p;
            best = score;
          }
        }
        // Rarely a narrow valley runs out of space. Resurvey before building any terrain.
        if (!camps[n]) return survey(seed + 1, modern, H);
        for (let i = candidates.length - 1; i >= 0; i--) {
          if (!space(candidates[i].p, camps[n], 22, 17)) {
            candidates[i] = candidates[candidates.length - 1];
            candidates.pop();
          }
        }
      }
      // An outlying farm should belong to a nearby town. Reassign pairs
      // while it shortens the longer journeys, keeping three sites per town.
      const travel = (n, q) => dist(towns[Math.floor(n / 3)], q) ** 2;
      let changed;
      do {
        changed = false;
        for (let n = z * 12; n < z * 12 + 11; n++)
          for (let m = n + 1; m < z * 12 + 11; m++) {
            const a = camps[n],
              b = camps[m];
            if (travel(n, a) + travel(m, b) > travel(n, b) + travel(m, a)) {
              camps[n] = b;
              camps[m] = a;
              changed = true;
            }
          }
      } while (changed);
    }
    // Ownership follows the nearest group of buildings in each district.
    function locate(p) {
      const i = x(p),
        j = y(p);
      let z = 0,
        owner,
        best = Infinity;
      while (z < 6 && i >= borders[z][j]) z++;
      for (let s = z * 4; s < z * 4 + 4; s++) {
        for (let n = -1; n < 3; n++) {
          const q = n < 0 ? towns[s] : camps[s * 3 + n];
          const dx = Math.max(0, Math.abs(i - x(q)) - (n < 0 ? 22 : 10));
          const dy = Math.max(0, Math.abs(j - y(q)) - (n < 0 ? 20 : 7));
          const score = dx * dx + dy * dy;
          if (score < best) {
            best = score;
            owner = s;
          }
        }
      }
      return owner;
    }
    return { towns, camps, borders, locate, height: H };
  }
  function relief(seed, towns, N) {
    const rnd = rand(hash(seed ^ 0x5af42dbb));
    // Sweep a rough shoreline through the fishing ports. Land around the
    // southern hamlets rises again as spits and bars in otherwise deep water.
    const ports = towns.filter((_, s) => s % 4 === 2);
    const shore = new Float32Array(W),
      bars = new Float32Array(N);
    for (let i = 0, z = 0; i < W; i++) {
      if (z < 6 && i > x(ports[z + 1])) z++;
      const a = ports[z],
        b = ports[Math.min(z + 1, 6)];
      const t = a === b ? 0 : Math.max(0, (i - x(a)) / (x(b) - x(a)));
      shore[i] = y(a) + (y(b) - y(a)) * t + 68 * (noise(i, 0, 42, seed + 87) - 0.5);
    }
    for (let s = 3; s < 28; s += 4) {
      const p = towns[s],
        width = 35 + 35 * rnd(),
        height = 24 + 24 * rnd();
      for (let j = y(p) - 48; j <= y(p) + 48; j++)
        for (let i = Math.max(0, x(p) - 70); i <= Math.min(W - 1, x(p) + 70); i++) {
          const radius = ((i - x(p)) / width) ** 2 + ((j - y(p)) / height) ** 2;
          const heightAboveWater = Math.max(0.37, 0.18 + (j - shore[i]) * 0.006);
          if (radius < 1) bars[id(i, j)] = Math.max(bars[id(i, j)], (1 - radius) * heightAboveWater);
        }
    }
    // Rivers run from the moors to the estuary. The wider streams sometimes
    // drain a tributary. Interpolate through bends to avoid broken channels.
    const channels = new Float32Array(N);
    function river(mouth, end, width, fork) {
      const spring = 8 + Math.floor(rnd() * Math.min(98, end - 24)),
        phase = rnd() * 90;
      let previous = mouth;
      for (let j = end; j >= spring; j--) {
        const flow = (j - spring) / (end - spring);
        const next = Math.round(
          mouth +
            (1 - flow) * (noise(j, 0, 37, seed + Math.floor(phase)) - 0.5) * 126 +
            5 * Math.sin(j * 0.13 + phase) +
            2 * Math.sin(j * 0.29 - phase)
        );
        const radius = width * (0.32 + 0.78 * flow);
        const left = Math.max(0, Math.floor(Math.min(previous, next) - radius - 2));
        const right = Math.min(W - 1, Math.ceil(Math.max(previous, next) + radius + 2));
        for (let i = left; i <= right; i++) {
          const offset = Math.max(0, Math.min(previous, next) - i, i - Math.max(previous, next));
          const q = id(i, j);
          channels[q] = Math.max(channels[q], 0.16 + (radius - offset) * 0.09);
        }
        if (fork && j === Math.floor((spring + end) / 2)) river(next, j, width * 0.62, false);
        previous = next;
      }
    }
    const count = 4 + Math.floor(rnd() * 6);
    for (let z = 0; z < count; z++) {
      const i = Math.floor(((z + 0.1 + 0.8 * rnd()) * W) / count);
      river(i, Math.floor(shore[i] + 40), 2 + 5 * rnd(), rnd() < 0.74);
    }
    return (p, n, f, u) => {
      const d = y(p) - shore[x(p)];
      const variation = (n - 0.5) * 0.32 + (u - 0.5) * 0.39 + (f - 0.5) * 0.11;
      const level = 0.11 + Math.max(-0.32, d * 0.006) + variation - bars[p];
      return Math.max(level, channels[p] || -0.5);
    };
  }
  // Build a spanning network of towns with a few alternative routes, then
  // attach each minor settlement to its nearest connected neighbour. Roads
  // can bridge open water at a cost. Reserve a channel around each island.
  const brush = 1,
    solid = 2,
    cover = 3;
  function buildRoads(seed, towns, remote, ground, mask, lines, lane, landmarks) {
    const N = ground.length,
      H = N / W;
    const rnd = rand(hash(seed ^ 0x55342c12));
    const cost = new Uint8Array(N),
      visited = new Uint16Array(N),
      closed = new Uint16Array(N);
    const score = new Int32Array(N),
      previous = new Int32Array(N);
    let stage = 0;
    for (let j = 2; j < H - 2; j++)
      for (let i = 2; i < W - 2; i++) {
        const p = id(i, j),
          f = mask[p],
          t = ground[p];
        if (t === 'h' || f === solid) continue;
        cost[p] =
          t === 'w'
            ? 12
            : t === 'm'
              ? 9
              : t === 'u'
                ? 7
                : f === cover
                  ? 10
                  : f
                    ? 8
                    : t === 'a'
                      ? 6
                      : t === 'd'
                        ? 4
                        : 5;
      }
    for (const a of remote)
      if (a.island) for (let j = -11; j <= 11; j++) cost.fill(0, a.p + j * W - 14, a.p + j * W + 15);

    // A* over individual tiles. Favour shared approaches and pay a little
    // extra per bend so that paths cut visibly through dense woodland.
    function join(from, to, main) {
      stage++;
      const queue = [[from]];
      let cursor = 0;
      visited[from] = stage;
      score[from] = 0;
      previous[from] = from;
      while (cursor < queue.length) {
        if (!queue[cursor]?.length) {
          cursor++;
          continue;
        }
        const p = queue[cursor].pop();
        if (p === to) break;
        if (closed[p] === stage) continue;
        closed[p] = stage;
        for (const d of directions) {
          const q = p + d;
          if (!cost[q] || closed[q] === stage) continue;
          const g = score[p] + cost[q] + (p - previous[p] === d ? 0 : 3);
          if (visited[q] === stage && g >= score[q]) continue;
          visited[q] = stage;
          score[q] = g;
          previous[q] = p;
          const priority = g + 5 * dist(q, to);
          (queue[priority] ||= []).push(q);
          if (priority < cursor) cursor = priority;
        }
      }
      if (visited[to] !== stage) throw new Error('Road to ' + to + ' is blocked');
      for (let p = to; p !== from; p = previous[p]) {
        const step = p - previous[p];
        for (const q of [p, ...directions.map((d) => p + d)]) {
          if (!cost[q] || mask[q] === cover || (!main && q !== p && q !== p + 1 && q !== p + W)) continue;
          lane(q, main ? 'r' : 'd');
          cost[q] = 3;
        }
        if (main) lines[p] |= Math.abs(step) === 1 ? 1 : 2;
      }
    }
    const links = [];
    for (let i = 0; i < towns.length; i++)
      for (let j = 0; j < i; j++) {
        const distance = dist(towns[i], towns[j]);
        links.push({ i, j, distance, cost: distance * (0.7 + rnd() * 0.7) });
      }
    links.sort((a, b) => a.cost - b.cost);
    let group = towns.map((_, i) => i);
    for (const { i, j, distance } of links) {
      const a = group[i],
        b = group[j];
      if (a === b && (distance > 156 || rnd() > 0.24)) continue;
      join(towns[i], towns[j], true);
      if (a !== b) group = group.map((g) => (g === a ? b : g));
    }
    // Keep a guaranteed route from every old works to the next three
    // districts. Cross-links follow the railway and the contour of the fells.
    if (landmarks) {
      for (const a of landmarks) {
        const south = a.n < 7 ? towns[a.column * 4] : landmarks[a.n - 7].p;
        join(south, a.p, a.n < 14);
        if (a.column && (a.n < 7 || a.crossLink)) join(landmarks[a.n - 1].p, a.p, a.n < 7);
      }
    }
    const linked = towns.slice();
    for (const { p, island } of remote) {
      if (island) continue;
      const nearest = linked.reduce((a, b) => (dist(p, a) < dist(p, b) ? a : b));
      join(p, nearest, false);
      linked.push(p);
    }
  }
  function make(seed, version = generator) {
    const H = heightFor(version),
      N = H * W;
    const modern = version >= 3;
    const plan = version === 1 ? null : survey(seed, modern, H);
    const region = modern ? Districts.survey(seed, plan) : null;
    const coastline = Districts.profile(plan ? plan.towns : Array.from({ length: 28 }, (_, s) => mid(s)));
    const north = version >= 4 ? North.survey(seed, plan, coastline, version) : null;
    const tierAt = (p) => Districts.danger({ coastline, belts: north?.belts }, p);
    const trim = {};
    const center = plan ? (s) => plan.towns[s] : mid;
    const spawn = center(2);
    const seaLevel = plan && relief(seed, plan.towns, N);
    const roadLines = plan && new Uint8Array(N);
    const rnd = rand(seed),
      int = (n) => Math.floor(rnd() * n),
      pick = (a) => a[int(a.length)];
    const ground = [],
      objects = {},
      home = [],
      marks = [],
      beasts = [],
      roofs = {},
      lots = {},
      style = [];
    // A dense index avoids probing the sparse object and roof dictionaries
    // for every square while laying roads and scattering shoreline details.
    const mask = new Uint8Array(N);
    function put(p, k, extra = {}) {
      objects[p] = { k, ...extra };
      mask[p] = k === 'tree' || k === 'bush' || k === 'rock' ? brush : solid;
    }
    // Keep the same clearances when rebuilding a seed. During generation
    // these small gaps divert roads, clutter and spills as before. Nothing
    // occupies them once the final terrain and buildings have settled.
    const gaps = [],
      clearance = {};
    function reserve(p) {
      mask[p] = solid;
      objects[p] = clearance;
      gaps.push(p);
    }
    function roof(p, key) {
      roofs[p] = key;
      mask[p] = cover;
    }
    function inside(p) {
      return x(p) > 1 && x(p) < W - 2 && y(p) > 1 && y(p) < H - 2;
    }
    const wet = (k) => 'wmu'.includes(k);
    for (let p = 0; p < N; p++) {
      const i = x(p),
        j = y(p),
        zone = Math.floor(i / SX),
        row = Math.floor(j / SY);
      const n = noise(i, j, 12, seed),
        f = noise(i, j, 6, seed + 31),
        u = noise(i, j, 24, seed - 42);
      let sea;
      if (plan) sea = seaLevel(p, n, f, u);
      else {
        // Original geometry is retained for saved expeditions.
        const channel = Math.abs((i % SX) - 4 - Math.sin(j * 0.17 + zone) * 2);
        sea = (j - 223) * 0.0037 + (n - 0.5) * 0.36 + (u - 0.5) * 0.5 + (f - 0.5) * 0.15;
        if (j < 152) sea = -0.23 + (n - 0.5) * 0.58 + (u - 0.5) * 0.25;
        if (channel < 3 && j > 32 + zone * 2) sea += 0.18 * (3 - channel);
      }
      if (j > H - 12) sea += (j - H + 12) * 0.13;
      if (!inside(p)) sea = 1;
      if (modern) {
        const surface = region.surface(p, sea, u, f, n);
        if (north) North.landscape(north, surface, p, i, j, f, u, trim);
        const { k, vegetation, grove } = surface;
        ground[p] = k;
        if (surface.rock) {
          if (rnd() < vegetation) put(p, 'rock');
        } else if (!wet(k) && rnd() < vegetation)
          put(
            p,
            k === 'a'
              ? pick(['bush', 'bush', 'rock', 'bush', 'tree'])
              : grove
                ? pick(['tree', 'tree', 'tree', 'bush', 'rock'])
                : pick(['bush', 'rock', 'tree'])
          );
        continue;
      }
      const k =
        sea > 0.245
          ? 'w'
          : sea > 0.17
            ? 'm'
            : sea > 0.104
              ? 'u'
              : sea > 0.06
                ? 's'
                : f < 0.35
                  ? 'd'
                  : n < 0.36
                    ? 'a'
                    : 'g';
      ground[p] = k;
      const density = plan
        ? (0.045 + 0.28 * u * u) * (j < 110 ? 1.28 : 0.78)
        : (row === 0 ? 0.25 : row === 1 ? 0.053 : 0.11) * (0.55 + u);
      if (!wet(k) && rnd() < density) {
        put(p, pick(['tree', 'tree', 'tree', 'bush', 'rock']));
      }
    }
    function pave(p, k) {
      if (north) delete trim[p];
      delete objects[p];
      mask[p] = 0;
      ground[p] = k;
    }
    function lane(p, k) {
      if (!inside(p)) return;
      const a = ground[p];
      if (a === 'h' || a === 'f' || a === 'c' || a === 'r' || a === 'b') return;
      pave(p, wet(a) ? 'b' : k);
    }
    // Preserve the rectilinear causeways on older maps.
    if (!plan)
      for (let p = 0; p < N; p++) {
        if (!inside(p)) continue;
        const dx = (x(p) % SX) - 26,
          dy = (y(p) % SY) - 23;
        if (Math.abs(dx) <= 1 || Math.abs(dy) <= 1)
          lane(p, Math.floor(y(p) / SY) === 1 || Math.abs(dx) <= 1 ? 'r' : 'd');
      }
    for (let s = 0; s < 28; s++) {
      const z = s >> 2,
        row = s % 4,
        c = center(s);
      const block = modern && Districts.town(s, c, seed);
      if (north) North.refit(block, s, c, seed);
      const preset = modern
        ? block.map((lot) => lot.kind)
        : [
            ['works', 'shed', 'lab', pick(['works', 'house', 'shed'])],
            ['house', 'clinic', pick(['house', 'store']), pick(['inn', 'house', 'lab'])],
            ['boat', 'house', pick(['inn', 'works', 'shed']), 'shed'],
            ['shed', 'boat', pick(['lab', 'house', 'boat']), pick(['works', 'clinic', 'house'])],
          ][row];
      if (!modern && plan && s !== 2) {
        // Machine yards, power stations and net lofts tend to cluster.
        if (row === 0) preset[1] = pick(['lab', 'works', 'works', 'shed', 'boat']);
        if (row === 1 && rnd() < 0.35) preset[3] = pick(['works', 'shed', 'store']);
        if (row === 3 && rnd() < 0.45) preset[2] = pick(['boat', 'lab', 'works']);
        for (let b = preset.length - 1; b > 0; b--) {
          const k = int(b + 1);
          [preset[b], preset[k]] = [preset[k], preset[b]];
        }
      }
      // Different sizes, doorways and footprints leave pockets of woodland and alleys.
      const openCorner = s % 4 === 2 ? -1 : int(4);
      for (let b = 0; b < 4; b++) {
        const dx = modern ? Math.sign(block[b].X - x(c)) : b % 2 ? 1 : -1,
          dy = modern ? Math.sign(block[b].Y - y(c)) : b > 1 ? 1 : -1;
        let width = 7 + int(5),
          height = 6 + int(4);
        let X = x(c) + dx * (8 + int(10)) - Math.floor(width / 2),
          Y = y(c) + dy * (7 + int(9)) - Math.floor(height / 2);
        if (plan && s === 2 && b > 1) Y = Math.max(Y, y(c) + 8);
        if (s === 2 && b === 0) {
          X = x(c) - 11;
          Y = y(c) - 9;
          width = 9;
          height = 7;
        }
        if (s === 2 && b === 1) {
          X = x(c) + 4;
          Y = y(c) - 10;
          width = 9;
          height = 8;
        }
        if (modern) ({ X, Y, width, height } = block[b]);
        const kind = preset[b],
          [label, furn, decor] = themes[kind];
        const ax = X + Math.floor(width / 2),
          ay = Y + Math.floor(height / 2);
        const entryY = dy < 0 ? Y + height - 1 : Y;
        const colour = modern ? block[b].colour : int(4),
          mat = ['works', 'lab', 'clinic', 'shed'].includes(kind) ? 'c' : 'f';
        const key = s * 4 + b;
        lots[key] = modern ? block[b] : { kind, label, X, Y, width, height, colour };
        for (let j = Y - 1; j <= Y + height; j++)
          for (let i = X - 1; i <= X + width; i++) {
            const p = id(i, j);
            if (j < Y || i < X || j >= Y + height || i >= X + width) {
              lane(p, 'd');
              continue;
            }
            const border = j === Y || i === X || j === Y + height - 1 || i === X + width - 1;
            const doorway = block?.[b]?.plan
              ? i === ax || j === ay
              : (i === ax && j === entryY) || (j === ay && i === (dx < 0 ? X + width - 1 : X));
            pave(p, border && !doorway ? 'h' : mat);
            style[p] = colour;
            roof(p, key);
          }
        for (let j = entryY; j !== y(c); j -= dy) lane(id(ax, j), 'd');
        for (let i = ax; i !== x(c); i -= dx) lane(id(i, ay), 'd');
        if (modern) {
          const lot = lots[key];
          if (lot.plan) {
            Blueprints.furnish({ lot, key, put, ground, trim, seed });
            continue;
          }
          Interiors.furnish({
            lot,
            key,
            put,
            ground,
            trim,
            seed,
            tier: tierAt(c),
            reserve,
            bonus: b === 0 ? priority[z] : '',
          });
          continue;
        }
        const positions = [
          id(X + 1, Y + 1),
          id(X + width - 2, Y + 1),
          id(X + 1, Y + height - 2),
          id(X + width - 2, Y + height - 2),
        ];
        let specs = furn.split(' ');
        for (let t = 0; t < 3; t++) {
          const [k, pool] = specs[t].split(':');
          let lock = t === 1 && rnd() < 0.18 + z * 0.057;
          let bonus = b === 0 && t === 0 ? priority[z] : '';
          // The first cottage and stores reward exploring beyond the starter chest.
          // These fixed contents leave the seeded terrain and item rolls untouched.
          if (s === 2 && kind === 'house' && t === 0) bonus = 'pan oats milk';
          if (s === 2 && kind === 'house' && t === 2) bonus = 'linen shard';
          if (s === 2 && b === 3 && t === 1) bonus = 'file handle';
          put(positions[t], k, { pool, lock, bonus });
        }
        if (openCorner === b) reserve(positions[3]);
        else if (b === 0 || b === 3)
          put(positions[3], b === 0 ? 'bed' : 'stove', { action: b === 0 ? 'bed' : 'fire' });
        else put(positions[3], pick(decor.split(' ')), { decor: true });
        put(id(X + 2, Y + 1), pick(decor.split(' ')), { decor: true });
        if (height > 6) put(id(X + width - 3, Y + height - 2), pick(decor.split(' ')), { decor: true });
      }
      if (plan) {
        for (let j = -21; j <= 21; j++)
          for (let i = -1; i <= 1; i++) {
            const surface = !modern ? 'd' : row === 0 ? 'r' : row === 1 && i === 0 ? 'r' : 'd';
            lane(c + i + j * W, surface);
            lane(c + j + i * W, surface);
          }
      }
      if (modern && row === 1) {
        // Leave a continuous pavement along each terrace. The two houses
        // either side of the turn share a side passage to the gardens.
        for (const l of block) {
          const front = l.Y < y(c) ? l.Y + l.height : l.Y - 1;
          const side = l.X < x(c) ? l.X + l.width : l.X - 1;
          for (let i = l.X - 1; i <= l.X + l.width; i++) lane(id(i, front), 'd');
          for (let i = l.Y - 1; i <= l.Y + l.height; i++) lane(id(side, i), 'd');
        }
      }
      if (modern && row >= 2 && s !== 2) Districts.landing(c, objects, roofs, trim, pave);
      // Market squares, trading posts and the player's first shelter.
      for (let j = -2; j <= 2; j++)
        for (let i = -2; i <= 2; i++) pave(c + i + j * W, row === 1 ? 'r' : row === 3 ? 'b' : 'd');
      put(c - 2 - 2 * W, 'lamp', { decor: true });
      put(c + 2 + 2 * W, 'pump', { action: 'pump' });
      if (row === 2) {
        marks[s] = c + 2 - 2 * W;
        put(marks[s], 'trader', { action: 'trade', s });
        put(c - 2 + 2 * W, 'bench', { action: 'bench' });
      } else {
        if (modern && row === 1) {
          put(c + 2 - 2 * W, 'chest', { pool: 'food', renew: true, relief: true });
          trim[c + 3 - 2 * W] = 'flag';
        } else put(c + 2 - 2 * W, row === 1 ? 'car' : 'crates', { pool: row === 1 ? 'car' : 'timber' });
        put(c - 2 + 2 * W, 'lamp', { decor: true });
      }
      if (s === 2) {
        pave(c - 1 - W, 'd');
        put(c - 1 - W, 'chest', {
          pool: 'timber',
          bonus: 'cloth cloth cord scrap wire leather wood nails seeds',
          first: true,
        });
        put(c + 1 - W, 'fire', { action: 'fire' });
        put(c - 2, 'bed', { action: 'bed' });
        put(c + 2, 'chest', { action: 'store' });
        for (let j = 3; j < 12; j++)
          for (let i = -10; i <= 11; i++) {
            const p = c + i + j * W;
            if (roofs[p] != null || objects[p] || Math.abs(i) <= 1 || j > 6) continue;
            ground[p] = j === 3 || j === 6 ? 'u' : j === 4 ? 'm' : 'w';
          }
        put(c + 3 + 3 * W, 'dinghy', { pool: 'boat', bonus: 'sheet kelp' });
      }
      if (north && (row === 0 || row === 2)) reserve(c + 1 + W);
      if (modern) {
        home.push(c);
        continue;
      }
      const vacant = (p) =>
        !objects[p] &&
        (!plan || (ground[p] !== 'd' && ground[p] !== 'r')) &&
        roofs[p] == null &&
        !wet(ground[p]) &&
        ground[p] !== 'b' &&
        inside(p) &&
        Math.abs(x(p) - x(c)) > 2 &&
        Math.abs(y(p) - y(c)) > 2;
      for (let j = 0; j < 180; j++) {
        const p = c + (int(45) - 22) + (int(41) - 20) * W;
        if (!vacant(p)) continue;
        if (j < 18) {
          const k = pick(['car', 'rubble', 'drum', 'crates', 'bin', 'suitcase', 'net']);
          put(p, k, {
            pool:
              k === 'car'
                ? 'car'
                : k === 'net'
                  ? 'boat'
                  : k === 'crates'
                    ? 'timber'
                    : k === 'drum'
                      ? 'works'
                      : 'dump',
            renew: true,
          });
        } else if (j < 46)
          put(
            p,
            pick([
              'post',
              'tyre',
              'barrel',
              'plank',
              'pallet',
              'bollard',
              'pipe',
              'post',
              'fence',
              'anchor',
              'wheel',
            ]),
            { decor: true }
          );
        else if (j < 68) put(p, rnd() < 0.4 ? 'bush' : 'tree');
        else if (z > 0 && j < 68 + z * 13 && dist(p, c) > 7) ground[p] = z === 1 || z === 4 ? 'j' : 't';
      }
      for (let a = 0; a < (s === 2 ? 2 : 4 + z); a++) {
        let p;
        for (let t = 0; t < 160; t++) {
          p = c + (int(46) - 23) + (int(42) - 21) * W;
          if (vacant(p) && range(p, c) > 10 && !beasts.some((e) => e.p === p)) break;
          p = null;
        }
        if (!p) continue;
        const type = pick(
          z === 0 ? ['dog', 'dog', 'hare', 'hare', 'hare'] : ['dog', 'dog', 'boar', 'hare', 'hare', 'boar']
        );
        const hp = (type === 'hare' ? 9 : type === 'dog' ? 23 : 38) + z * 3;
        beasts.push({ p, type, hp, max: hp, home: p, anger: 0, scared: 0 });
      }
      home.push(c);
    }
    // Each main town has three smaller sites in the surrounding hinterland.
    // Some sandbanks can only be reached by crossing open water.
    const remote = [];
    for (let n = 0; n < 84; n++) {
      const s = Math.floor(n / 3),
        sub = n % 3,
        row = s % 4,
        district = s >> 2;
      const b = center(s),
        p = plan
          ? plan.camps[n]
          : b + (sub === 1 ? 0 : 52) + (sub === 0 ? 0 : 46 * W) + int(13) - 6 + (int(11) - 5) * W;
      const island = row === 3 && sub === 2;
      const ty = plan ? int(8) : (n * 5 + district + Math.floor(seed / 11)) % 8;
      const post = modern && Districts.outpost(n);
      const code = modern
        ? post.code
        : ['works', 'house', 'lab', 'boat', 'shed', 'clinic', 'store', 'inn'][ty];
      const pool = modern
        ? post.pool
        : ['works', 'house', 'lab', 'boat', 'timber', 'clinic', 'food', 'rich'][ty];
      const specialty = modern
        ? post.specialty
        : [
            'ingot bearings spring laptop',
            'fabric wool seeds',
            'radio cell wire',
            'rod cord hook',
            'plank oil belt',
            'pills tonic glass',
            'seeds seeds apple',
            'manual honey glass phone',
          ][ty];
      remote.push({ p, s, n, island, code, pool });
      const sx = x(p),
        sy = y(p);
      const w = 7 + int(4),
        h = 4 + int(4);
      const lot = {
        X: sx - w,
        Y: sy - h,
        width: w * 2 + 1,
        height: h * 2 + 1,
        kind: code,
        label: themes[code][0],
        colour: int(4),
      };
      lots[n + 200] = lot;
      if (modern) {
        lot.phase = !island && hash(seed ^ (n + 931)) % 5 === 0 ? 'refuge' : 'abandoned';
        lot.colour = ['lab', 'works', 'shed'].includes(code)
          ? 3
          : code === 'house'
            ? 0
            : code === 'boat'
              ? 1
              : 2;
      }
      if (north) North.refitOutpost(lot, n, north.shops);
      if (lot.service) remote[n].code = lot.kind;
      const kind = modern
        ? lot.phase === 'abandoned' && ['boat', 'works', 'shed'].includes(code) && hash(seed + n) % 4 === 1
        : ty === 3 || ty === 4 || ty === 0;
      for (let i = -w - 4; i <= w + 4; i++)
        for (let j = -h - 4; j <= h + 4; j++) {
          const q = p + i + j * W;
          if (!inside(q)) continue;
          if (Math.abs(i) > w || Math.abs(j) > h) {
            if (plan && (island || wet(ground[q]))) {
              const edge =
                Math.hypot(Math.max(0, Math.abs(i) - w + 3), Math.max(0, Math.abs(j) - h + 3)) +
                2 * (noise(x(q), y(q), 4, seed - 87) - 0.5);
              const rim = Math.abs(i) === w + 4 || Math.abs(j) === h + 4;
              if (!rim && edge < 6.3) pave(q, edge < 4.5 ? 's' : edge < 5.5 ? 'u' : 'm');
              else if (island) pave(q, 'w');
            } else if (island) pave(q, 'w');
            else if (lot.service && Math.abs(i) <= w + 1 && Math.abs(j) <= h + 1) {
              lane(q, 'd');
              // A continuous walk around each shop joins the road whichever
              // door it reaches. Paint only the short apron by the entrances.
              if (Math.abs(j) === h + 1 && Math.abs(i) <= 2 && ground[q] === 'd')
                trim[q] = { diner: 'bayline', net: 'crossing', mill: 'hazard' }[lot.service];
            } else if (Math.abs(i) <= w + 2 && Math.abs(j) <= h + 2) lane(q, row === 3 ? 's' : 'a');
            continue;
          }
          const side = Math.abs(i) === w || Math.abs(j) === h,
            opening = i === 0 || j === 0;
          const broken = kind && rnd() < 0.7;
          const terrain = modern
            ? ['works', 'lab', 'clinic', 'shed'].includes(remote[n].code)
              ? 'c'
              : 'f'
            : kind
              ? row === 3
                ? 'b'
                : 'd'
              : ty === 2 || ty === 5
                ? 'c'
                : 'f';
          pave(q, side && !broken && !opening ? 'h' : terrain);
          if (!kind || ground[q] === 'h') roof(q, 200 + n);
        }
      if (!island && !plan) {
        // Cut one rough track to a permanent north-south or west-east road.
        const east = sub === 0 || (sub === 2 && rnd() < 0.5),
          step = east ? -1 : -W;
        const length = east ? x(p) - x(b) : y(p) - y(b);
        for (let a = (east ? w : h) + 1; a <= length; a++) {
          const bend = Math.floor(Math.sin(a * 0.22) * 2) * (east ? W : 1);
          const q = p + a * step + bend;
          const cut = (p) => {
            if (!objects[p] || ['tree', 'bush', 'rock'].includes(objects[p].k)) lane(p, 'd');
          };
          cut(q);
          cut(q + (east ? W : 1));
          if (a % 9 === 0) cut(q - (east ? W : 1));
        }
      }
      if (modern) {
        const bonus =
          specialty +
          ' ' +
          (island ? 'panel accumulator dynamo' : pick(['wire', 'manual', 'glass', 'leather']));
        if (lot.plan) {
          let stocked;
          function fit(q, k, f) {
            put(q, k, f);
            if (f?.pool && Stock.cabinets.includes(k)) stocked ??= objects[q];
          }
          North.furnish(north, { lot, key: 200 + n, put: fit, ground, trim, seed }, p, district);
          // Keep existing fittings. In the smallest bays an original
          // strongbox position may already contain a machine or a pipe.
          const candidates = [1 - W, -1 - W, 1 + W, -1 + W, 2 - W, -2 - W, 2 + W, -2 + W];
          const shelf = candidates
            .map((d) => p + d)
            .find((q) => !objects[q] && !trim[q] && 'fc'.includes(ground[q]));
          if (shelf != null) put(shelf, 'locker', { pool, bonus, lock: n % 3 !== 0 });
          else if (stocked) stocked.bonus = [stocked.bonus, bonus].filter(Boolean).join(' ');
        } else
          Interiors.furnish({ lot, key: 200 + n, put, ground, trim, seed, tier: tierAt(p), bonus, island });
        continue;
      }
      put(p + 1 - W, 'locker', {
        pool: 'rich',
        bonus:
          specialty +
          ' ' +
          (island ? 'panel accumulator dynamo' : pick(['wire', 'manual', 'glass', 'leather'])),
        lock: n % 3 !== 0,
      });
      put(p - w + 1 + (-h + 1) * W, kind ? 'machinery' : 'desk', {
        pool,
        bonus: ty === 2 ? 'circuit cell' : ty === 1 ? 'wool' : ty === 6 ? 'seeds' : '',
        renew: kind,
      });
      put(p + w - 1 + (-h + 1) * W, kind ? 'car' : 'cupboard', { pool: 'house' });
      put(p + w - 1 + (h - 1) * W, 'crates', { pool: 'timber' });
      put(p - w + 1 + (h - 1) * W, n % 2 ? 'fire' : 'bed', { action: n % 2 ? 'fire' : 'bed' });
      for (let i = 0; i < 14; i++) {
        const a = int(w * 2 - 3) - w + 2,
          c = int(h * 2 - 3) - h + 2,
          q = p + a + c * W;
        if (a === 0 || c === 0 || objects[q] || dist(p, q) <= 3) continue;
        if (i < 3) put(q, kind ? 'rubble' : 'suitcase', { pool, renew: kind });
        else if (i < 9) put(q, pick(themes[code][2].split(' ')), { decor: true });
        else if (district > 0) ground[q] = i % 2 ? 't' : 'j';
      }
      for (let i = 0; i < 2 + int(3); i++) {
        const q = p + (int(2 * w) - w) + (int(2 * h) - h) * W;
        if (objects[q] || ground[q] === 'h' || dist(q, p) < 2 || beasts.some((v) => v.p === q)) continue;
        const type = pick(['dog', 'hare', 'boar', 'dog']),
          hp = (type === 'hare' ? 9 : type === 'dog' ? 24 : 38) + district * 4;
        beasts.push({ p: q, type, hp, max: hp, home: q, anger: 0, scared: 0 });
      }
    }

    if (plan) {
      if (north) North.build(north, { seed, ground, trim, lots, style, roof, put, pave, reserve });
      buildRoads(seed, home, remote, ground, mask, roadLines, lane, north?.landmarks);
      if (north) North.finish(north, { seed, ground, trim, objects, roofs, roadLines, put });
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) ground[spawn + i + j * W] = 'd';
      for (let j = -2; j <= 6; j++)
        for (let i = -10; i <= 10; i++) {
          const q = spawn + i + j * W;
          if (mask[q] === brush) pave(q, ground[q]);
        }
    }

    // Low cover, wreckage and dock detail never block the walkable network.
    for (let p = 0; p < N; p++) {
      if ((plan ? mask[p] : objects[p] || roofs[p] != null) || trim[p]) continue;
      const k = ground[p],
        n = hash(p + seed);
      if ((k === 'u' || k === 's' || k === 'm') && n % 10 === 0) trim[p] = 'reeds';
      if (k === 'w' && n % 211 === 1) trim[p] = n % 2 ? 'wreck' : 'marker';
      if (k === 'b' && n % 9 === 0 && (ground[p - 1] === 'w' || ground[p + 1] === 'w'))
        trim[p] = n % 3 ? 'post' : 'quay';
      if (k === 'd' && n % 37 === 0) trim[p] = 'plank';
    }
    if (!modern)
      for (const lot of Object.values(lots)) {
        const { X, Y, width, height, kind } = lot;
        const p = id(X + 2, Y + height - 2);
        trim[p] = ['house', 'inn', 'clinic'].includes(kind) ? 'rug' : 'pallet';
        if (width >= 9)
          trim[id(X + width - 3, Y + 1)] = kind === 'clinic' ? 'chair' : kind === 'boat' ? 'wheel' : 'barrel';
      }
    for (let z = 0; z < 7; z++) {
      const p = center(z * 4 + 2);
      for (const [i, j, k] of [
        [-3, -2, 'quay'],
        [3, -2, 'flag'],
        [3, 0, 'lifering'],
        [-3, 2, 'bollard'],
        [1, 3, 'post'],
      ]) {
        const q = p + i + j * W;
        if (!objects[q] && roofs[q] == null) trim[q] = k;
      }
    }
    // Home Quay has a broken slip, rows of oak piles and a half-sunk van.
    for (let j = -2; j <= 6; j++)
      for (let i = -10; i <= 10; i++) {
        const p = spawn + i + j * W;
        if (roofs[p] != null) continue;
        if (j >= 3 && ['rock', 'tree', 'bush'].includes(objects[p]?.k)) delete objects[p];
        if (objects[p]) continue;
        if (j >= 3) delete trim[p];
        if (j <= 1 && Math.abs(i) > 3 && Math.abs(i) < 8) ground[p] = i < 0 ? 'b' : 'g';
        if (j === 2 && Math.abs(i) > 2) ground[p] = i < 0 ? 'b' : 's';
        if (j === 2 && i < -3) trim[p] = i === -6 ? 'lifering' : 'quay';
        if (j > 2 && Math.abs(i) > 1) ground[p] = j === 3 && i >= 5 ? 'u' : j === 3 ? 'm' : 'w';
        if (j > 2 && Math.abs(i) <= 1) ground[p] = 'b';
      }
    // Leave a few reachable sources of timber and fruit on the grass bank.
    for (const [i, j, k] of [
      [6, -1, 'tree'],
      [5, 0, 'bush'],
      [7, 1, 'bush'],
    ]) {
      const p = spawn + i + j * W;
      if (!objects[p] && ground[p] === 'g') {
        put(p, k);
        delete trim[p];
      }
    }
    for (const [i, j, k] of [
      [-5, -2, 'barrel'],
      [-6, -2, 'wheel'],
      [-4, 0, 'pallet'],
      [-7, 0, 'post'],
      [-8, -1, 'anchor'],
      [-5, 4, 'marker'],
      [-7, 3, 'post'],
      [7, 4, 'wreck'],
      [5, 3, 'reeds'],
      [7, 2, 'reeds'],
      [1, 4, 'lifering'],
      [-1, 4, 'post'],
      [4, -2, 'barrel'],
      [6, 0, 'reeds'],
      [8, 1, 'reeds'],
    ]) {
      const q = spawn + i + j * W;
      if (!objects[q] && roofs[q] == null) trim[q] = k;
    }
    const world = {
      height: H,
      belts: north?.belts,
      landmarks: north?.landmarks,
      coastline,
      landUse: region?.landUse,
      ground,
      objects,
      marks,
      beasts,
      home,
      roofs,
      lots,
      style,
      trim,
      remote,
      version,
      start: spawn,
      site: north
        ? (p) => (y(p) < 216 ? 4 * Math.floor(x(p) / SX) : plan.locate(p))
        : plan
          ? plan.locate
          : site,
      roadLines,
      borders: plan && plan.borders,
    };
    if (north?.services) world.services = north.services;
    if (modern) Districts.settle(world, seed, put);
    for (const p of gaps) if (objects[p] === clearance) delete objects[p];

    // Add the lock-ups after the seeded survey so widening a stand cannot
    // redirect a road or change the region’s random rolls. The original
    // counter faces the square. Saved changes still take priority on load.
    for (let z = 0; z < 7; z++) {
      const counter = marks[z * 4 + 2];
      if (objects[counter]?.k !== 'trader') continue;
      for (const [q, k] of [
        [counter - W, 'marketOffice'],
        [counter - W + 1, 'marketBerth'],
        [counter + 1, 'marketDoor'],
      ]) {
        if (roofs[q] != null || beasts.some((b) => b.p === q)) continue;
        if (objects[q] && !['tree', 'bush', 'rock'].includes(objects[q].k)) continue;
        delete trim[q];
        // A private berth is scenery. It never registers as a sleep station,
        // a cabinet, a display surface or an item of movable furniture.
        put(q, k, { vendor: z, decor: true });
      }
    }
    // These four Home Quay bays share a clear aisle in every layout.
    // Mark the original container, so moving another crate into its place
    // can never create more supplies. Saved searches still take priority.
    for (const [key, bottom, supplies] of [
      [8, true, ['cord', 'cord']],       // Net loft, freight crates
      [9, false, ['sheet']],             // Cottage cupboard
      [10, true, ['sheet', 'cord']],     // Public house, freight crates
      [11, false, ['resin', 'resin']],   // Stores, freight crates
    ]) {
      const { X, Y, height } = lots[key];
      const f = objects[id(X + 1, Y + (bottom ? height - 2 : 1))];
      if (f?.pool && !f.lock && !f.renew) f.roofStock = supplies;
    }
    return world;
  }
  return {
    W,
    H,
    N,
    SX,
    SY,
    generator,
    heightFor,
    id,
    x,
    y,
    site,
    mid,
    start,
    range,
    dist,
    neighbours,
    directions,
    rand,
    hash,
    make,
    danger: (world, p) => Districts.danger(world, p),
    labels,
    names,
    hazards,
    pools,
  };
})();
