'use strict';

// Read a square without opening containers, advancing timers or searching for a route.
const TileInspector = (() => {
  const datum = (label, value, tone = '') =>
    '<span>' + label + '</span><b class="' + tone + '">' + escapedText(value) + '</b>';

  function contents(p, f) {
    if (f.k === 'tent' && f.roll)
      return datum('Canvas', ItemStatus.condition(f.roll) + ' · ' + ItemStatus.moisture(f.roll));
    if (f.k === 'tree' && (!f.last || S.t - f.last >= 5760))
      return (
        datum('Camp nearby', 'Windbreak', 'good') +
        (G.world.services ? datum('Timber', Landmarks.woodName({ species: Landmarks.species(G, p) })) : '')
      );
    if (f.cargo) return datum('Furniture', 'Recover ' + G.fixtureName(f.cargo.object), 'find');
    const grid = G.powerInfo(f.k, p, f);
    if (grid) {
      let info = datum('Power', grid.label, grid.online ? 'good' : 'warn');
      if (f.k === 'charger') {
        for (const socket of [1, 2]) {
          const o = f.items.find((a) => a.socket === socket);
          info += datum('Slot ' + socket, o ? cellLevel(o) : 'Empty');
        }
      }
      if (f.k === 'heater' && f.on && f.active) {
        const lot = G.lotAt(p);
        info += datum('Heat reach', lot && G.enclosed(lot) ? 'Whole building' : 'Five tiles', 'good');
      }
      return info;
    }
    if (f.k === 'clothesRack') {
      const env = HomeLife.rackEnvironment(G, p);
      const info =
        datum('Hanging', f.items.length + ' / ' + Stock.rackCapacity) +
        datum('Rack', env.source, env.wet ? 'warn' : 'good');
      if (!f.items.length) return info;
      const changes = new Set();
      const exposure = G.conditions();
      for (const o of f.items) {
        const trend = G.itemWeather(o, exposure, f).effects.find(
          (e) => e.id === 'drying' || e.id === 'wetting'
        );
        changes.add(trend ? (trend.id === 'drying' ? 'Drying' : 'Getting wetter') : Stock.wetLabel(o.w));
      }
      return info + datum('Clothes', [...changes].join(' · '));
    }
    if (f.action === 'offline') return datum('Generator', 'Needs repair', 'warn');
    if (f.relief) {
      if (!f.opened || G.canSearchAgain(f)) return datum('Neighbourhood chest', 'New delivery', 'find');
      return f.items?.length
        ? datum('Contents', itemCount(f.items.length))
        : datum('Next delivery', 'In ' + Math.ceil(G.deliveryWait(f) / 60) + ' h');
    }
    if (f.action === 'trade') return datum('Standing', S.standing[f.s >> 2]);
    if (f.vendor != null) return datum('Access', 'Private quarters');
    if (f.action === 'service') {
      const local = Landmarks.info(f.place);
      return datum(local.role, local.person) + datum('Counter', Landmarks.hours(f.place));
    }
    if (f.items?.length || f.action === 'store' || f.pool) {
      if (f.shipment && !f.opened)
        return (
          datum('Manifest', North.cargoLabel(f), 'find') +
          datum('Access', f.lock ? 'Locked' : 'Unsearched', f.lock ? 'warn' : 'find')
        );
      if (f.lock) return datum('Access', 'Locked', 'warn');
      if (G.canSearchAgain(f)) return datum('Search', 'New salvage', 'find');
      if (f.pool && !f.items) return datum('Search', 'Unsearched', 'find');
      const count = f.items?.length || 0;
      return (
        datum('Contents', count ? itemCount(count) : 'Empty') +
        datum('Storage', Stock.storageDamp(f) ? 'Damp' : 'Dry')
      );
    }
    const wait = G.harvestWait(f);
    if (wait != null) return datum('Gather', wait > 0 ? 'In ' + ceil(wait / 60) + ' h' : 'Ready');
    if (G.isHearth(f)) {
      const left = G.fireRemaining(p);
      return datum('Fire', left ? heatDuration(left) + ' left' : 'Cold · add fuel', left ? 'good' : 'warn');
    }
    if (f.built) return datum('Status', G.status(p));
    if (f.decor && Stock.fittings[f.k]) return datum('Salvage', G.canAlter(p) ? 'Can dismantle' : 'Occupied');
    if (f.action === 'bed') return datum('Use', 'Rest or sleep');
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
    if (!G.visible(p)) {
      const gate = G.entrance(p);
      return (
        header +
        '<h3>' +
        (gate == null ? 'Unexplored' : 'Unvisited building') +
        '</h3><div class="tile-facts">' +
        (gate == null
          ? datum('Survey radius', G.visibility + ' tiles')
          : datum('Interior', 'Step inside to reveal')) +
        '</div>'
      );
    }
    const region = North.region(G.world, p);
    const place = chartedLandmark(p);
    const raw = G.world.ground[p],
      ground = Coast.labels[raw] || 'Open sea';
    const k = G.groundAt(p),
      b = G.beast(p),
      f = G.get(p),
      lot = G.lotAt(p);
    const stove = G.baseAt(p)?.stove && lot?.flue === p;
    const trader = !b && !f && y(p) < G.world.height / 2 ? North.trader(G) : null;
    const passing = trader?.p === p;
    const terrain = stove ? 'Flue stove' : Coast.labels[k] || ground;
    const title = passing ? 'Black-market trader' : b || f ? Paint.here(G, p) : terrain;
    const name = !b && containerLabel(f);
    const c = G.conditions('walk', G.climate(), undefined, p);
    const leak = roofExposure(c, p),
      needsBoat = G.needsBoat(p);
    let facts = place ? datum('Landmark', place.name, 'find') : region ? datum('Region', region) : '',
      hint = '',
      warning = false;
    if (passing) {
      facts += datum('In hand', Stock.defs[trader.hand.i].name, 'find');
      hint = 'He pulls his hood low as the screen lights up.';
    } else if (b) {
      const state = b.scared ? 'Fleeing' : b.anger ? 'Alert' : b.type === 'dog' ? 'Roaming' : 'Foraging';
      facts +=
        datum('Health', b.hp + ' / ' + b.max) + datum('Behaviour', state, b.anger && !b.scared ? 'warn' : '');
    } else if (f) facts += contents(p, f);
    if (passing || b || f || stove) facts += datum('Ground', ground);

    if (lot) {
      const occupancy =
        lot.owner || (G.protectedAt(p) ? 'Secure base' : G.baseAt(p) ? 'Your base' : 'Vacant');
      facts += datum(lot.label, occupancy);
    }
    const tier = Coast.danger(G.world, p);
    facts += datum(
      Districts.district(G.world, p),
      Districts.risk(G.world, p) + ' risk',
      tier >= 4 ? 'warn' : ''
    );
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
        if (G.travelHazard(p)) facts += datum('Auto travel', 'Stops short', 'warn');
        if (k === 'w' && G.tool('raft'))
          facts += datum(Restoration.boat(G) ? 'Dinghy' : 'Coracle', ItemStatus.condition(G.tool('raft')));
      } else if (!Paint.interactive(f)) facts += datum('Movement', 'Blocked', 'warn');
    }

    if (f?.vendor != null || f?.action === 'trade') facts += datum('Shelter', 'Market roof');
    else if (raw !== 'h') {
      if (c.camp) {
        facts += datum('Shelter', fieldStatus(c), 'good');
        hint = p === S.p ? 'Rest to sleep or pack up' : 'Step inside for cover';
      } else if (leak) {
        facts += datum('Shelter', leak, 'warn');
        if (!lot.owner) hint = G.lotAt() === lot ? 'L · Seal the roof' : 'Step inside to repair';
        warning = true;
      } else if (c.sheltered) facts += datum('Shelter', fieldStatus(c), 'good');
      else if (!c.shallows && !needsBoat) facts += datum('Exposure', caps(c.weather) + ' · ' + c.temp + '°C');
      if (c.rain)
        facts += datum(
          'Rain protection',
          c.leaky ? 'Leaky seams' : waterproofLabel(c.rainproof),
          c.rainproof ? 'good' : 'warn'
        );
      if (c.shallows)
        facts += datum('Wading protection', waterproofLabel(c.waders), c.waders ? 'good' : 'warn');
      if (!needsBoat)
        facts += datum(
          c.hot ? 'Warmth · heated' : 'Warmth',
          warmthTrend(c),
          c.heatRate < 0 ? 'warn' : 'good'
        );
    }
    if (k === 't') {
      facts += datum('Mist filtered', pct(sat(G.stat('filter'))), G.stat('filter') < 100 ? 'warn' : 'good');
    } else if (k === 'j') {
      const safe = Stock.hardSoles(G.equipped('feet'));
      facts += datum('Footing', safe ? 'Protected' : 'Cut hazard', safe ? 'good' : 'warn');
    } else if (k === 'm' && G.world.site(p) >> 2 === 6 && !G.stat('wade')) {
      facts += datum('Cold water', 'Chilling', 'warn');
    }
    facts += CoastLife.facts(G, p) + HomeLife.facts(G, p) + Restoration.facts(G, p);
    if (!b && CoastLife.focus(G, p)) {
      hint = (distance > 1 ? 'Approach · ' : '') + CoastLife.label(G, p);
      warning = false;
    }
    if (HistoryBook.at(G, p)) hint = 'Y · Look closer';
    if (f?.vendor != null) hint = 'Speak to ' + G.merchant(f.vendor) + ' at the striped counter.';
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
    if (TouchWorld.active()) {
      if (hint.startsWith('Drag to move') || hint.startsWith('G ·'))
        hint = 'Choose Move to arrange the furniture.';
      else if (building && !warning) hint = 'Check the location before placing.';
      else hint = hint.replace(/^([FOYL]) · /, '');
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

  let cursor = null;
  function clear() {
    cursor = null;
    if (cam) {
      cam.aim = -1;
      cam.inspecting = false;
    }
    $('#inspect').hidden = true;
    const actions = $('#tileOrders');
    actions.hidden = true;
    actions.replaceChildren();
  }

  // Anchor to the edge of the focused tile. Prefer the side that leaves
  // Mae visible, and keep the card away from controls and the pointer.
  function position(box, p) {
    const sx = innerWidth / cam.width,
      sy = innerHeight / cam.height;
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
    // Use the far edge as a fallback for a large tile on a narrow screen.
    // Keep the readout clear of the hand during a press or a slide.
    obstacles.push({
      left: cursor.x - 24,
      right: cursor.x + 24,
      top: cursor.y - 24,
      bottom: cursor.y + 24,
    });
    // When zoomed right in on a small screen, give the cursor priority
    // if none of the four sides can fit the whole box.
    let best = Infinity,
      spot = [
        cursor.x < innerWidth / 2 ? fitX(innerWidth) : gap,
        cursor.y < innerHeight / 2 ? fitY(innerHeight) : gap,
      ];
    for (const [a, b] of [...sides, ...ends]) {
      if (a < gap || b < gap || a + w > innerWidth - gap || b + h > innerHeight - gap) continue;
      if (cursor.x > a - 12 && cursor.x < a + w + 12 && cursor.y > b - 12 && cursor.y < b + h + 12) continue;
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

  // Touch controls remain within reach after the readout disappears. Keep
  // the original contact point clear for a second tap, including on phones.
  function showActions(c, p) {
    const choices = TouchWorld.buttons(p);
    if (!choices) {
      clear();
      return TouchWorld.updateTools();
    }
    const bar = $('#tileOrders');
    if (c.choices !== choices) {
      bar.innerHTML = choices;
      c.choices = choices;
    }
    bar.hidden = false;
    bar.classList.remove('lift');
    const r = bar.getBoundingClientRect();
    if (c.x > r.left - 24 && c.x < r.right + 24 && c.y > r.top - 24 && c.y < r.bottom + 24)
      bar.classList.add('lift');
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
      c.width !== cam.width ||
      c.height !== cam.height ||
      c.viewportWidth !== innerWidth ||
      c.viewportHeight !== innerHeight;
    if (!moved && !c.dirty && c.t === S.t && c.p === S.p) return;
    const p = c.fixed ?? cam.coord(c.x, c.y);
    const changed = c.first || p !== cam.aim || c.t !== S.t || c.p !== S.p;
    Object.assign(c, {
      left: cam.left,
      top: cam.top,
      width: cam.width,
      height: cam.height,
      viewportWidth: innerWidth,
      viewportHeight: innerHeight,
      t: S.t,
      p: S.p,
      dirty: false,
      first: false,
    });
    if (!moved && !changed) return;
    cam.aim = p;
    cam.inspecting = !!c.pressed;
    if (c.fixed != null) return showActions(c, p);
    // Mouse aiming still drives G and the placement ghost. Only a held
    // primary pointer can open a tile readout or request its statistics.
    if (!c.pressed) return;
    const box = $('#inspect');
    box.hidden = p < 0;
    if (p < 0) return;
    if (changed) box.innerHTML = inspect(p);
    position(box, p);
  }

  function point(e, pressed = true) {
    if (mode !== 'play') return;
    if (pressed && document.elementFromPoint(e.clientX, e.clientY) !== world) return clear();
    if (cursor?.fixed != null) clear();
    if (!cursor || cursor.pressed !== pressed) cursor = { first: true, pressed };
    cursor.x = e.clientX;
    cursor.y = e.clientY;
    cursor.dirty = true;
    update();
  }

  function pin(p, e) {
    if (mode !== 'play') return;
    cursor = { fixed: p, first: true, x: e.clientX, y: e.clientY, dirty: true };
    update();
  }
  function install() {
    world.addEventListener('pointermove', (e) => {
      if (!e.buttons && !TouchWorld.direct(e) && cursor?.fixed == null) point(e, false);
    });
    world.addEventListener('pointerleave', () => {
      if (cursor?.fixed == null) clear();
    });
    window.addEventListener('blur', clear);
  }
  return { install, update, clear, point, pin, focused: () => cursor?.fixed };
})();
