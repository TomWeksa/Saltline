'use strict';

// Read a square without opening containers, advancing timers or searching for a route.
const TileInspector = (() => {
  const datum = (label, value, tone = '') =>
    '<span>' + label + '</span><b class="' + tone + '">' + escapedText(value) + '</b>';

  function contents(p, f) {
    if (f.cargo) return datum('Furniture', 'Recover ' + G.fixtureName(f.cargo.object), 'find');
    const grid = G.powerInfo(f.k, p, f);
    if (grid) return datum('Power', grid.label, grid.online ? 'good' : 'warn');
    if (f.action === 'offline') return datum('Generator', 'Needs repair', 'warn');
    if (f.action === 'trade') return datum('Standing', S.standing[f.s >> 2]);
    if (f.action === 'log') return datum('Notebook', S.notes.includes(f.s) ? 'Copied' : 'Unread');
    if (f.items?.length || f.action === 'store' || f.pool) {
      if (f.lock) return datum('Access', 'Locked', 'warn');
      if (G.canSearchAgain(f)) return datum('Search', 'New salvage', 'find');
      if (f.pool && !f.items) return datum('Search', 'Unsearched', 'find');
      const count = f.items?.length || 0;
      return (
        datum('Contents', count ? itemCount(count) : 'Empty') + datum('Storage moisture', pct(f.wet ?? 5))
      );
    }
    const wait = G.harvestWait(f);
    if (wait != null) return datum('Gather', wait > 0 ? 'In ' + ceil(wait / 60) + ' h' : 'Ready');
    if (f.built) return datum('Status', G.status(p));
    if (f.decor && Stock.fittings[f.k]) return datum('Salvage', G.canAlter(p) ? 'Can dismantle' : 'Occupied');
    if (f.action === 'bed') return datum('Use', 'Rest or sleep');
    if (f.action === 'fire') return datum('Use', 'Cooking · heat');
    if (f.action === 'bench') return datum('Use', 'Crafting');
    return '';
  }

  function inspect(p) {
    const distance = range(S.p, p);
    const header =
      '<div class="tile-position">' +
      svg('pin') +
      'X ' +
      x(p) +
      ' · Y ' +
      y(p) +
      '<span>' +
      (distance ? distance + (distance === 1 ? ' tile' : ' tiles') : 'Here') +
      '</span></div>';
    const raw = G.world.ground[p],
      ground = Coast.labels[raw] || 'Open sea';
    if (!G.visible(p)) {
      return (
        header +
        '<h3>' +
        (G.seen[p] ? ground + ' · Charted' : 'Unexplored') +
        '</h3>' +
        '<div class="tile-facts">' +
        datum('Visibility', G.visibility + ' tiles') +
        '</div>'
      );
    }

    const k = G.groundAt(p),
      b = G.beast(p),
      f = G.get(p),
      lot = G.lotAt(p);
    const stove = G.baseAt(p)?.stove && lot?.flue === p;
    const title = b || f ? Paint.here(G, p) : stove ? 'Flue stove' : Coast.labels[k] || ground;
    const name = !b && containerLabel(f);
    const c = G.conditions('walk', G.climate(), undefined, p);
    const leak = roofExposure(c, p),
      needsBoat = G.needsBoat(p);
    let facts = '',
      hint = '',
      warning = false;
    if (b) {
      const state = b.scared ? 'Fleeing' : b.anger ? 'Alert' : 'Calm';
      facts +=
        datum('Health', b.hp + ' / ' + b.max) + datum('Behaviour', state, b.anger && !b.scared ? 'warn' : '');
    } else if (f) facts += contents(p, f);
    if (b || f || stove) facts += datum('Ground', ground);

    if (lot) {
      const occupancy =
        lot.owner || (G.protectedAt(p) ? 'Secure base' : G.baseAt(p) ? 'Your base' : 'Vacant');
      facts += datum(lot.label, occupancy);
    }
    if (raw === 'u' || k === 'w' || k === 'm') {
      facts += datum(
        'Tide',
        (G.tide ? 'High' : 'Low') +
          (raw === 'u' ? (k === 'm' || k === 'w' ? ' · Flooded' : ' · Exposed') : '')
      );
    }
    if (!b) {
      if (needsBoat) {
        facts += datum('Crossing', 'Coracle required', 'warn');
        hint = G.onWater() ? 'F · Fish or collect water' : 'Fish from the shore';
        warning = true;
      } else if (G.pass(p)) {
        const travel = k === 'w' ? (G.tool('motor') ? 'Outboard' : 'Paddle') : k === 'm' ? 'Wade' : 'Walk';
        facts += datum(travel, G.stepMinutes(p) + ' min / tile');
        if (k === 'w' && G.tool('raft'))
          facts += datum(Restoration.boat(G) ? 'Dinghy' : 'Coracle', pct(G.tool('raft').d) + ' condition');
      } else if (!Paint.interactive(f)) facts += datum('Movement', 'Blocked', 'warn');
    }

    if (raw !== 'h') {
      if (leak) {
        facts += datum('Shelter', leak, 'warn');
        if (!lot.owner) hint = G.lotAt() === lot ? 'L · Seal the roof' : 'Step inside to repair';
        warning = true;
      } else if (c.sheltered) facts += datum('Shelter', 'Under cover', 'good');
      else if (!c.shallows && !needsBoat) facts += datum('Exposure', caps(c.weather) + ' · ' + c.temp + '°C');
      if (c.water) facts += datum('Water past clothing', pct(c.soak), c.soak ? 'warn' : 'good');
      if (!needsBoat) {
        const rate = round(c.heatRate * 60);
        facts += datum(
          c.hot ? 'Warmth · heated' : 'Warmth',
          signed(rate) + ' / h',
          rate < 0 ? 'warn' : 'good'
        );
      }
    }
    if (k === 't') {
      facts += datum('Mist filtered', pct(sat(G.stat('filter'))), G.stat('filter') < 100 ? 'warn' : 'good');
    } else if (k === 'j') {
      const safe = !!G.equipped('feet') || G.stat('wade');
      facts += datum('Footing', safe ? 'Protected' : 'Cut hazard', safe ? 'good' : 'warn');
    } else if (k === 'm' && G.world.site(p) >> 2 === 6 && !G.stat('wade')) {
      facts += datum('Cold water', '−6 warmth / tile', 'warn');
    }
    facts += CoastLife.facts(G, p) + HomeLife.facts(G, p) + Restoration.facts(G, p);
    if (CoastLife.context(G, p)) hint = 'O · Examine the strand';
    if (HistoryBook.at(G, p)) hint = 'Y · Look closer';
    if (building) {
      warning = !cam.canPlace(p);
      hint = (warning ? 'Cannot place ' : distance > 1 ? 'Drag here and place ' : 'Place ') + placementName();
      if (!warning) {
        const load = building === 'relocate' ? S.haul.object : null;
        const grid = G.powerInfo(load?.k || building, p, load);
        if (grid) {
          facts +=
            datum('Power', grid.label, grid.online ? 'good' : 'warn') +
            datum('Connections', grid.links.length);
          warning = !grid.online;
        }
      }
    } else if (!b && G.movable(f) && G.canAlter(p) && !hint && !S.haul && distance <= 5) {
      hint = G.moveBlock(p) ? 'G · Move furniture' : 'Drag to move · G for options';
    }
    return (
      header +
      '<h3>' +
      escapedText(title) +
      '</h3>' +
      (name ? '<div class="tile-alias">' + escapedText(name) + '</div>' : '') +
      '<div class="tile-facts">' +
      facts +
      '</div>' +
      (hint
        ? '<div class="tile-hint' + (warning ? ' caution' : '') + '">' + escapedText(hint) + '</div>'
        : '')
    );
  }

  let cursor = null,
    hold = null;
  function clear() {
    clearTimeout(hold?.timer);
    hold = cursor = null;
    if (cam) cam.aim = -1;
    $('#inspect').hidden = true;
  }

  // Anchor to the edge of the focused tile. Prefer the side that leaves
  // Mae visible, and keep the card away from controls and the pointer.
  function position(box, p) {
    const sx = innerWidth / world.width,
      sy = innerHeight / world.height;
    const left = (x(p) * 32 - cam.left) * sx,
      top = (y(p) * 32 - cam.top) * sy;
    const w = box.offsetWidth,
      h = box.offsetHeight,
      gap = 10;
    const fitX = (n) => max(gap, min(innerWidth - w - gap, n));
    const fitY = (n) => max(gap, min(innerHeight - h - gap, n));
    const midX = fitX(left + 16 * sx - w / 2),
      midY = fitY(top + 16 * sy - h / 2);
    const sides = [
      [left + 32 * sx + gap, midY],
      [left - gap - w, midY],
    ];
    if (x(p) < x(S.p)) sides.reverse();
    const ends = [
      [midX, top - gap - h],
      [midX, top + 32 * sy + gap],
    ];
    if (y(p) > y(S.p)) ends.reverse();
    const obstacles = $$('#status,#local,#guide,#action,#toolbar').map((el) => el.getBoundingClientRect());
    // When zoomed right in on a small screen, give the cursor priority
    // if none of the four sides can fit the whole box.
    let best = Infinity,
      spot = [
        cursor.x < innerWidth / 2 ? fitX(innerWidth) : gap,
        cursor.y < innerHeight / 2 ? fitY(innerHeight) : gap,
      ];
    for (const [a, b] of [...sides, ...ends]) {
      if (a < gap || b < gap || a + w > innerWidth - gap || b + h > innerHeight - gap) continue;
      let overlap = 0;
      for (const r of obstacles)
        overlap +=
          max(0, min(a + w, r.right) - max(a, r.left)) * max(0, min(b + h, r.bottom) - max(b, r.top));
      if (overlap < best) {
        best = overlap;
        spot = [a, b];
      }
      if (!best) break;
    }
    box.style.left = round(spot[0]) + 'px';
    box.style.top = round(spot[1]) + 'px';
  }

  // A stationary pointer can move across the coast as the camera scrolls.
  // Rebuild the statistics only on a tile change or a world update.
  function update() {
    if (!cursor || mode !== 'play') return;
    const c = cursor;
    // Proportional window resizes can leave the canvas resolution unchanged.
    const moved =
      c.left !== cam.left ||
      c.top !== cam.top ||
      c.width !== world.width ||
      c.height !== world.height ||
      c.viewportWidth !== innerWidth ||
      c.viewportHeight !== innerHeight;
    if (!moved && !c.dirty && c.t === S.t && c.p === S.p) return;
    const p = cam.coord(c.x, c.y);
    const changed = p !== cam.aim || c.t !== S.t || c.p !== S.p;
    Object.assign(c, {
      left: cam.left,
      top: cam.top,
      width: world.width,
      height: world.height,
      viewportWidth: innerWidth,
      viewportHeight: innerHeight,
      t: S.t,
      p: S.p,
      dirty: false,
    });
    if (!moved && !changed) return;
    cam.aim = p;
    const box = $('#inspect');
    box.hidden = p < 0;
    if (p < 0) return;
    if (changed) box.innerHTML = inspect(p);
    position(box, p);
  }

  function point(e) {
    if (mode !== 'play') return;
    if (!cursor) cursor = {};
    cursor.x = e.clientX;
    cursor.y = e.clientY;
    cursor.dirty = true;
    update();
  }

  function install() {
    world.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'touch') return point(e);
      if (hold?.id !== e.pointerId) return;
      if (cursor) point(e);
      else if (Math.hypot(hold.x - e.clientX, hold.y - e.clientY) > 10) clear();
    });
    world.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') return;
      clear();
      if (!e.isPrimary || mode !== 'play') return;
      hold = { id: e.pointerId, x: e.clientX, y: e.clientY, timer: setTimeout(() => point(e), 420) };
    });
    world.addEventListener('pointerup', (e) => {
      if (hold?.id !== e.pointerId) return;
      if (cursor) ignoreReleaseClick();
      clear();
    });
    world.addEventListener('contextmenu', (e) => {
      if (hold) e.preventDefault();
    });
    world.addEventListener('pointercancel', clear);
    world.addEventListener('pointerleave', clear);
    window.addEventListener('blur', clear);
  }
  return { install, update, clear, point };
})();
