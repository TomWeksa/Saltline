'use strict';

// Surveying the edge of a settlement doesn't identify it. The same rule
// applies to a held tile, a chart destination and a marker on the map.
function chartedLandmark(p) {
  const place = North.place(G.world, p);
  return place && S.landmarks?.includes(place.n) ? place : null;
}

function chartBearing(p) {
  const steps = Coast.dist(S.p, p);
  return steps ? North.direction(S.p, p) + ' · ' + steps + (steps === 1 ? ' step' : ' steps') : 'Here';
}

// Keep the two detail lines and the navigation row even on unvisited
// ground. Changing the layout would shift the chart under the pointer.
function chartDestination(p) {
  const marked = ChartInk.at(p);
  const caption = (title) =>
    marked
      ? '<span class="ink-caption" style="color:' +
        ChartInk.colors[marked.color] +
        '">' +
        escapedText(ChartInk.name(marked)) +
        '</span>'
      : escapedText(title);
  if (!G.visible(p)) {
    const gate = G.entrance(p);
    const station = G.stationBearing(p);
    const stop =
      G.world.services &&
      Landmarks.ids.find((id) => G.world.services[id].anchor === p && Landmarks.posted(G, id));
    const title = stop
      ? Landmarks.info(stop).name + ' · Reported'
      : station != null
        ? Tales.sites[station][0] + ' · ' + G.merchant(station >> 2)
        : gate != null
          ? 'Unvisited building'
          : G.known(p)
            ? 'Reported position'
            : 'Uncharted';
    return (
      '<div class="sub"><div><strong>' +
      caption(title) +
      '</strong>' +
      tag(x(p) + ' / ' + y(p) + ' · ' + chartBearing(p)) +
      tag(marked ? escapedText(title) : 'Explore on foot or by boat') +
      '</div>' +
      row(btn('pin', 'Pin bearing'), gate != null ? mainBtn('go', 'Walk to door') : '') +
      '</div>' +
      row(btn('findhome', 'Home bunk'), btn('unpin', 'Clear pin', '', S.pin == null), btn('radio', 'Radio'))
    );
  }
  const n = G.world.site(p);
  const region = North.region(G.world, p);
  const place = chartedLandmark(p);
  const near = G.world.remote.find((u) => G.known(u.p) && range(u.p, p) <= 6);
  const dest = place?.name || (near ? G.outName(near.n) : region || Tales.sites[n][0]);
  return (
    '<div class="sub"><div><strong>' +
    caption(dest) +
    (S.archive.notes.some((a) => a.p === p) ? ' · Field note' : '') +
    '</strong>' +
    tag((place && region ? region : Tales.districts[n >> 2]) + ' · ' + chartBearing(p)) +
    tag(
      escapedText(Paint.here(G, p) || Districts.district(G.world, p)) +
        ' · ' +
        Districts.risk(G.world, p) +
        ' risk'
    ) +
    '</div>' +
    row(
      !place && n % 4 === 2 && G.known(G.world.marks[n]) ? btn('find:' + n, 'Trader') : '',
      btn('pin', 'Pin'),
      mainBtn('go', G.travelHazard(p) ? 'Approach' : 'Walk here', p === S.p)
    ) +
    '</div>' +
    row(
      btn('findhome', 'Home bunk'),
      btn('unpin', 'Clear pin', '', S.pin == null),
      btn('journal:' + (n >> 2), 'District log'),
      btn('radio', 'Radio')
    )
  );
}

function landmarkIndex(places) {
  if (!places.length) return '';
  return (
    '<select id="landmarks" aria-label="Centre chart on a discovered landmark">' +
    '<option value="" disabled selected>✦ Landmarks (' +
    places.length +
    ')</option>' +
    places
      .map(
        ({ p, name }) =>
          '<option value="' + p + '">' + escapedText(name) + ' · ' + chartBearing(p) + '</option>'
      )
      .join('') +
    '</select>'
  );
}

// Put the ink beneath the player, pins and notes. At a small scale the
// compass stars and the index are enough. Add names as the chart opens up.
function chartLandmarks(ctx, places, X, Y, scale) {
  if (!places.length) return;
  ctx.save();
  ctx.fillStyle = '#e0b8ff';
  ctx.strokeStyle = '#101e20';
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.textAlign = 'center';
  ctx.font = '15px Barlow, sans-serif';
  const r = min(10, 5 + scale);
  const labels = [];
  for (const { p, name } of places) {
    const u = X(p),
      v = Y(p);
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4,
        length = i % 2 ? r * 0.42 : r;
      ctx.lineTo(u + Math.cos(a) * length, v + Math.sin(a) * length);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    if (scale < 2) continue;
    const half = ctx.measureText(name).width / 2 + 5;
    if (labels.some((l) => Math.abs(l.u - u) < l.half + half && Math.abs(l.v - v) < 21)) continue;
    labels.push({ u, v, half });
    ctx.strokeText(name, u, v - 22);
    ctx.fillText(name, u, v - 22);
  }
  ctx.restore();
}

function map(p = S.pin ?? S.p) {
  mapSpot = p;
  const H = G.world.height;
  const places = (G.world.landmarks || [])
    .filter((l) => S.landmarks?.includes(l.n) && G.visible(l.p))
    .sort((a, b) => Coast.dist(S.p, a.p) - Coast.dist(S.p, b.p));
  // Reports describe only public approaches. They do not survey a tile
  // or reveal the resident at a counter the player has never visited.
  if (G.world.services)
    for (const id of Landmarks.ids) {
      const p = G.world.services[id].anchor;
      if (Landmarks.posted(G, id) && !places.some((a) => a.p === p))
        places.push({ p, name: Landmarks.info(id).name });
    }
  let zoom = Number($('#atlas')?.dataset.zoom) || 1;
  show(
    'map',
    '<header>' +
      picture('chart') +
      '<div>' +
      tag('Day ' + G.day + ' · ' + (S.worldVersion === 1 ? 'Original coast' : 'Seed ' + S.seed)) +
      '<h2>The Wash</h2></div>' +
      '<div class="chart-zoom" role="group" aria-label="Map scale">' +
      '<button aria-label="Zoom out" title="Zoom out (−)">−</button>' +
      '<output aria-label="Map zoom"></output>' +
      '<button aria-label="Zoom in" title="Zoom in (+)">+</button>' +
      '<button title="Show the whole coast (0)">Fit</button></div>' +
      closeBtn() +
      '</header>' +
      '<div class="chart-view"><div class="ink-tools" role="group" aria-label="Chart tools"></div>' +
      '<div class="district-names" aria-hidden="true">' +
      Tales.districts.map((d) => '<span>' + d + '</span>').join('') +
      '</div>' +
      '<canvas id="atlas" tabindex="0" aria-label="Coastal map. Select a point to set a destination. Zoom with plus and minus, pan with the arrow keys, press zero to fit."></canvas></div>' +
      '<div class="chart-info"><div class="legend">' +
      tag('● You') +
      tag('✚ Market') +
      tag('■ Visited') +
      tag('✚ Lost pack') +
      (Object.keys(S.bases).length ? '<span class="tag base-key">◆ Base</span>' : '') +
      '<span class="tag outpost-key">■ Outpost</span><span class="tag island-key">■ Island</span>' +
      landmarkIndex(places) +
      '</div><div id="destination" aria-live="polite">' +
      chartDestination(p) +
      '</div></div><dialog id="ink-dialog" aria-labelledby="ink-heading"></dialog>',
    'chart'
  );

  // Keep one terrain image while the simulation is paused. Only the visible
  // viewport and the symbols are redrawn while the player drags or pinches.
  const atlas = $('#atlas'),
    ctx = atlas.getContext('2d');
  const source = Object.assign(document.createElement('canvas'), { width: W * 2, height: H * 2 });
  Paint.atlas(source, G, false, true);
  const [out, into, fit] = $$('.chart-zoom button');
  const readout = $('.chart-zoom output');
  const index = $('#landmarks');
  const districts = $$('.district-names span');
  const maxZoom = 96;
  const centre = { x: x(p) + 0.5, y: y(p) + 0.5 };
  const clamp = (v, lo, hi) => max(lo, min(hi, v));
  let width,
    height,
    scale,
    left,
    top,
    follow = true;

  const ink = ChartInk.attach(atlas, render, (q) => {
    select(q);
    step(max(1, 12 / scale));
  });
  function render() {
    scale = min(width / W, height / H) * zoom;
    const rx = min(W / 2, width / (2 * scale)),
      ry = min(H / 2, height / (2 * scale));
    centre.x = clamp(centre.x, rx, W - rx);
    centre.y = clamp(centre.y, ry, H - ry);
    left = width / 2 - centre.x * scale;
    top = height / 2 - centre.y * scale;
    ctx.clearRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = scale < 2;
    // The full coast at 96× can span over 100,000 screen pixels. Crop the
    // cached image to the viewport before scaling, with a one-tile bleed.
    const x0 = max(0, floor(-left / scale) - 1),
      y0 = max(0, floor(-top / scale) - 1),
      w = min(W, ceil((width - left) / scale) + 1) - x0,
      h = min(H, ceil((height - top) / scale) + 1) - y0;
    ctx.drawImage(
      source,
      x0 * 2,
      y0 * 2,
      w * 2,
      h * 2,
      left + x0 * scale,
      top + y0 * scale,
      w * scale,
      h * scale
    );
    ctx.save();
    ctx.beginPath();
    ctx.rect(max(left, 0), max(top, 0), min(width, W * scale), min(height, H * scale));
    ctx.clip();
    const district = Coast.SX * scale;
    districts.forEach((label, i) => {
      const start = max(0, left + i * district),
        end = min(width, left + (i + 1) * district);
      label.hidden = end - start < min(48, district - 0.01);
      label.style.left = start + 'px';
      label.style.width = max(0, end - start) + 'px';
    });
    const X = (q) => left + (x(q) + 0.5) * scale,
      Y = (q) => top + (y(q) + 0.5) * scale;
    const symbol = clamp(scale / 2, 0.45, 1);
    Paint.atlasDetail(ctx, G, left, top, scale, width, height);
    ink.lines(left, top, scale, x0, y0, x0 + w, y0 + h);
    chartLandmarks(ctx, places, X, Y, scale);
    ctx.save();
    ctx.scale(symbol, symbol);
    Paint.atlasMarks(
      ctx,
      G,
      false,
      (q) => X(q) / symbol,
      (q) => Y(q) / symbol
    );
    ctx.restore();
    ChartInk.markers(ctx, X, Y, scale, width, height);
    ctx.restore();
    // Keep the selection legible even on top of a marker.
    ctx.beginPath();
    if (scale >= 34) ctx.rect(X(mapSpot) - scale / 2, Y(mapSpot) - scale / 2, scale, scale);
    else ctx.arc(X(mapSpot), Y(mapSpot), max(9, 16 * symbol), 0, 2 * Math.PI);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#101e20';
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#fff4c7';
    ctx.stroke();
    readout.value = pct(100 * zoom);
    atlas.dataset.zoom = zoom;
    atlas.classList.toggle('can-pan', zoom > 1);
    const focused = document.activeElement;
    out.disabled = fit.disabled = zoom <= 1;
    into.disabled = zoom >= maxZoom;
    if (focused?.disabled && focused.closest('.chart-zoom')) atlas.focus({ preventScroll: true });
  }

  function resize() {
    ink.cancel();
    width = atlas.clientWidth;
    height = atlas.clientHeight;
    if (!width || !height) return;
    const ratio = min(2, window.devicePixelRatio || 1);
    atlas.width = round(width * ratio);
    atlas.height = round(height * ratio);
    ctx.setTransform(atlas.width / width, 0, 0, atlas.height / height, 0, 0);
    render();
  }
  const observer = new ResizeObserver(() => {
    if (!atlas.isConnected) return observer.disconnect();
    resize();
  });
  observer.observe(atlas);
  resize();
  atlas.focus({ preventScroll: true });

  function point(e) {
    const r = atlas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * width) / r.width, y: ((e.clientY - r.top) * height) / r.height };
  }
  function worldPoint(pos) {
    return { x: (pos.x - left) / scale, y: (pos.y - top) / scale };
  }
  // Move the tile under the pointer to its new screen position. Two fingers
  // can translate and scale the chart in the same gesture.
  function move(anchor, pos, desired) {
    ink.cancel();
    follow = false;
    zoom = clamp(desired, 1, maxZoom);
    const next = min(width / W, height / H) * zoom;
    centre.x = anchor.x + (width / 2 - pos.x) / next;
    centre.y = anchor.y + (height / 2 - pos.y) / next;
    render();
  }
  function step(factor) {
    ink.cancel();
    // Zoom about the selected destination unless the player has panned away.
    if (zoom === 1 || follow) {
      follow = true;
      centre.x = x(mapSpot) + 0.5;
      centre.y = y(mapSpot) + 0.5;
    }
    zoom = clamp(zoom * factor, 1, maxZoom);
    render();
  }
  out.onclick = () => step(1 / 1.5);
  into.onclick = () => step(1.5);
  fit.onclick = () => step(0);
  function select(q) {
    follow = true;
    mapSpot = q;
    $('#destination').innerHTML = chartDestination(q);
    ink.toolbar();
  }
  if (index) {
    index.onchange = () => {
      select(Number(index.value));
      step(max(1, 3 / scale));
    };
    index.onblur = () => (index.selectedIndex = 0);
    // Let the native picker handle arrows and type-ahead, including M.
    index.onkeydown = (e) => {
      if (e.key !== 'Escape') e.stopPropagation();
    };
  }
  $('.chart').addEventListener('keydown', (e) => {
    if (e.target.closest('dialog,input,textarea,select')) return;
    if (e.key === 'Escape' && ink.exit()) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && ink.drawing()) {
      e.preventDefault();
      if (!e.repeat) ink.undo();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key.startsWith('Arrow')) {
      ink.cancel();
      follow = false;
    }
    switch (e.key) {
      case '+':
      case '=':
        step(1.5);
        break;
      case '-':
        step(1 / 1.5);
        break;
      case '0':
        step(0);
        break;
      case 'ArrowLeft':
        centre.x -= 60 / scale;
        render();
        break;
      case 'ArrowRight':
        centre.x += 60 / scale;
        render();
        break;
      case 'ArrowUp':
        centre.y -= 60 / scale;
        render();
        break;
      case 'ArrowDown':
        centre.y += 60 / scale;
        render();
        break;
      default:
        return;
    }
    e.preventDefault();
  });
  atlas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const at = point(e);
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? height : 1);
      move(worldPoint(at), at, zoom * Math.exp(-clamp(delta, -300, 300) * 0.0025));
    },
    { passive: false }
  );

  const touches = new Map();
  let origin,
    moved = false,
    sketch = false,
    frame = 0;
  function preview() {
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (atlas.isConnected) render();
      });
  }
  function gesture() {
    const [a, b] = touches.values();
    if (!b) return { ...a, span: 1 };
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, span: max(1, Math.hypot(a.x - b.x, a.y - b.y)) };
  }
  atlas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    atlas.setPointerCapture(e.pointerId);
    touches.set(e.pointerId, point(e));
    moved = touches.size > 1;
    origin = gesture();
    sketch = !moved && ink.drawing();
    if (sketch) {
      ink.begin(worldPoint(origin), scale);
      preview();
    } else if (moved) {
      // A second finger converts a draft into a pinch without saving it.
      ink.cancel();
      preview();
    }
  });
  atlas.addEventListener('pointermove', (e) => {
    if (!touches.has(e.pointerId)) return;
    touches.set(e.pointerId, point(e));
    const pos = gesture();
    if (sketch) {
      ink.extend(worldPoint(pos), scale);
      preview();
      return;
    }
    if (!moved && Math.hypot(pos.x - origin.x, pos.y - origin.y) < 5) return;
    moved = true;
    atlas.classList.add('panning');
    move(worldPoint(origin), pos, (zoom * pos.span) / origin.span);
    origin = pos;
  });
  function release(e) {
    if (!touches.delete(e.pointerId)) return;
    if (touches.size) {
      origin = gesture();
      return;
    }
    atlas.classList.remove('panning');
    if (sketch) {
      sketch = false;
      if (e.type === 'pointerup') ink.release(worldPoint(point(e)), scale);
      else {
        ink.cancel();
        preview();
      }
      return;
    }
    if (moved || e.type !== 'pointerup') return;
    const at = worldPoint(point(e));
    if (at.x < 0 || at.y < 0 || at.x >= W || at.y >= H) return;
    // On the overview a single screen pixel can span several tiles. Snap
    // to the centre of a star there, keeping precise selection when zoomed.
    const marker =
      scale < 2 && places.find(({ p }) => Math.hypot(x(p) + 0.5 - at.x, y(p) + 0.5 - at.y) * scale < 5);
    select(ChartInk.nearest(at, scale)?.p ?? marker?.p ?? id(floor(at.x), floor(at.y)));
    render();
  }
  atlas.addEventListener('pointerup', release);
  atlas.addEventListener('pointercancel', release);
  atlas.addEventListener('lostpointercapture', release);
}
