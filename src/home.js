'use strict';

// Household objects keep their normal inventory serial. A display is a numbered
// position on a specific piece of furniture, never a second copy of the object.
const HomeLife = (() => {
  const { x, y, range } = Coast;
  const { clamp, defs } = Stock;
  const { round, max, min, floor, ceil } = Math;
  defs.mug = {
    i: 'mug',
    name: 'Enamel mug',
    material: 'steel',
    m: 184,
    v: 420,
    cat: 'Tools',
    slot: 'tool',
    stats: {},
    desc: 'A blue rim and a thumb of bare steel beneath the handle. Holds 350 ml. Stand it out in the rain, boil the water and steep nettles.',
    recycle: ['scrap'],
  };
  defs.handlamp = {
    i: 'handlamp',
    name: 'Storm lantern',
    material: 'electrical',
    m: 760,
    v: 1150,
    cat: 'Tools',
    slot: 'tool',
    stats: {},
    desc: 'Set it on a surface or hang it beside a pitched tent for a pool of amber light. Use live power, one dry cell or two stored units for twelve hours of light. Switch it off to save the charge.',
    recycle: ['glass', 'wire'],
  };
  Stock.plans.push(
    { i: 'mug', req: { scrap: 1, resin: 1 }, time: 18, at: 'Bench', n: 1 },
    { i: 'handlamp', req: { tinlid: 1, glass: 1, wire: 1, cell: 1 }, time: 28, at: 'Bench', n: 1 }
  );
  Stock.structures.mantel = [
    'Display shelves',
    'plank',
    { wood: 2, nails: 1 },
    'Six places for finds and working objects. They remain visible and set aside from crafting. Arrange them under Household.',
  ];
  const places = {
    bed: 1,
    tent: 2,
    table: 3,
    bench: 2,
    desk: 3,
    chair: 1,
    sofa: 2,
    cupboard: 2,
    chest: 2,
    shelf: 3,
    mantel: 6,
  };
  const capacity = (f) => (f && Object.hasOwn(places, f.k) ? places[f.k] : 0);
  const shown = (f) => (f?.items || []).filter((a) => a.displaySlot && !a.bagId);
  // A tent has a bedroll and an exterior hook. The hook illuminates
  // the entrance without taking up space on the bedroll.
  const specificSlot = (f, n) =>
    f.k === 'tent' ? (n === 1 ? 'blanket' : 'handlamp') : f.k === 'bed' ? 'blanket' : null;
  function fitsSlot(f, o, n) {
    const wanted = specificSlot(f, n);
    if (wanted) return wanted === o.i;
    return o.i !== 'blanket' || f.k !== 'sofa' || !shown(f).some((piece) => piece.i === 'blanket');
  }
  const blanket = (f) => f?.items?.find((o) => o.i === 'blanket' && o.displaySlot);
  function insulation(f) {
    const o = blanket(f);
    if (!o?.d) return 0;
    // The wool loses loft as it wets through. It regains it as it dries.
    return round(24 * (1 - clamp(o.w || 0) / 100));
  }
  function blanketWarmth(g, activity, at) {
    if (activity === 'sit') {
      let best = 0;
      for (const [p, f] of g.nearby(1, at))
        if (f.k === 'sofa' && g.lotAt(p) === g.lotAt(at)) best = max(best, insulation(f));
      return best;
    }
    if (activity === 'sleep' || (activity === 'bivvy' && g.campAt(at)?.roll.d)) return insulation(g.get(at));
    return 0;
  }
  const lanternTime = (o, now) =>
    o.lanternUntil ? max(0, o.lanternUntil - now) : (o.remainingLight ?? Stock.burnMinutes(o));
  const shining = (o, now) => o.i === 'handlamp' && o.d > 0 && o.lanternUntil > now;
  const warmDrink = (o, now) => o.hotUntil > now && o.waterMl;
  const flash = (g, point) => g.get(point)?.items?.some((o) => o.displaySlot && shining(o, g.s.t));
  const lampBeside = (g, p) =>
    g.nearby(1, p).some(([q, f]) => q !== p && g.lotAt(q) === g.lotAt(p) && (f.k === 'lamp' || flash(g, q)));
  const positionName = (p) => x(p) + ' / ' + y(p);
  const location = (g, p) => g.fixtureName(g.get(p));
  function link(p) {
    return canReach(G, p) ? btn('hmsurface:' + p, 'Arrange display', 'small') : '';
  }
  // Shelves have room for every old display slot. Change only the furniture
  // type, including recovered carts and anything a dropped bundle covers.
  function restoreDisplay(f) {
    if (!f) return;
    if (f.k === 'pegRail') {
      f.k = 'mantel';
      if (f.action === 'pegRail') f.action = 'mantel';
    }
    if (f.cargo) restoreDisplay(f.cargo.object);
    if (f.under) restoreDisplay(f.under);
  }
  function init(g) {
    g.displayed = new Set();
    g.displaysByLot = new Map();
    g.clothesRacks = new Map();
    g.homeSight = null;
    restoreDisplay(g.s.haul?.object);
    for (const p of Object.keys(g.s.changes)) {
      const f = g.get(+p);
      restoreDisplay(f);
      track(g, +p, f);
    }
    g.s.houseBook ??= [];
    g.wetTracks = [];
    g.lastFoot = g.s.p;
    // Split along the long axis. A draught screen can later separate the
    // two bays without blocking floor tiles or sealing a way out.
    for (const lot of Object.values(g.world.lots)) {
      lot.lights = new Set(
        lot.tiles.filter((p) => {
          const f = g.get(p);
          return f?.k === 'lamp' || g.isHearth(f);
        })
      );
      lot.crosswise = lot.height > lot.width;
      lot.seam = lot.crosswise ? lot.Y + floor(lot.height / 2) : lot.X + floor(lot.width / 2);
      lot.windows = [0, 1].map((z) => {
        const choices = lot.tiles.filter(
          (p) =>
            p !== lot.flue &&
            bay(lot, p) === z &&
            g.world.ground[p] === 'h' &&
            (lot.crosswise ? x(p) === lot.X : y(p) === lot.Y)
        );
        return (
          choices.find((p) => !lot.crosswise && (x(p) - lot.X) % 3 === 2) ??
          choices[floor(choices.length / 2)]
        );
      });
    }
  }
  function track(g, p, f) {
    if (!g.displayed) return;
    // A rack is open to the air even when abandoned with a lost pack.
    // Index the physical fixture, leaving the display and its slots separate.
    g.clothesRacks.delete(p);
    for (let layer = f; layer; layer = layer.under) {
      const rack = layer.k === 'clothesRack' ? layer : layer.cargo?.object;
      if (rack?.k === 'clothesRack') g.clothesRacks.set(p, rack);
    }
    const lot = g.lotAt(p);
    const key = lot?.key;
    if (lot?.lights) {
      if (f?.k === 'lamp' || g.isHearth(f)) lot.lights.add(p);
      else lot.lights.delete(p);
    }
    if (capacity(f) && f.items?.some((o) => o.displaySlot)) {
      f.surfaceAt = p;
      g.displayed.add(p);
      if (!g.displaysByLot.has(key)) g.displaysByLot.set(key, new Set());
      g.displaysByLot.get(key).add(p);
    } else {
      if (f) delete f.surfaceAt;
      g.displayed.delete(p);
      g.displaysByLot.get(key)?.delete(p);
    }
    g.homeSight = null;
  }
  function switchOff(g, o) {
    if (o.i !== 'handlamp' || !o.lanternUntil) return;
    o.remainingLight = lanternTime(o, g.s.t);
    delete o.lanternUntil;
    g.homeSight = null;
  }
  function lift(g, o) {
    if (!o?.displaySlot) return;
    delete o.displaySlot;
    switchOff(g, o);
  }
  function extraSight(g) {
    if (!g.displayed || !g.night) return 0;
    const s = g.s,
      cached = g.homeSight;
    if (cached?.p === s.p && cached.t === s.t) return cached.amount;
    const lot = g.lotAt(),
      base = g.baseAt();
    const bayLight = lot && base ? room(base, bay(lot, s.p)) : null;
    let amount = bayLight?.wiredUntil > s.t || (g.campAt() && lampBeside(g, s.p)) ? 2 : 0;
    for (const p of g.displaysByLot.get(lot?.key) || []) {
      if (range(s.p, p) > 3) continue;
      if (flash(g, p)) {
        amount = 2;
        break;
      }
    }
    g.homeSight = { p: s.p, t: s.t, amount };
    return amount;
  }
  const bay = (lot, p) => +((lot.crosswise ? y(p) : x(p)) >= lot.seam);
  const bayName = (lot, z) => (lot.crosswise ? ['North', 'South'] : ['West', 'East'])[z];
  const room = (base, z) => base?.quarters?.[z] ?? {};
  const rain = (climate) => ['storm', 'rain', 'snow'].includes(climate.weather);

  // The two bays share electric heat in a sealed building. The divider
  // moderates stove heat and draughts, while rugs and curtains stay local.
  function air(g, p, climate = g.climate(), time = g.s.t) {
    const lot = g.lotAt(p),
      base = g.baseAt(p);
    if (!lot || !base) return null;
    const z = bay(lot, p),
      r = room(base, z),
      other = room(base, 1 - z);
    const closed = base.screen && !base.screenTied;
    const aperture = !!r.open,
      curtain = r.curtain && !r.drawnBack;
    const wet = rain(climate);
    const hole = g.roofGap(p);
    const leaks = lot.holes
      ? lot.tiles.some((q) => bay(lot, q) === z && g.roofGap(q) && range(q, p) <= 2)
      : false;
    const door = !base.shutters && lot.gates.some((q) => range(q, p) <= 2 && (!closed || bay(lot, q) === z));
    const gust =
      (aperture ? (curtain ? 1 : 3) : 0) + (!closed && other.open ? 1 : 0) + (door ? 1 : 0) + (leaks ? 1 : 0);
    const draft = hole ? 5 : min(5, gust + (gust && climate.weather === 'storm' ? 1 : 0));
    const fire = base.heatUntil > time;
    const stoveReach = closed && bay(lot, lot.flue) !== z ? 0.35 : 1;
    const heater = g.heaterAt(p);
    // Once the stove burns down, masonry continues to radiate a
    // little heat. Lined bays cool more slowly, especially with windows shut.
    const cooling =
      base.heatUntil && !fire
        ? 4 * Math.exp(((base.heatUntil - time) * (1 + draft)) / (base.insulation ? 150 : 55))
        : 0;
    const heat = !hole ? max((fire ? 12 : cooling) * stoveReach, heater ? 9 : 0) : 0;
    let damp = 0;
    for (const q of g.displaysByLot?.get(lot.key) || []) {
      if (closed && bay(lot, q) !== z) continue;
      for (const o of g.get(q)?.items || []) if (o.displaySlot && o.w > 20) damp += o.w / 20;
    }
    const sunlight = climate.sun && !curtain && !wet;
    const carpet = r.rug != null && range(p, r.rug) <= 1;
    const light = r.wiredUntil > time;
    const warmth =
      (base.insulation ? 4 : 0) +
      (base.roof ? 1 : 0) +
      (carpet ? 1 : 0) +
      (curtain ? 1 : 0) +
      (sunlight ? 1 : 0);
    const temp = climate.temp + (hole ? 0 : round(heat + warmth - draft * 1.6));
    const humidity = round(
      clamp(
        (wet ? 86 : climate.weather === 'fog' ? 91 : 60) +
          (leaks ? 9 : 0) +
          min(14, damp) -
          heat * 2 -
          (base.roof ? 7 : 0) -
          (draft && !wet ? 9 : 0)
      )
    );
    return {
      z,
      r,
      hole,
      leaks,
      draft,
      temp,
      humidity,
      heat,
      heater,
      carpet,
      curtain,
      light,
      sunlight,
      closed,
    };
  }
  function warmth(g, p, climate) {
    if (!g.baseAt(p)) return 0;
    const a = air(g, p, climate);
    if (!a || a.hole) return 0;
    return (
      ((a.carpet ? 1 : 0) + (a.curtain ? 1 : 0) + (a.sunlight ? 0.5 : 0) - a.draft * 1.3) * 0.007 -
      (a.humidity > 85 ? 0.005 : 0) -
      (a.closed && g.baseAt(p).heatUntil > g.s.t && a.heat < 6 ? 0.2 : 0) +
      (a.heat < 6 && g.baseAt(p).heatUntil <= g.s.t ? a.heat * 0.009 : 0)
    );
  }
  function restBonus(g) {
    const bed = g.near('bed', 1);
    if (!bed) return 0;
    const a = air(g, bed[0]);
    const bedding = g.world.roofs[bed[0]] != null ? (bed[1].bonuses?.bunkRest || 0) / 100 : 0;
    if (!a || a.hole) return bedding;
    return bedding + (a.carpet ? 0.045 : 0) + (a.curtain ? 0.04 : 0) + (bed[1].quilt ? 0.1 : 0);
  }
  function environment(g, p, f, o, climate = g.climate(), time = g.s.t) {
    const fly = f.k === 'tent' && f.roll?.d > 0;
    const outside = !fly && g.world.roofs[p] == null,
      wet = rain(climate);
    const a = outside ? null : air(g, p, climate, time);
    const source = fly
      ? 'Under the tent fly'
      : outside
        ? wet
          ? 'Exposed to rain'
          : 'Outside'
        : 'On display';
    const heat = (!outside || !wet) && (g.dryingFire(p, time) || a?.heat >= 8 || (!a && g.heated(p)));
    // Humidity still affects comfort, but gear left under an intact roof
    // dries the same way it would in a cupboard.
    const moisture = outside && wet ? (climate.weather === 'storm' ? 95 : 72) : 0;
    return { wet: moisture, heat, chill: 1, source, quench: 'On display' };
  }
  function rackEnvironment(g, p, climate = g.climate(), time = g.s.t, rack = g.get(p)) {
    const sheltered = g.world.roofs[p] != null;
    const rain = sheltered ? 0 : Almanac.precipitation[climate.weather] || 0;
    const wading = g.groundAt(p) === 'm';
    const wet = max(rain, wading ? 90 : 0);
    // Falling water reaches the fabric directly. Moving the rack one tile
    // under a sound roof lets the stove or heater help again.
    const heat = !wet && (g.dryingFire(p, time) || g.heaterAt(p) || g.baseAt(p)?.heatUntil > time);
    let source = sheltered ? 'Hanging under cover' : 'Hanging outside';
    if (heat) source = 'Near heat';
    if (rain) source = g.roofGap(p) ? 'Roof leak' : climate.weather === 'snow' ? 'Snow' : 'Rain';
    if (wading) source = 'Shallow water';
    return { sheltered, wet, heat, source, airflow: wet ? 1 : 2 * (1 + (rack?.bonuses?.rackAir || 0) / 100) };
  }
  function advance(g, previousTime, sky = g.climate(previousTime)) {
    const s = g.s;
    if (!g.displayed || s.t <= previousTime) return;
    if (g.lastFoot !== s.p) {
      const p = g.lastFoot;
      if (p != null && range(s.p, p) <= 1 && (g.groundAt(p) === 'm' || (!g.inside && rain(g.climate()))))
        g.wetFeet = s.t + 16;
      if (g.wetFeet > s.t) {
        g.wetTracks.push({ p: s.p, t: s.t, d: s.dir });
        if (g.wetTracks.length > 10) g.wetTracks.shift();
      }
      g.lastFoot = s.p;
    }
    // The clock splits at changes to weather, stove fuel and heater power.
    // Use the same interval while away from home, asleep or recovering.
    for (const [p, rack] of g.clothesRacks) {
      if (!rack.items?.length) continue;
      const exposure = rackEnvironment(g, p, sky, previousTime, rack);
      for (const o of rack.items) ItemEffects.advance(o, s.t, exposure);
    }
    // Shelved objects also use ItemEffects and share the same timestamps.
    for (const p of g.displayed) {
      const f = g.get(p),
        pieces = shown(f);
      if (!pieces.length) {
        track(g, p, f);
        continue;
      }
      for (let start = previousTime; start < s.t; ) {
        const period = Almanac.weatherPeriod;
        const deadline = g.baseAt(p)?.heatUntil;
        const end = min(
          s.t,
          (floor(start / period) + 1) * period,
          (floor(start / 60) + 1) * 60,
          deadline > start ? deadline : Infinity
        );
        const climate = start === previousTime ? sky : g.climate(start);
        const exposure = environment(g, p, f, pieces[0], climate, start);
        for (const o of pieces) {
          if (
            o.i === 'mug' &&
            o.d > 0 &&
            rain(climate) &&
            g.world.roofs[p] == null &&
            climate.weather !== 'snow'
          ) {
            const amount = (end - start) * (climate.weather === 'storm' ? 2 : 1);
            if (!(o.waterMl >= 350)) {
              o.waterMl = min(350, (o.waterMl || 0) + amount);
              o.liquid = 'rain';
              delete o.hotUntil;
            }
          }
          ItemEffects.advance(o, end, exposure);
          if (o.i === 'handlamp' && o.lanternUntil && (o.lanternUntil <= end || !o.d)) switchOff(g, o);
        }
        start = end;
      }
    }
    g.homeSight = null;
  }

  // Display controls are anchored to the actual fixture. Every movement is
  // revalidated, including after placing a previously loaded piece elsewhere.
  function canReach(g, p) {
    const f = g.get(p);
    return (
      Number.isInteger(p) &&
      (range(p, g.s.p) === 1 || (p === g.s.p && f?.k === 'tent')) &&
      capacity(f) &&
      g.canAlter(p) &&
      !f.lock &&
      (!f.pool || (f.items && !g.canSearchAgain(f))) &&
      (!g.visible || g.visible(p))
    );
  }
  function displayable(g, o) {
    return !!o && !o.virtual && !g.isBag(o) && !g.worn(o) && !o.lit && !g.hull(o);
  }
  function openPlaces(g) {
    return g.nearby(1).filter(([p]) => canReach(g, p));
  }
  function freeSlot(f, item = null) {
    const taken = shown(f);
    for (let n = 1; n <= capacity(f); n++)
      if ((!item || fitsSlot(f, item, n)) && !taken.some((o) => o.displaySlot === n)) return n;
    return 0;
  }
  function place(g, p, id, slot) {
    const f = g.get(p),
      o = g.item(id);
    if (!canReach(g, p) || !displayable(g, o))
      return g.fail('Move beside the furniture and free the item first.');
    if (!slot) slot = freeSlot(f, o);
    if (
      !Number.isInteger(slot) ||
      slot < 1 ||
      slot > capacity(f) ||
      !fitsSlot(f, o, slot) ||
      shown(f).some((a) => a.displaySlot === slot)
    )
      return g.fail('Choose a free place first.');
    f.items ??= [];
    if (f.k === 'tent') {
      if (!g.moveItem(o, null, g.s.bag, f.items)) return false;
    } else if (!g.stash(p, o)) return false;
    o.displaySlot = slot;
    if (f.k === 'tent' && o.i === 'handlamp' && o.d && lanternTime(o, g.s.t) > 0)
      o.lanternUntil = g.s.t + lanternTime(o, g.s.t);
    g.change(p, f);
    if (shining(o, g.s.t)) g.reveal();
    if (!g.s.houseBook.some((a) => a.n === id)) {
      g.s.houseBook.unshift({ n: id, i: o.i, found: o.h, p, t: g.s.t, marking: o.marking, make: o.make });
    }
    g.advance(1);
    return true;
  }
  function operateLamp(g, p, n, charge) {
    if (!canReach(g, p)) return false;
    const o = shown(g.get(p)).find((a) => a.n === n);
    if (o?.i !== 'handlamp' || !o.d) return g.fail('Take it down and repair the lantern.');
    if (charge) {
      if (lanternTime(o, g.s.t) > 0) return g.fail('The battery still holds a charge.');
      if (g.hasCell(o) && g.drawPower(p, 2)) o.remainingLight = Stock.burnMinutes(o);
      else {
        const cell = g.cellSupply(null, o);
        if (!cell) return g.fail(g.hasCell(o) ? 'Use live power, a charged cell or two stored units.' : 'Fit a charged dry cell first.');
        if (!g.changeCell(o, cell)) return false;
      }
    } else if (shining(o, g.s.t)) switchOff(g, o);
    else {
      const remaining = lanternTime(o, g.s.t);
      if (!remaining) return g.fail('Charge the lantern first.');
      o.lanternUntil = g.s.t + remaining;
    }
    g.homeSight = null;
    g.advance(charge ? 3 : 1);
    g.reveal();
    return true;
  }
  const liquidName = (o) =>
    ({ tea: 'Nettle tea', rain: 'Rainwater', brine: 'Runoff', water: 'Clean water' })[o.liquid] || 'Empty';
  function drinkTemp(g, o) {
    const start = g.climate().temp;
    return round(start + (82 - start) * clamp(((o.hotUntil || 0) - g.s.t) / 75, 0, 1));
  }
  function sipVitals(g, o) {
    if (o?.i !== 'mug' || !o.d || !o.waterMl || !['water', 'tea'].includes(o.liquid)) return null;
    const fraction = o.waterMl / 350;
    const after = { water: clamp(g.s.water + 34 * fraction) };
    if (warmDrink(o, g.s.t)) after.heat = clamp(g.s.heat + (12 * fraction * (o.hotUntil - g.s.t)) / 75);
    if (o.liquid === 'tea') after.energy = clamp(g.s.energy + 16 * fraction);
    return after;
  }
  function emptyMug(o) {
    delete o.waterMl;
    delete o.liquid;
    delete o.hotUntil;
  }
  function useMug(g, o, op, p = -1) {
    if (o?.i !== 'mug' || (!o.d && op !== 'empty') || (p !== -1 && op !== 'sip')) return false;
    if (g.usableItem(o.n, p) !== o) return false;
    const amount = o.waterMl || 0;
    if (op === 'fill') {
      if (amount || !g.onWater()) return g.fail('Stand by the water with an empty mug.');
      if (g.grams(g.s.bag) + 350 > g.maxKg * 1000) return g.fail('Make room for another 350 g first.');
      o.waterMl = 350;
      o.liquid = 'brine';
    } else if (op === 'heat' || op === 'brew') {
      if (!amount || !g.hasFire()) return g.fail('Use the mug beside a fire or lit stove.');
      if (op === 'brew') {
        if (o.liquid === 'tea' || amount < 200) return g.fail('You need at least 200 ml of water.');
        const herb = g.ingredients({ herb: 1 });
        if (!herb) return g.fail('Bring sea nettles.');
        g.remove(herb[0]);
        o.liquid = 'tea';
      } else if (o.liquid !== 'tea') o.liquid = 'water';
      o.hotUntil = g.s.t + 85;
      g.wear(o, 0.18);
      g.advance(10);
      return true;
    } else if (op === 'sip' || op === 'empty') {
      if (!amount) return false;
      if (op === 'sip') {
        const after = sipVitals(g, o);
        if (!after) return g.fail('Boil this water before drinking it.');
        Object.assign(g.s, after);
        Meals.eat(g, o);
        g.emit('drink');
      }
      emptyMug(o);
      if (p !== -1) g.change(p, g.get(p));
    } else return false;
    g.advance(2);
    return true;
  }

  const furnishing = {
    curtain: ['Hang lined curtains', 'stitch', 'cloth', { cloth: 2, cord: 1 }, 21],
    rug: ['Lay a woven rug', 'stitch', 'wool', { cloth: 2, wool: 1 }, 32],
    screen: ['Divide the room', 'hammer', 'plank', { wood: 2, cord: 1, cloth: 3 }, 42],
    quilt: ['Sew a quilt', 'stitch', 'wool', { wool: 2, cloth: 1 }, 39],
    pendant: ['Wire a ceiling lamp', 'weld', 'lamp', { glass: 1, wire: 2, scrap: 1 }, 35],
  };
  function homeAction(g, op) {
    const p = g.s.p,
      base = g.baseAt(p),
      lot = g.lotAt(p);
    if (!lot || !base || !g.canAlter(p)) return false;
    const z = bay(lot, p),
      bed = besideBunk(g);
    base.quarters ??= {};
    const r = (base.quarters[z] ??= {});
    const task = furnishing[op];
    let minutes = 1;
    if (task) {
      if (op === 'screen' ? base.screen : op === 'quilt' ? !bed || bed[1].quilt : r[op] != null) return false;
      const stock = g.ingredients(task[3]);
      if (!stock) return g.fail('Missing materials.');
      stock.forEach((o) => g.remove(o));
      if (op === 'screen') base.screen = true;
      else if (op === 'quilt') {
        bed[1].quilt = true;
        g.change(bed[0], bed[1]);
      } else if (op === 'rug' || op === 'pendant') r[op] = p;
      else r[op] = true;
      minutes = task[4];
      g.emit('craft');
    } else if (op === 'window' && lot.windows[z] != null) r.open = !r.open;
    else if (op === 'curtains' && r.curtain) r.drawnBack = !r.drawnBack;
    else if (op === 'tie' && base.screen) base.screenTied = !base.screenTied;
    else if (op === 'moveRug' && r.rug != null) r.rug = p;
    else if (op === 'wire' && r.pendant != null) {
      if (r.wiredUntil > g.s.t) {
        r.lightLeft = r.wiredUntil - g.s.t;
        delete r.wiredUntil;
      } else {
        if (!r.lightLeft) {
          if (!g.drawPower(r.pendant, 1))
            return g.fail('The lamp needs live power or one stored unit.');
          r.lightLeft = 360;
        }
        r.wiredUntil = g.s.t + r.lightLeft;
        delete r.lightLeft;
      }
    } else return false;
    g.homeSight = null;
    g.advance(minutes);
    if (op === 'wire') g.reveal();
    return true;
  }
  function besideBunk(g) {
    const lot = g.lotAt();
    if (!lot) return null;
    return g.nearby(1).find(([p, f]) => f.action === 'bed' && g.lotAt(p) === lot);
  }
  function facts(g, p) {
    const f = g.get(p),
      a = air(g, p);
    const stat = (name, value) => '<span>' + name + '</span><b>' + escapedText(value) + '</b>';
    let body = '';
    if (capacity(f) && !f.lock && (!f.pool || f.opened))
      body = stat('On display', shown(f).length + ' / ' + capacity(f));
    if (a && !a.hole) {
      body += stat(bayName(g.lotAt(p), a.z) + ' bay', a.temp + '°C · ' + a.humidity + '% RH');
      if (a.draft >= 2) body += stat('Draught', a.draft >= 4 ? 'Strong' : 'Noticeable');
    }
    return body;
  }
  function item(o, f) {
    if (!o || o.virtual) return '';
    const carried = !!G.item(o.n),
      lamp = o.i === 'handlamp';
    let html = '';
    if (o.i === 'mug') {
      html += line(
        liquidName(o),
        (o.waterMl || 0) + ' / 350 ml' + (o.waterMl ? ' · ' + drinkTemp(G, o) + '°C' : '')
      );
      if (carried && !o.d && o.waterMl) html += row(btn('hmempty:' + o.n, 'Pour out', 'small'));
      if (carried && o.d) {
        const use = (key, label, off = false) => btn('hm' + key + ':' + o.n, label, 'small', off);
        html += o.waterMl
          ? row(
              use('heat', 'Boil · 10 min', !G.hasFire()),
              o.liquid !== 'tea'
                ? use(
                    'brew',
                    'Brew with nettles',
                    !G.hasFire() || o.waterMl < 200 || !G.ingredients({ herb: 1 })
                  )
                : '',
              use('empty', 'Pour out')
            )
          : row(use('fill', 'Fill at water’s edge', !G.onWater()));
      }
      if (['brine', 'rain'].includes(o.liquid))
        html += text(
          carried
            ? 'Boil before drinking. Steep nettles in at least 200 ml.'
            : 'Take the mug to a fire and boil the water before drinking.'
        );
    }
    if (lamp) html += line(shining(o, S.t) ? 'Lantern on' : 'Battery', ceil(lanternTime(o, S.t)) + ' min');
    if (carried && displayable(G, o)) {
      const sites = openPlaces(G).filter(([, place]) => freeSlot(place, o));
      const use = sites.find(([, place]) =>
        o.i === 'blanket' ? ['bed', 'tent', 'sofa'].includes(place.k) : lamp && place.k === 'tent'
      );
      if (use) {
        const [q, place] = use;
        html += row(
          btn(
            'hmput:' + q + ':' + o.n + '-' + freeSlot(place, o),
            lamp ? 'Hang beside tent' : 'Spread on ' + (place.k === 'tent' ? 'tent bedroll' : location(G, q)),
            'primary'
          )
        );
      }
      if (sites.length && (!use || sites.length > 1))
        html += row(btn('hmselect:' + o.n, 'Place on furniture', 'small'));
      else if (!use && (lamp || o.i === 'mug'))
        html += text('Stand beside a shelf, table or seat to put this on display.');
    } else if (o.displaySlot && f) {
      html += line('On display', 'Place ' + o.displaySlot);
      if (canReach(G, lootP)) html += row(btn('hmsurface:' + lootP, 'Arrange display', 'small'));
    }
    return html ? '<div class="home-item">' + html + '</div>' : '';
  }

  // Rest and the furniture panel use the exact same display slots,
  // serials and controls as the household page, including on a guest.
  function bedding(p = -1) {
    if (p < 0) {
      const nearest =
        G.near('bed', 1) || G.nearby(1).find(([q, f]) => f.k === 'sofa' && G.lotAt(q) === G.lotAt());
      p = G.campAt() ? S.p : nearest?.[0];
    }
    if (!Number.isInteger(p) || !canReach(G, p)) return '';
    const f = G.get(p);
    if (!['bed', 'tent', 'sofa'].includes(f.k)) return '';
    const tent = f.k === 'tent',
      cover = blanket(f);
    const buttons = [],
      rows = [];
    function placeButton(i, label) {
      const item = S.bag.find((o) => o.i === i && o.d && displayable(G, o));
      const slot = item && freeSlot(f, item);
      if (slot) buttons.push(btn('hmput:' + p + ':' + item.n + '-' + slot, picture(item) + label, 'small'));
    }
    if (cover) {
      rows.push(
        line(
          'Anchor blanket',
          ItemStatus.moisture(cover) + ' · ' + (insulation(f) ? 'Extra warmth' : 'No warmth')
        )
      );
      buttons.push(btn('hmtake:' + p + ':' + cover.n, 'Take blanket', 'small'));
    } else placeButton('blanket', 'Spread blanket');
    if (tent) {
      const lamp = shown(f).find((o) => o.i === 'handlamp');
      const fuel = G.fireMinutes(p, 2, S.t, false);
      rows.push(line('Campfire', fuel ? 'Warming · ' + heatDuration(fuel) : 'No fire nearby'));
      if (lamp) {
        const left = lanternTime(lamp, S.t),
          lit = shining(lamp, S.t);
        rows.push(line('Storm lantern', lit ? 'Lit · ' + heatDuration(left) : left ? 'Off' : G.hasCell(lamp) ? 'Flat' : 'No cell'));
        buttons.push(
          btn(
            (left ? 'hmlight:' : 'hmcharge:') + p + ':' + lamp.n,
            left ? (lit ? 'Switch off' : 'Light lantern') : 'Charge lantern',
            'small',
            !lamp.d
          )
        );
        rows.push(deviceCellControls(lamp, p, 'tent'));
        buttons.push(btn('hmtake:' + p + ':' + lamp.n, 'Take lantern', 'small'));
      } else placeButton('handlamp', 'Hang lantern');
      if (lampBeside(G, p)) rows.push(line('Nearby light', 'Lighting the tent'));
      if (!lamp && !cover && !buttons.length)
        rows.push(
          text('Carry an anchor blanket for the bedroll or a storm lantern to hang at the entrance.')
        );
    }
    if (!buttons.length && !rows.length) return '';
    return '<div class="home-bedding">' + rows.join('') + (buttons.length ? row(...buttons) : '') + '</div>';
  }
  function frame(title, sub, kind, html, tab, keep = false) {
    const body =
      heading(title, sub, kind) +
      '<div class="tabs">' +
      [
        ['homelife', 'Room'],
        ['hmsurfaces', 'Display'],
        ['hmbook', 'Collection'],
      ]
        .map(([k, n]) => btn(k, n, k === tab ? 'on' : ''))
        .join('') +
      '</div>' +
      '<div class="scroll">' +
      html +
      '</div>' +
      row(btn('fieldbook', 'Fieldbook'), btn('build', 'Craft furniture'));
    show('household', body, 'guide home-panel', keep);
  }
  function menu(keep = false) {
    const lot = G.lotAt(),
      base = G.baseAt(),
      p = S.p;
    if (!base || !lot) {
      const suggest = lot && !lot.owner ? row(mainBtn('base', 'Claim this building')) : '';
      return frame(
        'Household',
        lot?.label || 'Life on the coast',
        'mug',
        section(
          'Make a home',
          text(
            'Inside a claimed building, manage each window and furnish the room. A quilt travels with its bunk. Rugs and a divider stay with the building.'
          )
        ) +
          suggest +
          section(
            'Put things down',
            text(
              'Stand beside a table, shelf, seat or workbench. Display useful tools and treasured finds even outdoors.'
            )
          ) +
          row(mainBtn('hmsurfaces', 'Arrange nearby furniture')),
        'homelife'
      );
    }
    const z = bay(lot, p),
      a = air(G, p),
      r = a.r,
      win = lot.windows[z],
      bed = besideBunk(G);
    const metrics = [
      ['Air', a.temp + '°C'],
      ['Humidity', a.humidity + '%'],
      ['Draught', ['Still', 'Light', 'Fresh', 'Brisk', 'Strong', 'Exposed'][a.draft]],
      ['Bunk rest', bed ? '+' + round(restBonus(G) * 100) + '%' : '—'],
    ];
    const fit = (op, detail) => {
      const [name, , icon, req, minutes] = furnishing[op];
      const parts = Object.entries(req)
        .map(([id, n]) => defs[id].name + ' ×' + n)
        .join(' · ');
      return btn(
        'hmfit:' + op,
        picture(icon) + '<span>' + name + tag(parts) + tag(detail) + '</span><b>' + minutes + ' min</b>',
        'entry home-fit',
        !G.ingredients(req)
      );
    };
    const command = (op, label, off = false) => btn('hmroom:' + op, label, 'small', off);
    const title = bayName(lot, z) + ' bay';
    let body =
      '<div class="home-readings">' +
      metrics.map(([k, v]) => '<div>' + tag(k) + '<b>' + v + '</b></div>').join('') +
      '</div>';
    body += text(
      (a.hole ? 'Rain can enter here. ' : a.leaks ? 'A roof gap nearby lets in damp air. ' : '') +
        (a.heater && !a.hole
          ? G.enclosed(lot)
            ? 'The heater warms the whole building. '
            : 'The heater warms this spot. '
          : a.heat >= 6
            ? 'Heated. '
            : a.heat >= 1
              ? 'Cooling. '
              : '') +
        (a.light ? 'Electric light. ' : a.sunlight ? 'Daylight through the sash. ' : 'Low light. ') +
        (a.closed ? 'The divider slows air and stove heat between bays.' : 'Air passes between bays.')
    );
    if (win != null) {
      body += section(
        'Window',
        row(
          command('window', r.open ? 'Shut window' : 'Open window'),
          r.curtain ? command('curtains', a.curtain ? 'Draw curtains back' : 'Close curtains') : ''
        )
      );
      if (!r.curtain) body += fit('curtain', 'Soften draughts and improve sleep');
      body += text('An open window cools this bay and limits electric heat to the area near the heater.');
    }
    body += section('Furnishings', '');
    if (!base.screen) body += fit('screen', 'Separate the bays with a canvas curtain');
    else body += row(command('tie', a.closed ? 'Tie back divider' : 'Draw divider'));
    if (r.rug == null) body += fit('rug', 'Warm the floor here and around it');
    else
      body += line('Woven rug', positionName(r.rug)) + row(command('moveRug', 'Move rug here', r.rug === p));
    if (!bed) body += text('Stand beside a bunk to fit a quilt.');
    else if (!bed[1].quilt) body += fit('quilt', 'Improve health and energy recovery during sleep');
    else body += line('Bunk', 'Quilt fitted');
    if (r.pendant == null) body += fit('pendant', 'Draw one unit for six hours of light');
    else {
      const left = a.light ? r.wiredUntil - S.t : r.lightLeft || 0;
      body +=
        line('Ceiling lamp', left ? left + ' min' : 'Needs 1 unit nearby') +
        row(
          command(
            'wire',
            a.light ? 'Switch lamp off' : left ? 'Switch lamp on' : 'Charge and switch on',
            !left && !G.gridAvailable(r.pendant)
          )
        );
    }
    body += text(
      'Move across the divider line to work in the ' +
        bayName(lot, 1 - z).toLowerCase() +
        ' bay. Faded projects need more materials.'
    );
    frame(title, lot.label, 'mug', body, 'homelife', keep);
  }
  function label(o) {
    const brand = typeof o.marking === 'string' ? o.marking : '';
    return (
      '<span>' +
      defs[o.i].name +
      tag('#' + o.n + ' · ' + ItemStatus.condition(o) + (brand ? ' · ' + escapedText(brand) : '')) +
      '</span>'
    );
  }
  function surfaces(n) {
    const sites = openPlaces(G),
      o = G.item(n);
    const list = sites
      .map(([p, f]) => {
        const free = freeSlot(f, o),
          amount = shown(f).length;
        return btn(
          o ? 'hmput:' + p + ':' + n + '-' + free : 'hmsurface:' + p,
          picture(f.k === 'bench' ? 'toolkit' : 'plank') +
            '<span>' +
            namedContainer(location(G, p), f) +
            tag(positionName(p)) +
            '</span>' +
            '<b>' +
            amount +
            ' / ' +
            capacity(f) +
            '</b>' +
            svg('next'),
          'entry',
          !!o && !free
        );
      })
      .join('');
    const headline = o ? 'Place ' + defs[o.i].name : 'On display';
    const intro = o
      ? 'Place one item here. Taking it down returns it to your inventory.'
      : 'Choose a surface beside you. A displayed item stays with its furniture and is set aside from crafting.';
    frame(
      headline,
      'Furniture within reach',
      o?.i || 'plank',
      text(intro) +
        (list ||
          text(
            'Stand beside a table, a chair or an open cabinet. Search found cabinets before displaying anything.'
          )) +
        section('Make a display', row(btn('hmbuild:mantel', 'Display shelves'))),
      'hmsurfaces'
    );
  }
  function arrangement(p, next = 0) {
    if (!canReach(G, p)) return surfaces();
    const f = G.get(p),
      things = shown(f),
      cap = capacity(f);
    const empty = next || freeSlot(f);
    const slots = Array.from({ length: cap }, (_, i) => {
      const n = i + 1,
        o = things.find((a) => a.displaySlot === n);
      if (!o)
        return btn(
          'hmslot:' + p + ':' + n,
          '<b>' +
            n +
            '</b><span>' +
            (specificSlot(f, n) === 'blanket'
              ? 'Blanket'
              : specificSlot(f, n) === 'handlamp'
                ? 'Lantern hook'
                : 'Empty') +
            '</span>',
          'home-space' + (n === empty ? ' current' : '')
        );
      return (
        '<div class="home-space full"><b>' +
        n +
        '</b>' +
        picture(o) +
        '<span>' +
        defs[o.i].name +
        '</span></div>'
      );
    }).join('');
    const details = things
      .sort((a, b) => a.displaySlot - b.displaySlot)
      .map((o) => {
        let info = ItemStatus.moisture(o);
        let action = '';
        if (o.i === 'handlamp') {
          const left = lanternTime(o, S.t);
          info = left ? Math.ceil(left) + ' min left' : G.hasCell(o) ? 'Flat' : 'No cell';
          action = btn(
            (left ? 'hmlight:' : 'hmcharge:') + p + ':' + o.n,
            left ? (shining(o, S.t) ? 'Off' : 'Light') : 'Charge',
            'small',
            !o.d
          );
        } else if (o.i === 'mug') info = liquidName(o) + (o.waterMl ? ' · ' + o.waterMl + ' ml' : '');
        else if (o.i === 'wireless' && o.d > 0) {
          info = devicePowerLabel(o);
          action = btn('swSelect:' + o.n, 'Tune', 'small');
        } else {
          const moisture = G.itemEffects(o, null, f).find(({ id }) => id === 'wetting' || id === 'drying');
          if (moisture) info += ' · ' + moisture.label;
        }
        return (
          '<div class="home-placed"><b>' +
          o.displaySlot +
          '</b>' +
          label(o) +
          '<small>' +
          info +
          '</small>' +
          action +
          btn('hmtake:' + p + ':' + o.n, 'Take', 'small') +
          '</div>' +
          deviceCellControls(o, p, 'surface')
        );
      })
      .join('');
    let body = '<div class="home-slots">' + slots + '</div>' + details;
    if (things.some((o) => o.w > 0))
      body += text('Damp gear dries on any surface in warm, dry air. A roof keeps rain off it.');
    if (empty) {
      const rows = S.bag
        .filter((o) => displayable(G, o) && fitsSlot(f, o, empty))
        .map((o) =>
          btn(
            'hmput:' + p + ':' + o.n + '-' + empty,
            picture(o) + label(o) + '<b>' + mass(o) + ' g</b>' + svg('next'),
            'entry'
          )
        )
        .join('');
      body += section(
        'Place in position ' + empty,
        rows || text('Carry an item to put it here. Take off clothing before displaying it.')
      );
    } else body += text('Take an item down to make space.');
    if (['bed', 'tent', 'sofa'].includes(f.k)) body = row(btn('rest', 'Rest & recovery')) + body;
    frame(
      namedContainer(location(G, p), f),
      'Display · ' + positionName(p),
      f.k === 'tent' ? 'pitchedTent' : f.k === 'bed' ? 'blanket' : 'mug',
      body,
      'hmsurfaces'
    );
  }
  function collection() {
    const index = new Map();
    for (const p of G.displayed) for (const o of shown(G.get(p))) index.set(o.n, p);
    const content = S.houseBook
      .map((a) => {
        const p = index.get(a.n);
        const desc =
          p != null
            ? namedContainer(location(G, p), G.get(p)) + ' · ' + positionName(p)
            : G.item(a.n)
              ? 'Carried'
              : 'Off display';
        const action = p != null && canReach(G, p) ? btn('hmsurface:' + p, 'Arrange', 'small') : '';
        const caption = a.marking || a.make;
        return (
          '<article>' +
          picture(a.i) +
          '<div><b>' +
          defs[a.i].name +
          ' #' +
          a.n +
          '</b>' +
          tag('Day ' + (floor(a.t / 1440) + 1) + ' · ' + escapedText(a.found || 'Unknown')) +
          (typeof caption === 'string' ? '<em>' + escapedText(caption) + '</em>' : '') +
          '<small>' +
          desc +
          '</small>' +
          (a.note ? '<p>' + escapedText(a.note) + '</p>' : '') +
          '</div><div class="home-buttons">' +
          action +
          btn('hmnote:' + a.n, svg('pencil') + ' Note', 'small') +
          '</div></article>'
        );
      })
      .join('');
    frame(
      'Collection',
      S.houseBook.length + ' entries',
      'log',
      text('Each entry shows the day you first put that object on display.') +
        '<div class="home-collection">' +
        (content || text('Start by putting something on a table or shelf.')) +
        '</div>',
      'hmbook'
    );
  }
  function annotate(n) {
    const entry = S.houseBook.find((a) => a.n === n);
    if (!entry) return;
    const d = document.createElement('dialog');
    d.className = 'panel nameplate';
    d.setAttribute('aria-labelledby', 'writingFor');
    d.innerHTML =
      '<form method="dialog"><header>' +
      picture(entry.i) +
      '<div>' +
      tag('Collection · #' + n) +
      '<h2 id="writingFor">' +
      defs[entry.i].name +
      '</h2></div></header>' +
      '<label for="homeNote">Note in the margin</label><input id="homeNote" maxlength="160" autocomplete="off">' +
      '<div class="row"><button type="button">Cancel</button><button type="submit" value="ok" class="primary">Save note</button></div></form>';
    const field = d.querySelector('input');
    field.value = entry.note || '';
    d.querySelector('[type=button]').onclick = () => d.close();
    d.addEventListener('keydown', (e) => e.stopPropagation());
    d.addEventListener('close', () => {
      d.remove();
      if (d.returnValue !== 'ok') return;
      const value = field.value.trim();
      if (Coop.active)
        return Coop.send({ op: 'hmnote', n, value }, (ok) => {
          if (ok && document.querySelector('.home-panel')) collection();
        });
      if (value) entry.note = value;
      else delete entry.note;
      const y = document.querySelector('.home-panel .scroll')?.scrollTop || 0;
      collection();
      document.querySelector('.home-panel .scroll').scrollTop = y;
      queueSave();
    });
    document.body.append(d);
    d.showModal();
    field.select();
  }
  function handle(k, v, u) {
    if (k !== 'homelife' && !k.startsWith('hm')) return false;
    const p = Number(v),
      obj = G?.item(p);
    const finishAt = (callback) => {
      if (!finish()) callback();
    };
    switch (k) {
      case 'homelife':
        menu();
        break;
      case 'hmsurfaces':
        surfaces();
        break;
      case 'hmselect':
        surfaces(p);
        break;
      case 'hmsurface':
        arrangement(p);
        break;
      case 'hmslot':
        arrangement(p, +u);
        break;
      case 'hmbook':
        collection();
        break;
      case 'hmnote':
        annotate(p);
        break;
      case 'hmbuild':
        recipeList(true, v);
        break;
      case 'hmput': {
        const [id, n] = u.split('-').map(Number);
        if (place(G, p, id, n)) finishAt(() => arrangement(p));
        break;
      }
      case 'hmtake': {
        const o = shown(G.get(p)).find((a) => a.n === +u);
        if (o && canReach(G, p) && G.take(p, o.n)) {
          G.advance(1);
          finishAt(() => arrangement(p));
        }
        break;
      }
      case 'hmlight':
      case 'hmcharge':
        if (operateLamp(G, p, +u, k === 'hmcharge')) finishAt(() => arrangement(p));
        break;
      case 'hmroom':
        if (homeAction(G, v)) finishAt(() => menu(true));
        break;
      case 'hmfit': {
        if (!G.baseAt() || !Object.hasOwn(furnishing, v)) break;
        const [name, kind, icon] = furnishing[v];
        const point =
          v === 'curtain' ? G.lotAt().windows[bay(G.lotAt(), S.p)] : v === 'quilt' ? besideBunk(G)?.[0] : S.p;
        if (typeof Coop !== 'undefined' && Coop.active) {
          Work.shared(
            { p: point ?? S.p, name, site: G.lotAt().label, kind, icon },
            { op: 'work', task: 'room', key: v },
            () => menu(true)
          );
          break;
        }
        Work.custom(
          { p: point ?? S.p, name, site: G.lotAt().label, kind, icon },
          () => homeAction(G, v),
          () => menu(true)
        );
        break;
      }
      case 'hmheat':
      case 'hmbrew':
      case 'hmsip':
      case 'hmfill':
      case 'hmempty': {
        const op = k.slice(2),
          use = () => useMug(G, obj, op),
          tab = currentTab,
          bag = openBagId,
          at = lootP;
        const resume = () => inventory(p, at, tab, true, bag);
        if (op === 'heat' || op === 'brew') {
          Work.custom(
            {
              p: G.stationTile('Fire') ?? S.p,
              name: op === 'heat' ? 'Boil water' : 'Brew nettle tea',
              site: 'Enamel mug',
              kind: 'stir',
              icon: 'mug',
              at: 'Fire',
            },
            use,
            resume
          );
        } else if (use()) finishAt(resume);
        break;
      }
      default:
        return false;
    }
    return true;
  }

  // The coast painter calls this only for visible tiles. Keep coordinates
  // integral for the same pixel density as the prop sprites at every zoom.
  function brush(c, u, v) {
    return (colour, x, y, w = 1, h = 1) => {
      c.fillStyle = colour;
      c.fillRect(round(x + u), round(y + v), w, h);
    };
  }
  const ink = '#111f25',
    seal = '#24545b',
    flax = '#e2c180',
    snow = '#fff1ce';
  // Lit rooms cast the shape of the sash on the ground. Re-evaluate
  // only at a visible window, and only inspect sources in that house.
  function windowLight(g, p) {
    const lot = g.lotAt(p);
    if (!lot) return 0;
    const base = g.baseAt(p),
      z = bay(lot, p),
      roomHere = room(base, z),
      t = g.s.t;
    const divided = base?.screen && !base.screenTied;
    const reaches = (q) => !divided || bay(lot, q) === z;
    const brightness = roomHere.curtain && !roomHere.drawnBack ? 0.22 : 1;
    if (
      roomHere.wiredUntil > t ||
      (!divided && room(base, 1 - z).wiredUntil > t) ||
      (base?.heatUntil > t && reaches(lot.flue)) ||
      (lot.service && Landmarks.online(g, lot.service))
    )
      return brightness;
    for (const q of lot.lights || [])
      if (reaches(q) && (g.get(q)?.k === 'lamp' || g.fireRemaining(q) > 0)) return brightness;
    for (const q of g.displaysByLot?.get(lot.key) || []) if (reaches(q) && flash(g, q)) return brightness;
    return 0;
  }
  // Reuse the same indigo stripe, central anchor and tassels on a
  // smaller woollen throw draped over a cushion, bunk or tent threshold.
  function spread(px, f, o) {
    const tent = f.k === 'tent',
      sofa = f.k === 'sofa';
    const cx = tent ? -2 : sofa ? (o.displaySlot === 1 ? -5 : 5) : 0;
    const cy = tent ? 7 : sofa ? -3 : -1;
    const w = tent ? 7 : sofa ? 6 : 10;
    const wool = o.w >= 35 ? '#c4b9a6' : '#f6e8c7';
    px('#171e27', cx - w - 1, cy - 7, w * 2 + 3, 15);
    px('#aa8f77', cx - w, cy - 6, w * 2 + 1, 14);
    px(wool, cx - w, cy - 6, w * 2, 13);
    px('#e0ba83', cx - w, cy - 5, w * 2);
    px('#214366', cx - w, cy - 4, w * 2, 9);
    px('#426487', cx - w + 1, cy - 4, 2, 9);
    px('#172f49', cx + w - 2, cy - 4, 2, 9);
    px('#f5cf72', cx - 1, cy - 3, 3);
    px(flax, cx, cy - 2, 1, 6);
    px(snow, cx - 2, cy - 1, 5);
    for (const sign of [-1, 1]) {
      px(snow, cx + 3 * sign, cy + 1, 1, 2);
      px(flax, cx + 2 * sign, cy + 2);
      px(flax, cx + sign, cy + 3);
    }
    for (let k = 1; k < 2 * w; k += 3) px(k % 2 ? wool : flax, cx - w + k, cy + 7, 1, 2);
  }
  function spot(f, o) {
    if (f.k === 'tent') return [14, 1];
    const slot = o.displaySlot - 1,
      cap = capacity(f);
    const col = slot % 3;
    const dx = cap === 2 ? slot * 12 - 6 : cap === 1 ? 0 : col * 9 - 9;
    const dy =
      {
        mantel: -15,
        shelf: -15,
        cupboard: -23,
        bench: -11,
        desk: -8,
        chair: -3,
        sofa: -3,
        chest: -10,
      }[f.k] ?? -8;
    return [dx, dy + (slot >= 3 ? 10 : 0)];
  }
  function surface(c, f, u, v, t, now) {
    if (!capacity(f)) return;
    const px = brush(c, u, v);
    if (f.k === 'mantel') {
      px(ink, -11, -25, 23, 20);
      px('#342923', -10, -24, 21, 18);
      for (const dy of [-25, -15, -5]) {
        px('#693d2b', -12, dy, 25, 3);
        px('#d79659', -12, dy, 25);
        px(flax, -10, dy, 6);
      }
      for (const dx of [-13, 11]) px('#885638', dx, -25, 2, 23);
    }
    if (!f.items?.length) return;
    for (const o of f.items) {
      if (!o.displaySlot || o.bagId) continue;
      if (o.i === 'blanket' && ['bed', 'sofa', 'tent'].includes(f.k)) {
        spread(px, f, o);
        continue;
      }
      const [sx, sy] = spot(f, o);
      px('#0b181bbb', sx - 4, sy - 1, 8, 2);
      if (o.i === 'mug') {
        px(ink, sx - 4, sy - 6, 7, 6);
        px('#d4cead', sx - 3, sy - 5, 5, 4);
        px(snow, sx - 3, sy - 4, 1, 2);
        px('#467a92', sx - 4, sy - 6, 7);
        px('#c8c9af', sx + 3, sy - 4, 1, 2);
        if (o.waterMl) px(o.liquid === 'tea' ? '#9d6f3b' : '#78c9de', sx - 2, sy - 5, 4);
        if (warmDrink(o, now)) {
          for (let k = 0; k < 2; k++) {
            const a = (t * 0.8 + k * 0.45) % 1;
            px(a > 0.6 ? '#e0f5ed55' : '#ebfff2ac', sx + Math.sin(t * 3 + a * 5) * 2, sy - 8 - a * 7, 2, 2);
          }
        }
      } else if (o.i === 'handlamp') {
        const on = shining(o, now);
        if (f.k === 'tent') {
          px(ink, sx + 3, sy - 15, 2, 26);
          px('#af7349', sx + 3, sy - 14, 1, 24);
          px(flax, sx, sy - 13, 4);
          px(ink, sx, sy - 12, 1, 2);
        }
        px(ink, sx - 2, sy - 11, 5, 7);
        px('#96724a', sx - 1, sy - 10, 3, 3);
        px(ink, sx - 4, sy - 8, 9, 8);
        px('#c47538', sx - 3, sy - 7, 7, 6);
        px('#eab662', sx - 2, sy - 7, 5);
        px(on ? '#ffbc47' : '#365965', sx - 2, sy - 6, 5, 4);
        px(on ? '#fff5ba' : '#a2c3bc', sx - 1, sy - 6, 2, 3);
        if (on) {
          px('#ffbb484d', sx - 6, sy - 7, 13, 7);
          px(snow, sx, sy - 5, 1, 3);
        }
      } else {
        const size = f.k === 'mantel' ? 10 : 12;
        Icons.draw(c, o, u + sx - floor(size / 2), v + sy - size + 1, size / 32);
        if (o.i === 'radio' && o.battery > 0 && o.d > 0) px('#71f4c2', sx - 1, sy - 6, 3, 2);
      }
      if (o.w > 40) {
        const amount = (t * 0.68 + o.n * 0.38) % 1;
        px('#85c4c8b5', sx - 1, sy + amount * 12, 1, 2);
      }
    }
  }
  function windowArt(g, p, px, t, a) {
    const light = windowLight(g, p);
    const swing = a.r.open ? round(Math.sin(t * 3 + p) * 1.6) : 0;
    px(ink, -10, -22, 20, 20);
    px(light ? '#edb767' : a.sunlight ? '#91b5b5' : '#436473', -9, -21, 18, 18);
    if (a.r.open) {
      px('#1a333a', -9, -13, 18, 10);
      px('#669590', -8, -12, 16);
      for (let j = 0; j < 3; j++) px('#a0cacb77', -8 + floor((t * 6 + j * 5) % 12), -11 + j * 3, 4);
    } else if (a.humidity >= 78) {
      px('#cde7db55', -9, -10, 18, 7);
      for (let i = 0; i < 5; i++) px('#dbede6ad', i * 4 - 8, -14 + ((i + p) % 5), 1, 2 + (i % 2));
    }
    px(ink, -1, -22, 2, a.r.open ? 9 : 19);
    px(ink, -10, -14, 20, 2);
    px('#d0a766', -12, -3, 24, 2);
    if (a.r.curtain) {
      px('#987141', -13, -24, 26, 2);
      for (const side of [-1, 1]) {
        const width = a.curtain ? 9 : 4;
        for (let i = 0; i < width; i++) {
          const offset = side === -1 ? -10 + i : 9 - i;
          px(i % 3 === 0 ? '#883e39' : '#be5d45', offset, -22, 1, 19);
          px(i % 3 === 0 ? '#843b35' : '#c66d52', offset + swing, -8, 1, 6);
          px(flax, offset + swing, -4);
        }
      }
    }
  }
  function draw(c, g, p, u, v, t, lights, painted = false) {
    const f = g.get(p),
      base = g.baseAt(p),
      now = g.s.t;
    if (base) {
      const lot = g.lotAt(p),
        z = bay(lot, p),
        r = room(base, z),
        px = brush(c, u, v);
      if (lot.windows[z] === p) windowArt(g, p, px, t, air(g, p));
      if (!f && !lot.gates.includes(p) && g.world.ground[p] !== 'h') {
        if (r.rug === p) {
          px('#362628', -15, -12, 30, 24);
          px('#ac6346', -14, -11, 28, 22);
          px(flax, -12, -9, 24, 18);
          px(seal, -11, -8, 22, 16);
          for (let i = -6; i <= 6; i++) {
            const w = 6 - Math.abs(i);
            px('#cd734c', -w, i, w * 2 + 1);
            if (w > 2) px(flax, 2 - w, i, w * 2 - 3);
          }
          for (let i = -10; i <= 10; i += 3) {
            px(flax, -16, i, 2, 1);
            px(flax, 14, i, 2, 1);
          }
        }
        if (base.screen && !base.screenTied && (lot.crosswise ? y(p) : x(p)) === lot.seam) {
          const horizontal = lot.crosswise;
          for (let i = -16; i < 16; i += 4) {
            const a = horizontal ? i : -16,
              b = horizontal ? -16 : i;
            px('#19343799', a, b, horizontal ? 4 : 3, horizontal ? 3 : 4);
            px('#deb479bf', a, b, horizontal ? 3 : 1, horizontal ? 1 : 3);
          }
        }
      }
      if (r.pendant === p) {
        const on = r.wiredUntil > now;
        px(ink, 8, -32, 2, 13);
        px('#e0ac65', 6, -22, 6, 5);
        px(ink, 4, -20, 10, 4);
        px('#48776e', 5, -20, 8, 3);
        px(on ? '#fff5ab' : '#8b9481', 7, -16, 4, 3);
        if (on) lights?.push([u + 9, v - 14, false]);
      }
    }
    if (f?.quilt && f.k === 'bed' && !blanket(f)) {
      const px = brush(c, u, v);
      px(ink, -11, -9, 22, 12);
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 2; j++) {
          const dx = i * 4 - 10,
            dy = j * 5 - 8;
          px((i + j) % 2 ? '#b35d48' : '#d9ac70', dx, dy, 4, 5);
          px('#efdcb2', dx + 1, dy + 2, 2);
        }
    }
    if (capacity(f)) {
      if (!painted) surface(c, f, u, v, t, now);
      const lantern = flash(g, p);
      if (f.k === 'tent') {
        const fire = g.fireMinutes(p, 1, now, false);
        const lit = lantern || lampBeside(g, p);
        if (lit || fire) {
          const px = brush(c, u, v);
          for (let j = 0; j < 10; j++) {
            const w = 1 + floor(j * 0.45);
            px(lit ? '#ffdc8240' : '#ff912f45', -2 - w, j - 12, w * 2 + 1);
          }
          px('#f3bb5baf', -9, 1, 1, 5);
          px('#ffc66fb9', 5, 0, 1, 5);
        }
        if (lantern) lights?.push([u + 14, v - 5, false]);
      } else if (lantern) lights?.push([u, v - 13, false]);
    }
    if (!f && g.wetTracks?.length && g.wetTracks.at(-1).t + 36 > now && range(g.s.p, p) < 11) {
      for (const step of g.wetTracks) {
        if (step.p !== p || step.t + 36 <= now) continue;
        const dim = step.t + 18 <= now ? '#212a3055' : '#111e28a8';
        const px = brush(c, u, v);
        for (const n of [-1, 1]) {
          const side = step.d % 2;
          px(dim, n * 4, n * 3, side ? 4 : 2, side ? 2 : 4);
          px(dim, n * 4 + (side ? -3 : 0), n * 3 + (side ? 0 : 5), 2, 2);
        }
      }
    }
  }
  return {
    init,
    track,
    lift,
    advance,
    environment,
    rackEnvironment,
    warmth,
    restBonus,
    blanketWarmth,
    windowLight,
    bedding,
    canReach,
    arrangement,
    extraSight,
    link,
    capacity,
    air,
    place,
    operateLamp,
    sipVitals,
    emptyMug,
    useMug,
    homeAction,
    draw,
    surface,
    facts,
    item,
    menu,
    handle,
  };
})();
