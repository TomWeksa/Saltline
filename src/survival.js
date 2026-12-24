// Weather, shore ecology, stored power and unattended work share the world
// clock. Leaving a district never unloads the farm's growing state.
const Almanac = (() => {
  const seasons = ['Autumn', 'Winter', 'Spring', 'Summer'];
  const crops = {
    potato: [5, 4, [0, 2, 3], 0.71],
    carrot: [4, 4, [0, 2], 0.8],
    onion: [3, 3, [0, 2, 3], 0.6],
    kale: [3, 4, [0, 1, 2], 0.78],
    wheat: [6, 7, [0, 2, 3], 0.93],
  };
  const stations = {
    Kiln: 'kiln',
    Loom: 'loom',
    Mill: 'mill',
    Forge: 'forge',
    Dryer: 'dryer',
    Still: 'still',
  };
  const watts = { Mill: 4, Forge: 6, Still: 2 };
  const gridRange = 9;
  const machineDraw = Object.fromEntries(Object.entries(watts).map(([at, cost]) => [stations[at], cost]));
  function windOutput(weather) {
    return { clear: 1.25, fog: 0.55, rain: 2, storm: 4, snow: 1.6 }[weather];
  }
  function bankOutput(turbines, solar, climate, district = false) {
    return turbines * windOutput(climate.weather) + (solar && climate.sun ? 2 : 0) + (district ? 2 : 0);
  }
  function bankCapacity(f) {
    return (f?.up ? 120 : 60) + (f?.bonuses?.bankSpace || 0);
  }
  function storedCharge(value) {
    // Turbine bonuses operate on 0.05-unit increments in 5% steps.
    // Snap only rounding noise at those minute increments.
    const steps = 60 * 20 * 20;
    const nearest = Math.round(value * steps) / steps;
    return Math.abs(value - nearest) < 1e-10 ? nearest : value;
  }
  function turbineFactor(f) {
    return 1 + (f?.bonuses?.windGain || 0) / 100;
  }
  function heaterDraw(f) {
    return 1 - (f?.bonuses?.heaterSaving || 0) / 100;
  }
  function heaterReady(charge, minutes = 1, f) {
    return charge + 1e-10 >= (minutes * heaterDraw(f)) / 60;
  }
  function unitLabel(amount) {
    const n = Number(amount.toFixed(2));
    return n ? n + (n === 1 ? ' unit' : ' units') : '<0.01 units';
  }
  const waters = ['Inland', 'Tidal', 'Offshore'];
  const bait = ['bait', 'berries', 'meat', 'lure', 'bread'];
  const trapBait = ['carrot', 'berries', 'meat', 'bait', 'potato', 'wheat'];
  const names = {
    field: 'Foraging',
    craft: 'Fabrication',
    fight: 'Combat',
    radio: 'Radio',
    angler: 'Fishing',
    farmer: 'Husbandry',
  };
  function season(t) {
    return Math.floor(t / (21 * 1440)) % 4;
  }
  const sunrise = [6, 8, 6, 5],
    sunset = [20, 17, 19, 21];
  // These broad names follow the same seasonal daylight as the world.
  function dayPhase(minutes) {
    const at = (((minutes % 1440) + 1440) % 1440) / 60;
    const seasonIndex = season(Math.max(0, minutes));
    const rise = sunrise[seasonIndex],
      set = sunset[seasonIndex];
    if (at < rise - 2) return 'Night';
    if (at < rise - 0.5) return 'Before dawn';
    if (at < rise + 0.75) return 'Dawn';
    if (at < 10) return 'Morning';
    if (at < 11.5) return 'Late morning';
    if (at < 13) return 'Midday';
    if (at < set - 2.5) return 'Afternoon';
    if (at < set - 0.5) return 'Late afternoon';
    if (at < set + 0.75) return 'Dusk';
    if (at < 22) return 'Evening';
    return 'Night';
  }
  // Interpolate between fixed observations so opening a menu or loading the
  // game cannot reroll an estimate, change the simulation or move time backwards.
  function estimate(seed, t) {
    const span = 180,
      n = Math.floor(t / span);
    function bias(index) {
      const sky = forecast(seed, index * span);
      const limit = !sky.sun || sky.weather !== 'clear' ? 55 : 25;
      const sample = Coast.hash(seed ^ Math.imul(0x61c88647, index + 1));
      return (sample % (limit * 2 + 1)) - limit;
    }
    const f = (t % span) / span;
    return Math.max(0, t + Math.round((1 - f) * bias(n) + f * bias(n + 1)));
  }
  const weatherPeriod = 300;
  function forecast(seed, t) {
    const phase = season(t),
      slot = Math.floor(t / weatherPeriod);
    const weather =
      slot <= 1
        ? 'clear'
        : [
            ['clear', 'clear', 'rain', 'fog', 'storm', 'clear', 'rain'],
            ['snow', 'clear', 'snow', 'storm', 'fog', 'clear', 'snow'],
            ['rain', 'rain', 'clear', 'fog', 'storm', 'rain', 'clear'],
            ['clear', 'clear', 'clear', 'fog', 'storm', 'rain', 'clear'],
          ][phase][Coast.hash(seed + slot) % 7];
    const hour = (t % 1440) / 60,
      sun = hour >= sunrise[phase] && hour < sunset[phase];
    const temp =
      [13, 2, 12, 21][phase] +
      Math.round(4 * Math.sin(((hour - 9) / 24) * 2 * Math.PI)) +
      { clear: 1, fog: -1, storm: -4, rain: -2, snow: -5 }[weather];
    return {
      phase,
      temp,
      weather,
      sun,
      year: Math.floor(t / (84 * 1440)) + 1,
      date: (Math.floor(t / 1440) % 21) + 1,
      name: seasons[phase],
    };
  }
  return {
    crops,
    stations,
    watts,
    gridRange,
    machineDraw,
    windOutput,
    bankOutput,
    bankCapacity,
    storedCharge,
    heaterReady,
    heaterDraw,
    turbineFactor,
    heaterRange: 5,
    unitLabel,
    waters,
    bait,
    trapBait,
    weatherPeriod,
    precipitation: { rain: 75, storm: 95, snow: 35 },
    forecast,
    season,
    seasons,
    sunrise,
    sunset,
    names,
    dayPhase,
    estimate,
  };
})();
Object.assign(Journey.prototype, {
  outName(n) {
    const id = this.world.lots[200 + Number(n)]?.service;
    if (id) return Landmarks.info(id).name;
    return Tales.outposts[Math.floor(n / 3)][n % 3];
  },
  vicinity() {
    return this.world.remote.find(
      (a) => Coast.range(a.p, this.s.p) <= 10 && (this.s.explored.includes(a.n) || this.known(a.p))
    );
  },
  timeSource() {
    if (this.radio()?.battery > 0) return 'radio';
    return this.tool('watch') ? 'watch' : 'estimate';
  },
  timeReading(t = this.s.t, estimated = false) {
    const source = estimated ? 'estimate' : this.timeSource();
    const minutes = source === 'estimate' ? Almanac.estimate(this.s.seed, t) : t;
    return { source, minutes, phase: Almanac.dayPhase(minutes) };
  },
  climate(t = this.s.t) {
    return Almanac.forecast(this.s.seed, t);
  },
  structures(type, p = this.s.p, r = Infinity) {
    return this.s.stations.filter((q) => Coast.range(p, q) <= r && this.get(q)?.k === type);
  },
  bank(p = this.s.p, links = this.structures('battery', p, Almanac.gridRange)) {
    let fullest;
    for (const q of links) {
      const bank = this.get(q);
      if (!fullest || bank.charge > fullest.charge) fullest = bank;
    }
    return fullest;
  },
  // Animate the actual station supplying the upgrade or power. A portable
  // tool roll and hand recipes have no fixed point in the world.
  stationTile(at, minutes = 0) {
    const action = at === 'Fire' ? 'fire' : at === 'Bench' ? 'bench' : Almanac.stations[at];
    if (!action) return null;
    const sites = this.nearby(3).filter(([q, f]) => {
      if (f.action !== action) return false;
      if (action !== 'fire') return true;
      // One fire must last the entire batch to supply its own upgrades.
      const duration = Math.ceil(minutes * (1 - (f.bonuses?.batchTime || 0) / 100));
      return this.fireReaches(q) && this.fireRemaining(q) >= duration;
    });
    if (sites.length > 1)
      sites.sort(([, a], [, b]) => (b.bonuses?.batchTime || 0) - (a.bonuses?.batchTime || 0));
    const cost = Almanac.watts[at];
    if (cost) return sites.find(([p]) => this.bank(p)?.charge >= cost)?.[0] ?? null;
    const site = sites.find(([, f]) => f.up) || sites[0];
    if (site) return site[0];
    return at === 'Fire' && this.baseAt()?.heatUntil >= this.s.t + Math.max(1, minutes)
      ? this.lotAt().flue
      : null;
  },
  // Reach is measured from Mae to the station. The cable run starts at
  // that station, even when Mae stands on the far side of its work area.
  craftBank(at) {
    if (!Almanac.watts[at]) return null;
    const p = this.stationTile(at);
    return p == null ? null : this.bank(p);
  },
  powered(at, bank = this.craftBank(at)) {
    return !Almanac.watts[at] || (bank?.charge ?? 0) >= Almanac.watts[at];
  },
  // The focus panel must not age actual storage. Check stored fuel on a
  // copy, including the effect of any nested bags and an expiring stove.
  generatorFuel() {
    const hasFuel = (items, all = items) => items.some((o) => o.i === 'charcoal' && this.available(o, all));
    if (hasFuel(this.s.bag)) return true;
    for (const [p, f] of this.stores()) {
      if (!hasFuel(this.storeItems(p, f), f.items)) continue;
      const copy = { ...f, items: f.items.map((o) => ({ ...o })) };
      this.freshen(copy);
      if (hasFuel(this.storeItems(p, copy), copy.items)) return true;
    }
    return false;
  },
  generatorPlan(links, generator) {
    let target = null;
    let space = 0;
    for (const q of links) {
      const bank = this.get(q);
      const room = Almanac.bankCapacity(bank) - bank.charge;
      if (room > space) {
        target = q;
        space = room;
      }
    }
    return { target, units: Math.min(6 + (generator?.bonuses?.extraPower || 0), space) };
  },
  runGenerator(p) {
    const f = this.get(p);
    if (f?.k !== 'machinery' || !f.built || Coast.range(this.s.p, p) > 1)
      return this.fail('Stand beside a working generator.');
    const links = this.structures('battery', p, Almanac.gridRange);
    if (!links.length) return this.fail('Place a bank within nine tiles of the generator.');
    const { target, units } = this.generatorPlan(links, f);
    if (target == null) return this.fail('All linked battery banks are full.');
    const fuel = this.ingredients({ charcoal: 1 });
    if (!fuel) return this.fail('The generator needs one charcoal.');
    this.remove(fuel[0]);
    this.get(target).charge += units;
    this.advance(15);
    this.log('The generator supplied ' + Almanac.unitLabel(units) + ' to the battery bank.', 'craft');
    return true;
  },
  // Read both installed and proposed layouts from the same connections.
  // A removed station immediately drops out of s.stations during transport.
  powerInfo(k, p, f = null) {
    const { gridRange, machineDraw } = Almanac;
    const cost = machineDraw[k];
    if (!cost && !['battery', 'windmill', 'heater', 'machinery'].includes(k)) return null;
    if (!f && this.get(p)?.k === k) f = this.get(p);
    if (k === 'machinery' && (f ? !f.built : !!this.get(p))) return null;
    const links = [];
    const result = (online, label, detail) => ({ online, label, links, detail });
    // A bank just short of a batch must not display a full batch of energy.
    const units = (n) => Math.floor(n * 100) / 100;
    if (k === 'battery') {
      let turbines = 0,
        generation = 0,
        generators = 0;
      for (const q of this.s.stations) {
        if (q === p || Coast.range(p, q) > gridRange) continue;
        const station = this.get(q);
        const type = station?.k;
        if (type === 'windmill') {
          turbines++;
          generation += Almanac.turbineFactor(station);
        } else if (type === 'machinery' && station.built) generators++;
        else if (type !== 'heater' && !machineDraw[type]) continue;
        links.push(q);
      }
      const district = Landmarks.lit(this, p);
      const output = Almanac.bankOutput(generation, f?.up, this.climate(), district);
      const charge = f?.charge ?? 0;
      const loads = links.length - turbines - generators;
      const input = output
        ? 'Generation supplies ' +
          units(output) +
          ' units per hour' +
          (district ? ', including 2 from ' + Landmarks.info('power').name + '.' : '.')
        : f?.up
          ? 'Solar generation resumes at dawn.'
          : generators
            ? 'Run a generator with charcoal.'
            : 'Place a turbine or generator within ' + gridRange + ' tiles.';
      const manual = generators
        ? generators + (generators === 1 ? ' manual generator, ' : ' manual generators, ')
        : '';
      return result(
        charge > 0 || output > 0,
        (output ? 'Online' : charge ? 'Stored' : 'Empty') +
          ' · ' +
          units(charge) +
          ' / ' +
          Almanac.bankCapacity(f),
        input + ' ' + manual + loads + (loads === 1 ? ' load in range.' : ' loads in range.')
      );
    }
    links.push(...this.structures('battery', p, gridRange));
    if (k === 'machinery') {
      const plan = this.generatorPlan(links, f);
      const count = links.length;
      const ready = plan.units > 0 && this.generatorFuel();
      const label = !count
        ? 'No bank in range'
        : !plan.units
          ? 'Banks full'
          : !ready
            ? 'Needs charcoal'
            : 'Ready · +' + Almanac.unitLabel(plan.units);
      const banks = count + (count === 1 ? ' bank' : ' banks') + ' within ' + gridRange + ' tiles. ';
      const action = plan.units
        ? 'One charcoal supplies ' +
          Almanac.unitLabel(plan.units) +
          ' to the bank with the most room in 15 minutes.'
        : 'One charcoal supplies up to ' +
          (6 + (f?.bonuses?.extraPower || 0)) +
          ' units in 15 minutes. A bank needs free capacity.';
      return { ...result(ready, label, banks + action), ...plan };
    }
    if (!links.length)
      return result(false, 'No bank in range', 'Place a battery bank within ' + gridRange + ' tiles.');
    if (k === 'windmill') {
      const count = links.length;
      return result(
        true,
        'Online · ' + units(Almanac.windOutput(this.weather) * Almanac.turbineFactor(f)) + ' units/h',
        'Supplies ' +
          count +
          (count === 1 ? ' battery bank.' : ' battery banks.') +
          ' Output changes with the weather.'
      );
    }
    const charge = this.bank(p).charge;
    const available =
      'The fullest bank holds ' + units(charge) + (units(charge) === 1 ? ' unit.' : ' units.');
    if (k === 'heater') {
      const on = f?.on !== false;
      const online = on && Almanac.heaterReady(charge, 1, f);
      const draw = Almanac.unitLabel(Almanac.heaterDraw(f));
      return result(
        online,
        !on ? 'Switched off' : online ? 'Online · ' + draw + '/h' : 'Low charge',
        available + ' Heating draws ' + draw + ' per hour.'
      );
    }
    const online = charge >= cost;
    return result(
      online,
      online ? 'Online · ' + cost + ' units/batch' : 'Low · ' + units(charge) + ' / ' + cost + ' units',
      available + ' Each batch needs ' + cost + ' units.'
    );
  },
  service(p, f) {
    if (f.k === 'battery') f.charge = 0;
    if (f.k === 'relay') f.powerUntil = this.s.t + 14400;
    if (f.k === 'beehive') f.honey = 0;
    if (f.k === 'garden') {
      f.moist = 55;
      f.fertile = 62;
      f.growth = 0;
    }
    this.s.stations.push(p);
    if (f.k === 'heater') f.on = true;
  },
  heaterAt(p = this.s.p) {
    const lot = this.lotAt(p);
    return this.s.stations.some((q) => {
      const f = this.get(q);
      if (f?.k !== 'heater' || !f.on || !f.active || this.lotAt(q) !== lot) return false;
      return Coast.range(p, q) <= Almanac.heaterRange || (!!lot && this.enclosed(lot));
    });
  },
  heated(p = this.s.p) {
    return this.baseAt(p)?.heatUntil > this.s.t || this.heaterAt(p);
  },
  // An absolute deadline travels with each fixture, even in tow. Only fires
  // standing in the world supply heat. The map is a derived clock index.
  isHearth(f) {
    return f?.k === 'fire' || f?.k === 'stove';
  },
  restoreFire(f) {
    f.action = 'fire';
    delete f.decor;
    if (!Number.isFinite(f.fireUntil)) f.fireUntil = this.s.t + 360;
  },
  trackFire(p, f) {
    if (this.isHearth(f)) this.restoreFire(f);
    if (f?.fireUntil > this.s.t) this.fires.add(p);
    else this.fires.delete(p);
  },
  initialiseFires() {
    this.fires = new Set();
    const s = this.s;
    // The starting fire has one dry log. Other abandoned hearths start
    // cold. Saved fires without a deadline get one final, finite burn.
    const hearth = this.world.start + 1 - Coast.W;
    for (const key in this.world.objects) {
      const f = this.get(key);
      if (!this.isHearth(f)) continue;
      const p = Number(key);
      if (!(p in s.changes)) f.fireUntil = p === hearth ? 450 + 360 : 0;
      this.trackFire(p, f);
    }
    const load = s.haul?.object;
    if (this.isHearth(load)) {
      load.fireUntil ??= 0;
      this.restoreFire(load);
    }
  },
  fireRemaining(p, time = this.s.t) {
    const f = this.get(p);
    return f?.action === 'fire' ? Math.max(0, (f.fireUntil || 0) - time) : 0;
  },
  fireReaches(q, p = this.s.p, time = this.s.t) {
    return this.fireRemaining(q, time) > 0 && this.lotAt(q) === this.lotAt(p);
  },
  // Separate fires burn concurrently. The last one to go out determines
  // the length of cover, including the flue stove throughout its building.
  fireMinutes(p = this.s.p, radius = 2, time = this.s.t, includeFlue = true) {
    let minutes = includeFlue ? Math.max(0, (this.baseAt(p)?.heatUntil || 0) - time) : 0;
    for (const q of this.fires) {
      const left = this.fireRemaining(q, time);
      if (left > minutes && Coast.range(p, q) <= radius && this.lotAt(q) === this.lotAt(p)) minutes = left;
    }
    return minutes;
  },
  dryingFire(p, time = this.s.t) {
    return this.fireMinutes(p, 2, time, false) > 0;
  },
  fuelMinutes(item) {
    if (item.i === 'wood') return this.logMinutes(item, null);
    if (item.i === 'charcoal') return Math.round(this.logMinutes(item, null) / 3);
    return 0;
  },
  stokeFire(p, n) {
    const f = this.get(p);
    if (!this.isHearth(f) || Coast.range(p, this.s.p) > 1 || this.lotAt(p) !== this.lotAt())
      return this.fail('Stand beside the fire on the same side of the wall.');
    const left = this.fireRemaining(p);
    if (left > 720) return this.fail('Let the fire burn down before adding more.');
    const stock = this.stock();
    const fuel = stock.find((o) => o.n === n);
    if (!fuel || !this.fuelMinutes(fuel) || !this.available(fuel, stock))
      return this.fail('That fuel is no longer available.');
    const duration = this.fuelMinutes(fuel);
    this.remove(fuel);
    // Solo tending takes three minutes. Shared worlds advance on their own
    // clock, so there is no extra three-minute allowance per log there.
    const delay = this.deferTime ? 0 : 3;
    f.fireUntil = this.s.t + Math.max(left, delay) + duration;
    this.change(p, f);
    this.advance(3);
    this.log((left ? 'Added ' : 'Lit with ') + Stock.defs[fuel.i].name.toLowerCase() + '.', 'craft');
    return true;
  },
  // Extend the existing cabinet drying interval only for minutes actually
  // powered. Settle the previous, colder interval first. Hanging clothes
  // and display objects have their own weather history in HomeLife.
  dryStores(dt) {
    const active = this.s.stations.filter((q) => {
      const f = this.get(q);
      return f?.k === 'heater' && f.active && f.on;
    });
    const through = this.s.t + dt;
    // Avoid scanning unrelated workshops or rechecking every wall once
    // per cabinet. Also group outdoor heaters under the undefined lot.
    const coverage = new Map();
    for (const q of active) {
      const lot = this.lotAt(q);
      if (!coverage.has(lot)) coverage.set(lot, { whole: !!lot && this.enclosed(lot), sources: [] });
      coverage.get(lot).sources.push(q);
    }
    for (const [f, p] of this.storedAt) {
      if (f.k === 'clothesRack' || !f.items?.length || f.dryUntil >= through || this.get(p) !== f) continue;
      const zone = coverage.get(this.lotAt(p));
      const electric =
        zone && (zone.whole || zone.sources.some((q) => Coast.range(p, q) <= Almanac.heaterRange));
      if (!electric && ((!Stock.storageDamp(f) && !f.items.some((o) => o.w >= 0.5)) || !this.dryingFire(p)))
        continue;
      if (!(f.dryUntil >= this.s.t)) this.freshen(f);
      f.dryUntil = through;
    }
  },
  tickBase(dt, climate) {
    const s = this.s;
    if (!s.stations.length) return;
    const { weather, phase, temp } = climate,
      wet = weather === 'rain' || weather === 'storm';
    // A full bank can accept power again after each minute of heater use.
    // Cache connections for the action, then choose the fullest linked bank
    // on each draw. Emptying partway through an action is handled by timeSlice.
    const banks = this.structures('battery').map((p) => {
      const f = this.get(p);
      const turbines = this.structures('windmill', p, Almanac.gridRange).reduce(
        (sum, q) => sum + Almanac.turbineFactor(this.get(q)),
        0
      );
      const output = Almanac.bankOutput(turbines, f.up, climate, Landmarks.lit(this, p));
      return { f, output, cap: Almanac.bankCapacity(f) };
    });
    const heaters = [];
    for (const p of this.structures('heater')) {
      const f = this.get(p);
      f.active = false;
      if (f.on) heaters.push({ p, f, links: this.structures('battery', p, Almanac.gridRange) });
    }
    for (let remaining = dt; remaining > 0 && banks.length; ) {
      const step = heaters.length ? Math.min(1, remaining) : remaining;
      remaining -= step;
      for (const { f, output, cap } of banks)
        f.charge = Almanac.storedCharge(Math.min(cap, f.charge + (output * step) / 60));
      for (const { p, f, links } of heaters) {
        const bank = this.bank(p, links);
        f.active = !!bank && Almanac.heaterReady(bank.charge, step, f);
        if (f.active)
          bank.charge = Almanac.storedCharge(Math.max(0, bank.charge - (step * Almanac.heaterDraw(f)) / 60));
      }
    }
    for (const p of s.stations) {
      const f = this.get(p);
      if (!f) continue;
      if (f.k === 'beehive' && phase !== 1)
        f.honey = Math.min(100, f.honey + (dt * (1 + (f.bonuses?.nesting || 0) / 100)) / 57.6);
      else if (f.k === 'garden') {
        const outdoors = this.world.roofs[p] == null;
        const nearHeat = this.heated(p);
        f.moist = Stock.clamp(
          f.moist +
            (dt / 60) *
              (wet && outdoors
                ? 7
                : -(f.up ? 0.42 : 1) *
                  (1 - (f.bonuses?.soilCover || 0) / 100) *
                  (0.6 + Math.max(1, temp) * 0.028))
        );
        if (!f.crop || f.growth >= 100) continue;
        const spec = Almanac.crops[f.crop],
          favoured = spec[2].includes(phase);
        const needsHeat = !f.up && phase === 1 && f.crop !== 'kale';
        if (needsHeat && !nearHeat) continue;
        // The stove may go cold halfway through a turn while the player is away.
        const expiry = needsHeat ? this.stoveMinutes(p) : Infinity;
        const growing = expiry < dt && !this.heaterAt(p) ? expiry : dt;
        if (f.moist <= 0 || f.fertile <= 0) continue;
        const speed =
          (1 + (f.seedGrowth || 0) / 100) *
          (favoured ? 1 : 0.57) *
          (f.up ? 1.35 : 1) *
          (f.moist < 20 ? 0.48 : 1) *
          (f.fertile < 15 ? 0.56 : 1) *
          (1 + (f.growerTier ?? this.tier('farmer')) * 0.04);
        f.growth = Stock.clamp(f.growth + (growing * 100 * speed) / (spec[0] * 1440));
        f.moist = Stock.clamp(f.moist - (growing * spec[3]) / 60);
        if (f.growth >= 100)
          this.log(Stock.defs[f.crop].name + ' ready at ' + this.location(p) + '.', 'discovery');
      }
    }
  },
  farm(p, op, i) {
    const f = this.get(p);
    if (f?.k !== 'garden' || Coast.range(this.s.p, p) > 1) return false;
    if (op === 'plant') {
      if (f.crop || !Almanac.crops[i]) return false;
      const a = this.ingredients({ seeds: 1 });
      if (!a) return this.fail('Make a packet from nettles and brambles.');
      f.crop = i;
      // A shared garden keeps the planter's skill when they log out.
      if (this.deferTime) f.growerTier = this.tier('farmer');
      f.grade = a[0].q;
      f.seedGrowth = a[0].bonuses?.growth || 0;
      this.remove(a[0]);
      f.growth = 0;
    } else if (op === 'water') {
      const a = this.ingredients({ water: 1 }) || this.ingredients({ brine: 1 });
      if (!a) return this.fail('Bring clean or ditch water.');
      this.remove(a[0]);
      const can = this.tool('watering');
      for (const q of this.structures('garden', p, can ? 5 : 0)) this.get(q).moist = 100;
      this.wear(can);
    } else if (op === 'feed') {
      const stock = this.stock();
      const waste =
        stock.find((o) => Stock.defs[o.i].cat === 'Food' && !o.d && !this.reserved(o, stock)) ||
        stock.find((o) => o.i === 'bone' && this.available(o, stock)) ||
        stock.find((o) => o.i === 'herb' && this.available(o, stock));
      if (!waste) return this.fail('Use unprotected spoiled food, bone or sea nettles.');
      this.remove(waste);
      f.fertile = 100;
    } else if (op === 'reap') {
      if (!f.crop || f.growth < 100 || f.items.length) return false;
      const q = Math.min(125, Math.round(f.grade * 0.6 + f.fertile * 0.32 + 22 + this.tier('farmer') * 2));
      const n = Almanac.crops[f.crop][1] + (f.up ? 1 : 0) + Math.floor(this.tier('farmer') / 3);
      f.items = [...Array(n).fill(f.crop), 'seeds', ...(f.fertile >= 75 ? ['seeds'] : [])].map((i) =>
        this.create(i, 'Home grown at ' + this.location(), q, 100)
      );
      f.fertile = Stock.clamp(f.fertile - 28);
      f.crop = null;
      delete f.seedGrowth;
      delete f.growerTier;
      f.growth = 0;
      this.gain('farmer', 5);
    } else return false;
    this.gain('farmer');
    this.advance(14);
    this.emit('craft');
    return true;
  },
  cover(p) {
    let woods = 0,
      water = 0;
    for (let i = -5; i <= 5; i++)
      for (let j = -5; j <= 5; j++) {
        const q = p + i + j * Coast.W;
        if (Coast.range(q, p) > 5) continue;
        if (['tree', 'bush'].includes(this.get(q)?.k)) woods++;
        if ('wm'.includes(this.groundAt(q))) water++;
      }
    return { woods, water };
  },
  trapOdds(p, bait) {
    const { woods, water } = this.cover(p),
      coast = water >= 4 && ['bait', 'meat'].includes(bait);
    const animal = coast ? 'crab' : ['meat', 'potato'].includes(bait) ? 'boar' : 'hare';
    const chance = Stock.clamp(
      27 +
        Math.min(40, coast ? water * 2 : woods * 3) +
        (this.get(p).up ? 17 : 0) +
        (this.get(p).bonuses?.snareOdds || 0) +
        (this.night ? 9 : 0) +
        this.tier('farmer') * 3 +
        (bait === 'carrot' || bait === 'meat' ? 13 : 0),
      10,
      96
    );
    return { animal, chance };
  },
  setTrap(p, i) {
    const f = this.get(p);
    if (
      f?.k !== 'net' ||
      !f.built ||
      f.trap ||
      f.items.length ||
      Coast.range(p, this.s.p) > 1 ||
      !Almanac.trapBait.includes(i)
    )
      return false;
    const agent = this.ingredients({ [i]: 1 });
    if (!agent) return this.fail('Missing bait.');
    const odds = this.trapOdds(p, i);
    this.remove(agent[0]);
    f.trap = { ...odds, i, due: this.s.t + (f.up ? 360 : 720), roll: Math.floor(this.random() * 100) };
    this.gain('farmer');
    this.advance(8);
    this.emit('craft');
    return true;
  },
  checkTrap(p) {
    const f = this.get(p),
      t = f?.trap;
    if (!t || this.s.t < t.due || Coast.range(this.s.p, p) > 1) return false;
    f.trap = null;
    this.advance(5);
    if (t.roll >= t.chance) {
      this.log('Empty trap. Something took the bait.', 'warn');
      return false;
    }
    const list =
      t.animal === 'crab'
        ? ['crab', 'crab']
        : t.animal === 'boar'
          ? ['meat', 'meat', 'bone', 'leather']
          : ['meat', 'bone', 'leather'];
    if (f.up) list.push(t.animal === 'crab' ? 'crab' : 'meat');
    f.items = list.map((i) => {
      const o = this.create(i, 'Trap · ' + t.animal, 96, 100);
      o.b = o.t = t.due;
      return Stock.age(o, this.s.t, 28);
    });
    this.gain('farmer', 4);
    this.emit('loot');
    return true;
  },
  onWater() {
    return (
      Coast.neighbours(this.s.p).some((p) => ['w', 'm'].includes(this.groundAt(p))) ||
      ['w', 'm'].includes(this.ground)
    );
  },
  dig() {
    const soil = ['a', 'g', 'd', 'u', 's'].includes(this.ground);
    if (!soil) return this.fail('Dig in soft soil or sand.');
    const n = ['rain', 'storm'].includes(this.weather) ? 4 : 2;
    for (let k = 0; k < n; k++) this.give(this.create('bait', 'Dug at ' + this.location(), 95, 100));
    this.advance(20);
    this.gain('field');
    this.emit('loot');
    return true;
  },
  waters() {
    return this.ground === 'w' || this.site % 4 === 3 ? 2 : this.site % 4 === 2 ? 1 : 0;
  },
  stockFish(i) {
    const water = this.waters(),
      cold = this.climate().phase === 1;
    const species =
      water === 2
        ? ['cod', 'fish', 'crab']
        : water === 1
          ? ['fish', 'crab', 'eel']
          : ['perch', 'fish', 'eel'];
    let shoal = [...species];
    if (this.night) shoal.push('eel', 'eel', 'eel');
    if (i === 'meat' && water > 0) shoal.push('crab', 'crab', 'crab');
    if ((i === 'lure' && water === 2) || (cold && water > 0)) shoal.push('cod', 'cod');
    if (i === 'bait' && water === 0) shoal.push('perch', 'perch');
    const feeding = (this.hour >= 5 && this.hour < 8) || (this.hour >= 17 && this.hour < 20);
    const ecology = CoastLife.shoal(this, shoal, i);
    const chance = Stock.clamp(
      51 +
        ecology +
        this.tier('angler') * 3 +
        (feeding ? 18 : 0) +
        (i === 'lure' || i === 'bait' ? 15 : 0) +
        (this.tide && water ? 10 : 0) +
        (this.weather === 'rain' ? 9 : this.weather === 'storm' ? -18 : 0) -
        (cold ? 9 : 0),
      20,
      97
    );
    return { shoal, chance };
  },
  fishingBait(i) {
    return this.s.bag.find((o) => o.i === i && this.available(o));
  },
  cast(i) {
    if (this.s.line || !this.tool('rod') || !this.onWater() || !Almanac.bait.includes(i))
      return this.fail('Stand at the water with a sea rod.');
    const bait = this.fishingBait(i);
    if (!bait) return this.fail('Bring unprotected bait or make a lure.');
    const { shoal, chance } = this.stockFish(i);
    const rig = CoastLife.useRig(this);
    if (i !== 'lure') this.remove(bait);
    else this.wear(bait);
    const falls = this.s.falls;
    this.wear(this.tool('rod'), 0.6);
    this.advance(18);
    if (this.s.falls !== falls) return false;
    this.gain('angler');
    if (this.random() * 100 >= chance) {
      this.log('A ripple. No bite this time.', 'warn');
      return false;
    }
    const target = shoal[Math.floor(this.random() * shoal.length)];
    this.s.line = {
      target,
      rig,
      dist: target === 'cod' ? 38 : 28,
      strain: 38,
      force: Math.floor(this.random() * (rig === 'leger' ? 24 : 32)) + 8,
    };
    CoastLife.hooked(this, this.s.line, i);
    this.emit('discovery');
    return true;
  },
  reelDistance() {
    const rod = this.tool('rod');
    return (
      9 +
      (this.s.line?.rig === 'floatrig' ? 2 : 0) +
      (rod ? Stock.effective(rod, 'catch') : 0) +
      Math.floor(this.tier('angler') / 2)
    );
  },
  reel(action) {
    const f = this.s.line;
    if (!f) return false;
    if (action === 'cut') {
      CoastLife.escape(this, f);
      this.s.line = null;
      return false;
    }
    const levels = { reel: [24, this.reelDistance()], hold: [-10, 4], ease: [-43, -3] };
    if (!levels[action]) return false;
    const [strain, metres] = levels[action];
    f.strain += f.force + strain;
    f.dist -= metres;
    f.force = 4 + Math.floor(this.random() * (f.rig === 'leger' ? 30 : 39));
    this.advance(2);
    if (!this.s.line) return false;
    if (f.strain >= 100 || f.strain < 0 || f.dist > 65) {
      this.log(f.strain >= 100 ? 'The line snapped.' : 'The line went slack.', 'warn');
      CoastLife.escape(this, f);
      this.s.line = null;
      return false;
    }
    if (f.dist <= 0) {
      const o = this.create(
        f.target,
        'Caught at ' + this.location(),
        83 + Math.floor(this.random() * 30) + this.tier('angler'),
        100
      );
      this.s.line = null;
      this.gain('angler', 5);
      CoastLife.landed(this, f, o);
      this.log(
        'Landed ' + Stock.defs[f.target].name + ' · ' + o.length + ' cm · ' + o.catchGrams + ' g.',
        'loot'
      );
      this.give(o);
      return false;
    }
    this.emit('select');
    return true;
  },
});
