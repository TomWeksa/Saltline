// Cartography is driven only by Mae's position, light and occlusion. Neither
// magnification nor a pointer event can survey a tile. Old explored maps keep
// their geography, while current contents are never drawn from a stale report.
Object.assign(Journey.prototype, {
  visualRange() {
    const survey = this.tool('sextant') ? 3 : this.tool('compass') ? 1 : 0;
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
  sightline(q) {
    const { x, y, id } = Coast;
    const terrain = this.world.ground;
    let i = x(this.s.p),
      j = y(this.s.p);
    const dx = x(q) - i,
      dy = y(q) - j,
      stepX = Math.sign(dx),
      stepY = Math.sign(dy);
    const ax = Math.abs(dx),
      ay = Math.abs(dy);
    let a = 0,
      b = 0;
    // Trace tile-centre to tile-centre. See the wall itself, but never
    // look through a solid corner between two adjoining walls.
    while (a < ax || b < ay) {
      const cross = (2 * a + 1) * ay - (2 * b + 1) * ax;
      if (cross === 0 && terrain[id(i + stepX, j)] === 'h' && terrain[id(i, j + stepY)] === 'h') return false;
      if (cross <= 0) {
        i += stepX;
        a++;
      }
      if (cross >= 0) {
        j += stepY;
        b++;
      }
      if (id(i, j) !== q && terrain[id(i, j)] === 'h') return false;
    }
    return true;
  },
  sight() {
    const { x, y, W, H, id } = Coast,
      p = this.s.p,
      r = this.visibility;
    const prior = this._sight;
    if (prior?.p === p && prior.r === r) return prior;
    const tiles = [],
      mask = prior?.mask || new Uint8Array(Coast.N);
    if (prior) for (const q of prior.tiles) mask[q] = 0;
    for (let j = Math.max(y(p) - r, 0); j <= Math.min(y(p) + r, H - 1); j++) {
      for (let i = Math.max(x(p) - r, 0); i <= Math.min(x(p) + r, W - 1); i++) {
        const q = id(i, j);
        if ((i - x(p)) ** 2 + (j - y(p)) ** 2 > r * r || !this.sightline(q)) continue;
        tiles.push(q);
        mask[q] = 1;
      }
    }
    return (this._sight = { p, r, tiles, mask });
  },
  visible(p) {
    return !!this.sight().mask[p];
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
      p === this.s.home
    );
  },
  // The route planner remembers static obstacles on mapped terrain. It
  // doesn't look ahead for animals or know what the next tide will do.
  rememberedBlock(p) {
    return this._blocked.has(p);
  },
  recordSurvey() {
    if (!this.s.stationDirectory && this.radio()?.battery > 0) this.s.stationDirectory = true;
    const { tiles, mask } = this.sight();
    for (const p of tiles) {
      this.seen[p] = 1;
      const f = this.get(p);
      if (f && !['pile', 'corpse', 'bag'].includes(f.k)) this._blocked.add(p);
      else this._blocked.delete(p);
    }
    return mask;
  },
});
