// Everything that costs time lives here. UI and audio react to emitted events.
class Journey {
  static chartLimit = 256;
  static bagSlots = ['bag', 'bag2', 'bag3'];
  static playerState(start) {
    return {
      p: start,
      contacts: {},
      home: start,
      dir: 2,
      bag: [],
      kit: {},
      explored: [],
      landmarks: [],
      barter: {},
      standing: [0, 0, 0, 0, 0, 0, 0],
      messages: [],
      network: [],
      daysWorked: 0,
      hp: 100,
      hunger: 90,
      water: 92,
      energy: 100,
      heat: 94,
      damp: 0,
      bleed: 0,
      sick: 0,
      steps: 0,
      searches: 0,
      built: 0,
      crafted: 0,
      kills: 0,
      falls: 0,
      visited: [],
      journal: [],
      pin: null,
      meal: '',
      stealth: false,
    };
  }
  // Only the generated notebook index and its automatic notices are
  // obsolete. A player's field notes, chart annotations and messages stay.
  static clearLegacyNotes(s) {
    delete s.notes;
    if (!Array.isArray(s.journal)) return;
    const copied = /^(Copied notes at |Note left on the public board\.)/;
    const discovery = / · (Signs of a recent stay|Left behind) · Journal updated$/;
    s.journal = s.journal.filter((entry) => !copied.test(entry?.text) && !discovery.test(entry?.text));
  }
  provision() {
    const s = this.s;
    for (const i of [
      'knife',
      'coat',
      'sling',
      'water',
      'water',
      'tins',
      'biscuit',
      'bandage',
      'cloth',
      'cord',
    ]) {
      // The old oilskin still sheds some rain. The starting cloth is
      // enough to mend it if the player chooses to spend it here.
      const o = this.create(i, 'From home', 92, i === 'coat' ? 42 : 97);
      s.bag.push(o);
      const slot = Stock.defs[i].slot;
      if (slot && slot !== 'tool') s.kit[slot] = o.n;
    }
    this.log('You left supplies in the wooden chest beside the fire.');
  }
  restoreSight() {
    const s = this.s;
    this.restoreChartInk();
    this.seen = new Uint8Array(this.world.ground.length);
    s.landmarks ??= [];
    if (s.seen) {
      for (let j = 0; j < s.seen.length; j++) {
        let a = s.seen.charCodeAt(j) - 40;
        for (let b = 0; b < 6; b++) this.seen[j * 6 + b] = (a >> b) & 1;
      }
    }
  }
  // Coordinates are absolute across all zoom levels. A drawing can cross
  // uncharted water, so validation never inspects terrain or extends sight.
  chartEntry(kind, entry) {
    if (!entry || !Number.isInteger(entry.color) || entry.color < 0 || entry.color > 4) return null;
    const { color } = entry;
    if (kind === 'mark') {
      const { p, icon, label } = entry;
      if (!Number.isInteger(p) || p < 0 || p >= this.world.ground.length) return null;
      if (!Number.isInteger(icon) || icon < 0 || icon > 5) return null;
      if (
        typeof label !== 'string' ||
        label.length > 44 ||
        /[\x00-\x1f\x7f-\x9f\u2028-\u202e\u2066-\u2069]/u.test(label)
      )
        return null;
      return { p, icon, color, label: label.trim() };
    }
    const a = entry.points;
    if (kind !== 'draw' || !Array.isArray(a) || !a.length || a.length % 2 || a.length > 512) return null;
    const points = [];
    for (let i = 0; i < a.length; i++) {
      const n = a[i];
      if (!Number.isFinite(n) || n < 0 || n > (i % 2 ? this.world.height : Coast.W)) return null;
      points.push(Math.round(n * 16) / 16);
    }
    return { color, points };
  }
  // Each survivor restores a separate chart. Keeping the latest serial
  // prevents a delayed erasure targeting a newer stroke after a reload.
  restoreChartInk() {
    const old = this.s.chartInk;
    const ink = (this.s.chartInk = { marks: [], strokes: [], serial: 0 });
    if (!old) return;
    if (Number.isSafeInteger(old.serial) && old.serial > 0) ink.serial = old.serial;
    if (Array.isArray(old.marks)) {
      for (const saved of old.marks.slice(0, Journey.chartLimit)) {
        const mark = this.chartEntry('mark', saved);
        if (mark && !ink.marks.some((m) => m.p === mark.p)) ink.marks.push(mark);
      }
    }
    if (Array.isArray(old.strokes)) {
      for (const saved of old.strokes.slice(0, Journey.chartLimit)) {
        const id = saved?.id;
        if (!Number.isSafeInteger(id) || id < 1 || ink.strokes.some((s) => s.id === id)) continue;
        const stroke = this.chartEntry('draw', saved);
        if (!stroke) continue;
        ink.strokes.push({ ...stroke, id });
        ink.serial = Math.max(ink.serial, id);
      }
    }
  }
  chartEdit(command) {
    if (command?.op !== 'chart') return this.fail('Unknown chart action.');
    const ink = this.s.chartInk;
    const { task, p, id } = command;
    if (task === 'mark') {
      const mark = this.chartEntry(task, command);
      if (!mark) return this.fail('Choose a valid symbol and a label of up to 44 characters.');
      const index = ink.marks.findIndex((m) => m.p === p);
      if (index >= 0) ink.marks[index] = mark;
      else {
        if (ink.marks.length >= Journey.chartLimit) return this.fail('Remove a mark to make room.');
        ink.marks.push(mark);
      }
    } else if (task === 'remove') {
      const index = ink.marks.findIndex((m) => m.p === p);
      if (index < 0) return this.fail('No mark at that spot.');
      ink.marks.splice(index, 1);
    } else if (task === 'draw') {
      const stroke = this.chartEntry(task, command);
      if (!stroke) return this.fail('Use up to 256 points within the chart.');
      if (ink.strokes.length >= Journey.chartLimit || ink.serial >= Number.MAX_SAFE_INTEGER)
        return this.fail('Erase a stroke to make room.');
      ink.strokes.push({ ...stroke, id: ++ink.serial });
    } else if (task === 'erase') {
      const index = ink.strokes.findIndex((s) => s.id === id);
      if (index < 0) return this.fail('That stroke has already been erased.');
      ink.strokes.splice(index, 1);
    } else return this.fail('Unknown chart action.');
    return true;
  }
  constructor(seed, old, emit = () => {}, generator = Coast.generator, worldOnly = false) {
    this.emit = emit;
    const worldVersion = old ? old.worldVersion || 1 : generator;
    this.world = Coast.make(seed, worldVersion);
    const { start } = this.world;
    this.objectRevision = 0;
    this.storedAt = new Map();
    // A dedicated world keeps the physical simulation here and assigns a
    // separate survivor to each connection. It needs no starter inventory.
    this.s =
      old && !worldOnly
        ? old
        : {
            ...Journey.playerState(start),
            seed,
            random: seed,
            t: 450,
            serial: 0,
            changes: {},
            beasts: this.world.beasts,
            stations: [],
            piles: [],
            ...old,
          };
    const s = this.s;
    if (!old && !worldOnly) this.provision();
    if (old) {
      Journey.clearLegacyNotes(s);
      HistoryBook.migrate(s);
      // A dropped pile can cover a defunct sign in an older save. Keep
      // every item on top and remove the obsolete fixture underneath it.
      const restore = (f) => {
        if (!f) return null;
        if (f.under) f.under = restore(f.under);
        if (f.k === 'sign' || f.action === 'wayfinding' || f.action === 'log') return f.under || null;
        if (f.k === 'grave') f.k = 'post';
        return f;
      };
      for (const k in s.changes) {
        s.changes[k] = restore(s.changes[k]);
        if (s.changes[k]) this.world.objects[k] = s.changes[k];
        else delete this.world.objects[k];
      }
    }
    this.restoreSight();
    s.worldVersion = worldVersion;
    delete s.skills;
    delete s.talents;
    for (const [p, f] of Object.entries(s.changes)) if (f?.items) this.storedAt.set(f, +p);
    // The canvas is a single item wherever it is. The map index is rebuilt
    // from the saved fixtures, so a tent never needs a second saved copy.
    this.camps = new Set();
    for (const [p, f] of Object.entries(s.changes)) if (f?.k === 'tent') this.camps.add(+p);
    this.initialiseBases();
    Landmarks.init(this);
    this.initialiseFires();
    this.initSurvey();
    CoastLife.init(this);
    this.assignCarry();
    HomeLife.init(this);
    Restoration.init(this);
    HistoryBook.init(this);
    if (old) {
      for (const p of [...s.stations]) this.splitArray(p, this.get(p));
      this.restoreStoredItems();
    }
    s.traitVersion = 1;
    // Older journeys recorded the clothes but not the person wearing them.
    s.damp ??= this.wetClothing() * 0.5;
    if (!old?.seen) this.reveal();
    else this.recordSurvey();
  }
  // Restore older items in place, including wet oilskins in a cabinet in tow
  // or on a boat. Keep serials, previous wear and other items unchanged.
  restoreStoredItems() {
    const dry = (items) => {
      for (const o of items || []) {
        Stock.colourItem(this.s.seed, o);
        if (Stock.waterproof(o)) o.w = 0;
        // Upgrade existing raw stock once. Prior crafts keep their original
        // ratings and never acquire new benefits just by being reloaded.
        if (!this.s.traitVersion && !o.from) Traits.discover(this.s.seed, o);
      }
    };
    const visit = (f) => {
      if (!f) return;
      dry(f.items);
      visit(f.under);
      visit(f.cargo?.object);
    };
    dry(this.s.bag);
    visit(this.s.haul?.object);
    for (const f of Object.values(this.s.changes)) visit(f);
    for (const f of Object.values(this.s.restorations.sites)) visit(f);
    for (const f of Object.values(this.s.coast.parcels)) visit(f);
  }
  snapshot() {
    let data = '';
    for (let i = 0; i < this.seen.length; i += 6) {
      let a = 0;
      for (let b = 0; b < 6; b++) a += this.seen[i + b] << b;
      data += String.fromCharCode(40 + a);
    }
    this.s.seen = data;
    return this.s;
  }
  // Co-op deltas replace whole save fields. Keep the journey and map alive
  // for the renderer and rebind indices to the new fixture records. Like
  // the disk save, changes includes a null entry for every removed fixture.
  applySnapshot(patch, removedKeys = []) {
    const previous = this.s.t;
    for (const key of removedKeys) delete this.s[key];
    Object.assign(this.s, patch);
    if (!patch.seen && (Object.hasOwn(patch, 'chartInk') || removedKeys.includes('chartInk')))
      this.restoreChartInk();
    if (patch.changes) {
      this.objectRevision++;
      this.storedAt.clear();
      this.camps.clear();
      for (const [key, f] of Object.entries(patch.changes)) {
        const p = Number(key);
        if (f) this.world.objects[p] = f;
        else delete this.world.objects[p];
        if (f?.items) this.storedAt.set(f, p);
        if (f?.k === 'tent') this.camps.add(p);
        this.trackFire(p, f);
        HomeLife.track(this, p, f);
      }
    }
    if (patch.bases) {
      for (const key of Object.keys(patch.bases)) this.restoreBase(this.world.lots[key]);
    }
    // The host already sent any tide announcements and exploration rewards.
    if (this.s.t > previous) {
      const coast = Object.create(this);
      coast.log = () => {};
      CoastLife.advance(coast, previous, []);
    }
    this.homeSight = null;
    if (patch.seen || patch.entered) {
      const revision = this.sight().revision;
      if (patch.seen) this.restoreSight();
      this.initSurvey();
      this._sight.revision = revision + 1;
    }
    this.recordSurvey();
    return this.s;
  }
  random() {
    let s = this.s;
    s.random = (Math.imul(1664525, s.random) + 1013904223) >>> 0;
    return s.random / 4294967296;
  }
  get site() {
    return this.world.site(this.s.p);
  }
  get zone() {
    return this.site >> 2;
  }
  get day() {
    return Math.floor(this.s.t / 1440) + 1;
  }
  get hour() {
    return (this.s.t % 1440) / 60;
  }
  get night() {
    return !this.climate().sun;
  }
  get tide() {
    return CoastLife.tide(this);
  }
  get weather() {
    return this.climate().weather;
  }
  get inside() {
    return this.world.roofs[this.s.p] != null;
  }
  get ground() {
    return this.groundAt(this.s.p);
  }
  groundAt(p) {
    return CoastLife.terrain(this, p);
  }
  get visibility() {
    return this.visualRange();
  }
  dangerous(b) {
    return (
      b.hp > 0 &&
      b.type !== 'hare' &&
      (!this.s.rules?.peace || b.anger) &&
      !b.scared &&
      Coast.range(b.p, this.s.p) <= (b.anger ? 7 : 3)
    );
  }
  get threat() {
    if (this.protectedAt()) return 0;
    let count = 0;
    for (const b of this.s.beasts) if (this.dangerous(b)) count++;
    return count;
  }
  log(text, kind = 'info') {
    // An entry made without a timepiece stays approximate after finding one.
    this.s.journal.unshift({ t: this.s.t, text, estimated: this.timeSource() === 'estimate' });
    this.s.journal.length = Math.min(70, this.s.journal.length);
    this.emit(kind, text);
  }
  fail(t) {
    this.emit('warn', t);
    return false;
  }
  location(p = this.s.p) {
    const a = North.place(this.world, p);
    if (a) return a.name;
    if (this.world.landmarks && Coast.y(p) < 216) return North.region(this.world, p);
    return Tales.sites[this.world.site(p)][0];
  }
  reveal() {
    const mask = this.recordSurvey();
    if (this.world.landmarks) {
      for (const a of this.world.landmarks) {
        if (!mask[a.p] || this.s.landmarks.includes(a.n)) continue;
        this.s.landmarks.push(a.n);
        this.log(a.name + ' · ' + a.description, 'discovery');
      }
    }
    for (const a of this.world.remote) {
      if (mask[a.p] && !this.s.explored.includes(a.n)) {
        this.s.explored.push(a.n);
        this.log('Discovered ' + this.outName(a.n) + '.', 'discovery');
      }
    }
    if (this.world.landmarks && Coast.y(this.s.p) < 216) return;
    if (!this.s.visited.includes(this.site)) {
      this.s.visited.push(this.site);
      if (this.s.steps) this.log('Reached ' + this.location() + '.', 'discovery');
    }
  }
  create(i, h, q = 88, d = 92, w = 0, found = true) {
    const s = this.s;
    const item = { i, n: ++s.serial, h, q: Math.round(q), d, w, t: s.t, b: s.t, uses: 0, repairs: 0 };
    if (Stock.waterproof(item)) item.w = 0;
    Stock.colourItem(s.seed, item);
    HistoryBook.identify(this, item);
    if (found) Traits.discover(s.seed, item);
    if (i === 'radio') item.battery = 100;
    if (i === 'cell') item.cellCharge = 100;
    const burn = Stock.defs[i].burn;
    if (burn) Object.assign(item, { fuel: burn.minutes, lit: false });
    return item;
  }
  item(n) {
    return this.s.bag.find((o) => o.n === n);
  }
  worn(o) {
    return Object.values(this.s.kit).includes(o.n);
  }
  equipped(slot) {
    return this.item(this.s.kit[slot]);
  }
  // This is also the public view of a crew member. Share only what is
  // visible on the sprite, without sending inventory records or serials.
  appearance() {
    const outfit = {};
    for (const slot of ['body', 'feet', 'head', 'face']) {
      if (!this.s.kit[slot]) continue;
      const item = this.equipped(slot);
      if (!item) continue;
      outfit[slot] = item.i;
      outfit[slot + 'Colour'] = item.colour;
    }
    const bag = this.equipped('bag');
    outfit.packColour = bag ? bag.colour || '' : null;
    const held = this.equipped('hand');
    if (held) outfit.rightGrip = { i: held.i, colour: held.colour, active: true };
    return outfit;
  }
  tool(i) {
    if (i === 'raft' && Restoration.boat(this)) return Restoration.boat(this);
    const ready = (o) => o.i === i && o.d > 0 &&
      ((i !== 'laptop' && i !== 'phone') || this.deviceCharge(o) > 0);
    if (['saw', 'laptop', 'sextant'].includes(i)) {
      const named = this.s.bag.find((o) => ready(o) && o.special);
      if (named) return named;
    }
    return this.s.bag.find(ready);
  }
  stat(key) {
    return Object.values(this.s.kit).reduce((v, n) => {
      const o = this.item(n);
      if (key === 'light' && o?.lit && o.d && o.fuel > 0) return v + (Stock.defs[o.i].burn?.light || 0);
      return v + (o ? Stock.effective(o, key) : 0);
    }, 0);
  }
  // A lamp, respirator or a soaked pack can need attention without
  // soaking Mae. Only garments in contact with her contribute to comfort.
  wornClothing(o) {
    const d = Stock.defs[o.i];
    return (
      (d.slot === 'body' || d.slot === 'feet' || (d.slot === 'head' && d.stats?.warm > 0)) &&
      this.s.kit[d.slot] === o.n
    );
  }
  wetClothing() {
    let wet = 0;
    for (const slot of ['body', 'feet', 'head']) {
      const o = this.equipped(slot);
      if (!o || !this.wornClothing(o) || Stock.waterproof(o)) continue;
      // A sodden pair of socks alone shouldn't read as wet through.
      wet = Math.max(wet, (o.w || 0) * (slot === 'body' ? 1 : 0.34));
    }
    return wet;
  }
  // Wet fabric keeps the skin damp. Changing into dry clothes removes
  // that contact immediately, but the remaining dampness takes time to lift.
  advanceDamp(c, minutes) {
    const target = Math.max(c.skinWater, c.wetLayer * 0.5);
    const current = this.s.damp;
    const dryingTime = c.hot ? 8 : c.sealedRoom ? 17 : c.sheltered ? 26 : 48;
    const wettingTime = c.shallows && !c.waders ? 5 : 18;
    const time = target > current ? wettingTime : dryingTime;
    this.s.damp = Stock.clamp(target + (current - target) * Math.exp(-minutes / time));
  }
  moisture(wet = Math.max(this.s.damp, this.wetClothing())) {
    return wet < 4 ? 'Dry' : wet < 35 ? 'Damp' : wet < 65 ? 'Wet' : 'Wet through';
  }
  comfort(c = this.conditions()) {
    const { heat } = this.s;
    const wet = Math.max(this.s.damp, c.wetLayer);
    const moisture = this.moisture(wet);
    // Contact with wet clothing matters, even when the rain has stopped.
    const dry = moisture === 'Dry' && !c.soak;
    const comfortable = dry && heat >= 60;
    const snug = comfortable && heat >= 80 && (c.sheltered || c.hot);
    const warmth =
      heat <= 20
        ? 'Freezing'
        : heat < 40
          ? 'Cold'
          : heat < 60
            ? 'Chilly'
            : heat < 80
              ? 'Comfortable'
              : snug
                ? 'Snuggly'
                : 'Warm';
    return {
      moisture,
      warmth,
      dry,
      comfortable,
      snug,
      walkSaving: comfortable ? 15 : 0,
      sleepBonus: snug ? 25 : comfortable ? 10 : 0,
      // Percentage points of illness cleared per hour of healthy sleep.
      illnessRecovery: snug ? 12.6 : comfortable ? 9 : 0,
      drying: wet >= 4 && c.skinWater < wet - 0.5,
      wetting: c.skinWater > wet + 0.5,
    };
  }
  // Use the same exposure model in the world, item inspector and weather panel.
  conditions(activity = 'work', climate = this.climate(), campfire, position = this.s.p) {
    const { weather, temp, sun } = climate;
    const sleep = activity === 'sleep' || activity === 'bivvy';
    const bed = activity === 'sleep' ? this.near('bed', 1) : null;
    const at = bed?.[0] ?? position;
    if (campfire === undefined) campfire = this.dryingFire(at);
    const tent = this.campAt(at)?.roll;
    const camp = tent?.d ? this.campSite(at) : null;
    const roof = this.world.roofs[at] != null;
    const sheltered = roof || !!camp;
    const sealedRoom = roof && this.enclosed(this.lotAt(at));
    const hot = !!campfire || this.heated(at);
    const shallows = !sleep && this.groundAt(position) === 'm';
    const rain = sheltered ? 0 : Almanac.precipitation[weather] || 0;
    const water = Math.max(shallows ? 90 : 0, rain);
    const shell = this.equipped('body');
    const rainproof = Stock.waterproof(shell);
    const leaky = Stock.leaky(shell);
    const waders = Stock.waterproof(this.equipped('feet'));
    const layersCovered = shallows ? waders && (!rain || rainproof) : rainproof;
    const soak = Math.max(shallows && !waders ? 90 : 0, rain * Stock.rainIngress(shell, weather));
    const insulation = this.baseWarmth(at);
    const tentWarmth = camp ? camp.insulation + (tent.bonuses?.bedding || 0) : 0;
    const blanket = HomeLife.blanketWarmth(this, activity, at);
    const fireByTent = !!(camp && campfire && this.fireMinutes(at, 1, this.s.t, false));
    const warm = this.stat('warm') + insulation + tentWarmth + blanket;
    const wetLayer = this.wetClothing();
    const skinWater = Math.max(0, soak - (hot ? 42 : 0));
    // Water on the body conducts heat away. In a draught the effect is
    // stronger, even after rain stops. A roof and a sealed room differ.
    const wet = Math.max(wetLayer, this.s.damp);
    const wind = sheltered ? 0 : weather === 'storm' ? 0.084 : weather === 'snow' ? 0.055 : rain ? 0.025 : 0;
    const chill = (wet / 100) * (sheltered ? 0.024 : 0.097);
    const cold =
      wind +
      chill +
      Math.max(0, 8 - temp) * (sealedRoom ? 0.002 : 0.005) +
      (!sun ? (sealedRoom ? 0.012 : roof ? 0.029 : 0.049) : 0) +
      (rain ? (weather === 'storm' ? 0.063 : weather === 'snow' ? 0.025 : 0.04) : 0) +
      soak * 0.0011 +
      (this.world.site(position) >> 2 === 6 ? 0.033 : 0);
    // A bunk offers bedding. Its actual roof, heat and weather still matter.
    const bedding = !sleep ? 0 : bed?.[1].up ? 0.08 : 0.035;
    const shivering = !sheltered && !hot && (this.s.heat < 40 || wet >= 65);
    const heatRate =
      (hot ? (fireByTent ? 0.65 : 0.56) : 0.035 + warm * 0.0013 + bedding - cold) +
      HomeLife.warmth(this, at, climate) +
      (Meals.active(this, 'warmth') && !hot && temp < 15 ? 0.045 : 0);
    return {
      blanket,
      fireByTent,
      weather,
      temp,
      sun,
      sheltered,
      camp,
      sealedRoom,
      shivering,
      wind,
      hot,
      shallows,
      rain,
      water,
      rainproof,
      leaky,
      waders,
      layersCovered,
      soak,
      skinWater,
      warm,
      insulation,
      wetLayer,
      heatRate,
      sleep,
    };
  }
  // One intact waterproof container anywhere on the path is enough.
  // A temporary surface treatment never changes what the bag can protect.
  rainLayer(bag, items = this.s.bag) {
    if (!bag) return null;
    for (const layer of [bag, ...this.parents(bag, items)]) {
      if (Stock.waterproof(layer)) return layer;
    }
    return null;
  }
  bagShield(bag, items = this.s.bag) {
    return !!this.rainLayer(bag, items);
  }
  bagCover(o, items = this.s.bag) {
    if (!o.bagId) return false;
    return this.bagShield(this.container(o.bagId, items), items);
  }
  // Turn a place into the inputs needed by the item simulation. The same
  // environment is used by the clock, the inspector and the effects list.
  itemEnvironment(o, exposure, f = null) {
    if (f?.k === 'clothesRack' && this.storedAt.has(f))
      return HomeLife.rackEnvironment(this, this.storedAt.get(f), exposure ?? undefined);
    if (f && o.displaySlot && f.surfaceAt != null && this.get(f.surfaceAt) === f)
      return HomeLife.environment(this, f.surfaceAt, f, o);
    if (f)
      return {
        wet: this.storedWet(o, f),
        heat: f.dryUntil > this.s.t,
        chill: this.storageRate(f),
        source: f.k === 'fridge' ? 'Cold storage' : 'Storage',
        quench: 'In storage',
      };
    // Rain changes moisture and comfort. Only direct immersion in
    // the tidal shallows exposes unprotected material to salt damage.
    const layer = o.bagId && this.rainLayer(this.item(o.bagId));
    const underCoat = this.wornClothing(o);
    const covered = Stock.waterproof(o) || (underCoat ? exposure.layersCovered : !!layer);
    const wading = exposure.shallows && !(underCoat && exposure.waders);
    return {
      covered,
      saltwater: wading && !covered,
      wet: covered ? 0 : ((underCoat ? exposure.soak : exposure.water) ?? 0),
      heat: exposure.hot,
      airflow: exposure.sealedRoom ? 1.7 : exposure.sheltered ? 1.2 : 1,
      source: covered
        ? 'Under cover'
        : wading
          ? 'Wading'
          : underCoat && exposure.leaky && exposure.rain
            ? 'Leaky seams'
            : exposure.rain
              ? { rain: 'Rain', storm: 'Storm', snow: 'Snow' }[exposure.weather]
              : exposure.sheltered
                ? 'Under cover'
                : 'Open air',
      quench: this.quenchReason(exposure),
    };
  }
  quenchReason(c) {
    if (c.shallows) return 'The shallows put out the torch.';
    if (c.weather === 'storm' && !c.sheltered) return 'The storm puts out the torch.';
    return '';
  }
  burningTorch() {
    const o = this.equipped('hand');
    return o?.lit && o.d && o.fuel > 0 ? o : null;
  }
  ignitionError(o) {
    if (!o || !Stock.defs[o.i].burn || !this.s.bag.includes(o) || o.lit) return 'Cannot light this item.';
    if (!o.d) return 'Repair the torch first.';
    const block = ignitionBlock(o);
    if (block === 'spent') return 'The pitch has burned away.';
    if (block === 'tooWet') return 'Dry the torch first.';
    if (!this.hasFire(2)) return 'Move near a campfire or light your base stove.';
    return this.quenchReason(this.conditions());
  }
  ignite(o) {
    const error = this.ignitionError(o);
    if (error) return this.fail(error);
    if (!this.worn(o) && !this.equip(o)) return false;
    o.lit = true;
    this.reveal();
    this.emit('pack');
    return true;
  }
  extinguish(o) {
    if (!o?.lit || !this.s.bag.includes(o)) return false;
    o.lit = false;
    return true;
  }
  ageInPack(o, now, exposure) {
    const environment = this.itemEnvironment(o, exposure);
    const lit = o.lit;
    ItemEffects.advance(o, now, environment);
    if (lit && !o.lit)
      this.log(environment.quench || (!o.fuel ? 'The torch burned out.' : 'The torch broke.'), 'warn');
  }
  itemEffects(o, exposure = this.conditions(), container = null) {
    return this.itemWeather(o, exposure, container).effects;
  }
  itemWeather(o, exposure = this.conditions(), container = null) {
    const d = Stock.defs[o.i],
      mat = Stock.materials[d.material];
    const environment = this.itemEnvironment(o, exposure, container);
    // Forecast from current power without applying it retroactively to a
    // cabinet that has only just been opened.
    const at = this.storedAt.get(container);
    if (
      at != null &&
      container.k !== 'clothesRack' &&
      !o.displaySlot &&
      (this.heaterAt(at) || this.dryingFire(at))
    )
      environment.heat = true;
    const { next, effects } = ItemEffects.inspect(o, this.s.t, environment);
    const sealed = o.seal > this.s.t;
    const shield =
      sealed ||
      (container
        ? Stock.waterproof(o) || this.bagCover(o, container.items || [])
        : environment.covered);
    return {
      effects,
      sealed,
      shield,
      worn: this.worn(o),
      wet: next.w,
      wear: environment.saltwater && !sealed ? (mat.wetWear * o.w * Stock.wearRate(o)) / 100 : 0,
      change: next.w - o.w,
      loss: Math.max(0, o.d - next.d),
    };
  }
  storageRate(f) {
    const cold = f.k === 'chest' ? this.deviceCharge(f) > 0 : f.up && f.action === 'store';
    const rate = f.k === 'fridge' ? 0.42 : cold ? 0.2 : 1;
    return rate * (1 - (f.bonuses?.preserve || 0) / 100);
  }
  campAt(p = this.s.p) {
    const f = this.get(p);
    return f?.k === 'tent' && f.roll?.i === 'tent' ? f : null;
  }
  campSite(p = this.s.p) {
    const roof = this.world.roofs[p] != null;
    const pine =
      !roof &&
      !this.lotAt(p) &&
      this.nearby(1, p).some(([, f]) => f.k === 'tree' && (!f.last || this.s.t - f.last >= 5760));
    return { roof, pine, insulation: roof ? 38 : pine ? 26 : 10 };
  }
  pitchError(roll) {
    const p = this.s.p;
    if (!roll || roll.i !== 'tent' || !this.s.bag.includes(roll)) return 'Carry a trail tent first.';
    if (!roll.d) return 'Repair the tent first.';
    if (this.threat) return 'Get clear of the animals first.';
    if (this.s.haul) return 'Put down the furniture first.';
    if (!this.canAlter()) return 'This building is occupied.';
    if (this.lotAt()?.gates.includes(p)) return 'Leave the doorway clear.';
    if (!'asdgrcf'.includes(this.world.ground[p]) || 'wm'.includes(this.ground))
      return 'Find firm ground away from the tide, scrap and mist.';
    if (
      this.get(p) ||
      this.beast(p) ||
      CoastLife.occupied(this, p) ||
      this.s.coast?.parcels[p] ||
      Restoration.occupies(this, p)
    )
      return 'Stand on a clear tile to pitch the tent.';
    return '';
  }
  pitchTent(roll = this.tool('tent')) {
    const error = this.pitchError(roll);
    if (error) return this.fail(error);
    const p = this.s.p;
    this.remove(roll);
    this.extinguish(this.burningTorch());
    this.change(p, { k: 'tent', action: 'tent', roll });
    this.advance(6);
    this.log('Trail tent pitched. Return to this tile to shelter.', 'pack');
    return true;
  }
  // Only the roll and objects fitted to this tent travel together. A fire or
  // other furniture on adjoining tiles may belong to a different camp.
  tentBundle(f) {
    const items = [f.roll, ...(f.items || [])];
    const grams = this.grams(items);
    const ml = items.reduce((total, o) => total + Stock.volumeOf(o), 0);
    const extra = this.grams(this.s.bag) + grams - this.maxKg * 1000;
    // The packed tent is one bundle. Choose the first bag it fits in,
    // or report the smallest shortfall if none can hold it.
    let bag, free = -Infinity;
    for (const candidate of this.containers()) {
      const { used, capacity } = this.bagLoad(candidate);
      if (capacity - used > free) {
        bag = candidate;
        free = capacity - used;
      }
      if (free >= ml) break;
    }
    let reason = '';
    if (!bag) reason = 'No bag equipped.';
    else if (extra > 0) reason = 'Over your carry limit by ' + Math.ceil(extra) + ' g.';
    else if (free < ml)
      reason = 'Make ' + Math.ceil(ml - free) + ' ml more room in the bag with the most free space.';
    return { bag, items, grams, ml, reason };
  }
  packTent(p = this.s.p, bagId, rollId) {
    const f = this.campAt(p);
    if (!f || Coast.range(this.s.p, p) > 1 || !this.visible(p)) return this.fail('Move beside your tent.');
    if (rollId != null && rollId !== f.roll.n) return this.fail('That tent has moved.');
    if (this.threat) return this.fail('Get clear of the animals first.');
    const { bag, items, reason } = this.tentBundle(f);
    if (bagId != null && bagId !== bag?.n) return this.fail('That bag is no longer equipped.');

    // Commit the full load in one go. Lifting an attached lamp also stops its
    // clock and saves the unused charge. The fallback is ordinary recoverable
    // loot on the vacated tile, without creating a new wearable bag.
    for (const o of items) {
      HomeLife.lift(this, o);
      if (reason) delete o.bagId;
      else o.bagId = bag.n;
    }
    if (!reason) this.s.bag.push(...items);
    this.change(p, reason ? { k: 'pile', nickname: 'Tent bundle', items } : null);
    this.wear(f.roll);
    this.advance(3);
    if (reason)
      this.log('Tent bundle left at ' + Coast.x(p) + ' / ' + Coast.y(p) + '. ' + reason, 'warn');
    else this.log(items.length > 1 ? 'Tent and furnishings packed.' : 'Trail tent packed.', 'pack');
    return true;
  }
  // A pitched fly gets wet outside while the occupant and pack stay dry.
  // Rest previews age a private copy of the occupied tent only.
  ageCamps(climate, survivors = [this]) {
    for (const p of this.camps) {
      const f = this.campAt(p);
      if (!f) continue;
      const { roof, pine } = this.campSite(p);
      const sound = f.roll.d > 0;
      ItemEffects.advance(f.roll, this.s.t, {
        wet: roof ? 0 : (Almanac.precipitation[climate.weather] || 0) * (pine ? 0.65 : 1),
        heat: this.heaterAt(p) || this.fireMinutes(p, 2, f.roll.t) > 0,
        airflow: 1.4,
      });
      if (sound && !f.roll.d) {
        for (const member of survivors)
          if (p === member.s.p) member.log('The tent has torn. Pack it up and repair it.', 'warn');
      }
    }
  }
  restMode() {
    return this.campAt()?.roll.d ? 'bivvy' : this.near('bed', 1) ? 'sleep' : 'sit';
  }
  // Illness makes exertion more expensive. Its own health loss has a
  // lower limit. Wounds and empty needs are always charged independently.
  illness() {
    const severity = Stock.clamp(this.s.sick || 0);
    const extra = severity > 0 ? Math.round(20 + severity / 2) : 0;
    return {
      extra,
      multiplier: 1 + extra / 100,
      healthPerHour: severity > 0 ? 6 + 0.12 * severity : 0,
      floor: 40,
    };
  }
  attackEnergy(cost = this.stat('cost') || 3) {
    return cost * this.illness().multiplier;
  }
  // Energy per game minute before resting gains. Cold adds a separate
  // cost, so being ill never multiplies the penalty for shivering in bed.
  energyDrain(activity, exposure, feel, ratio, illness) {
    const cold = exposure.shivering ? 0.065 : 0;
    if (activity === 'sit' || activity === 'sleep' || activity === 'bivvy') return cold;
    const effort =
      activity === 'walk' ? (0.028 + 0.085 * Math.max(0.35, ratio)) * (1 - feel.walkSaving / 100) : 0.028;
    const walking = activity === 'walk';
    const food = walking && Meals.active(this, 'energy') ? 0.75 : 1;
    const rest = walking && this.s.wellRested ? 0.85 : 1;
    return effort * illness.multiplier * food * rest + cold;
  }
  sleepFactor(activity) {
    return activity === 'sleep' ? (this.boosted('bed', 1) ? 1.5 : 1) * (1 + HomeLife.restBonus(this)) : 1;
  }
  // Both the clock and the HUD use these amounts. An illness can still
  // affect stamina after it has stopped damaging health.
  healthChange(minutes, exposure, feel, sleepRate, illness = this.illness()) {
    const s = this.s;
    const recovery = exposure.sleep && !this.recovery(s).length && !exposure.shivering;
    const treatment = recovery ? feel.illnessRecovery / 60 : 0;
    const losses = {
      bleeding: minutes * s.bleed * 0.01,
      dehydration: !s.water ? minutes * 0.15 : 0,
      starvation: !s.hunger ? minutes * 0.09 : 0,
      exhaustion: !s.energy ? minutes * 0.05 : 0,
      freezing: !s.heat ? minutes * 0.14 : 0,
      illness: treatment
        ? 0
        : Math.min(Math.max(0, s.hp - illness.floor), (minutes * illness.healthPerHour) / 60),
    };
    const damage = Object.values(losses).reduce((sum, loss) => sum + loss, 0);
    const healing = recovery && (!s.sick || treatment) ? minutes * 0.067 * sleepRate : 0;
    return { losses, treatment, hp: Math.min(100, s.hp - damage + healing) };
  }
  recovery(s = this.s) {
    const blockers = [];
    if (s.bleed >= 1) blockers.push('Stop bleeding');
    if (s.hunger <= 10) blockers.push('Eat');
    if (s.water <= 10) blockers.push('Drink');
    return blockers;
  }
  // Run the actual clock on an isolated copy of the mutable state. Reuse
  // immutable terrain so previewing a night needn't regenerate the coast.
  previewRest(hours, teaId = null) {
    const activity = this.restMode();
    if (this.threat || (activity === 'sit' && hours > 1)) return null;
    const s = this.s,
      sim = Object.create(this);
    sim.s = {
      ...s,
      changes: { ...s.changes },
      kit: { ...s.kit },
      bag: s.bag.map((o) => ({ ...o })),
      journal: [],
    };
    sim.world = { ...this.world, objects: Object.create(this.world.objects) };
    for (const p of s.stations) {
      const f = this.get(p);
      sim.world.objects[p] = { ...f };
      if (f?.k === 'charger') sim.world.objects[p].items = f.items.map((o) => ({ ...o }));
    }
    // Keep preview moisture changes on a copy of the fly.
    const tent = this.campAt();
    sim.camps = new Set();
    if (tent) {
      sim.camps.add(s.p);
      sim.world.objects[s.p] = { ...tent, roll: { ...tent.roll } };
    }
    sim.emit = () => {};
    if (teaId != null) {
      const night = hours === 8 && this.planNight(teaId, true);
      if (!night) return null;
      sim.drinkAtBed(night.tea, true);
    }
    sim.advance(hours * 60, activity, true);
    const result = sim.s;
    const feel = sim.comfort();
    return {
      hp: result.hp,
      energy: result.energy,
      water: result.water,
      hunger: result.hunger,
      heat: result.heat,
      damp: result.damp,
      sick: result.sick,
      moisture: feel.moisture,
      warmth: feel.warmth,
      falls: result.hp <= 0,
      torn: !!tent?.roll.d && !sim.campAt()?.roll.d,
    };
  }
  // Each location owns one flat list. A serial links an item to its immediate
  // bag, so tools, recipes and saved worlds all refer to the very same item.
  container(n, items = this.s.bag) {
    return items.find((a) => a.n === n);
  }
  isBag(o) {
    return !!o && !o.folded && Stock.defs[o.i].slot === 'bag';
  }
  get bagLimit() {
    return Journey.bagSlots.length;
  }
  containers() {
    return Journey.bagSlots.map((slot) => this.equipped(slot)).filter((o) => this.isBag(o));
  }
  // The first slot is the default destination. Closing a gap changes only
  // the ribbon order. Contents, names and weather protection follow serials.
  setBags(bags) {
    Journey.bagSlots.forEach((slot, i) => {
      if (bags[i]) this.s.kit[slot] = bags[i].n;
      else delete this.s.kit[slot];
    });
  }
  clearSlot(o) {
    if (!this.worn(o)) return;
    if (this.isBag(o)) this.setBags(this.containers().filter((bag) => bag !== o));
    else delete this.s.kit[Stock.defs[o.i].slot];
  }
  roomFor(o, from = this.s.bag) {
    if (!this.isBag(o)) return this.containers().find((bag) => !this.moveError(o, bag, from));
  }
  // Version 4 already records contents by bag ID. Older saves can have
  // pockets and nested bags. Flatten the largest three, keeping valid links.
  assignCarry() {
    const s = this.s;
    for (const o of s.bag) if (o.i === 'watch' && o.d) o.w = 0;
    if (s.carryVersion === 4) return;
    delete s.kit.back;
    delete s.slotNames;
    const bags = s.bag.filter((o) => this.isBag(o))
      .sort((a, b) => Stock.effective(b, 'litres') - Stock.effective(a, 'litres'))
      .slice(0, this.bagLimit);
    if (!bags.length && s.bag.some((o) => !this.worn(o))) {
      const pack = this.create('sling', 'Repacked belongings', 92, 97, 0, false);
      s.bag.push(pack);
      bags.push(pack);
    }
    this.setBags(bags);
    const free = new Map(bags.map((o) => [o.n, Stock.effective(o, 'litres') * 1000]));
    const loose = [];
    for (const o of s.bag) {
      const previous = o.bagId;
      delete o.bagId;
      if (this.worn(o)) continue;
      if (s.testKit && this.isBag(o)) o.folded = true;
      loose.push({ o, previous });
    }
    const priority = ({ o, previous }) =>
      this.ground === 'w' && o.i === 'raft' && o.d ? 2 : Number(free.has(previous));
    loose.sort((a, b) => priority(b) - priority(a));
    const overflow = new Set();
    for (const { o, previous } of loose) {
      const size = Stock.volumeOf(o);
      const id = free.get(previous) >= size ? previous : bags.find((b) => free.get(b.n) >= size)?.n;
      if (this.isBag(o) || id == null) overflow.add(o);
      else {
        o.bagId = id;
        free.set(id, free.get(id) - size);
      }
    }
    if (overflow.size) {
      s.bag = s.bag.filter((o) => !overflow.has(o));
      const p = this.spill([...overflow]);
      s.repacked = p;
      this.log(
        'Repacked old gear. ' + overflow.size + (overflow.size === 1 ? ' item' : ' items') +
          ' left in a pile at ' + Coast.x(p) + ' / ' + Coast.y(p) + '.', 'warn'
      );
    }
    s.carryVersion = 4;
  }
  contents(bag, items = this.s.bag) {
    return items.filter((o) => o.bagId === bag.n);
  }
  parents(o, items = this.s.bag) {
    const path = [];
    while (o.bagId) {
      o = this.container(o.bagId, items);
      if (!this.isBag(o) || path.includes(o)) break;
      path.push(o);
    }
    return path;
  }
  bundle(o, items = this.s.bag) {
    if (!this.isBag(o)) return [o];
    const group = [o];
    for (const bag of group) {
      if (!this.isBag(bag)) continue;
      for (const child of this.contents(bag, items)) if (!group.includes(child)) group.push(child);
    }
    return group;
  }
  packedVolume(o, items = this.s.bag) {
    return this.bundle(o, items).reduce((ml, a) => ml + Stock.volumeOf(a), 0);
  }
  bagLoad(bag, items = this.s.bag) {
    const used = this.packedVolume(bag, items) - Stock.volumeOf(bag);
    return { used, capacity: Stock.effective(bag, 'litres') * 1000 };
  }
  grams(items) {
    return items.reduce((sum, o) => sum + Stock.mass(o), 0);
  }
  get maxKg() {
    return (this.s.testKit ? 500 : 20) + this.stat('kg');
  }
  load() {
    const kg = this.grams(this.s.bag) / 1000,
      maxKg = this.maxKg;
    return { kg, maxKg, ratio: kg / maxKg };
  }
  fits(o, items = this.s.bag) {
    const total = this.grams(this.s.bag) + this.grams(this.bundle(o, items));
    return total <= this.maxKg * 1000;
  }
  // Check both ends before changing either list. Moving between sibling
  // bags uses no additional volume in any ancestor they already share.
  moveError(o, dest, from = this.s.bag, to = this.s.bag) {
    if (!o || !from.includes(o)) return 'Item unavailable.';
    if (from !== to && to === this.s.bag && !this.fits(o, from)) return 'Over the carry limit.';
    if (from !== to && from === this.s.bag && this.hull(o)) return 'Reach land before leaving the boat.';
    if (to === this.s.bag) {
      const bags = this.containers();
      if (this.isBag(o)) {
        if (from === to || dest) return 'Carry bags separately.';
        if (bags.length >= this.bagLimit) return 'Three bags equipped. Store or drop one first.';
        if (this.bundle(o, from).some((a) => a !== o && this.isBag(a))) return 'Remove the other bags first.';
        const { used, capacity } = this.bagLoad(o, from);
        return used > capacity ? 'Bag is over capacity by ' + (used - capacity) + ' ml.' : '';
      }
      if (!bags.length) return 'Equip a bag first.';
      if (!bags.includes(dest)) return 'Choose an equipped bag.';
    }
    if (!dest) return '';
    if (!this.isBag(dest) || this.container(dest.n, to) !== dest) return 'Container unavailable.';
    const size = this.packedVolume(o, from),
      old = this.parents(o, from);
    for (const bag of [dest, ...this.parents(dest, to)]) {
      if (bag === o) return 'A bag cannot contain itself.';
      if (old.includes(bag)) continue;
      const { used, capacity } = this.bagLoad(bag, to);
      if (used + size > capacity)
        return (
          (bag.name || Stock.defs[bag.i].name) + ' needs ' + (used + size - capacity) + ' ml more space.'
        );
    }
    return '';
  }
  moveItem(o, dest, from = this.s.bag, to = this.s.bag) {
    const error = this.moveError(o, dest, from, to);
    if (error) return this.fail(error);
    // A moved or filled sample is now an individual inventory row.
    if (o.testSupply) delete o.testSupply;
    if (dest?.testSupply) delete dest.testSupply;
    if (o.lit) this.extinguish(o);
    this.clearSlot(o);
    if (from !== to && to === this.s.bag && this.isBag(o)) this.setBags([...this.containers(), o]);
    if (from !== to) {
      for (const a of this.bundle(o, from)) {
        from.splice(from.indexOf(a), 1);
        if (to === this.s.bag) delete a.deposited;
        else if (a === o && a.folded) delete a.folded;
        to.push(a);
      }
    }
    if (from !== to || dest) HomeLife.lift(this, o);
    if (dest) o.bagId = dest.n;
    else delete o.bagId;
    return true;
  }
  equip(o) {
    if (!o || !this.s.bag.includes(o)) return false;
    const k = Stock.defs[o.i].slot;
    if (!k || k === 'tool' || k === 'bag') return false;
    const previous = this.equipped(k);
    if (!o.d && previous !== o) return this.fail('Repair this piece first.');
    // A wielded item is equipment, just like clothing. Free the new
    // item's volume first and only stow the old one if everything fits.
    const prevParent = o.bagId;
    delete o.bagId;
    if (previous) {
      const target = this.roomFor(previous);
      if (!target) {
        if (prevParent) o.bagId = prevParent;
        return this.fail('No space to stow ' + Stock.defs[previous.i].name + '.');
      }
      this.extinguish(previous);
      previous.bagId = target.n;
    }
    if (previous === o) delete this.s.kit[k];
    else this.s.kit[k] = o.n;
    this.emit('pack');
    return true;
  }
  brokenGear(o, preview = false) {
    // Torn bags lose waterproofing but still physically hold their load.
    if (!this.worn(o) || this.isBag(o)) return;
    delete this.s.kit[Stock.defs[o.i].slot];
    if (o.bagId) return;
    const target = this.roomFor(o);
    if (target) o.bagId = target.n;
    else if (!preview) {
      this.drop(o);
      this.log('No room for the broken ' + Stock.defs[o.i].name + '. Left on the ground.', 'warn');
    }
  }
  wearCost(o, mult = 1) {
    const k = Stock.materials[Stock.defs[o.i].material];
    return mult * k.useWear * Stock.wearRate(o) * (100 / o.q);
  }
  wear(o, mult = 1) {
    if (!o || !o.d) return;
    o.uses++;
    o.d = Math.max(0, o.d - this.wearCost(o, mult));
    if (!o.d) {
      if (o.lit) this.extinguish(o);
      this.log(Stock.defs[o.i].name + ' needs repair.', 'warn');
      this.brokenGear(o);
    }
  }
  change(p, f) {
    this.objectRevision++;
    this.trackFire(p, f);
    if (f?.k === 'tent') this.camps.add(p);
    else this.camps.delete(p);
    this.storedAt.delete(this.get(p));
    if (f?.items) this.storedAt.set(f, p);
    if (f) this.world.objects[p] = f;
    else delete this.world.objects[p];
    if (f) this.shelterStore(p, f);
    this.s.changes[p] = f;
    HomeLife.track(this, p, f);
  }
  get(p) {
    return this.world.objects[p];
  }
  beast(p) {
    return this.s.beasts.find((b) => b.p === p && b.hp > 0);
  }
  nearby(radius = 3, p = this.s.p) {
    const a = [];
    for (let i = -radius; i <= radius; i++)
      for (let j = -radius; j <= radius; j++) {
        const q = p + i + j * Coast.W;
        if (this.hiddenIndoor?.[q] && p === this.s.p && this.lotAt(q) !== this.lotAt()) continue;
        if (this.get(q) && Coast.range(p, q) <= radius) a.push([q, this.get(q)]);
      }
    return a.sort((a, b) => Coast.dist(p, a[0]) - Coast.dist(p, b[0]));
  }
  boosted(action, r = 3) {
    return this.nearby(r).some(
      ([q, f]) => f.action === action && f.up && (action !== 'fire' || this.fireReaches(q))
    );
  }
  near(action, r = 3, p = this.s.p) {
    return this.nearby(r, p).find(
      ([q, f]) => f.action === action && (action !== 'fire' || this.fireReaches(q, p))
    );
  }
  // Found gear and old saves have an implicit factory cell. Give it a
  // serial only when it actually leaves the device. Null is an empty slot.
  cellSlot(o) {
    return !!o && (Stock.cellDevice(o) || o === this.s.places?.net || o === this.s.restorations?.sites?.light);
  }
  hasCell(o) {
    return this.cellSlot(o) && o.fittedCell !== null && (o.key !== 'light' || !!o.fittedCell);
  }
  cellId(o) {
    return this.hasCell(o) ? (o.fittedCell?.n ?? -1) : 0;
  }
  deviceCharge(o) {
    if (!this.hasCell(o)) return 0;
    // Keep each existing clock authoritative, including time on a lit lamp.
    let charge = o.battery ?? 100;
    if (o.i === 'wireless') charge = o.power ?? 100;
    if (o.i === 'handlamp') {
      const full = Stock.burnMinutes(o);
      charge = (o.lanternUntil ? o.lanternUntil - this.s.t : o.remainingLight ?? full) * 100 / full;
    }
    if (o.k === 'relay') charge = ((o.powerUntil || 0) - this.s.t) / 144;
    return Math.max(0, Math.min(100, charge));
  }
  fitCell(o, cell) {
    if (cell) {
      delete cell.testSupply;
      delete cell.deposited;
      delete cell.bagId;
      cell.t = this.s.t;
    }
    delete o.testSupply;
    o.fittedCell = cell;
    const charge = cell ? Stock.cellCharge(cell) : 0;
    if (o.i === 'wireless') o.power = charge;
    else if (o.i === 'handlamp') {
      delete o.lanternUntil;
      o.remainingLight = Stock.burnMinutes(o) * charge / 100;
      this.homeSight = null;
    } else if (o.k === 'relay') o.powerUntil = this.s.t + 144 * charge;
    else o.battery = charge;
  }
  detachCell(o) {
    if (!this.hasCell(o)) return;
    const cell = o.fittedCell || this.create('cell', 'Factory cell', o.q ?? 90, 100, 0, false);
    cell.cellCharge = this.deviceCharge(o);
    cell.t = this.s.t;
    this.fitCell(o, null);
    return cell;
  }
  cellSupply(n = null, device = null) {
    let best;
    const check = (items) => {
      for (const a of items) {
        if (a.i !== 'cell' || (n != null && a.n !== n) || !a.d || !Stock.cellCharge(a) ||
            this.reserved(a, items)) continue;
        if (!best || Stock.cellCharge(a) > Stock.cellCharge(best)) best = a;
        if (n != null || Stock.cellCharge(best) === 100) return true;
      }
    };
    if (check(this.s.bag)) return best;
    const carried = best;
    for (const [p, f] of this.stores()) if (check(this.storeItems(p, f))) break;
    // Taking a fuller cell from storage can cost extra space or weight.
    // A direct exchange with a carried spare still fits in a full bag.
    if (device && carried && best !== carried && this.cellSpaceError(device, best)) return carried;
    return best;
  }
  cellReturnBag(next) {
    // A carried spare frees exactly one cell's worth of space in its own bag.
    const bags = this.containers();
    if (next && this.s.bag.includes(next)) {
      const source = bags.find((bag) => bag.n === next.bagId);
      if (source) return source;
    }
    return bags.find((bag) => {
      const { used, capacity } = this.bagLoad(bag);
      return used + Stock.defs.cell.v <= capacity;
    });
  }
  cellSpaceError(o, next, bag = this.cellReturnBag(next)) {
    const had = this.hasCell(o), fromBag = this.s.bag.includes(next);
    // A fitted cell is part of the device mass. Only a loose cell takes
    // extra bag volume. Check the net change before touching either item.
    const loose = Number(had) - Number(fromBag);
    const fitted = this.s.bag.includes(o) ? Number(!!next) - Number(had) : 0;
    if (had && !bag)
      return this.equipped('bag') ? 'Make room for the removed cell in a bag.' : 'Equip a bag to hold the removed cell.';
    if (loose + fitted > 0 && this.grams(this.s.bag) + Stock.defs.cell.m > this.maxKg * 1000)
      return 'The extra cell would be too heavy.';
    return '';
  }
  changeCell(o, next = null) {
    if (!this.cellSlot(o) || (next && this.cellSupply(next.n) !== next))
      return this.fail('That device or cell is unavailable.');
    if (!this.hasCell(o) && !next) return this.fail('The slot is already empty.');
    const bag = this.cellReturnBag(next);
    const error = this.cellSpaceError(o, next, bag);
    if (error) return this.fail(error);
    if (next) this.remove(next);
    const old = this.detachCell(o);
    if (next) this.fitCell(o, next);
    if (old) {
      old.bagId = bag.n;
      this.s.bag.push(old);
    }
    this.emit('pack');
    return true;
  }
  deviceCell(p, n, expected, replacement) {
    if (![p, n, expected, replacement].every(Number.isSafeInteger) || n < 0 || replacement < 0) return false;
    let o, fixture;
    if (p === -1) o = this.item(n);
    else if (p === -2) {
      // A receiver on a shelf can be operated anywhere in its own base.
      o = Airwaves.receiver(this);
      if (o?.n !== n) return false;
    } else {
      if (p < 0 || p >= this.world.ground.length || Coast.range(p, this.s.p) > 1 ||
          !this.visible(p) || !this.canAlter(p)) return false;
      const dial = this.s.coast?.posts?.[p]?.dial;
      if (dial && dial.n === n) o = dial;
      else {
        fixture = this.get(p);
        if (!fixture || fixture.lock || fixture.cargo) return false;
        if (!n) o = fixture;
        else o = this.usableItem(n, p);
        if (!o && HomeLife.canReach(this, p)) o = fixture.items?.find((a) => a.n === n && a.displaySlot);
        if (fixture.items) this.freshen(fixture);
      }
    }
    if (!Stock.cellDevice(o) || expected !== this.cellId(o)) return this.fail('That device or cell has moved.');
    const next = replacement ? this.cellSupply(replacement) : null;
    if (replacement && !next) return this.fail('That spare cell is unavailable.');
    if (!this.changeCell(o, next)) return false;
    if (fixture) this.change(p, fixture);
    if (o.i === 'lamp' || o.i === 'handlamp') this.reveal();
    return true;
  }
  chargerAt(p) {
    if (!Number.isInteger(p) || p < 0 || p >= this.world.ground.length ||
        Coast.range(p, this.s.p) > 1 || !this.visible(p) || !this.canAlter(p)) return;
    const f = this.get(p);
    if (f?.built && f.k === 'charger' && !f.cargo && !f.lock) return f;
  }
  // Offer the closest-to-full cell in the bag first, then the nearest
  // shared supply store. A click always identifies one particular cell.
  chargerSource(n = null) {
    const find = (items, p) => {
      let o;
      for (const a of items) {
        if (a.i !== 'cell' || (n != null && a.n !== n) || a.d <= 0 ||
            Stock.cellCharge(a) >= 100 || this.reserved(a, items)) continue;
        if (!o || Stock.cellCharge(a) > Stock.cellCharge(o)) o = a;
      }
      if (o) return { o, p };
    };
    const carried = find(this.s.bag, -1);
    if (carried) return carried;
    for (const [p, f] of this.stores()) {
      const source = find(this.storeItems(p, f), p);
      if (source) return source;
    }
  }
  chargeSocket(p, socket, n, insert) {
    const f = this.chargerAt(p);
    if (!f || (socket !== 1 && socket !== 2) || !Number.isSafeInteger(n) ||
        n <= 0 || typeof insert !== 'boolean') return false;
    const present = f.items.find((o) => o.socket === socket);
    this.freshen(f);
    if (insert) {
      if (present || f.items.length >= 2) return this.fail('That slot is occupied.');
      const source = this.chargerSource(n);
      if (!source) return this.fail('That cell is no longer available.');
      const { o, p: at } = source;
      const store = at === -1 ? null : this.get(at);
      if (store) this.freshen(store);
      if (!this.moveItem(o, null, store ? store.items : this.s.bag, f.items)) return false;
      delete o.deposited;
      o.socket = socket;
      if (store) this.change(at, store);
    } else {
      if (!present || present.i !== 'cell' || present.n !== n) return this.fail('That cell has moved.');
      const bag = this.roomFor(present, f.items) || this.equipped('bag');
      if (!this.moveItem(present, bag, f.items)) return false;
      delete present.socket;
    }
    this.change(p, f);
    this.emit('pack');
    return true;
  }
  // A claimed building shares supplies throughout its footprint. Away from
  // home a searched cabinet contributes only items deliberately left there.
  // Ground piles, unsearched furniture and other people's stores stay separate.
  storeItems(p, f) {
    if (!f?.items?.length || f.k === 'clothesRack' || f.k === 'charger' || f.lock || !this.canAlter(p)) return [];
    if (f.action === 'store') return f.items;
    if (!f.pool || !f.opened || !Stock.cabinets.includes(f.k)) return [];
    return this.baseAt(p) ? f.items : f.items.filter((o) => o.deposited);
  }
  stores() {
    const here = this.s.p;
    const places = new Map(this.nearby(4));
    if (this.baseAt()) {
      for (const p of this.lotAt().tiles) {
        const f = this.get(p);
        if (f?.items?.length) places.set(p, f);
      }
    }
    return [...places]
      .filter(([p, f]) => this.storeItems(p, f).length)
      .sort(([a], [b]) => Coast.dist(here, a) - Coast.dist(here, b));
  }
  stock() {
    const a = [...this.s.bag];
    for (const [p, f] of this.stores()) {
      this.freshen(f);
      a.push(...this.storeItems(p, f));
    }
    return a;
  }
  remove(o) {
    if (!o) return;
    this.clearSlot(o);
    const items = this.s.bag.includes(o)
      ? this.s.bag
      : this.stores().find(([p, f]) => this.storeItems(p, f).includes(o))?.[1].items;
    if (!items) return;
    items.splice(items.indexOf(o), 1);
    if (this.isBag(o))
      for (const child of this.contents(o, items)) {
        if (o.bagId) child.bagId = o.bagId;
        else {
          delete child.bagId;
          if (items === this.s.bag && !this.isBag(child)) {
            const target = this.roomFor(child);
            if (target) child.bagId = target.n;
            else this.drop(child);
          }
        }
      }
    delete o.bagId;
  }
  // Previews use the same individual copies as crafting, even for a partial
  // list. A recipe panel can reuse one stock snapshot across all its rows.
  reserved(o, stock = this.s.bag) {
    return !!(
      o.protected ||
      o.displaySlot ||
      (o.bagId > 0 && this.parents(o, stock).some((a) => a.protected || a.displaySlot))
    );
  }
  available(o, stock = this.s.bag) {
    return o.d > 0 && (o.i !== 'cell' || Stock.cellCharge(o) === 100) &&
      !this.worn(o) && !this.reserved(o, stock);
  }
  materials(req, exclude = null, stock = this.stock()) {
    const result = [];
    for (const [i, n] of Object.entries(req)) {
      const parts = stock
        .filter((o) => o.i === i && o !== exclude && this.available(o, stock))
        .sort(
          (a, b) => (a.traits?.length || 0) - (b.traits?.length || 0) || Stock.quality(b) - Stock.quality(a)
        )
        .slice(0, n);
      result.push(...parts);
    }
    return result;
  }
  ingredients(req, exclude = null, stock = this.stock(), serials = null) {
    // A preview only grants permission to spend those exact pieces. Recheck
    // counts, protection and location against the live stock at commit time.
    if (serials != null) {
      if (!Array.isArray(serials) || new Set(serials).size !== serials.length) return null;
      const remaining = new Map(Object.entries(req));
      const parts = [];
      for (const n of serials) {
        const o = stock.find((a) => a.n === n);
        if (!o || o === exclude || !this.available(o, stock) || !remaining.get(o.i)) return null;
        remaining.set(o.i, remaining.get(o.i) - 1);
        parts.push(o);
      }
      return [...remaining.values()].every((n) => n === 0) ? parts : null;
    }
    const parts = this.materials(req, exclude, stock);
    return parts.length === Object.values(req).reduce((total, n) => total + n, 0) ? parts : null;
  }
  hasFire(r = 3) {
    return this.fireMinutes(this.s.p, r) > 0;
  }
  station(at) {
    if (Almanac.stations[at]) return !!this.near(Almanac.stations[at]);
    return at === 'Fire'
      ? this.hasFire()
      : at === 'Bench'
        ? !!(this.near('bench') || this.tool('toolkit'))
        : true;
  }
  spill(items, p = this.s.p) {
    const pos = [p, ...Coast.neighbours(p)].find((q) => !this.get(q) || this.get(q).k === 'pile') ?? p;
    let f = this.get(pos);
    if (!f || f.k !== 'pile') {
      f = { k: 'pile', items: [], wet: 24, under: f || null };
      this.change(pos, f);
    }
    this.freshen(f);
    f.items.push(...items);
    return pos;
  }
  give(o) {
    const from = [o];
    const dest = this.isBag(o) ? null : this.roomFor(o, from) || this.equipped('bag');
    const error = this.moveError(o, dest, from);
    if (!error) return this.moveItem(o, dest, from);
    delete o.folded;
    this.spill([o]);
    this.log(error + ' Left ' + Stock.defs[o.i].name + ' on the ground.', 'warn');
    return false;
  }
  storedWet(o, f) {
    if (!Stock.storageDamp(f) || Stock.waterproof(o) || this.bagCover(o, f.items || [])) return 0;
    return f.wet;
  }
  freshen(f) {
    if (!f.items) f.items = [];
    // HomeLife ages hanging garments continuously, including in a lost cart.
    if (f.k === 'clothesRack') return;
    this.settleDrying(f);
    for (const o of f.items) ItemEffects.advance(o, this.s.t, this.itemEnvironment(o, null, f));
  }
  hull(o) {
    if (this.ground !== 'w') return false;
    const moving = this.bundle(o);
    const floating = (a) => a.i === 'raft' && a.d > 0;
    return moving.some(floating) && !this.s.bag.some((a) => floating(a) && !moving.includes(a));
  }
  drop(o) {
    const dropped = [];
    if (!this.moveItem(o, null, this.s.bag, dropped)) return false;
    this.spill(dropped);
    this.emit('pack');
    return true;
  }
  take(p, n, dest) {
    const f = this.get(p);
    if (f?.k === 'clothesRack' || f?.k === 'charger') return false;
    const o = f?.items?.find((item) => item.n === n);
    if (!o) return false;
    this.freshen(f);
    if (!dest && !this.isBag(o)) dest = this.roomFor(o, f.items) || this.equipped('bag');
    if (!this.moveItem(o, dest, f.items)) return false;
    this.updateStorage(p, f);
    this.emit('loot');
    return true;
  }
  // A collapse is the only source of a lost pack. A dropped backpack is
  // just an item in a ground pile. Legacy solo packs have no owner ID.
  lostPack(p) {
    const f = this.openStorage(p);
    if (f?.k !== 'bag' || !f.items.length || !this.s.piles.includes(p)) return;
    if (this.s.rules?.coop || f.packOwner != null) {
      if (!this.s.survivorId || f.packOwner !== this.s.survivorId) return;
    }
    return f;
  }
  recoverPack(p, first) {
    const f = this.lostPack(p);
    // A second fall can cover the first pack on the same square. Reject
    // stale clicks instead of accidentally taking the layer underneath.
    if (!f || f.items[0].n !== first) return this.fail('That lost pack is no longer in reach.');
    this.freshen(f);
    let taken = 0;
    // Older lost packs may contain whole bags. Bring them back intact
    // before trying individual pieces that can still fit elsewhere.
    const roots = f.items.filter((o) => this.isBag(o) && !o.bagId);
    roots.sort((a, b) => Stock.effective(b, 'litres') - Stock.effective(a, 'litres'));
    for (const o of roots) {
      if (this.containers().length >= this.bagLimit) break;
      if (this.moveError(o, null, f.items)) continue;
      const amount = this.bundle(o, f.items).length;
      if (this.moveItem(o, null, f.items)) taken += amount;
    }
    // Restore the original assignments first. A player may have changed
    // bags or picked up new supplies since the fall.
    if (f.recoveryBags) {
      const bags = this.containers();
      for (const o of [...f.items]) {
        const dest = bags.find((b) => b.n === f.recoveryBags[o.n]);
        if (dest && !this.moveError(o, dest, f.items) && this.moveItem(o, dest, f.items)) taken++;
      }
    }
    for (const o of [...f.items]) {
      const dest = this.roomFor(o, f.items);
      if (dest && this.moveItem(o, dest, f.items)) taken++;
    }
    const left = f.items.length;
    if (!taken) return this.fail('Nothing fits. Free up weight or space, or take individual items.');
    this.updateStorage(p, f);
    const message = 'Recovered ' + taken + (taken === 1 ? ' item.' : ' items.');
    this.log(message + (left ? ' ' + left + ' left here. Check your bag and carrying capacity.' : ''), 'loot');
    return true;
  }
  stash(p, o, dest = null) {
    const f = this.get(p);
    if (!f || f.k === 'clothesRack' || f.k === 'charger' || f.k === 'tent' || (!f.items && f.action !== 'store')) return false;
    this.freshen(f);
    if (!this.moveItem(o, dest, this.s.bag, f.items)) return false;
    if (f.pool && Stock.cabinets.includes(f.k)) {
      for (const piece of this.bundle(o, f.items)) piece.deposited = true;
    }
    this.change(p, f);
    this.emit('pack');
    return true;
  }
  // Only the item's direct effects belong in the preview. Looking at supplies
  // in a bag must never roll the next illness check.
  previewUse(o) {
    const d = o && Stock.defs[o.i];
    if (!d?.use || o.i === 'flare' || (d.cat === 'Aid' && !o.d)) return null;
    return this.consumedVitals(o, d.cat === 'Food' && (o.d <= 0 || d.risk >= 100));
  }
  consumedVitals(o, sickens) {
    const s = this.s,
      q = 0.36 + 0.64 * Stock.quality(o),
      after = {};
    for (const k of ['hp', 'water', 'energy', 'hunger', 'bleed', 'sick']) {
      const delta = Stock.nutrition(o, k, q);
      if (delta)
        after[k] = k === 'bleed' || k === 'sick' ? Math.max(0, s[k] - delta) : Stock.clamp(s[k] + delta);
    }
    if (sickens) after.sick = Stock.clamp((after.sick ?? s.sick) + 36);
    if (['tea', 'stew', 'porridge', 'supper'].includes(o.i)) after.heat = Stock.clamp(s.heat + 25);
    return after;
  }
  // Physical access is narrower than crafting access. Use only a searched
  // container in reach, even if the rest of this building shares materials.
  openStorage(p) {
    if (
      !Number.isInteger(p) ||
      p < 0 ||
      p >= this.world.ground.length ||
      Coast.range(this.s.p, p) > 1 ||
      !this.visible(p)
    )
      return;
    const f = this.get(p);
    if (!f || f.lock || f.cargo || f.k === 'clothesRack' || f.k === 'charger' || !Array.isArray(f.items)) return;
    if (f.pool && !f.opened) return;
    if (
      f.action === 'store' ||
      f.pool ||
      ['pile', 'corpse', 'bag'].includes(f.k) ||
      f.built ||
      f.action === 'offline' ||
      HomeLife.capacity(f) ||
      this.harvestWait(f) != null
    )
      return f;
  }
  usableItem(n, p = -1) {
    if (!Number.isSafeInteger(n) || n <= 0) return;
    if (p === -1) return this.item(n);
    const items = this.openStorage(p)?.items;
    const o = items?.find((a) => a.n === n);
    // Follow the whole chain to a real bag in this fixture. Refuse a
    // dangling parent or cycle without exposing the contents of other bags.
    if (o?.bagId && (this.parents(o, items).at(-1) || o).bagId) return;
    return o;
  }
  destroySpoiled(n, p = -1) {
    const o = this.usableItem(n, p);
    if (!o) return this.fail('That item has moved.');
    const f = p === -1 ? null : this.get(p);
    if (f) this.freshen(f);
    if (!Stock.defs[o.i].hours || o.d !== 0) return this.fail('Only spoiled food can be destroyed.');
    if (this.reserved(o, f ? f.items : this.s.bag)) return this.fail('Remove protection first.');
    if (f) {
      f.items.splice(f.items.indexOf(o), 1);
      this.updateStorage(p, f);
    } else this.remove(o);
    this.emit('pack');
    return true;
  }
  study(n, p = -1) {
    const o = this.usableItem(n, p);
    if (o?.i !== 'manual' || o.studied) return this.fail('The manual has moved or already been studied.');
    if (this.s.benchNotes) return this.fail('Use your current notes at the bench first.');
    o.studied = true;
    if (p !== -1) this.change(p, this.get(p));
    this.advance(90);
    this.s.benchNotes = true;
    this.log('Service notes · Next bench project gains 15 grade.', 'discovery');
    return true;
  }
  use(o, p = -1) {
    if (!o || this.usableItem(o.n, p) !== o) return false;
    const f = p === -1 ? null : this.get(p);
    if (f) this.freshen(f);
    if (o.i === 'mug') return HomeLife.useMug(this, o, 'sip', p);
    const s = this.s,
      d = Stock.defs[o.i],
      hp = s.hp,
      bleeding = s.bleed,
      falls = s.falls;
    if (!d.use || (d.cat === 'Aid' && !o.d)) return false;
    if (o.i === 'flare') {
      for (const b of s.beasts)
        if (Coast.range(b.p, s.p) < 12) {
          b.scared = 25 + (o.bonuses?.scare || 0);
          b.anger = 0;
        }
      this.log('The flare scattered nearby animals.', 'alarm');
    } else {
      const sickens = d.cat === 'Food' && (o.d <= 0 || this.random() * 100 < (d.risk || 0));
      Object.assign(s, this.consumedVitals(o, sickens));
      if (!sickens) Meals.eat(this, o);
      if (sickens) this.log('Stomach cramps. Sleep warm and dry, or use tablets or resin salve.', 'hurt');
      this.emit(d.use === 'Drink' ? 'drink' : 'eat');
    }
    if (f) {
      // Harvested foods and loose ground items are not crafting stock.
      // Remove the exact serving in place, without a temporary transfer.
      f.items.splice(f.items.indexOf(o), 1);
      this.updateStorage(p, f);
    } else this.remove(o);
    this.advance(2);
    const gained = Math.round(s.hp) - Math.round(hp);
    if (falls === s.falls && ((d.cat === 'Aid' && o.i !== 'flare') || gained > 0)) {
      const note = [
        gained > 0 ? '+' + gained + ' health' : '',
        bleeding >= 1 && s.bleed < 1 ? 'Bleeding stopped' : '',
      ]
        .filter(Boolean)
        .join(' · ');
      if (note) this.log((o.dish || d.name) + ' · ' + note);
    }
    return true;
  }
  updateStorage(p, f) {
    if (!f.items.length && ['pile', 'corpse', 'bag'].includes(f.k)) {
      this.change(p, f.under || null);
      if (f.under?.k !== 'bag') {
        this.s.piles = this.s.piles.filter((q) => q !== p);
        if (f.k === 'bag' && this.s.pin === p) this.s.pin = null;
      }
    } else this.change(p, f);
  }
  treatment(o) {
    return ['steel', 'iron', 'copper', 'electrical'].includes(Stock.defs[o.i].material) ? 'oil' : 'resin';
  }
  treat(o) {
    if (
      !this.s.bag.includes(o) ||
      !Stock.defs[o.i].slot ||
      Stock.waterproof(o) ||
      Stock.rainShell(o) ||
      o.seal > this.s.t
    )
      return false;
    const agent = this.treatment(o),
      supply = this.ingredients({ [agent]: 1 });
    if (!supply) return this.fail('Missing ' + Stock.defs[agent].name + '.');
    this.remove(supply[0]);
    o.w = 0;
    o.seal = this.s.t + 4320;
    this.advance(8);
    this.log('Sealed ' + Stock.defs[o.i].name + ' against water.', 'repair');
    return true;
  }
  repairCost(o) {
    const k = Stock.defs[o.i].material;
    const i =
      o.i === 'lamp'
        ? 'wire'
        : k === 'wood'
          ? 'wood'
          : k === 'rubber'
            ? 'rubber'
            : ['cotton', 'wool', 'hide', 'polymer'].includes(k)
              ? 'cloth'
              : 'scrap';
    return { [i]: 1 };
  }
  repair(o) {
    if (o.d >= 99) return this.fail('Already in working order.');
    const mend = Stock.rainShell(o) && !Stock.waterproof(o);
    const need = this.ingredients(this.repairCost(o), o);
    if (!need) return this.fail('Missing repair material.');
    this.remove(need[0]);
    const tool = this.tool('toolkit');
    o.d = Math.min(100, o.d + 35 + Stock.quality(need[0]) * 22 + (tool || this.boosted('bench') ? 24 : 0));
    if (Stock.waterproof(o)) o.w = 0;
    o.repairs++;
    if (tool && tool !== o) this.wear(tool);
    this.advance(15);
    const result = !mend
      ? ''
      : Stock.waterproof(o)
        ? ' The seams are watertight again.'
        : ' The seams still leak. Use another canvas strip.';
    this.log('Repaired ' + Stock.defs[o.i].name + '.' + result, 'repair');
    return true;
  }
  recycle(o) {
    if (this.reserved(o)) return this.fail('Unprotect this item before stripping it.');
    if (this.isBag(o) && this.contents(o).length) return this.fail('Empty the bag before stripping it.');
    if (this.hull(o)) return this.fail('Reach land before leaving the boat.');
    const parts = Stock.defs[o.i].recycle;
    if (!parts) return false;
    this.remove(o);
    const cell = this.detachCell(o);
    if (cell) this.give(cell);
    const recovered = new Set(o.traits);
    for (const i of parts) {
      if (i === 'cell' && Stock.cellDevice(o)) continue;
      const piece = this.create(
        i,
        'Stripped ' + Stock.defs[o.i].name,
        o.q * 0.85,
        Math.max(30, o.d * 0.86),
        o.w,
        false
      );
      // Recover a matching property only once, never roll new ones by stripping.
      if (Stock.colourSource(o) === i && Stock.shade(o)) piece.colour = o.colour;
      const keep = [...recovered].filter((trait) => Traits.pools[i]?.includes(trait));
      if (keep.length) {
        piece.traits = keep;
        for (const key of keep) recovered.delete(key);
      }
      this.give(piece);
    }
    this.advance(8);
    this.emit('craft');
    return true;
  }
  project(r, items, site = this.stationTile(r.at, r.time), notes = this.s.benchNotes) {
    const grade = items ? items.reduce((a, o) => a + Stock.quality(o), 0) / items.length : 0;
    const station = site == null ? null : this.get(site);
    const bench = r.at === 'Bench' && station?.up;
    const smoke = ['jerky', 'smoked'].includes(r.i) && station?.action === 'fire' && station.up;
    const speed = station?.bonuses?.batchTime || 0;
    return {
      time: Math.ceil((bench ? (r.time * 2) / 3 : r.time) * (1 - speed / 100)),
      n: smoke ? r.n * 2 : r.n,
      colour: Stock.craftColour(r, items),
      q: Math.round(
        Math.min(125, 55 + grade * 50 + (r.at === 'Bench' && notes ? 15 : 0) + (bench ? 12 : 0))
      ),
    };
  }
  batchLimit(j) {
    const r = Number.isInteger(j) && Stock.plans[j];
    if (!r) return 0;
    // One co-op work order can name at most 128 individual inputs.
    const parts = Object.values(r.req).reduce((sum, n) => sum + n, 0);
    return Math.min(100, Math.floor(128 / parts));
  }
  craftBatch(j, count = 1, serials = null, stock = null) {
    if (!Number.isInteger(count) || count < 1 || count > this.batchLimit(j)) return null;
    stock ??= this.stock();
    const r = Stock.plans[j];
    const req = Object.fromEntries(Object.entries(r.req).map(([i, n]) => [i, n * count]));
    const items = this.ingredients(req, null, stock, serials);
    const tile = this.stationTile(r.at, r.time, count);
    const cost = (Almanac.watts[r.at] || 0) * count;
    // Split each ingredient in selection order. Each run inherits only its
    // own parts, even when a player has picked different colours or grades.
    const runs = items ? Array.from({ length: count }, () => []) : [];
    const used = {};
    for (const o of items || []) {
      const index = used[o.i] || 0;
      runs[Math.floor(index / r.req[o.i])].push(o);
      used[o.i] = index + 1;
    }
    const projects = runs.map((parts, i) => this.project(r, parts, tile, i === 0 && this.s.benchNotes));
    const unit = projects[0] || this.project(r, null, tile);
    const time = unit.time * count;
    const tools = [];
    let error = '';
    if (!this.station(r.at)) error = 'Requires a nearby ' + r.at.toLowerCase() + '.';
    else if (Meals.needs(r) && !Meals.vessel(this, stock)) error = 'Bring a usable frying pan or stoneware pot.';
    else if (cost && tile == null) error = 'Supply live power or charge the building’s batteries.';
    else if (!items) error = 'Materials missing or in use.';
    else if (r.at === 'Fire' && tile == null) error = 'Add fuel to keep the fire lit for the whole recipe.';
    else if (r.at === 'Bench' && tile == null) {
      // A roll may break on its final use. Check all uses before spending
      // anything, switching to the next working roll as usual.
      for (const o of this.s.bag) {
        if (o.i !== 'toolkit' || items.includes(o)) continue;
        for (let d = o.d; d > 0 && tools.length < count; d -= this.wearCost(o)) tools.push(o);
        if (tools.length === count) break;
      }
      if (tools.length < count) error = 'Repair the tool roll or use a nearby bench.';
    }
    return { req, items, runs, projects, n: unit.n * count, time, cost, tile, tools, error };
  }
  craft(j, serials = null, count = 1) {
    const batch = this.craftBatch(j, count, serials);
    if (!batch) return false;
    if (batch.error) return this.fail(batch.error);
    if (batch.cost && !this.drawPower(batch.tile, batch.cost)) return this.fail('Insufficient power.');
    const r = Stock.plans[j];
    if (r.at === 'Bench') delete this.s.benchNotes;
    for (const o of batch.items) this.remove(o);
    for (const tool of batch.tools) this.wear(tool);
    const falls = this.s.falls;
    this.advance(batch.time);
    // Time and materials were committed. Let the UI save and show the
    // collapse instead of manufacturing the order at the recovery site.
    if (falls !== this.s.falls) {
      delete this.s.lastCraft;
      this.log('Crafting interrupted.', 'warn');
      return true;
    }
    // Keep the exact batch on the survivor's snapshot. A shared serial
    // counter can move again before a guest's crafting animation finishes.
    const ids = [];
    let note = [];
    for (const [i, items] of batch.runs.entries()) {
      const project = batch.projects[i];
      const result = Traits.preview(r, items);
      if (count === 1) {
        const outcome = Traits.describe(result);
        note = outcome.length ? outcome : result.traits.map(Traits.label);
      }
      for (let z = 0; z < project.n; z++) {
        const thing = this.create(r.i, 'Crafted at ' + this.location(), project.q, 100, 0, false);
        Traits.apply(thing, result);
        if (Stock.cellDevice(thing)) {
          const cell = items.filter((o) => o.i === 'cell')[z];
          if (cell) this.fitCell(thing, cell);
        }
        Meals.finish(thing, r);
        if (thing.i === 'plank' || thing.i === 'handle') {
          const source = items.find((o) => o.species);
          if (source) Landmarks.timber(thing, source.species, source.finish);
        }
        if (project.colour) {
          thing.colour = project.colour;
          thing.colourFrom = Stock.colourPiece(r, items).n;
        }
        thing.from = items.map(Traits.reference).join(', ');
        this.give(thing);
        ids.push(thing.n);
      }
    }
    this.s.lastCraft = { key: j, ids };
    this.s.crafted += batch.n;
    this.log(
      'Made ' +
        (Meals.recipe(r)?.[0] || Stock.defs[r.i].name) +
        (batch.n > 1 ? ' ×' + batch.n : '') +
        (note.length ? ' · ' + note.join(' · ') : '.'),
      'craft'
    );
    return true;
  }
  buildSites(lot = null, k = null) {
    // Placement can reach the four diagonals as well as walking directions.
    const sites = [];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const p = this.s.p + dx + dy * Coast.W;
        if (p >= 0 && p < this.world.ground.length && this.canBuild(p, lot, k)) sites.push(p);
      }
    }
    return sites;
  }
  canBuild(p, lot = null, k = null) {
    return Coast.range(p, this.s.p) === 1 && this.visible(p) && this.placementClear(p, lot, k);
  }
  placementClear(p, lot = null, k = null) {
    return (
      Number.isInteger(p) &&
      p >= 0 &&
      p < this.world.ground.length &&
      (!lot || this.lotAt(p) === lot) &&
      this.canAlter(p) &&
      !this.otherSurvivorAt?.(p) &&
      !this.blocksExit(p) &&
      !Restoration.occupies(this, p) &&
      !this.s.coast?.parcels[p] &&
      !this.get(p) &&
      !this.beast(p) &&
      this.fittingSite(k, p)
    );
  }
  build(k, p, lot = null, serials = null) {
    if (lot && (this.lotAt(p) !== lot || this.lotAt() !== lot))
      return this.fail('Choose a space inside this building.');
    const plan = Stock.structures[k],
      items = this.ingredients(plan[2], null, this.stock(), serials);
    if (!items) return this.fail('Missing supplies.');
    if (!this.canAlter(p)) return this.fail('This building is occupied.');
    if (this.blocksExit(p)) return this.fail('Leave a route through the doorway.');
    if (!this.canBuild(p, lot, k)) return this.fail(this.placementHint(k));
    items.forEach((o) => this.remove(o));
    this.change(
      p,
      Traits.apply(
        {
          k,
          action: Stock.cabinets.includes(k) ? 'store' : k,
          items: [],
          built: true,
          // The first log forms the hearth, the second is its first fuel.
          ...(k === 'fire' ? { fireUntil: this.s.t + this.logMinutes(items[1], null) } : {}),
          last: ['garden', 'net'].includes(k) ? this.s.t : null,
        },
        Traits.preview({ k }, items)
      )
    );
    this.service(p, this.get(p));
    if (k === 'relay') this.fitCell(this.get(p), items.find((o) => o.i === 'cell'));
    this.s.built++;
    this.advance(24);
    this.log(plan[0] + ' built.', 'craft');
    return true;
  }
  improve(p) {
    const f = this.get(p),
      r = Stock.improvements[this.fittingKind(f)];
    const block = this.upgradeBlock(p);
    if (block) return this.fail(block + '.');
    const input = this.ingredients(r[1]);
    if (!input) return this.fail('Missing upgrade components.');
    this.freshen(f);
    input.forEach((o) => this.remove(o));
    if (f.k === 'bed' && f.decor) {
      delete f.decor;
      f.action = 'bed';
    }
    f.up = true;
    if (f.k === 'chest') this.fitCell(f, input.find((o) => o.i === 'cell'));
    if (f.k === 'battery') f.expanded = true;
    this.change(p, f);
    this.advance(45);
    this.log(r[0] + ' complete.', 'goal');
    return true;
  }
  salvage(p) {
    const f = this.get(p);
    if (!this.canAlter(p)) return this.fail('This building is occupied.');
    if (f?.items?.length) return this.fail('Take the displayed items before stripping this piece.');
    if (!f?.decor || !Stock.fittings[f.k] || Coast.range(this.s.p, p) > 1) return false;
    const tool = this.tool('bar') || this.tool('cleaver') || this.tool('axe');
    if (!tool) return this.fail('Carry a wrecking bar or boarding axe.');
    this.change(p, null);
    const cell = this.detachCell(f);
    if (cell) this.give(cell);
    this.noise(9);
    this.wear(tool, 2);
    for (const i of Stock.fittings[f.k])
      this.give(
        this.create(
          i,
          'Stripped ' + f.k + ' at ' + this.location(),
          Math.floor(72 + 24 * this.random()),
          60 + Math.floor(this.random() * 30)
        )
      );
    this.advance(18);
    this.log('Stripped the ' + f.k + ' for parts.', 'repair');
    return true;
  }
  dismantle(p) {
    const f = this.get(p);
    if (!f?.built || f.items?.length) return this.fail('Empty this first.');
    if (f.action === 'bed' && this.homeBunk(p)) {
      this.s.home = this.world.start;
      delete this.s.homeBunk;
      this.log('Home moved back to the quay.', 'warn');
    }
    this.change(p, null);
    this.s.stations = this.s.stations.filter((q) => q !== p);
    const cell = this.detachCell(f);
    if (cell) this.give(cell);
    for (const [i, n] of Object.entries(Stock.structures[f.k][2])) {
      if (i === 'cell' && Stock.cellDevice(f)) continue;
      for (let j = 0; j < Math.ceil(n / 2); j++)
        this.give(this.create(i, 'Dismantled ' + f.k, 76, 70, 0, false));
    }
    this.advance(10);
    this.emit('repair');
    return true;
  }

  deliveryWait(f) {
    return Math.max(0, f.opened + 4320 - this.s.t);
  }
  canSearchAgain(f) {
    return !!(f.renew && f.opened && !f.items?.length && this.deliveryWait(f) === 0);
  }
  // Each unopened container has a stable roll independent of order of visit.
  search(p) {
    const f = this.get(p),
      s = this.s,
      z = this.world.site(p) >> 2;
    if (!f || f.k === 'clothesRack' || f.k === 'charger') return false;
    if (f.items?.length || (!f.pool && f.items)) {
      this.freshen(f);
      return true;
    }
    if (!f.pool) return false;
    if (f.items && !f.renew) return true;
    if (f.renew && f.opened && !this.canSearchAgain(f)) return true;
    const lock = f.lock;
    if (lock) {
      const pry =
        s.bag.find((o) => o.i === 'cutkey' && o.d > 0 && o.lock === p) ||
        this.tool('pick') ||
        s.bag.find((o) => o.i === 'key' && this.available(o)) ||
        this.tool('bar');
      if (!pry) return this.fail('Locked. Carry lock picks, a service key or a wrecking bar.');
      if (pry.i === 'key') this.remove(pry);
      else if (pry.i !== 'cutkey') this.wear(pry, 2);
      if (pry.i === 'bar') this.noise(10);
      f.lock = false;
    }
    const rng = Coast.rand(Coast.hash(s.seed + p + (f.opened || 0)));
    const pick = (pool) => pool[Math.floor(rng() * pool.length)];
    const lot = this.lotAt(p);
    const tier = Coast.danger(this.world, p);
    const modern = this.world.version >= 3;
    const qualityBand = modern ? tier : z;
    const kinds = f.bonus ? f.bonus.split(' ') : [];
    if (f.relief) {
      // The delivery route brings one small parcel per stop. Nothing in a
      // player's care is replaced, including anything left in the chest.
      kinds.push('water', pick(['oats', 'tins', 'biscuit', 'beans']), pick(['bandage', 'tea', 'cloth']));
    } else {
      for (let j = 0, n = 2 + Math.floor(rng() * 3) + (lock ? 2 : 0); j < n; j++) {
        if (modern && lot) {
          kinds.push(
            (lock && j === 0) || rng() < 0.014 * tier
              ? Districts.windfall(lot.kind, rng)
              : pick(Coast.pools[f.pool])
          );
        } else {
          kinds.push(pick(Coast.pools[(lock && j < 2) || rng() < 0.018 * qualityBand ? 'rich' : f.pool]));
        }
      }
    }
    // A one-off personal effect. Append after rolling the normal contents
    // so existing seeded finds keep their identities, grades and wetness.
    if (!f.opened && (f.k === 'suitcase' || f.k === 'desk')) {
      const cottage = f.k === 'suitcase' && f.pool === 'house' && this.world.site(p) === 2;
      if (cottage || Coast.hash(s.seed ^ p ^ 0x514d) % 4 === 0) kinds.push('watch');
    }
    // One was left behind at Home Quay. Occasionally another folded
    // blanket turns up amongst luggage and the linen in other houses.
    if (!f.opened && !f.renew && ['suitcase', 'cupboard'].includes(f.k)) {
      const cottage = f.k === 'suitcase' && f.pool === 'house' && this.world.site(p) === 2;
      if (cottage || (f.pool === 'house' && Coast.hash(s.seed ^ p ^ 0xc151) % 8 === 0)) kinds.push('blanket');
    }
    // Roll a second, independent reserve only on the first visit. It
    // leaves the ordinary item sequence on a previously saved map intact.
    const reserve =
      lot &&
      !f.renew &&
      !f.opened &&
      tier >= 2 &&
      !lot.owner &&
      (lock || f.k === 'locker' || Coast.hash(s.seed ^ p ^ 0x62a5) % 12 < tier - 1);
    if (reserve) {
      const roll = Coast.rand(Coast.hash(s.seed ^ p ^ 0x8335));
      kinds.push(Districts.windfall(lot.kind, roll));
      if (tier >= 5 && (lock || f.k === 'locker')) kinds.push(Districts.windfall(lot.kind, roll));
    }
    this.advance(lock ? 14 : 6);
    const origin =
      (lot && lot.key >= 200 && lot.landmark == null ? this.outName(lot.key - 200) : this.location(p)) +
      ' · ' +
      (f.relief ? 'Neighbourhood supplies' : (lot && modern ? lot.label + ' · ' : '') + Coast.names[f.k]);
    f.wet = f.relief || this.world.roofs[p] != null ? 0 : 36;
    f.items = kinds.map((i) => {
      const o = this.create(
        i,
        origin,
        66 + rng() * 33 + 3 * qualityBand + (lock ? 6 : 0),
        Math.min(100, 49 + rng() * 54 + 2 * qualityBand),
        Math.round(f.wet * rng())
      );
      if (Stock.defs[i].hours && f.k === 'fridge') o.d = Math.max(o.d, 85);
      // Provisions left behind at the flood have already been ageing. Outdoor
      // drift can be new, while the same tins may outlast the whole settlement.
      if (!f.renew && Stock.defs[i].hours) {
        o.b = o.t = 450;
        Stock.age(o, s.t, f.wet, f.k === 'fridge' ? 0.42 : 1);
      }
      return o;
    });
    if (f.shipment && !f.opened) North.supplies(this, f, origin);
    HistoryBook.find(this, p, f);
    // Roll after the existing manifest and personal finds. This bonus can
    // add to a container, never change the objects it would have yielded.
    if (!f.opened && !f.relief && Meals.active(this, 'supplies')) {
      const roll = Coast.rand(Coast.hash(s.seed ^ p ^ 0x63616665));
      const supplies = ['wire', 'cloth', 'bandage', 'cell', 'oil', 'parts'];
      if (roll() < 0.3)
        f.items.push(this.create(supplies[Math.floor(roll() * supplies.length)], origin, 103, 100));
    }
    f.opened = s.t;
    this.change(p, f);
    s.searches++;
    this.emit('loot');
    return true;
  }
  harvestWait(f) {
    const type = f.action || f.k;
    const period = { pump: 1440, bush: 2160, tree: 5760, rock: 5760 }[type] / (f.up ? 2 : 1);
    if (!period) return null;
    return f.last == null || f.items?.length ? 0 : Math.max(0, f.last + period - this.s.t);
  }
  harvest(p) {
    const f = this.get(p),
      s = this.s;
    const type = f.action || f.k,
      wait = this.harvestWait(f);
    if (wait == null) return false;
    if (f.items?.length) {
      this.freshen(f);
      return true;
    }
    if (wait > 0) return this.fail('Ready again in ' + Math.ceil(wait / 60) + ' h.');
    let list = [];
    if (type === 'tree') {
      const saw = this.tool('saw') || this.tool('cleaver') || this.tool('axe') || this.tool('billhook');
      if (!saw) return this.fail('Carry a saw, axe, cleaver or billhook to fell timber.');
      this.wear(saw);
      list = [
        ...Array(Stock.defs[saw.i].stats.chop + (saw.special === 'mill' ? 1 : 0)).fill('wood'),
        'resin',
      ];
      this.noise(7);
    } else if (type === 'bush') {
      list = ['berries', Coast.pools.nature[Math.floor(this.random() * Coast.pools.nature.length)]];
    } else if (type === 'rock') list = ['brick', 'scrap'];
    else list = ['water', 'water', 'water'];
    if (f.up && type === 'pump') list.push('water', 'water');
    if (type === 'pump' && f.bonuses?.bottles) list.push('water');
    if (type === 'bush' && this.random() < 0.12) list.push('herb');
    this.advance(type === 'tree' ? 24 : type === 'pump' ? 3 : 9);
    f.last = s.t;
    f.items = list.map((i) => this.create(i, 'Gathered at ' + this.location(), 96, 100));
    if (type === 'tree' && this.world.services) {
      const typeOfWood = Landmarks.species(this, p);
      for (const o of f.items) if (o.i === 'wood') Landmarks.timber(o, typeOfWood);
    }
    f.wet = 28;
    this.change(p, f);
    this.emit('loot');
    return true;
  }
  fill() {
    if (!this.onWater()) return this.fail('Stand at the water’s edge.');
    this.advance(3);
    this.give(this.create('brine', 'Channel at ' + this.location(), 96, 100));
    this.log('Filled a bottle with ditch water.', 'loot');
    return true;
  }
  bedTeas(preview = false) {
    const drink = (o) => o.i === 'tea' || (o.i === 'mug' && o.liquid === 'tea' && o.waterMl > 0);
    const choices = this.s.bag.filter((o) => drink(o) && this.available(o));
    for (const [p, f] of this.stores()) {
      let cups = this.storeItems(p, f).filter((o) => drink(o) && this.available(o, f.items));
      if (!cups.length) continue;
      // Check stored food for spoilage at bedtime. A forecast must never
      // change the condition of real items or settle a real drying interval.
      if (preview) {
        const bags = new Set(cups.flatMap((o) => this.parents(o, f.items)));
        cups = cups.map((o) => ({ ...o }));
        this.freshen({ ...f, items: cups.concat(Array.from(bags, (bag) => ({ ...bag }))) });
      } else this.freshen(f);
      for (const o of cups) if (o.d > 0) choices.push(o);
    }
    return choices;
  }
  bedtime(t = this.s.t) {
    const minute = t % 1440;
    return minute >= 21 * 60 && minute <= 23 * 60;
  }
  // Plans belong to one sleep, never to the saved survivor. A co-op host
  // checks the entire group before anyone spends their selected serving.
  planNight(teaId = null, preview = false) {
    const { p, t, falls } = this.s;
    const activity = this.restMode();
    if (activity === 'sit' || this.threat) return null;
    const tea = teaId == null ? null : this.bedTeas(preview).find((o) => o.n === teaId);
    if (teaId != null && !tea) return null;
    return { p, t, falls, activity, tea, bonus: Meals.serving(tea) };
  }
  drinkAtBed(tea, preview = false) {
    if (!tea) return;
    // Drinking is part of turning in. Apply nutrition now, leaving the
    // meal slot clear during sleep and the clock on the chosen bedtime.
    const mug = tea.i === 'mug';
    Object.assign(this.s, mug ? HomeLife.sipVitals(this, tea) : this.consumedVitals(tea, false));
    if (preview) {
      // The forecast only owns a copy of carried supplies.
      tea = this.item(tea.n);
      if (!tea) return;
    }
    if (mug) HomeLife.emptyMug(tea);
    else this.remove(tea);
    this.emit('drink');
  }
  finishNight(night) {
    const { p, t, falls, activity, bonus } = night;
    const s = this.s;
    if (s.t !== t + 480 || s.p !== p || s.falls !== falls || activity !== this.restMode()) return;
    if (this.bedtime(t)) {
      s.wellRested = true;
      this.log('Well rested · 15% less walking effort until sleep.', 'discovery');
    }
    if (bonus) Meals.grant(this, bonus);
  }
  sleep(hours, teaId = null) {
    if (this.threat) return this.fail('Get away from the animals first.');
    if (!Number.isFinite(hours) || hours <= 0) return this.fail('Choose a rest duration.');
    const activity = this.restMode();
    if (hours > 1 && activity === 'sit') return this.fail('Stand beside a bunk or pitch a tent.');
    const night = hours === 8 && this.planNight(teaId);
    if (teaId != null && !night) return this.fail('Choose an available drink for an eight-hour sleep.');
    const hp = this.s.hp,
      falls = this.s.falls;
    if (night) this.drinkAtBed(night.tea);
    this.advance(hours * 60, activity);
    if (night) this.finishNight(night);
    const delta = Math.round(this.s.hp) - Math.round(hp);
    if (falls === this.s.falls && delta)
      this.log((activity !== 'sit' ? 'Sleep' : 'Rest') + ' · ' + (delta > 0 ? '+' : '') + delta + ' health');
    this.emit('rest');
    return true;
  }
  needsBoat(p, boat = !!this.tool('raft')) {
    return !boat && this.groundAt(p) === 'w';
  }
  waterWarning() {
    return this.fail('Deep water. Carry a coracle or use a bridge.');
  }
  pass(p, boat = !!this.tool('raft')) {
    if (p < 0 || p >= this.world.ground.length || this.world.ground[p] === 'h' || this.needsBoat(p, boat))
      return false;
    const f = this.get(p);
    return !f || ['pile', 'corpse', 'bag', 'tent'].includes(f.k);
  }
  // Use live terrain so a flat is walkable when exposed, and a cleared
  // floor is safe immediately. Protective kit can fail or leave gear wet.
  // Walking onto these surfaces is always a manual decision.
  travelHazard(p) {
    const k = this.groundAt(p);
    return k === 'j' || k === 't' || k === 'm' ? Coast.labels[k] : '';
  }
  autoPass(p, boat) {
    return this.pass(p, boat) && !this.travelHazard(p);
  }
  // Only filter entries. A survivor already on hazardous ground can leave it.
  // Flood from the current square to a clicked tile, or an accessible neighbour.
  path(to, near = false, surveyed = false) {
    const { range, neighbours } = Coast,
      N = this.world.ground.length;
    if (!Number.isInteger(to) || to < 0 || to >= N) return null;
    const start = this.s.p,
      boat = !!this.tool('raft'),
      parents = new Int32Array(N),
      queue = new Int32Array(N);
    const mask = surveyed ? this.seen : null;
    if (surveyed && !mask[to]) return null;
    if (!near && to !== start && this.travelHazard(to)) return null;
    const foes = new Set(this.s.beasts.filter((b) => b.hp > 0 && (!surveyed || mask[b.p])).map((b) => b.p));
    parents[start] = -1;
    queue[0] = start;
    let n = 1;
    for (let j = 0; j < n; j++) {
      let p = queue[j];
      if (p === to || (near && range(p, to) <= 1)) {
        let a = [];
        while (p !== start) {
          a.push(p);
          p = parents[p] - 1;
        }
        return a.reverse();
      }
      for (const q of neighbours(p)) {
        if (parents[q] || (surveyed && !mask[q]) || foes.has(q) || !this.autoPass(q, boat)) continue;
        parents[q] = p + 1;
        queue[n++] = q;
      }
    }
    return null;
  }
  noise(n) {
    const s = this.s;
    if (s.rules?.peace || this.protectedAt()) return;
    for (const b of s.beasts) {
      if (!b.hp || b.type === 'hare' || b.scared) continue;
      const r = Coast.range(b.p, s.p);
      if (r > n + 3) continue;
      const danger = Coast.danger(this.world, b.p);
      const reach = n >= 5 ? n + Math.floor(danger / 2) : n;
      if (r <= reach) b.anger = Math.max(b.anger || 0, 12 + danger);
    }
  }
  hit(n, source, bleed = 0) {
    const s = this.s,
      damage = n * (1 - Math.min(80, this.stat('armour')) / 100);
    s.impact = (s.impact || 0) + 1;
    s.hp -= damage;
    s.bleed = Stock.clamp(s.bleed + bleed);
    this.wear(this.equipped('body'), 0.65);
    this.log(source + '  −' + Math.ceil(damage) + ' health', 'hurt');
  }
  attack(b) {
    const s = this.s,
      hand = this.equipped('hand'),
      ammoType = hand && Stock.defs[hand.i].stats.ammo,
      ammo = ammoType && this.tool(ammoType);
    if (!b || !b.hp) return false;
    if (this.protectedAt()) return this.fail('Step outside the shutters to attack.');
    const r = Coast.range(s.p, b.p);
    if (r > Math.max(1, this.stat('reach'))) return this.fail('Out of reach.');
    if (r > 1) {
      for (let i = 1; i < r; i++) {
        const q = Coast.id(
          Math.round(Coast.x(s.p) + ((Coast.x(b.p) - Coast.x(s.p)) * i) / r),
          Math.round(Coast.y(s.p) + ((Coast.y(b.p) - Coast.y(s.p)) * i) / r)
        );
        if (!this.pass(q, true)) return this.fail('The shot is blocked.');
      }
    }
    if (ammoType && !ammo && r > 1)
      return this.fail('Out of ammunition. Craft ' + Stock.defs[ammoType].name.toLowerCase() + '.');
    if (ammo) this.remove(ammo);
    const cost = this.attackEnergy(),
      power = ammoType && !ammo ? 7 : this.stat('damage') || 7;
    const d =
      Math.round(power * (0.9 + this.random() * 0.27) * (s.energy < 7 ? 0.7 : 1)) +
      (Meals.active(this, 'combat') ? 4 : 0) +
      (ammo?.bonuses?.ammo || 0);
    s.energy = Math.max(0, s.energy - cost);
    this.noise(this.stat('noise') || 2);
    b.hp = Math.max(0, b.hp - d);
    b.anger = 15;
    this.wear(hand);
    this.emit('hit', '−' + d + ' · ' + b.type);
    if (!b.hp) {
      s.kills++;
      b.dead = s.t;
      b.anger = 0;
      const cuts = b.type === 'hare' ? ['meat', 'bone'] : ['leather', 'bone', 'meat', 'leather'];
      if (b.type !== 'hare' && Coast.danger(this.world, b.p) >= 4)
        cuts.push(b.type === 'boar' ? 'meat' : 'leather');
      const items = cuts.map((i) => this.create(i, 'Wild ' + b.type, 92, 100));
      if (this.get(b.p)) this.spill(items, b.p);
      else this.change(b.p, { k: 'corpse', items, wet: 30 });
      this.log('The ' + b.type + ' is down.', 'loot');
    }
    this.advance(2);
    return true;
  }
  // Each den has its own foraging circuit. Every fourth leg returns to
  // the den. Keep just the previous square in the save, so animals can
  // round obstacles without constantly doubling back.
  forage(b, minute, key, free) {
    const { hash, x, y, neighbours } = Coast;
    const leg = Math.floor((minute + (key % 150)) / 150);
    const bearing = hash(key + leg * 7919);
    const radius =
      b.type === 'hare' ? 7 : (b.type === 'dog' ? 16 : 12) + 2 * Coast.danger(this.world, b.home);
    const dx = (bearing & 255) - 127;
    const dy = ((bearing >>> 8) & 255) - 127;
    const scale = leg % 4 ? radius / Math.max(1, Math.abs(dx), Math.abs(dy)) : 0;
    const tx = x(b.home) + Math.round(dx * scale);
    const ty = y(b.home) + Math.round(dy * scale);
    const distance = (p) => Math.abs(x(p) - tx) + Math.abs(y(p) - ty);
    const roll = hash(key ^ minute);
    if (distance(b.p) < 3 && roll % 3) return;
    let best = -Infinity;
    let step;
    for (const p of neighbours(b.p)) {
      if (!free(p)) continue;
      const k = this.world.ground[p];
      const preferred = b.type === 'dog' ? 'rdb'.includes(k) : 'ag'.includes(k);
      const score =
        (hash(roll + p) & 7) -
        distance(p) * 4 +
        (preferred ? 4 : 0) -
        ('mtj'.includes(k) ? 5 : 0) -
        (b.from === p ? 12 : 0);
      if (score > best) {
        best = score;
        step = p;
      }
    }
    return step;
  }
  // A short search lets a pursuing animal get round a hedge or through
  // the door of a shed. A dead end can still cost it the trail.
  chase(from, free) {
    const { dist, neighbours } = Coast;
    const target = this.s.p;
    const queue = [from],
      first = new Map([[from, null]]);
    let best = from;
    for (let i = 0; i < queue.length && i < 96; i++) {
      for (const p of neighbours(queue[i])) {
        if (first.has(p) || !free(p)) continue;
        first.set(p, first.get(queue[i]) ?? p);
        if (dist(p, target) < dist(best, target)) best = p;
        if (dist(p, target) === 1) return first.get(p);
        queue.push(p);
      }
    }
    return first.get(best);
  }
  animals(previousTime = this.s.t - 1, resting = false, crew = null) {
    const s = this.s;
    if (!s.beasts.length) return;
    const { range, dist, neighbours, hash } = Coast;
    // Inside the Home Quay market, an animal waiting at the edge of the
    // sanctuary must not keep the starter bunk permanently out of use.
    const safe = this.protectedAt() || range(s.p, this.world.start) <= 4;
    const occupied = new Set();
    for (const b of s.beasts) if (b.hp) occupied.add(b.p);
    // Tidal crossings close behind travellers. Keep wildlife off those
    // temporary paths so that a rising tide cannot strand a herd at sea.
    const free = (p) =>
      p !== s.p &&
      !crew?.positions.has(p) &&
      !occupied.has(p) &&
      this.world.ground[p] !== 'w' &&
      this.pass(p, true) &&
      !this.protectedAt(p) &&
      range(p, this.world.start) > 5;
    const move = (b, p) => {
      if (p == null) return;
      occupied.delete(b.p);
      b.from = b.p;
      b.p = p;
      occupied.add(p);
    };
    const detect = (s.stealth ? 2 : 4) + (this.night ? 1 : 0) + (this.load().ratio > 0.92 ? 1 : 0);
    const cadence = 5;
    const routes = Array.from({ length: cadence }, () => []);
    const start = Math.floor(previousTime) + 1;
    for (const b of s.beasts) {
      // Assign each animal once, before any movement, to the nearest survivor.
      if (crew && crew.targets.get(b) !== this) continue;
      if (!b.hp) {
        if (s.t - b.dead >= 5760 && range(b.home, s.p) > 14 && free(b.home)) {
          b.p = b.home;
          b.hp = b.max;
          b.anger = b.scared = b.cool = 0;
          delete b.from;
          occupied.add(b.p);
        }
        continue;
      }
      const r = range(b.p, s.p);
      const prey = b.type === 'hare';
      if (resting || safe || prey || r > 15) b.anger = 0;
      const afraid = b.scared > 0 || (prey && r < 6) || (safe && r <= 2);
      if (b.scared) b.scared = Math.max(0, b.scared - (resting ? s.t - previousTime : 1));
      if (!resting && r <= 15) {
        if (afraid) {
          const exits = neighbours(b.p).filter(free);
          exits.sort((a, c) => dist(c, s.p) - dist(a, s.p));
          move(b, exits[0]);
          continue;
        }
        const danger = Coast.danger(this.world, b.p);
        const notice = Math.min(7, detect + Math.floor(danger / 3));
        if (!safe && !prey && !s.rules?.peace && r <= notice) b.anger = Math.max(b.anger || 0, 10 + danger);
        if (b.anger) {
          // Resolve only one combat turn per action, even for a long job.
          b.anger--;
          if (r <= 1) {
            if (!b.cool) {
              this.hit((b.type === 'boar' ? 13 : 8) + danger, 'Wild ' + b.type, this.random() < 0.22 ? 7 : 0);
              b.cool = 2;
            } else b.cool--;
          } else if (this.random() >= 0.29 - danger * 0.02) move(b, this.chase(b.p, free));
          continue;
        }
      }
      const key = hash(s.seed ^ b.home);
      const phase = key % cadence;
      const offset = (phase + cadence - (start % cadence)) % cadence;
      if (start + offset <= s.t) routes[phase].push([b, key]);
    }
    // One step every five minutes, staggered by den. Visit in clock order
    // so remote animals use the same routes on a long wait or short actions.
    // Sleeping still advances the world, without bringing a pack to the bunk.
    const open = resting ? (p) => range(p, s.p) > 8 && free(p) : free;
    for (let minute = start; minute <= s.t; minute++) {
      for (const [b, key] of routes[minute % cadence]) {
        const r = range(b.p, s.p);
        const path = resting && r <= 8 ? (p) => range(p, s.p) >= r && free(p) : open;
        move(b, this.forage(b, minute, key, path));
      }
    }
  }
  // Entry cost for a single tile at the current tide, with the current load.
  stepMinutes(p) {
    const k = this.groundAt(p);
    const slow = (k === 'w' && !this.tool('motor')) || (k === 'm' && !this.stat('wade'));
    const cost =
      (slow ? 3 : 1) + (this.s.stealth ? 1 : 0) + (this.load().ratio > 1 ? 2 : 0) + (this.s.haul ? 1 : 0);
    return Restoration.cost(this, p, cost);
  }
  step(q) {
    const s = this.s,
      { dist, directions } = Coast;
    if (dist(q, s.p) !== 1) return false;
    s.dir = directions.indexOf(q - s.p);
    const b = this.beast(q);
    if (b) return this.attack(b);
    if (!this.pass(q)) return this.needsBoat(q) ? this.waterWarning() : this.fail('Blocked.');
    if (s.haul) {
      s.haul.trail = s.p;
      s.energy = Math.max(0, s.energy - 1);
    }
    Restoration.move(this, q);
    s.p = q;
    s.steps++;
    const k = this.ground,
      cost = this.stepMinutes(q);
    if (k === 'w') {
      const raft = this.tool('raft'),
        engine = Restoration.boat(this) ? null : this.tool('motor');
      // A failing hull never strands a player at sea.
      if (raft && raft.d > 1) {
        this.wear(raft, 0.095);
        raft.d = Math.max(1, raft.d);
      }
      if (engine) this.wear(engine, 0.13);
    }
    if (k === 't') {
      s.sick = Stock.clamp(s.sick + 9 * (1 - Math.min(100, this.stat('filter')) / 100));
      this.wear(this.equipped('face'), 0.5);
      this.emit('warn', 'Contaminated mist');
    }
    if (k === 'j' && !this.stat('wade') && !Stock.hardSoles(this.equipped('feet')))
      this.hit(4, 'Cut feet', 3);
    if (this.zone === 6 && k === 'm' && !this.stat('wade')) s.heat = Math.max(0, s.heat - 6);
    this.wear(this.equipped('feet'), 0.018);
    for (const o of s.bag) if (this.isBag(o) && this.contents(o).length) this.wear(o, 0.009);
    this.advance(cost, 'walk');
    this.reveal();
    return true;
  }
  // Sunrise and sunset fall on the hour. Long actions must respect changes
  // in daylight, weather and stove heat even at an unattended workshop.
  timeSlice(minutes) {
    const t = this.s.t;
    let dt = Math.min(30, minutes, 60 - (t % 60), Almanac.weatherPeriod - (t % Almanac.weatherPeriod));
    for (const room of Object.values(this.s.bases))
      if (room.heatUntil > t) dt = Math.min(dt, room.heatUntil - t);
    if (dt > 1) {
      for (const p of this.fires) {
        const left = this.fireRemaining(p, t);
        if (left > 0) dt = Math.min(dt, left);
      }
    }
    // Near depletion, resolve each minute so a partly charged bank can
    // still heat the room for part of a long action, just as in live play.
    if (dt > 1 && this.s.stations.length) {
      const heaters = this.structures('heater').filter((p) => this.get(p).on);
      const draw = heaters.length && heaters.length +
        this.structures('charger').reduce((n, p) => n + Almanac.chargerDraw(this.get(p)), 0);
      if (heaters.some((p) => {
        const banks = this.gridBanks(p);
        return banks.length && Almanac.reserve(banks) < (dt * draw) / 60;
      })) return 1;
    }
    return dt;
  }
  advance(minutes, activity = 'work', preview = false, personalTick = false) {
    // The host advances the coast once, then each survivor for that same
    // interval. Commands report exertion without skipping anyone else's turn.
    if (!personalTick && !preview && this.deferTime) return this.deferTime(minutes, activity);
    const previousSight = this.visibility,
      previousTime = this.s.t;
    const s = this.s,
      rest = ['sit', 'sleep', 'bivvy'].includes(activity),
      walk = activity === 'walk',
      sleep = rest && activity !== 'sit';
    const ratio = this.load().ratio,
      sitRate = activity === 'sit' ? 0.095 + this.seating() * 0.05 : 0,
      comfort = this.sleepFactor(activity);
    if (sleep && minutes > 0) {
      s.meal = '';
      delete s.wellRested;
    }
    if (rest) this.extinguish(this.burningTorch());
    while (minutes > 0) {
      // A long action must switch exposure at the same weather boundary as live ticks.
      // Don't charge a whole work order for the last minute of illness.
      // A sleeping survivor can recover up to 12.6 points per hour.
      const untilWell = s.sick > 0 ? Math.ceil(s.sick / (sleep ? 12.6 / 60 : 0.014)) : Infinity;
      const dt = Math.min(this.timeSlice(minutes), untilWell);
      minutes -= dt;
      const climate = this.climate();
      if (!personalTick) {
        this.tickBase(dt, climate);
        if (!preview) this.dryStores(dt);
      }
      const torn = activity === 'bivvy' && !this.campAt()?.roll.d;
      const asleep = sleep && !torn;
      const exposure = this.conditions(torn ? 'sit' : activity, climate);
      const scale = (asleep ? 0.52 : 1) * (s.rules?.slow ? 0.47 : 1);
      const charge = (k, n) => {
        const v = s[k];
        s[k] = Stock.clamp(v + dt * n);
        if (v > 20 && s[k] <= 20)
          this.log(
            {
              water: 'Thirsty. Drink soon.',
              energy: 'Exhausted. Find a bunk.',
              hunger: 'Hungry. Eat something.',
              heat: 'Freezing. Get to a fire.',
            }[k],
            'warn'
          );
      };
      charge('water', -0.066 * scale - (walk ? 0.014 : 0) - s.sick * 0.00038);
      charge('hunger', -0.052 * scale - (walk ? 0.012 : 0));
      // Being cold outside costs stamina. Bedding and shelter make longer
      // stops useful, while severe exposure can interrupt recovery.
      const { shivering } = exposure;
      const feel = this.comfort(exposure);
      const illness = this.illness();
      const sleepRate = comfort * (1 + feel.sleepBonus / 100);
      const gain = asleep ? 0.208 * sleepRate : torn ? 0.095 : sitRate;
      charge('energy', gain - this.energyDrain(activity, exposure, feel, ratio, illness));
      charge('heat', exposure.heatRate);
      this.advanceDamp(exposure, dt);
      const { hp, treatment } = this.healthChange(dt, exposure, feel, sleepRate, illness);
      s.hp = hp;
      s.bleed = Math.max(0, s.bleed - dt * 0.014);
      // Recheck each time slice. A coat can dry mid-sleep or a fire can burn out.
      if (s.sick > 0) {
        const rate = treatment || (feel.dry && !shivering ? 0.014 : 0);
        s.sick = Math.max(0, s.sick - dt * rate);
        if (s.sick < 1e-8) {
          s.sick = 0;
          if (!preview) this.log('Illness cleared. You feel well again.');
        }
      }
      s.t += dt;
      if (!personalTick) {
        if (!preview) HomeLife.advance(this, s.t - dt, climate);
        if (this.camps.size) this.ageCamps(climate);
      }
      if (!preview && s.haul) this.ageHaul(exposure);
      if (climate.phase !== Almanac.season(s.t))
        this.log('First day of ' + this.climate().name + '.', 'discovery');
      for (const o of [...s.bag]) {
        this.ageInPack(o, s.t, exposure);
        if (!o.d) this.brokenGear(o, preview);
      }
      const torch = this.equipped('head');
      if (!rest && !climate.sun && torch?.i === 'lamp' && this.hasCell(torch))
        torch.battery = Math.max(0, this.deviceCharge(torch) - dt * 100 / 720);
      if (s.hp <= 0) break;
    }
    if (preview) return;
    if (!personalTick) {
      Restoration.advance(this, previousTime);
      HistoryBook.advance(this, previousTime);
      CoastLife.advance(this, previousTime);
      if (s.hp > 0) this.animals(previousTime, rest);
    }
    if (s.hp <= 0) this.rescue();
    else {
      if (!walk && this.visibility > previousSight) this.reveal();
      if (activity !== 'radio' && Math.floor(s.t / 30) !== Math.floor(previousTime / 30)) this.listen();
    }
  }
  rescue() {
    Restoration.park(this);
    this.extinguish(this.burningTorch());
    const s = this.s;
    // Retrieving the fallen pack reveals the dragged furniture, even on
    // an island or on top of an older pile.
    s.meal = '';
    delete s.wellRested;
    if (s.haul) delete s.haul.trail;
    if (s.haul && !s.rules?.keep) {
      this.change(s.p, { k: 'bag', items: [], cargo: s.haul, under: this.get(s.p) || null });
      delete s.haul;
      if (!s.piles.includes(s.p)) s.piles.push(s.p);
      s.pin = s.p;
    }
    const lost = s.rules?.keep ? [] : s.bag.filter((o) => !this.worn(o));
    if (!s.rules?.keep) s.bag = s.bag.filter((o) => this.worn(o));
    if (lost.length) {
      const p = s.p;
      const pack = { k: 'bag', items: lost, under: this.get(p) || null, wet: 14 };
      if (s.survivorId) pack.packOwner = s.survivorId;
      // Equipped bags stay with the survivor. Keep original destinations
      // separate so each piece of loose loot is also accessible on its own.
      pack.recoveryBags = {};
      for (const o of lost) {
        if (o.bagId) pack.recoveryBags[o.n] = o.bagId;
        delete o.bagId;
      }
      this.change(p, pack);
      if (!s.piles.includes(p)) s.piles.push(p);
      s.pin = p;
    }
    const clear = (q) => this.pass(q, false) && !this.beast(q);
    // If a new fixture blocks the return tile, stay in the same building.
    const home = this.lotAt(s.home);
    s.p = clear(s.home) ? s.home : (home?.tiles || Coast.neighbours(s.home)).find(clear);
    if (s.p == null) {
      for (let i = 0; i < this.world.ground.length; i++) {
        const q = (this.world.start + i) % this.world.ground.length;
        if (this.pass(q, false) && !this.beast(q)) {
          s.p = q;
          break;
        }
      }
    }
    // In co-op the loss and return affect this survivor alone.
    if (!this.deferTime) this.advanceRecovery();
    s.line = null;
    Object.assign(s, { hp: 65, hunger: 56, water: 60, heat: 90, energy: 82, bleed: 0, sick: 0 });
    s.falls++;
    for (const i of ['water', 'biscuit']) this.give(this.create(i, 'Emergency stores'));
    this.reveal();
    this.log('You made it back to camp. Your worn gear came with you.', 'fail');
  }
  advanceRecovery() {
    const s = this.s;
    for (let remaining = 480; remaining > 0; ) {
      const dt = this.timeSlice(remaining);
      remaining -= dt;
      const climate = this.climate();
      this.tickBase(dt, climate);
      const shelter = this.conditions('sleep', climate);
      this.advanceDamp(shelter, dt);
      s.t += dt;
      HomeLife.advance(this, s.t - dt, climate);
      if (s.haul) this.ageHaul(shelter);
      for (const o of s.bag) this.ageInPack(o, s.t, shelter);
    }
    Restoration.advance(this, s.t - 480);
    HistoryBook.advance(this, s.t - 480);
    CoastLife.advance(this, s.t - 480);
    this.animals(s.t - 480, true);
  }
}
