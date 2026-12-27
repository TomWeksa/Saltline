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
  function sunny(climate) {
    return climate.sun && climate.weather === 'clear';
  }
  function windOutput(weather) {
    return { clear: 1.25, fog: 0, rain: 2, storm: 4, snow: 1.6 }[weather] || 0;
  }
  function generation(f, climate) {
    if (f.k === 'solar') return sunny(climate) ? 2 * (1 + (f.bonuses?.solarGain || 0) / 100) : 0;
    if (f.k === 'windmill') return (climate.wind ?? windOutput(climate.weather)) * turbineFactor(f);
    return 0;
  }
  // A source's output is shared. Extra banks increase storage, never production.
  function reserve(banks) {
    return banks.reduce((sum, f) => sum + f.charge, 0);
  }
  function transfer(banks, amount, direction) {
    // Share each transfer equally. Redistribute any remainder when a bank
    // hits zero or its own capacity (including upgraded and trait bonuses).
    const space = (f) => direction > 0 ? bankCapacity(f) - f.charge : f.charge;
    let open = banks.filter((f) => space(f) > 1e-10);
    while (amount > 1e-10 && open.length) {
      const share = amount / open.length;
      for (const f of open) {
        const moved = Math.min(share, space(f));
        f.charge = storedCharge(f.charge + direction * moved);
        amount -= moved;
      }
      if (amount > 1e-10) open = open.filter((f) => space(f) > 1e-10);
    }
  }
  function discharge(banks, amount) {
    if (reserve(banks) + 1e-10 < amount) return false;
    transfer(banks, amount, -1);
    return true;
  }
  function charge(banks, amount) {
    transfer(banks, amount, 1);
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
  const cellUnits = 6;
  function chargingCells(f) {
    return (f?.items || []).filter(
      (o) => o.i === 'cell' && (o.socket === 1 || o.socket === 2) && o.d > 0 && Stock.cellCharge(o) < 100
    );
  }
  function socketDraw(f) {
    return 1 + (f?.bonuses?.chargeSpeed || 0) / 100;
  }
  function chargerDraw(f) {
    return chargingCells(f).length * socketDraw(f);
  }
  // Split a limited supply equally. Serving the fullest cell first lets
  // the other socket use its leftover share without exceeding its own rate.
  function chargeCells(f, cells, available, minutes, preview) {
    const limit = (minutes * socketDraw(f)) / 60;
    let used = 0;
    for (let i = 0; i < cells.length; i++) {
      const o = cells[i];
      const before = Stock.cellCharge(o);
      const room = ((100 - before) * cellUnits) / 100;
      const share = Math.max(0, available - used) / (cells.length - i);
      const units = Math.min(limit, room, share);
      used += units;
      if (preview) {
        preview[o.socket] = (units * 100 * 60) / (cellUnits * minutes);
      } else if (units > 0) {
        o.cellCharge = room - units < 1e-10 ? 100 : before + (100 * units) / cellUnits;
      }
    }
    return used;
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
      // Clear spells can be still. Slot boundaries also divide long actions.
      wind: weather === 'clear' && Coast.hash(seed ^ slot ^ 0x12341) % 3 === 0 ? 0 : windOutput(weather),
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
    sunny,
    generation,
    reserve,
    discharge,
    charge,
    bankCapacity,
    storedCharge,
    heaterReady,
    heaterDraw,
    chargingCells,
    chargerDraw,
    chargeCells,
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
  // A wall and every room in a building share its footprint. Keep the short
  // cable reach outdoors for field equipment and pre-existing installations.
  gridLinked(p, q) {
    const a = this.lotAt(p), b = this.lotAt(q);
    return a && b ? a === b : Coast.range(p, q) <= Almanac.gridRange;
  },
  gridSites(p, k) {
    return this.s.stations.filter((q) => this.gridLinked(p, q) && (!k || this.get(q)?.k === k));
  },
  gridBanks(p) {
    return this.gridSites(p, 'battery').map((q) => this.get(q));
  },
  gridLive(p = this.s.p) {
    const climate = this.climate();
    return this.s.stations.some((q) => {
      const f = this.get(q);
      return f && (f.k === 'solar' || f.k === 'windmill') && this.gridLinked(p, q) &&
        Almanac.generation(f, climate) > 0;
    });
  },
  // A working array or turbine runs appliances directly. A disconnected or
  // idle source has no residual power. Only the banks can cover a shortfall.
  gridAvailable(p = this.s.p, amount = 1) {
    return this.gridLive(p) || Almanac.reserve(this.gridBanks(p)) + 1e-10 >= amount;
  },
  drawPower(p, amount) {
    return this.gridLive(p) || Almanac.discharge(this.gridBanks(p), amount);
  },
  bank(p = this.s.p, links = this.gridSites(p, 'battery')) {
    let fullest;
    for (const q of links) {
      const bank = this.get(q);
      if (!fullest || bank.charge > fullest.charge) fullest = bank;
    }
    return fullest;
  },
  // Animate the actual station supplying the upgrade or power. A portable
  // tool roll and hand recipes have no fixed point in the world.
  stationTile(at, minutes = 0, count = 1) {
    const action = at === 'Fire' ? 'fire' : at === 'Bench' ? 'bench' : Almanac.stations[at];
    if (!action) return null;
    const sites = this.nearby(3).filter(([q, f]) => {
      if (f.action !== action) return false;
      if (action !== 'fire') return true;
      // One fire must last the entire batch to supply its own upgrades.
      const duration = Math.ceil(minutes * (1 - (f.bonuses?.batchTime || 0) / 100)) * count;
      return this.fireReaches(q) && this.fireRemaining(q) >= duration;
    });
    if (sites.length > 1)
      sites.sort(([, a], [, b]) => (b.bonuses?.batchTime || 0) - (a.bonuses?.batchTime || 0));
    const cost = Almanac.watts[at] * count;
    if (cost) return sites.find(([p]) => this.gridAvailable(p, cost))?.[0] ?? null;
    const site = sites.find(([, f]) => f.up) || sites[0];
    if (site) return site[0];
    return at === 'Fire' && this.baseAt()?.heatUntil >= this.s.t + Math.max(1, minutes * count)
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
  powered(at) {
    return !Almanac.watts[at] || this.stationTile(at) != null;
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
    const links = this.gridSites(p, 'battery');
    if (!links.length) return this.fail('Connect an indoor battery bank to the generator.');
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
    const { machineDraw } = Almanac;
    const cost = machineDraw[k];
    if (!cost && !['battery', 'solar', 'windmill', 'heater', 'charger', 'machinery'].includes(k)) return null;
    if (!f && this.get(p)?.k === k) f = this.get(p);
    if (k === 'machinery' && (f ? !f.built : !!this.get(p))) return null;
    const links = this.gridSites(p).filter((q) => {
      if (q === p) return false;
      const station = this.get(q);
      if (!station) return false;
      if (k === 'machinery') return station.k === 'battery';
      return machineDraw[station.k] || ['battery', 'windmill', 'solar', 'heater', 'charger', 'relay'].includes(station.k)
        || (station.k === 'machinery' && station.built);
    });
    const result = (online, label, detail) => ({ online, label, links, detail });
    const units = (n) => Math.floor(n * 100 + 1e-9) / 100;
    const climate = this.climate();
    const banks = this.gridBanks(p);
    const stored = Almanac.reserve(banks);
    const battery = banks.length
      ? banks.length + (banks.length === 1 ? ' bank · ' : ' banks · ') + units(stored) + ' units stored.'
      : 'Fit an indoor battery bank to save surplus power.';
    if (k === 'solar' || k === 'windmill') {
      const output = Almanac.generation(f || { k }, climate);
      const idle = k === 'windmill' ? 'Calm · idle' : !climate.sun ? 'Night · idle' : 'Overcast · idle';
      return result(output > 0, output ? 'Generating · ' + units(output) + ' units/h' : idle, battery);
    }
    const input = links.reduce((n, q) => n + Almanac.generation(this.get(q), climate), 0);
    const live = input > 0;
    if (k === 'battery') {
      const district = Landmarks.lit(this, p);
      const output = input + (district ? 2 : 0);
      const charge = f?.charge ?? 0;
      const label = units(charge) + ' / ' + Almanac.bankCapacity(f) + ' units';
      const full = charge >= Almanac.bankCapacity(f);
      const supply = output
        ? 'Grid input · ' + units(output) + ' units/h' + (district ? ' including 2 from Trent.' : '.')
        : 'No generation. Use a wall array, turbine or charcoal generator.';
      return result(charge > 0 || output > 0, (full ? 'Full' : charge ? 'Stored' : 'Empty') + ' · ' + label,
        supply + (banks.length > 1 ? ' ' + battery : ''));
    }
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
      const banks = count + (count === 1 ? ' bank' : ' banks') + ' connected. ';
      const action = plan.units
        ? 'One charcoal supplies ' +
          Almanac.unitLabel(plan.units) +
          ' to the bank with the most room in 15 minutes.'
        : 'One charcoal supplies up to ' +
          (6 + (f?.bonuses?.extraPower || 0)) +
          ' units in 15 minutes. A bank needs free capacity.';
      return { ...result(ready, label, banks + action), ...plan };
    }
    const supply = (live ? 'Live generation · ' + units(input) + ' units/h. ' : '') + battery;
    if (k === 'charger') {
      const { online, rates } = this.tickGrid(1, climate, { p, f, charger: true });
      const count = f?.items?.length || 0;
      const full = count && f.items.every((o) => Stock.cellCharge(o) >= 100);
      const state = full ? 'Charged' : !online ? 'No power' : rates[1] || rates[2] ? 'Charging' : 'Ready';
      return { ...result(online, state + ' · ' + count + '/2', supply), rates };
    }
    if (k === 'heater') {
      const on = f?.on !== false;
      const draw = Almanac.heaterDraw(f);
      const online = on && this.tickGrid(1, climate, { p, f });
      return result(online, !on ? 'Switched off' : online ? 'Online · ' + draw + '/h' : 'No power',
        supply + ' Heating draws ' + draw + ' per hour.');
    }
    const online = live || stored + 1e-10 >= cost;
    return result(online,
      live ? 'Direct power' : online ? 'On battery · ' + cost + ' units/batch' : 'Low · ' + units(stored) + ' / ' + cost + ' units',
      supply + ' Each batch on batteries needs ' + cost + ' units.');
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
  chargerRates(p) {
    const f = this.get(p);
    if (f?.k !== 'charger') return { 1: 0, 2: 0 };
    return this.tickGrid(1, this.climate(), { p, f, charger: true }).rates;
  },
  // The inspector previews one minute in the same order as the world.
  // Retain shared bank identities in the preview. Only copies can lose
  // charge, and portable cells report rates without changing state.
  tickGrid(dt, climate, preview = null) {
    const copies = preview && new Map();
    const banksAt = (p) => {
      const banks = this.gridBanks(p);
      if (!preview) return banks;
      return banks.map((bank) => {
        if (!copies.has(bank)) copies.set(bank, { ...bank });
        return copies.get(bank);
      });
    };
    // Each source feeds the connected loads first and deposits only the
    // remaining energy. Keep minute ordering at a full or nearly empty bank.
    const sources = [];
    const districts = new Set();
    for (const p of this.s.stations) {
      const f = this.get(p);
      if (!f) continue;
      let rate = Almanac.generation(f, climate);
      if (f.k === 'battery' && Landmarks.lit(this, p)) {
        const district = this.lotAt(p) || p;
        if (districts.has(district)) continue;
        districts.add(district);
        rate = 2;
      }
      if (rate > 0) sources.push({ p, rate, banks: banksAt(p) });
    }
    // Heating takes priority. A proposed fixture joins the end of its
    // own queue, as it will when built or set down after a move.
    const loads = [];
    for (const kind of ['heater', 'charger']) {
      const charger = kind === 'charger';
      if (charger && preview && !preview.charger) break;
      const sites = this.structures(kind);
      const inspecting = preview && !!preview.charger === charger;
      if (inspecting && !sites.includes(preview.p)) sites.push(preview.p);
      for (const p of sites) {
        const target = inspecting && p === preview.p;
        const f = target ? { ...preview.f, on: true } : this.get(p);
        let cells;
        if (charger) {
          cells = Almanac.chargingCells(f);
          if (!cells.length && !target) continue;
          cells.sort((a, b) => Stock.cellCharge(b) - Stock.cellCharge(a));
        } else {
          if (!preview) f.active = false;
          if (!f.on) continue;
        }
        const incoming = sources.filter((source) => this.gridLinked(p, source.p));
        loads.push({ f, incoming, banks: banksAt(p), cells, target });
      }
    }
    for (let remaining = dt; remaining > 0 && (sources.length || loads.length); ) {
      const step = loads.length ? Math.min(1, remaining) : remaining;
      remaining -= step;
      for (const source of sources) source.left = (source.rate * step) / 60;
      for (const { f, incoming, banks, cells, target } of loads) {
        const generation = incoming.reduce((sum, source) => sum + source.left, 0);
        const available = generation + Almanac.reserve(banks);
        let need;
        if (cells) {
          const rates = preview && { 1: 0, 2: 0 };
          need = Almanac.chargeCells(f, cells, available, step, rates);
          if (target) return { online: available > 1e-10, rates };
        } else {
          const active = Almanac.heaterReady(available, step, f);
          if (target) return active;
          if (!preview) f.active = active;
          if (!active) continue;
          need = (step * Almanac.heaterDraw(f)) / 60;
        }
        for (const source of incoming) {
          const used = Math.min(source.left, need);
          source.left -= used;
          need -= used;
        }
        if (need > 0) Almanac.discharge(banks, need);
      }
      for (const source of sources) if (source.left > 0) Almanac.charge(source.banks, source.left);
    }
  },
  tickBase(dt, climate) {
    const s = this.s;
    if (!s.stations.length) return;
    const { weather, phase, temp } = climate,
      wet = weather === 'rain' || weather === 'storm';
    this.tickGrid(dt, climate);
    for (const p of s.stations) {
      const f = this.get(p);
      if (!f) continue;
      if (f.k === 'relay' && !(f.powerUntil > s.t + dt)) this.backupRelay(p, f, climate);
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
          (f.fertile < 15 ? 0.56 : 1);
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
      const q = Math.min(125, Math.round(f.grade * 0.6 + f.fertile * 0.32 + 22));
      const n = Almanac.crops[f.crop][1] + (f.up ? 1 : 0);
      f.items = [...Array(n).fill(f.crop), 'seeds', ...(f.fertile >= 75 ? ['seeds'] : [])].map((i) =>
        this.create(i, 'Home grown at ' + this.location(), q, 100)
      );
      f.fertile = Stock.clamp(f.fertile - 28);
      f.crop = null;
      delete f.seedGrowth;
      delete f.growerTier;
      f.growth = 0;
    } else return false;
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
        (Meals.active(this, 'fishing') ? 15 : 0) +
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
      (Meals.active(this, 'fishing') ? 2 : 0)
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
        83 + Math.floor(this.random() * 30),
        100
      );
      this.s.line = null;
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
