// Exploration is permanent. Only arrival and world actions extend the survey.
// A map pin, a large screen and the mouse pointer confer no extra knowledge.
Object.assign(Journey.prototype, {
  visualRange() {
    const instrument = this.tool('sextant') || this.tool('compass');
    const survey = instrument ? (instrument.i === 'sextant' ? 3 : 1) + (instrument.bonuses?.survey || 0) : 0;
    return Math.max(
      4,
      (this.night ? 5 : 11) +
        this.stat('light') -
        (this.weather === 'fog' ? 3 : 0) +
        survey +
        HomeLife.extraSight(this) +
        Restoration.light(this)
    );
  },
  initSurvey() {
    const { s, world, seen } = this;
    const migrate = !!s.seen && !s.entered;
    s.entered ??= {};
    delete s.observedWalls;
    // Store only the entered lots and packed terrain bits. Rebuild the door
    // mask from each seed, including roofless buildings and breached walls.
    this.hiddenIndoor = new Uint8Array(world.ground.length);
    for (const lot of Object.values(world.lots)) {
      const { X, Y, width, height } = lot;
      const interior = lot.tiles.filter(
        (q) => Coast.x(q) > X && Coast.y(q) > Y && Coast.x(q) < X + width - 1 && Coast.y(q) < Y + height - 1
      );
      // Old saves had no entry log. Distinguish real activity indoors from
      // tiles the old renderer could glimpse through an open door.
      const used =
        migrate &&
        (interior.some((q) => {
          const change = s.changes[q];
          return (
            q === s.home ||
            q === s.homeBunk ||
            change?.opened ||
            change?.built ||
            change?.examined ||
            (Object.hasOwn(s.changes, q) && !change)
          );
        }) ||
          (interior.length && interior.every((q) => seen[q])));
      // Another survivor can claim a building before this player enters it.
      if (s.entered[lot.key] || used || (!s.rules?.coop && s.bases[lot.key]) || lot === this.lotAt()) {
        s.entered[lot.key] = true;
        for (const q of lot.tiles) seen[q] = 1;
      } else {
        for (const q of interior) {
          this.hiddenIndoor[q] = 1;
          seen[q] = 0;
        }
      }
    }
    this._sight = { p: -1, r: -1, mask: seen, tiles: [], revision: 0 };
  },
  sight() {
    return this._sight;
  },
  visible(p) {
    return !!this.seen[p];
  },
  // Offer a doorway for a click inside an unvisited outline. Never reveal a
  // building's existence by probing an otherwise blank region of the map.
  entrance(p) {
    if (!this.hiddenIndoor[p] || this.visible(p)) return null;
    const lot = this.lotAt(p);
    if (!lot) return null;
    const { X, Y, width, height } = lot;
    // Only a surveyed outline can identify a room beyond the current radius.
    const { id, x, y } = Coast;
    if (
      (x(p) - x(this.s.p)) ** 2 + (y(p) - y(this.s.p)) ** 2 > this.visibility ** 2 &&
      !(this.visible(id(X, y(p))) && this.visible(id(X + width - 1, y(p)))) &&
      !(this.visible(id(x(p), Y)) && this.visible(id(x(p), Y + height - 1)))
    )
      return null;
    let best = null;
    for (const gate of lot.gates) {
      if (!this.visible(gate) || !this.autoPass(gate)) continue;
      if (best == null || Coast.dist(this.s.p, gate) < Coast.dist(this.s.p, best)) best = gate;
    }
    return best;
  },
  // A powered set carries the station directory. Bearings are independent of
  // the terrain survey and survive a flat battery once Mae has copied them.
  stationBearing(p) {
    const site = this.harbourPositions?.get(p);
    return site != null && (this.s.stationDirectory || this.radio()?.battery > 0) ? site : null;
  },
  known(p) {
    return (
      !!this.seen[p] ||
      this.stationBearing(p) != null ||
      this.s.messages.some((m) => m.pin === p) ||
      (this.world.services &&
        Landmarks.ids.some((id) => this.world.services[id].anchor === p && Landmarks.posted(this, id))) ||
      p === this.s.home
    );
  },
  recordSurvey() {
    const { x, y, W, id } = Coast,
      H = this.world.height,
      { s, seen } = this;
    if (!s.stationDirectory && this.radio()?.battery > 0) s.stationDirectory = true;
    const p = s.p,
      r = this.visibility,
      previous = this._sight;
    if (previous.p === p && previous.r === r) return seen;
    let changed = false;
    // Gate tiles are the first step inside in both the movement and base UI.
    const lot = this.lotAt();
    if (lot && !s.entered[lot.key]) {
      s.entered[lot.key] = true;
      Landmarks.visit(this, lot);
      if (lot.phase && s.steps)
        this.emit(
          'discovery',
          lot.label +
            ' · ' +
            (lot.phase === 'refuge' ? 'Signs of a recent stay' : lot.owner || 'Left behind') +
            ' · Journal updated'
        );
      for (const q of lot.tiles) {
        seen[q] = 1;
        this.hiddenIndoor[q] = 0;
      }
      changed = true;
    }
    const tiles = [],
      cx = x(p),
      cy = y(p);
    for (let j = Math.max(cy - r, 0); j <= Math.min(cy + r, H - 1); j++) {
      for (let i = Math.max(cx - r, 0); i <= Math.min(cx + r, W - 1); i++) {
        const q = id(i, j);
        if ((i - cx) ** 2 + (j - cy) ** 2 > r * r || this.hiddenIndoor[q]) continue;
        tiles.push(q);
        if (!seen[q]) {
          seen[q] = 1;
          changed = true;
        }
      }
    }
    // Keep local samples for the camera item, separately from world visibility.
    this._sight = { p, r, tiles, mask: seen, revision: previous.revision + Number(changed) };
    return seen;
  },
});
