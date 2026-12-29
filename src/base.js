// Each claim belongs to an existing footprint on this seed. The overlay tracks
// even bare floors in a ruined shed, where the roof map has no entry at all.
Object.assign(Journey.prototype, {
  // The fixture owns its contents even in transit. Retain the whole object
  // across moves so nested bags, serials and machine timers all travel with it.
  movable(f) {
    return (
      !!f &&
      (f.built ||
        (f.decor && !!Stock.fittings[f.k]) ||
        f.action === 'store' ||
        ['bed', 'bench', 'pump', 'fire', 'stove', 'machinery'].includes(f.k) ||
        Stock.cabinets.includes(f.k))
    );
  },
  // State belongs to the piece, wherever it was found. Keep provenance
  // separate from upgrade eligibility and from the dismantling recipe.
  fittingKind(f) {
    if (!f || !this.movable(f)) return null;
    const kind = f.k === 'stove' ? 'fire' : f.k;
    return Object.hasOwn(Stock.structures, kind) ? kind : null;
  },
  upgradeBlock(p) {
    const f = this.get(p);
    if (!Stock.improvements[this.fittingKind(f)]) return 'No upgrade available';
    if (f.up) return 'Installed';
    if (!this.canAlter(p)) return 'This building is occupied';
    if (Coast.range(p, this.s.p) > 1 || !this.visible(p) || (this.lotAt(p) !== this.lotAt() && !this.wallMount(p)))
      return 'Move closer';
    if (f.lock || (f.pool && (!f.items || this.canSearchAgain(f)))) return 'Search first';
    return '';
  },
  fixtureName(f) {
    if (f.action === 'service') return Landmarks.info(f.place).name + ' counter';
    if (f.up) return Stock.improvements[this.fittingKind(f)][0];
    if (f.built) return Stock.structures[f.k][0];
    if (f.k === 'chest' && f.action === 'store') return 'Supply chest';
    return Coast.names[f.k] || f.k.charAt(0).toUpperCase() + f.k.slice(1);
  },
  moveBlock(p) {
    const f = this.get(p);
    if (!this.movable(f)) return 'Fixed in place';
    if (!this.canAlter(p)) return 'This building is occupied';
    if (this.s.restorations?.ride) return 'Park or moor first';
    if (this.s.haul) return 'Set down your current load first';
    if (f.lock) return 'Unlock first';
    if (f.pool && (!f.items || this.canSearchAgain(f))) return 'Search first';
    if (f.crop) return 'Harvest the plot first';
    if (f.trap) return 'Check the baited trap first';
    if (Coast.range(this.s.p, p) > 1) return 'Move closer';
    return '';
  },
  // Before individual bunk positions were saved, home was the adjacent
  // standing tile. Keep that association for old worlds with one bunk.
  homeBunk(p) {
    const s = this.s;
    if (s.homeBunk != null) return s.homeBunk === p;
    return (
      s.home !== this.world.start &&
      Coast.range(s.home, p) === 1 &&
      this.nearby(1, s.home).find(([, f]) => f.action === 'bed')?.[0] === p
    );
  },
  haulFixture(p) {
    const reason = this.moveBlock(p);
    if (reason) return this.fail(reason + '.');
    const s = this.s,
      f = this.get(p),
      home = f.action === 'bed' && this.homeBunk(p);
    if (home) {
      delete s.homeBunk;
      s.home = this.world.start;
    }
    // Close the source environment before moving. Otherwise an old stove
    // keeps drying the contents outdoors.
    if (f.items) this.freshen(f);
    delete f.dryUntil;
    f.variant ??= Coast.hash(p);
    s.haul = { object: f, source: p, trail: p, home };
    this.change(p, null);
    s.stations = s.stations.filter((q) => q !== p);
    if (f.k === 'heater') f.active = false;
    this.log('Dragging ' + this.fixtureName(f) + '. Choose Place or press G to set it down.', 'pack');
    return true;
  },
  ageHaul(exposure) {
    const f = this.s.haul?.object;
    if (!f?.items?.length) return;
    // Test the trailing tile. Mae can already be under cover while the
    // furniture behind her is still outside.
    const p = this.s.haul.trail ?? this.s.p;
    if (f.k === 'clothesRack') {
      for (const item of f.items)
        ItemEffects.advance(item, this.s.t, HomeLife.rackEnvironment(this, p, exposure, item.t, f));
      return;
    }
    const heat = this.heaterAt(p) || this.fireMinutes(p, 2, f.items[0].t) > 0;
    for (const item of f.items) {
      const environment = this.itemEnvironment(item, null, f);
      environment.heat = heat;
      ItemEffects.advance(item, this.s.t, environment);
    }
  },
  // Salvage is rolled at its original site. Once moved or restored, the
  // physical contents stay but the old site's resupply timer no longer applies.
  detachSalvage(f) {
    for (const key of ['pool', 'bonus', 'lock', 'opened', 'first', 'renew', 'relief']) delete f[key];
    f.action = f.k === 'machinery' ? 'offline' : 'store';
  },
  setDown(p) {
    const s = this.s,
      haul = s.haul;
    if (!haul) return false;
    if (!this.canAlter(p)) return this.fail('This building is occupied.');
    if (this.blocksExit(p)) return this.fail('Leave the doorway and a clear route out.');
    const f = haul.object;
    if (!this.canBuild(p, null, f.k, true)) return this.fail(this.placementHint(f.k));
    if (f.items) this.freshen(f);
    if (f.pool) this.detachSalvage(f);
    if (this.isHearth(f)) {
      // A legacy load may have been saved mid-haul, before fuel was tracked.
      f.fireUntil ??= 0;
      this.restoreFire(f);
    }
    if (f.k === 'bed' && f.decor) {
      delete f.decor;
      f.action = 'bed';
    }
    if (f.action === 'store') f.items ??= [];
    delete f.dryUntil;
    if (f.built) s.stations.push(p);
    this.change(p, f);
    this.splitArray(p, f);
    delete s.haul;
    const homeBase = this.baseAt(p);
    if (homeBase && p !== haul.source) homeBase.movedIn = true;
    if (s.pin === haul.source) s.pin = p;
    if (haul.home && s.homeBunk == null) {
      const spots = [s.p, ...Coast.neighbours(p)].filter(
        (q) => this.pass(q, false) && this.canAlter(q) && !this.beast(q)
      );
      const home = spots.find((q) => this.lotAt(q) === this.lotAt(p)) ?? spots[0];
      if (home != null) {
        s.home = home;
        s.homeBunk = p;
        this.log('Home moved with the bunk.', 'goal');
      }
    }
    this.log(this.fixtureName(f) + ' set down.', 'craft');
    return true;
  },
  recoverCart(p) {
    const f = this.get(p);
    if (!f?.cargo || Coast.range(this.s.p, p) > 1) return false;
    if (this.s.haul) return this.fail('Set down your current load first.');
    if (f.cargo.object.items) this.freshen(f.cargo.object);
    this.s.haul = f.cargo;
    this.s.haul.trail = p;
    this.change(p, f.under || null);
    if (f.under?.k !== 'bag') this.s.piles = this.s.piles.filter((q) => q !== p);
    this.log('Recovered ' + this.fixtureName(f.cargo.object) + '.', 'pack');
    return true;
  },
  repairGenerator(p) {
    const f = this.get(p);
    if (f?.k !== 'machinery' || f.built || this.moveBlock(p)) return false;
    const parts = this.ingredients(Stock.generatorRepair);
    if (!parts) return this.fail('Missing generator parts.');
    parts.forEach((o) => this.remove(o));
    this.freshen(f);
    this.detachSalvage(f);
    f.built = true;
    f.action = 'machinery';
    f.variant ??= Coast.hash(p);
    this.change(p, f);
    this.service(p, f);
    this.log('Generator repaired. Connect an indoor battery bank.', 'craft');
    return true;
  },
  // A table and seat make a better resting spot when used together.
  seating() {
    const room = this.lotAt();
    const furniture = this.nearby(1).filter(([p]) => this.lotAt(p) === room);
    // Only one seat and one table contribute to a single rest. The
    // normal value of one furniture point is three energy per hour.
    const points = (kinds) =>
      furniture.reduce(
        (best, [, f]) => (kinds.includes(f.k) ? Math.max(best, 1 + (f.bonuses?.seatRest || 0) / 3) : best),
        0
      );
    const seat = points(['chair', 'sofa']);
    return seat ? seat + points(['table']) : 0;
  },
  initialiseBases() {
    const { world, s } = this;
    s.bases ??= {};
    world.buildings = {};
    world.roofRevision = 0;
    for (const [id, lot] of Object.entries(world.lots)) {
      const key = Number(id);
      lot.key = key;
      // A market keeper runs one building in their own port. Legacy worlds
      // never lose a site that was available when the player settled there.
      const district = key >> 4;
      const market = key < 112 && (key >> 2) % 4 === 2;
      const tenant = district === 0 ? 2 : Coast.hash(s.seed + 41 * district) % 4;
      lot.owner = lot.service
        ? Landmarks.info(lot.service).person
        : world.version >= 2 && market && key % 4 === tenant
          ? this.merchant(district)
          : '';
      lot.tiles = [];
      lot.gates = [];
      lot.holes = 0;
      lot.hazards = 0;
      const { X, Y, width, height } = lot;
      for (let j = 0; j < height; j++)
        for (let i = 0; i < width; i++) {
          const p = Coast.id(X + i, Y + j);
          if (X + i < 0 || X + i >= Coast.W || Y + j < 0 || Y + j >= world.height) continue;
          if (world.roofs[p] != null && world.roofs[p] !== key) continue;
          world.buildings[p] = key;
          lot.tiles.push(p);
          // Some older rooms treated a bed as scenery until its first move.
          const f = this.get(p);
          if (f?.k === 'bed' && f.decor) {
            delete f.decor;
            f.action = 'bed';
          }
          if (world.ground[p] === 'h') continue;
          const edge = !i || !j || i === width - 1 || j === height - 1;
          if (edge) lot.gates.push(p);
          if ('jt'.includes(world.ground[p])) lot.hazards++;
          if (world.version >= 2 && !edge && !lot.owner && Coast.hash(s.seed ^ p) % 11 === 0)
            delete world.roofs[p];
          if (world.roofs[p] == null) lot.holes++;
        }
      const mid = Coast.id(X + Math.floor(width / 2), Y);
      const wall = lot.tiles.filter((p) => Coast.y(p) === Y && world.ground[p] === 'h');
      lot.flue = wall.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid))[0] ?? mid;
      if (s.bases[key]) this.restoreBase(lot);
    }
  },
  lotAt(p = this.s.p) {
    return this.world.lots[this.world.buildings?.[p]];
  },
  isOpenRoof(lot = this.lotAt()) {
    return !!lot && lot.holes > lot.tiles.length / 2;
  },
  roofGap(p = this.s.p) {
    return this.world.roofs[p] == null && this.world.ground[p] !== 'h' && !!this.lotAt(p);
  },
  baseAt(p = this.s.p) {
    return this.s.bases?.[this.world.buildings?.[p]];
  },
  canAlter(p = this.s.p) {
    return !this.lotAt(p)?.owner && this.get(p)?.vendor == null;
  },
  // A wall fitting shares the wall tile, so mounting it never seals a path
  // or replaces the physical wall. The flue and window locations stay free.
  wallMount(p) {
    const lot = this.lotAt(p);
    if (!lot || lot.owner || this.world.ground[p] !== 'h') return false;
    if (lot.flue === p || lot.windows?.includes(p)) return false;
    const { X, Y, width, height } = lot;
    const x = Coast.x(p), y = Coast.y(p);
    if (y === Y && (x - X) % 3 === 2) return false;
    return x === X || y === Y || x === X + width - 1 || y === Y + height - 1;
  },
  fittingSite(k, p) {
    const ground = this.world.ground[p];
    if (k === 'solar' || k === 'windmill' || (k === 'relay' && this.lotAt(p))) return this.wallMount(p);
    if (k === 'battery' && !this.lotAt(p)) return false;
    return 'asdgrcf'.includes(ground);
  },
  placementHint(k) {
    if (k === 'solar' || k === 'windmill') return 'Stand beside a free outer wall. Leave windows and the flue clear.';
    if (k === 'relay') return 'Choose a free outer wall or open ground beside you.';
    if (k === 'battery') return 'Choose a clear indoor tile beside you. Leave doorways open.';
    return 'Choose an empty, dry tile beside you. Leave doorways open.';
  },
  // Older upgrades combined 120 units of storage with two panels. Separate
  // them once, without moving a survivor's furniture or changing its charge.
  splitArray(p, f) {
    if (f?.k !== 'battery' || !f.up || f.expanded) return;
    f.expanded = true;
    const lot = this.lotAt(p);
    const mount = lot?.tiles.find((q) => this.wallMount(q) && !this.get(q) &&
      Coast.neighbours(q).some((r) => this.lotAt(r) === lot && this.pass(r, false)));
    if (mount != null) {
      const array = { k: 'solar', action: 'solar', items: [], built: true };
      this.change(mount, array);
      this.service(mount, array);
    } else {
      // Legacy outdoor banks may have no building. Recover the exact recipe
      // into the bank's own storage for a future installation.
      f.items ??= [];
      for (const [kind, count] of Object.entries(Stock.structures.solar[2]))
        for (let n = 0; n < count; n++) f.items.push(this.create(kind, 'Recovered solar array', 100, 100, 0, false));
    }
  },
  // Keep a route to the outside from every connected part of the floor.
  // This checks both sides of a doorway, including furniture set on the path
  // outside and objects in front of the last usable entrance.
  blocksExit(p) {
    const lot =
      this.lotAt(p) ||
      Coast.neighbours(p)
        .map((q) => this.lotAt(q))
        .find((building) => building?.gates.some((q) => Coast.dist(p, q) === 1));
    if (!lot) return false;
    if (lot.gates.includes(p)) return true;
    const reaches = (blocked, boat) => {
      const seen = new Set();
      for (const door of lot.gates) {
        if (!this.pass(door, boat)) continue;
        if (Coast.neighbours(door).some((q) => q !== blocked && this.lotAt(q) !== lot && this.pass(q, boat)))
          seen.add(door);
      }
      for (const here of seen) {
        for (const q of Coast.neighbours(here))
          if (q !== blocked && this.lotAt(q) === lot && this.pass(q, boat)) seen.add(q);
      }
      return seen.size;
    };
    const loss = this.lotAt(p) === lot ? 1 : 0;
    // Preserve foot access on the mainland and landing sites on islets.
    return [false, true].some((boat) => reaches(p, boat) + loss < reaches(null, boat));
  },
  protectedAt(p = this.s.p) {
    return !!this.baseAt(p)?.shutters;
  },
  // The door project fits self-closing doors and boards the original
  // breaches. A newly missing wall, a window or a roof gap still vents heat.
  enclosureIssue(lot = this.lotAt()) {
    if (!lot) return 'Outdoors';
    const base = this.s.bases[lot.key];
    if (!base?.shutters) return 'Bar the doors';
    if (lot.holes) return 'Seal the roof';
    if (base.quarters?.[0]?.open || base.quarters?.[1]?.open) return 'Shut the windows';
    const { X, Y, width, height } = lot;
    if (lot.tiles.length !== width * height) return 'Wall gap';
    for (const p of lot.tiles) {
      const x = Coast.x(p),
        y = Coast.y(p);
      const edge = x === X || y === Y || x === X + width - 1 || y === Y + height - 1;
      if (edge && this.world.ground[p] !== 'h' && !lot.gates.includes(p)) return 'Wall gap';
      if (this.world.roofs[p] !== lot.key) return 'Seal the roof';
    }
    return '';
  },
  enclosed(lot = this.lotAt()) {
    return !this.enclosureIssue(lot);
  },
  baseWarmth(p = this.s.p) {
    const base = this.baseAt(p);
    return (base?.roof ? 12 : 0) + (base?.insulation ? 42 : 0);
  },
  // A fitted flue is permanent. An iron stove belongs to its tile and takes
  // its fire with it when moved. Never copy its timer into the building.
  stoveSite(lot = this.lotAt()) {
    if (!lot) return;
    if (this.s.bases[lot.key]?.stove) return lot.flue;
    // The room's light index includes cold hearths and follows furniture
    // through moves, reloads and shared world updates. Prefer the longest burn.
    let site, best = -Infinity;
    for (const p of lot.lights || lot.tiles || []) {
      const f = this.get(p);
      if (f?.k !== 'stove') continue;
      const until = f.fireUntil || 0;
      if (until > best || (until === best && p < site)) {
        site = p;
        best = until;
      }
    }
    return site;
  },
  stoveUntil(lot = this.lotAt()) {
    if (!lot) return 0;
    const base = this.s.bases[lot.key];
    if (base?.stove) return base.heatUntil || 0;
    const site = this.stoveSite(lot);
    return site == null ? 0 : this.get(site).fireUntil || 0;
  },
  roomHeatUntil(p = this.s.p) {
    const base = this.baseAt(p);
    if (!base) return 0;
    if (base.stove) return base.heatUntil || 0;
    return base.roof ? this.stoveUntil(this.lotAt(p)) : 0;
  },
  // A bunk is a single building project. Moving existing furniture is
  // independent of construction, including in houses found with several beds.
  hasBunk(lot = this.lotAt()) {
    return !!lot?.tiles.some((p) => this.get(p)?.k === 'bed');
  },
  duplicateBunk(k, p) {
    return k === 'bed' && this.hasBunk(this.lotAt(p) ?? null);
  },
  stoveMinutes(p = this.s.p) {
    const remaining = this.roomHeatUntil(p) - this.s.t;
    return remaining > 0 ? remaining : Infinity;
  },
  settleDrying(f) {
    if (!f.dryUntil || f.dryUntil > this.s.t) return;
    for (const item of f.items) {
      if (item.t >= f.dryUntil) continue;
      const environment = this.itemEnvironment(item, null, f);
      ItemEffects.advance(item, f.dryUntil, { ...environment, heat: true });
    }
    delete f.dryUntil;
  },
  shelterStore(p, f) {
    const base = this.baseAt(p);
    if (!f.items || f.k === 'clothesRack') return;
    if (!base?.roof) return;
    if (base.heatUntil > this.s.t) f.dryUntil = base.heatUntil;
  },
  restoreBase(lot) {
    const { world } = this;
    const base = this.s.bases[lot.key];
    if (base.roof) {
      for (const p of lot.tiles) {
        world.roofs[p] = lot.key;
        // Boarding over a ruined pier gives furniture a dry, stable floor.
        if ('bd'.includes(world.ground[p])) world.ground[p] = 'f';
      }
      lot.holes = 0;
    }
    if (base.clear) {
      for (const p of lot.tiles) if ('jt'.includes(world.ground[p])) world.ground[p] = 'c';
      lot.hazards = 0;
    }
    world.roofRevision++;
  },
  occupants(lot) {
    return this.s.beasts.filter((b) => b.hp > 0 && this.lotAt(b.p) === lot);
  },
  projectBlock(lot, op) {
    if (!lot) return 'Step inside a building first.';
    if (lot.owner) return 'This property belongs to ' + lot.owner + '.';
    const base = this.s.bases[lot.key];
    if (base?.[op]) return 'Complete';
    if (op === 'stove' && this.stoveSite(lot) != null) return 'Installed';
    if (op !== 'claim' && !base) return 'Claim this building first.';
    if (op === 'claim' && base) return 'Already claimed.';
    if (op === 'claim' || op === 'shutters') {
      const hostile = this.occupants(lot).find((b) => b.type !== 'hare' && (!this.s.rules?.peace || b.anger));
      if (hostile) return 'Drive the ' + (hostile.type === 'dog' ? 'hound' : 'boar') + ' outside first.';
    }
    if ((op === 'insulation' || op === 'stove') && !base.roof) return 'Seal the roof first.';
    if (op === 'stoke') {
      if (this.stoveSite(lot) == null) return 'Fit a stove first.';
      if (this.stoveUntil(lot) - this.s.t > 12 * 60) return 'The firebox is full.';
    }
    if (op === 'clear' && !lot.hazards) return 'The floors are clear.';
    return '';
  },
  roofLead() {
    return 'At Home Quay, look in the cottage cupboard (NE) for a sheet, the net loft crates (NW) for twine and the stores crates (SE) for pine pitch. The public house crates (SW) hold extra sheet and twine.';
  },
  basePlans(lot = this.lotAt()) {
    if (!lot) return {};
    const size = lot.width * lot.height > 110 ? 2 : 1;
    const base = this.s.bases[lot.key];
    const stove = this.stoveSite(lot);
    const plans = {
      claim: {
        name: 'Claim building',
        icon: 'log',
        req: {},
        desc: 'Mark this property in your journal. You can keep several bases and choose one bunk as home.',
      },
      shutters: {
        name: 'Bar the doors',
        icon: 'nails',
        req: { wood: 2 * size, nails: size },
        desc: 'Latch the doors and board all wall gaps. Animals stay out. Doors close behind you, keeping the heat inside when the roof is intact and windows are shut.',
      },
      roof: {
        name: 'Seal the roof',
        icon: 'sheet',
        req: { sheet: size, cord: size, resin: 1 },
        desc: 'Cover every gap and line the rafters. Rain stays out, clothes can dry on the rack and the building gains 12 insulation.',
      },
      insulation: {
        name: 'Line the walls',
        icon: 'foam',
        req: { foam: 2, cloth: 2 * size },
        desc: 'Add 42 insulation to the whole building. Each log keeps the room warm twice as long.',
      },
      stove: {
        name: stove == null ? 'Fit a flue stove' : base?.stove ? 'Flue stove' : 'Iron stove',
        target: stove,
        icon: 'pipe',
        req: { brick: 2, scrap: 2, pipe: 1 },
        desc: stove != null && !base?.stove
          ? 'The iron stove keeps its fuel when moved. ' + (base?.roof
            ? 'While lit it heats this building, dries clothes and lets you cook.'
            : 'Claim the building and seal the roof to extend its heat to every room.')
          : 'Burn driftwood to cook, heat the whole building and dry clothes in your pack and in storage. Keeps winter crops growing.',
      },
    };
    if (base && stove != null)
      plans.stoke = {
        name: 'Stoke the stove',
        target: stove,
        icon: 'wood',
        req: { wood: 1 },
        desc: 'One log gives ' + (base.insulation ? '12' : '6') + ' hours of heat.',
      };
    if (lot.hazards || base?.clear)
      plans.clear = {
        name: 'Clear the floor',
        icon: 'water',
        req: { water: 1, cloth: 1 },
        desc: 'Wash out the chemical residue and clear sharp metal from every floor tile.',
      };
    return plans;
  },
  logMinutes(base = this.baseAt()) {
    return base?.insulation ? 720 : 360;
  },
  fitBase(op) {
    const lot = this.lotAt();
    const block = this.projectBlock(lot, op);
    if (block) return this.fail(block);
    const plan = this.basePlans(lot)[op];
    if (!plan?.req) return false;
    const parts = this.ingredients(plan.req);
    if (!parts) return this.fail('Missing supplies.');
    const s = this.s;
    if (op === 'shutters') {
      // Hares (and tame wildlife in peaceful worlds) leave before the last
      // gate shuts. Never entomb an animal or put it on an impassable tile.
      const wildlife = this.occupants(lot);
      const exits = new Set();
      // Some island lofts run right to the tide line. Let displaced animals
      // swim to the nearest firm ground when no dry doorstep is available.
      for (let r = 1; r <= 48 && exits.size < wildlife.length; r++) {
        for (let y = lot.Y - r; y < lot.Y + lot.height + r; y++) {
          for (let x = lot.X - r; x < lot.X + lot.width + r; x++) {
            if (x < 0 || x >= Coast.W || y < 0 || y >= this.world.height) continue;
            if (
              x > lot.X - r &&
              x < lot.X + lot.width + r - 1 &&
              y > lot.Y - r &&
              y < lot.Y + lot.height + r - 1
            )
              continue;
            const p = Coast.id(x, y);
            if (!this.lotAt(p) && this.pass(p, false) && !this.beast(p)) exits.add(p);
          }
        }
      }
      if (exits.size < wildlife.length) return this.fail('Leave an exit for the wildlife first.');
      const free = [...exits];
      for (const b of wildlife) {
        free.sort((a, c) => Coast.dist(b.p, c) - Coast.dist(b.p, a));
        b.p = b.home = free.pop();
      }
    }
    parts.forEach((item) => this.remove(item));
    if (op === 'claim') s.bases[lot.key] = { since: s.t, p: s.p };
    const base = s.bases[lot.key];
    if (op === 'stoke') {
      const until = Math.max(s.t, this.stoveUntil(lot)) + this.logMinutes(base);
      if (base.stove) base.heatUntil = until;
      else {
        const f = this.get(plan.target);
        f.fireUntil = until;
        this.change(plan.target, f);
      }
    } else if (op !== 'claim') {
      base[op] = true;
    }
    if (op === 'roof' || op === 'clear') this.restoreBase(lot);
    if (op === 'roof' || op === 'stoke') {
      // Bring each box to the same instant under its old conditions before
      // changing the rate. Future boxes receive the same rules in change().
      for (const p of lot.tiles) {
        const f = this.get(p);
        if (!f?.items) continue;
        this.freshen(f);
        this.change(p, f);
      }
    }
    this.log(
      lot.label +
        ' · ' +
        {
          claim: 'Claimed at ' + this.location(),
          shutters: 'Doors secured',
          roof: 'Roof sealed',
          insulation: 'Walls lined',
          stove: 'Stove fitted',
          stoke: 'Stove lit',
          clear: 'Floor cleared',
        }[op] +
        '.',
      op === 'claim' ? 'goal' : 'craft'
    );
    if (op === 'roof') this.giveHousewarming();
    return true;
  },
});
