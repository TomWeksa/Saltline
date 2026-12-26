'use strict';

// The layout list and the world use the same fixture art and material variant.
function fixturePicture(p) {
  return (
    '<canvas class="pixel fixture-thumb" width="48" height="48" data-fixture="' +
    p +
    '" aria-hidden="true"></canvas>'
  );
}
function drawFixtures() {
  for (const canvas of $$('[data-fixture]')) {
    const p = Number(canvas.dataset.fixture),
      f = G.get(p);
    if (!f) continue;
    const c = canvas.getContext('2d');
    c.imageSmoothingEnabled = false;
    if (f.k === 'piano') {
      HistoryBook.upright(c, 24, 31, f.tuned);
      continue;
    }
    if (f.k === 'windmill') c.scale(0.7, 0.7);
    const u = f.k === 'windmill' ? 34 : 24;
    Props.draw(
      c,
      f.k === 'garden' && f.built ? 'crop' : f.k,
      u,
      2 * u - 16,
      f.variant ?? Coast.hash(p),
      G.isHearth(f) ? !G.fireRemaining(p) : !!f.items && !f.items.length,
      f.items
    );
  }
}
function gridReadout(grid) {
  if (!grid) return '';
  return (
    '<div class="grid-readout' +
    (grid.online ? ' online' : '') +
    '">' +
    '<strong>' +
    svg('energy') +
    grid.label +
    '</strong>' +
    text(grid.detail) +
    '</div>'
  );
}
function layoutLink(p) {
  if (!G.movable(G.get(p))) return '';
  const label = G.get(p).k === 'machinery' && !G.get(p).built ? 'Move or repair' : 'Move';
  return btn('layout:' + p, svg('shift') + label, 'small layout-link');
}
function layoutHeading() {
  return btn('layout', svg('shift') + 'Move furniture' + key('G'), 'layout-link');
}
function placementName() {
  if (CoastLife.placing(building)) return defs[building].name;
  return building === 'relocate' ? G.fixtureName(S.haul.object) : structures[building][0];
}

function layoutPanel(preferred) {
  const lot = buildingInRange();
  const places = new Set(G.nearby(min(G.visibility, 5)).map(([p]) => p));
  if (lot) for (const p of lot.tiles) places.add(p);
  const list = [...places]
    .filter((p) => (G.visible(p) || (G.baseAt(p) && G.lotAt(p) === G.lotAt())) && G.movable(G.get(p)))
    .sort((a, b) => range(a, S.p) - range(b, S.p));
  const p = list.includes(preferred) ? preferred : list[0];
  const rows = list
    .map((q) => {
      const f = G.get(q);
      const status =
        G.moveBlock(q) ||
        (f.items?.length ? itemCount(f.items.length) + ' inside' : f.up ? 'Upgraded' : 'Ready to drag');
      return btn(
        'layout:' + q,
        fixturePicture(q) +
          '<span>' +
          namedContainer(G.fixtureName(f), f) +
          tag(status) +
          '</span><small>' +
          x(q) +
          ' / ' +
          y(q) +
          '</small>',
        'entry' + (q === p ? ' sel' : '')
      );
    })
    .join('');
  const banner = S.haul
    ? btn(
        'unload',
        svg('shift') +
          '<span>Place ' +
          namedContainer(G.fixtureName(S.haul.object), S.haul.object) +
          '</span>' +
          key('G') +
          svg('next'),
        'base-link'
      )
    : '';
  const detail =
    p == null ? text('Move closer to a building, a piece of furniture or a work station.') : layoutDetail(p);
  show(
    'layout',
    heading('Move furniture', (lot?.label || G.location()) + ' · ' + list.length + ' nearby', 'toolkit') +
      banner +
      split(rows || text('No furniture in reach.'), detail) +
      row(btn('build', 'Build new'), lot ? btn('base', 'Building projects') : '', btn('close', 'Back')),
    'wide layout-panel',
    mode === 'layout'
  );
  drawFixtures();
  $('.layout-panel .left .sel')?.scrollIntoView({ block: 'nearest' });
  $('.layout-panel .right .scroll')?.scrollTo(0, 0);
  if ($('#floor-plan')) drawFloorPlan(G.lotAt(p), p);
}

function layoutDetail(p) {
  const f = G.get(p),
    lot = G.lotAt(p),
    block = G.moveBlock(p);
  const name = namedContainer(G.fixtureName(f), f);
  const close = range(p, S.p) <= 1,
    canUse = close && G.canAlter(p);
  const generator = f.k === 'machinery' && !f.built;
  const grid = G.powerInfo(f.k, p, f);
  const loaded = !!f.items?.length;
  const contents = loaded
    ? line('Moves with it', itemCount(f.items.length) + ' · ' + G.grams(f.items) / 1000 + ' kg')
    : '';
  let description = '';
  if (generator)
    description = 'Repair the generator here or drag it to a new site. Salvage stays in the casing.';
  else if (G.isHearth(f))
    description = G.fireRemaining(p)
      ? heatDuration(G.fireRemaining(p)) +
        ' of fuel. The fire burns down in transit and warms its surroundings once set down.'
      : 'Cold. Set down and add driftwood or charcoal to relight.';
  else if (f.up) description = Stock.improvements[G.fittingKind(f)][2];
  else if (f.built) description = structures[f.k][3];
  else if (Stock.cabinets.includes(f.k))
    description =
      'After placement, use these supplies within four tiles or anywhere inside the same claimed building.' +
      (f.k === 'fridge' ? ' The insulated cabinet still slows spoilage.' : '');
  else if (['chair', 'sofa', 'table'].includes(f.k)) description = structures[f.k][3];
  else if (f.action === 'bed' && G.homeBunk(p))
    description = 'Your return point will follow this bunk when you place it.';
  const hint =
    'Walk with the piece and its contents. Choose Place or press G and pick clear explored ground. Mae walks it there. Dragging costs one extra energy and one extra minute per tile.';
  const survey = lot
    ? '<div class="layout-plan"><canvas id="floor-plan" width="232" height="108"></canvas>' +
      '<div>' +
      tag(lot.label) +
      '<b>' +
      (lot.owner || (G.baseAt(p) ? 'Your base' : 'Vacant')) +
      '</b>' +
      tag(G.roofGap(p) ? 'Roof gap' : 'Under cover') +
      '</div></div>'
    : '';
  const repairs =
    generator && !block
      ? section('Repair generator', needs(Stock.generatorRepair)) +
        row(btn('restoregen:' + p, 'Repair · 30 min', '', !G.ingredients(Stock.generatorRepair)))
      : '';
  const upgrade = Stock.improvements[G.fittingKind(f)];
  const improvement =
    upgrade && canUse && !G.upgradeBlock(p)
      ? section(
          'Upgrade to ' + upgrade[0],
          text(upgrade[2]) +
            needs(upgrade[1]) +
            row(btn('improve:' + p, 'Upgrade · 45 min', '', !G.ingredients(upgrade[1])))
        )
      : '';
  const strip = canUse && !loaded && f.decor && Stock.fittings[f.k];
  let controls = '';
  if (!close && G.canAlter(p)) controls = mainBtn('walkfixture:' + p, 'Walk closer');
  else if (canUse) {
    if (!block) controls += mainBtn('haul:' + p, 'Drag · 6 min');
    if (f.pool && (!f.items || G.canSearchAgain(f)))
      controls += mainBtn('accessfixture:' + p, f.lock ? 'Unlock and search' : 'Search');
    else if (f.k === 'charger') controls += btn('accessfixture:' + p, 'Manage cells');
    else if (f.k === 'clothesRack') controls += btn('clothesRack:' + p, 'Manage clothes');
    else if (loaded) controls += btn((f.pool ? 'accessfixture:' : 'station:') + p, 'Open contents');
    else if (f.pool || f.crop || f.trap) controls += btn('accessfixture:' + p, 'Open');
    else if (!block && f.action !== 'offline' && !f.decor) controls += btn('accessfixture:' + p, 'Use');
    if (strip) {
      if (['chair', 'table', 'sofa'].includes(f.k)) controls += btn('rest', 'Rest');
      controls += btn('stripfixture:' + p, 'Strip for parts');
    }
  }
  return (
    '<div class="scroll"><div class="itemtop">' +
    fixturePicture(p) +
    '<div>' +
    tag('X ' + x(p) + ' · Y ' + y(p)) +
    '<h3>' +
    name +
    '</h3></div></div>' +
    survey +
    gridReadout(grid) +
    HistoryBook.heirloom(p) +
    HomeLife.link(p) +
    contents +
    (description ? text(description) : '') +
    (f.built && !grid && !loaded ? line('Status', G.status(p)) : '') +
    (canUse && !block ? text(hint) + line('Set down', '6 min') : '') +
    repairs +
    improvement +
    '</div><div class="foot">' +
    (block ? '<p class="warn">' + block + '</p>' : '') +
    (controls ? row(controls) : '') +
    '</div>'
  );
}

function stripFixture(p) {
  const f = G.get(p);
  if (!f?.decor || f.items?.length || !Stock.fittings[f.k] || range(p, S.p) > 1 || !G.canAlter(p)) return;
  const tool = G.tool('bar') || G.tool('cleaver') || G.tool('axe');
  show(
    'salvage',
    heading('Strip ' + f.k, 'Material recovery', 'bar') +
      text('This removes the ' + f.k + ' permanently. The noise may attract animals nearby.') +
      section('Recover', Stock.fittings[f.k].map((i) => line(defs[i].name, picture(i))).join('')) +
      text(
        tool
          ? 'Uses your ' + defs[tool.i].name.toLowerCase() + '.'
          : 'Carry a wrecking bar, cleaver or boarding axe.'
      ) +
      row(mainBtn('salvage:' + p, 'Strip · 18 min', !tool), btn('layout:' + p, 'Cancel')),
    'compact'
  );
}

function unload() {
  if (!S.haul) return layoutPanel(cam.aim);
  stop();
  buildingLot = null;
  building = 'relocate';
  play();
  if (!cam.buildTiles.length) note(G.placementHint(S.haul.object.k), 'warn');
}
function placeFixture(p) {
  if (!Number.isInteger(p) || p < 0 || p >= G.world.ground.length) return;
  if (!G.visible(p)) return note('Explore this ground before placing.', 'warn');
  if (CoastLife.placing(building)) return CoastLife.place(p);
  if (building !== 'relocate') return Work.build(building, p, buildingLot, buildingParts);
  if (range(S.p, p) > 1) return carryTo(p);
  if (Coop.active)
    return Coop.send({ op: 'setDown', p }, (ok) => {
      if (ok) {
        building = '';
        buildingLot = null;
        stop();
        play();
      }
    });
  if (!G.setDown(p)) return;
  building = '';
  buildingLot = null;
  stop();
  if (!finish()) play();
}
