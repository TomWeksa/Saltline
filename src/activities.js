// Panels for field work and local trade. All resources and timing belong to Journey.
function projectId(i) {
  return plans.findIndex((r) => r.i === i);
}
function knowHow(i, label) {
  return btn('recipe:' + projectId(i), label || 'Make ' + defs[i].name, 'small');
}
function fittingBenefit(f) {
  const benefits = FittingQualities.describe(f);
  if (!benefits.length) return '';
  const labels = (f.traits || []).map(Traits.label).join(' · ');
  return line(labels || 'Component quality', '<span class="good">' + benefits.join(' · ') + '</span>');
}
function cellLevel(o) {
  const charge = Stock.cellCharge(o);
  return charge === 100 ? 'Full · 100%' : charge === 0 ? 'Flat · 0%' : Stock.cellPercent(o) + '% charged';
}

function devicePowerLabel(o) {
  return G.hasCell(o) ? Stock.cellPercent({ cellCharge: G.deviceCharge(o) }) + '%' : 'No cell';
}
function deviceCellControls(o, p = -1, view = 'inventory') {
  if (!Stock.cellDevice(o)) return '';
  const id = G.cellId(o), next = G.cellSupply(null, o);
  const action = 'deviceCell:' + p + ':' + (o.i ? o.n : 0) + '/' + id + '/';
  const source = next && (G.item(next.n) ? 'bag' : 'storage');
  const level = { cellCharge: G.deviceCharge(o) };
  return '<div class="device-cell" data-light="' + (id ? Stock.cellLight(level) : 'empty') + '">' +
    '<b><i></i>' + (id ? 'Cell · ' + devicePowerLabel(o) : 'No cell') + '</b>' +
    (id ? btn(action + '0/' + view, 'Remove cell', 'small') : '') +
    (next ? btn(action + next.n + '/' + view,
      (id ? 'Swap cell' : 'Fit cell') + ' · ' + Stock.cellPercent(next) + '% · ' + source,
      id ? 'small' : 'small primary', false, 'Dry cell #' + next.n + ' from ' + source)
      : id ? '' : '<small>Bring a charged dry cell.</small>') +
    '</div>';
}

// Keep the two numbered bays in place, including when only slot 2 is in use.
// The buttons carry serials so a late tap cannot take a crewmate's replacement.
function chargerPanel(p) {
  const f = G.chargerAt(p);
  if (!f) return play();
  const grid = G.powerInfo('charger', p, f);
  const candidate = f.items.length < 2 && G.chargerSource();
  const slots = [1, 2].map((socket) => {
    const o = f.items.find((a) => a.socket === socket);
    const charge = o ? Stock.cellCharge(o) : 0;
    const rate = grid.rates[socket];
    const bag = o && G.roomFor(o, f.items);
    const missing = o && !bag && G.moveError(o, G.equipped('bag'), f.items);
    const active = o && rate > 0;
    const time = active ? Math.max(1, ceil(((100 - charge) * 60) / rate - 1e-7)) : 0;
    const status = !o ? 'Empty' : !o.d ? 'Damaged' : charge === 100 ? 'Ready' :
      active ? 'Charging' : 'No power';
    const detail = active ? 'About ' + heatDuration(time) :
      o ? cellLevel(o) : candidate ? 'Cell available' : 'No cell available';
    const action = (o ? 'removeCell:' : 'insertCell:') + p + ':' + socket + '-' + (o?.n ?? candidate?.o.n ?? 0);
    const label = o ? 'To bag' : 'Insert cell';
    return (
      '<div class="home-space cell-slot' + (o ? ' full' : '') + (active ? ' charging' : '') +
      '" data-light="' + (o ? Stock.cellLight(o) : 'empty') + '">' +
      '<b>' + socket + '</b>' + picture(o || 'cell') +
      '<strong>' + status + '</strong>' +
      '<div class="cell-gauge"><i style="width:' + charge + '%"></i></div>' +
      '<span>' + (active ? Stock.cellPercent(o) + '% · ' : '') + detail + '</span>' +
      btn(action, label, o && charge === 100 || !o && candidate ? 'primary' : '',
        o ? !!missing : !candidate, label + ' · slot ' + socket) +
      (missing ? '<small class="warn">' + escapedText(missing) + '</small>' :
        bag && G.containers().length > 1 ? '<small>→ ' + bagName(bag) + '</small>' : '') +
      '</div>'
    );
  }).join('');
  let next = '';
  if (candidate) {
    const source = candidate.p === -1 && G.item(candidate.o.bagId);
    const where = candidate.p !== -1
      ? namedContainer(G.fixtureName(G.get(candidate.p)), G.get(candidate.p))
      : source ? bagName(source) : 'Bag';
    next = line('Next cell', where + ' · ' + cellLevel(candidate.o));
  } else if (f.items.length < 2) {
    next = text('Bring a flat or partly charged dry cell in your bag or leave one in shared storage.');
  }
  show(
    'charger',
    heading('Battery charger', 'Portable cells', 'charger') +
      '<div class="scroll" data-charger="' + p + '">' +
      '<div class="home-slots">' + slots + '</div>' +
      '<div class="home-bedding">' + next +
      line('Power', grid.label) + text(grid.detail) + fittingBenefit(f) + '</div>' +
      text('Each slot starts automatically. A full charge uses six units. Taking a cell out keeps its charge.') +
      '</div>' +
      row(layoutLink(p), btn('dismantle:' + p, 'Dismantle', '', !!f.items.length)),
    'guide home-panel charger-panel',
    mode === 'charger'
  );
}
function refreshCharger() {
  const panel = $('.charger-panel [data-charger]');
  if (!panel || ui.inert || ui.querySelector('[aria-busy="true"], button:active')) return;
  const focused = document.activeElement?.dataset.a;
  chargerPanel(Number(panel.dataset.charger));
  if (focused) ui.querySelector('[data-a="' + focused + '"]')?.focus({ preventScroll: true });
}

function passage(p) {
  const f = G.get(p);
  if (!f) return play();
  if (G.isHearth(f)) return firePanel(p);
  if (f.k === 'charger') return chargerPanel(p);
  if (f.k === 'clothesRack') return Clothes.open(p);
  const k = f.k,
    plan = structures[k],
    improve = Stock.improvements[k];
  const goods = f.items?.length;
  const grid = G.powerInfo(k, p, f);
  let status = grid ? 'Facility · ' + grid.label : G.status(p),
    actions = '',
    details = '',
    op = btn('station:' + p, 'Use', 'primary');
  const switches = (op, copy) => btn(op + ':' + p, copy, 'primary');
  if (k === 'machinery') {
    op = btn('generator:' + p, 'Run · 15 min', 'primary', !grid?.online);
    details = line('Fuel per run', '1 charcoal') + knowHow('charcoal', 'Make charcoal');
  } else if (['bed', 'chair', 'sofa', 'table'].includes(k)) {
    op = mainBtn('rest', 'Rest');
  } else if (k === 'garden') {
    const seasons = Almanac.seasons;
    op = f.crop && f.growth >= 100 ? switches('reap', 'Harvest') : '';
    details =
      '<div class="numbers">' +
      line('Moisture', pct(ceil(f.moist))) +
      line('Fertility', pct(f.fertile)) +
      (f.crop ? line('Growth', pct(floor(f.growth))) + line('Crop', defs[f.crop].name) : '') +
      '</div>';
    if (f.crop) {
      if (f.seedGrowth) details += line('Seed quality', '+' + f.seedGrowth + '% growth');
      if (G.climate().phase === 1 && !f.up && f.crop !== 'kale' && !G.heated(p) && f.growth < 100)
        details += text('Winter frost has stopped growth. Heat this plot or fit a glasshouse.');
      details += text('A dry or exhausted plot stops growing until it is tended. Rain waters outdoor beds.');
    } else if (!goods) {
      const has = G.ingredients({ seeds: 1 });
      if (has?.[0].bonuses?.growth) details += line('Seed quality', '+' + has[0].bonuses.growth + '% growth');
      details += section(
        'Sow · one packet',
        !has
          ? text('Carry seeds or mix a packet from nettles and berries.') + knowHow('seeds', 'Make seeds')
          : Object.entries(Almanac.crops)
              .map(([i, r]) =>
                btn(
                  'sow:' + p + ':' + i,
                  picture(i) +
                    '<span>' +
                    defs[i].name +
                    tag(r[2].map((n) => seasons[n]).join(' · ')) +
                    '</span>' +
                    tag(r[0] + ' days') +
                    svg('next'),
                  'entry'
                )
              )
              .join('')
      );
    }
    actions = row(
      btn('irrigate:' + p, 'Water ' + (G.tool('watering') ? 'nearby plots' : 'plot')),
      btn('feed:' + p, 'Add compost')
    );
    details += text(
      'Water with a clean bottle or runoff. Use spoiled provisions, bone or sea nettles to feed the soil. A harvest returns seed.'
    );
  } else if (k === 'net') {
    const { water, woods } = G.cover(p),
      baits = Almanac.trapBait.filter((i) => G.ingredients({ [i]: 1 }));
    op = f.trap && f.trap.due <= S.t ? switches('checktrap', 'Check trap') : '';
    details = line('Tree cover', woods + ' tiles') + line('Nearby water', water + ' tiles');
    if (!goods)
      details += f.trap
        ? text(
            'Set for ' +
              f.trap.animal +
              '. Chance ' +
              pct(f.trap.chance) +
              '. Check promptly to keep the catch fresh.'
          )
        : section(
            'Bait the snare',
            baits.length
              ? baits
                  .map((i) => {
                    const { animal, chance } = G.trapOdds(p, i);
                    return btn(
                      'bait:' + p + ':' + i,
                      picture(i) +
                        '<span>' +
                        defs[i].name +
                        tag(animal + ' · ' + (f.up ? 6 : 12) + ' h') +
                        '</span>' +
                        pct(chance),
                      'entry'
                    );
                  })
                  .join('')
              : text('Forage for berries, dig up worms or bring meat, carrots, wheat or potatoes.')
          );
    details += text(
      'Use worms or meat near water for crabs. Wooded ground and nightfall improve your odds on land.'
    );
  } else if (k === 'relay') {
    op = btn('radio', 'Open mesh', 'primary');
    const wall = G.wallMount(p);
    actions = row(btn('charge:' + p, 'Recharge repeater', '', !G.hasCell(f) || f.powerUntil > S.t + 9 * 1440));
    status = G.status(p);
    details =
      line('Cell reserve', f.powerUntil > S.t ? heatDuration(f.powerUntil - S.t) : 'Empty') +
      text(
        wall
          ? 'Opens the North Run with a paired handset. Without live power, a flat cell automatically draws six stored units for ten days.'
          : 'Mount this repeater on the outside wall of a base to unlock the North Run.'
      );
  } else if (k === 'beehive') {
    op = btn('honey:' + p, 'Harvest', 'primary', f.honey < 100);
  } else if (k === 'heater') {
    op = switches('heater', f.on ? 'Switch off' : 'Switch on');
    const lot = G.lotAt(p);
    const issue = lot ? G.enclosureIssue(lot) : '';
    const coverage = lot && !issue ? 'Whole building' : 'Within five tiles';
    details = line('Heating', !f.on ? 'Off' : f.active ? coverage : 'No power');
    if (issue)
      details += text(
        'For whole-building heat, ' +
          (issue === 'Wall gap' ? 'close the wall gap' : issue.toLowerCase()) +
          '.'
      );
  } else if (['battery', 'windmill', 'solar', 'fence'].includes(k)) op = '';
  else if (Object.values(Almanac.stations).includes(k)) {
    op = btn('machine:' + k, 'View recipes', 'primary');
  }
  const extra =
    improve && !f.up
      ? section(
          'Upgrade to ' + improve[0],
          text(improve[2]) +
            needs(improve[1]) +
            row(btn('improve:' + p, 'Upgrade', '', !G.ingredients(improve[1])))
        )
      : '';
  if (HomeLife.capacity(f)) {
    const arrange = btn('hmsurface:' + p, 'Arrange display');
    if (k === 'mantel' && !goods) op = arrange;
    else actions += row(arrange);
  }
  if (goods) {
    const open = switches('station', 'Open storage');
    if (k === 'machinery') actions += row(open);
    else if (
      Object.values(Almanac.stations).includes(k) ||
      ['bed', 'bench', 'chair', 'sofa', 'table'].includes(k)
    ) {
      if (k === 'bench') op = btn('craft', 'Craft', 'primary');
      actions += row(open);
    } else op = open;
  }
  show(
    'structure',
    heading(namedContainer(f.up ? improve[0] : plan[0], f), status, k === 'chest' ? 'storeBox' : plan[1]) +
      '<div class="scroll">' +
      gridReadout(grid) +
      text(f.up ? improve[2] : plan[3]) +
      fittingBenefit(f) +
      deviceCellControls(f, p, 'structure') +
      (k === 'bed' || k === 'sofa' ? HomeLife.bedding(p) : '') +
      details +
      actions +
      extra +
      '</div>' +
      row(op, layoutLink(p), btn('dismantle:' + p, 'Dismantle', '', !!goods)),
    'guide',
    mode === 'structure'
  );
}
// Keep the burn forecast and the fuel choices together while topping up.
// Each button identifies the exact piece, including its source and traits.
function fireFuelRows(p, lit) {
  const stock = G.stock();
  const stores = G.stores();
  const groups = new Map();
  for (const o of stock) {
    const minutes = G.fuelMinutes(o, p);
    if (!minutes || !G.available(o, stock)) continue;
    const [q, f] = stores.find(([, f]) => f.items.includes(o)) || [];
    const origin = f
      ? namedContainer(G.fixtureName(f), f) + (containerLabel(f) ? '' : ' · ' + x(q) + ' / ' + y(q))
      : 'Carried';
    const info = origin + (o.traits?.length ? ' · ' + traitNames(o) : '');
    const key = [o.i, info, minutes].join('/');
    if (!groups.has(key)) groups.set(key, { o, minutes, info, count: 0 });
    groups.get(key).count++;
  }
  if (!groups.size)
    return text(
      'Gather driftwood from trees or use charcoal. Carry it or leave it in accessible storage. Protected pieces stay in reserve.'
    );
  return [...groups.values()]
    .sort((a, b) => (a.o.traits?.length || 0) - (b.o.traits?.length || 0) || b.minutes - a.minutes)
    .map(({ o, minutes, info, count }) =>
      btn(
        'stoke:' + p + ':' + o.n,
        picture(o) +
          '<span>' +
          (lit ? 'Add ' : 'Light with ') +
          defs[o.i].name.toLowerCase() +
          (count > 1 ? ' · 1 of ' + count : '') +
          tag(info) +
          '</span><b>+' +
          heatDuration(minutes) +
          '</b>' +
          svg('next'),
        'entry'
      )
    )
    .join('');
}
function fireForecast(left) {
  const end = S.t + left;
  const tomorrow = day(end) > day(S.t);
  const cover = (minutes) =>
    left >= minutes
      ? '<span class="good">Covered</span>'
      : '<span class="warn">Short by ' + heatDuration(minutes - left) + '</span>';
  let report = line('Fuel remaining', left ? heatDuration(left) : 'Cold · add fuel');
  if (left) report += line('Burns until', when(end) + (tomorrow ? ' tomorrow' : ''));
  report += line('8 hours of rest', cover(480));
  if (!G.climate().sun) {
    let dawn = floor(S.t / 1440) * 1440;
    if (dawn + Almanac.sunrise[Almanac.season(dawn)] * 60 <= S.t) dawn += 1440;
    report += line('Until dawn', cover(dawn + Almanac.sunrise[Almanac.season(dawn)] * 60 - S.t));
  }
  return report;
}
function firePanel(p) {
  const f = G.get(p);
  if (!G.isHearth(f) || range(S.p, p) > 1 || !G.visible(p)) return play();
  const left = G.fireRemaining(p);
  const reachable = G.lotAt() === G.lotAt(p);
  const upgrade = G.canAlter(p) && Stock.improvements[G.fittingKind(f)];
  const choice = !reachable
    ? text('Stand on the same side of the wall as the fire to tend it.')
    : left > 720
      ? text('Full. Add fuel once 12 hours or less remain.')
      : fireFuelRows(p, left);
  const details = upgrade
    ? fittingBenefit(f) +
      (f.up
        ? text(upgrade[2])
        : section(
            'Upgrade to ' + upgrade[0],
            text(upgrade[2]) +
              needs(upgrade[1]) +
              row(btn('improve:' + p, 'Upgrade', '', !reachable || !G.ingredients(upgrade[1])))
          ))
    : '';
  show(
    'fire',
    heading(namedContainer(G.fixtureName(f), f), left ? 'Burning · ' + heatDuration(left) : 'Cold', 'wood') +
      '<div class="scroll" data-hearth="' +
      p +
      '">' +
      fireForecast(left) +
      text(
        f.k === 'stove' && G.baseAt(p)?.roof && G.stoveSite(G.lotAt(p)) === p
          ? 'Heats this building and dries clothes throughout it. The fire travels with the stove.'
          : 'Warms sleepers and dries clothes within two tiles on this side of the wall.'
      ) +
      section(left ? 'Add fuel' : 'Light the fire', choice) +
      details +
      (f.items?.length ? row(btn('station:' + p, 'Open contents')) : '') +
      '</div>' +
      row(
        btn('crafttab:Fire', 'Cook &amp; boil', 'primary', !left || !reachable),
        layoutLink(p),
        f.built ? btn('dismantle:' + p, 'Dismantle', '', !!f.items?.length) : ''
      ),
    'guide',
    mode === 'fire'
  );
}
function refreshFirePanel() {
  if (mode !== 'fire') return;
  const panel = $('[data-hearth]');
  if (!panel) return;
  const focus = document.activeElement?.dataset.a;
  firePanel(Number(panel.dataset.hearth));
  if (focus)
    $$('[data-a]')
      .find((el) => el.dataset.a === focus)
      ?.focus({ preventScroll: true });
}
// Casting happens on the map. Only a bite needs a separate view.
function linePanel() {
  const l = S.line;
  if (!l) return play();
  const meter = '<div class="gauge"><i style="width:' + pct(l.strain) + '"></i></div>';
  const move = (id, verb) => {
    const { metres, dist, strain, risk } = G.reelMove(id);
    const outcome = dist <= 0 && !risk ? 'Land catch' : metres > 0 ? 'Gain ' + metres + ' m' : 'Lose ' + -metres + ' m';
    return btn(
      'reel:' + id,
      '<span>' + verb + tag(outcome) + '</span><b class="' + (risk ? 'warn' : 'good') +
      '">' + (risk || 'Tension ' + strain) + '</b>',
      'entry'
    );
  };
  show(
    'line',
    heading('On the line', Almanac.waters[G.waters()] + ' · ' + when(S.t), 'rod') +
      fishingView +
      line('Distance to land', l.dist + ' m') +
      line('Line tension', l.strain + ' / 100') +
      meter +
      text('Each choice shows the result of the next pull. Reel in when safe. Give line to ease tension.') +
      move('reel', 'Reel in') +
      move('hold', 'Hold steady') +
      move('ease', 'Give line') +
      row(btn('reel:cut', 'Cut line')),
    'compact'
  );
}
// Only an in-person conversation can start a survivor's task list. Looking
// at a bearing or checking the market over the mesh never calls this.
function visitMarket(z) {
  const first = !S.tasks;
  const hadGift = G.housewarming() === 'given';
  const open = () => trade(z, first, !hadGift && G.housewarming() === 'given');
  if (Coop.active) {
    const screen = mode;
    stop();
    return Coop.send({ op: 'meetSeller', n: z }, (ok) => {
      if (ok && mode === screen) open();
    });
  }
  if (!G.meetSeller(z)) return note('Move up to the market counter.');
  queueSave();
  open();
}
function housewarmingCard(gift, sealed = false) {
  if (!gift && !sealed) return '';
  let detail = 'Tell a market seller about your new roof to collect a housewarming present.';
  if (gift === 'promised') detail = 'Seal your first roof to earn a frying pan from the market.';
  if (gift === 'waiting') detail = G.housewarmingPickup();
  if (gift === 'given') {
    const pan = G.item(S.tasks.entries.roof.pan);
    detail = pan && G.reserved(pan)
      ? 'Move the pan to an unprotected bag to cook over a lit fire or stove.'
      : 'Cook over a lit fire or stove with the pan in your bag. You keep it after cooking.';
  }
  return '<div class="housewarming" role="status">' + picture('pan') +
    '<div><b>' + (gift === 'given' ? 'Housewarming gift · Frying pan received' : 'Housewarming gift') +
    '</b>' + text(detail) + '</div>' +
    (gift === 'given' ? btn('crafttab:Fire', 'Cooking recipes', 'small') : '') + '</div>';
}
function marketAdvice(first) {
  return (
    '<details class="seller-advice"' + (first ? ' open' : '') + '>' +
    '<summary>A place of your own</summary>' +
    text('“See the empty houses up the road? If nobody’s living there, you can take one. Step inside and choose <b>Claim building</b> in Base. This little office and the bed out back are mine, mind.”') +
    text('“I’d <b>seal the roof</b> first. ' + G.roofLead() + '”') +
    text('“A wet coat’s no good once the wind gets up. Stay soaked and cold too long and you’ll catch a cold. Hang your clothes up and warm yourself by a fire.”') +
    (G.housewarming() === 'promised'
      ? text('“Once you’ve got a dry roof, I’ll send round my spare <b>frying pan</b>. A housewarming present. You’ll want something hot after all that work.”')
      : '') +
    text('“If you see a table or a bunk you like in an empty place, drag it home. Watch your <b>energy</b> on the way. Put it down and catch your breath before you’re spent.”') +
    (G.world.services?.rescue && !Landmarks.ridgeOnline(G)
      ? text('“If you get a set working, keep an ear on Channel 08. We pass on calls from up north. Try the harbour if you’re out of range.”')
      : '') +
    btn('tab:tasks', svg('log') + 'Journal · Tasks') +
    '</details>'
  );
}
function trade(z, first = false, received = false) {
  const offers = G.offers(z),
    d = Tales.sites[z * 4 + 2],
    standing = S.standing[z];
  const goods = offers
    .map((o) => {
      const ok = G.ingredients({ [o.i]: o.n });
      return btn(
        'deal:' + z + ':' + o.key,
        picture(o) +
          '<span>' +
          o.n +
          ' ' +
          defs[o.i].name +
          tag(o.basic ? 'Everyday · Unlimited' : o.left ? o.left + ' trades left' : 'Sold out') +
          '</span>' +
          svg('next') +
          picture(o.a) +
          '<span>' +
          o.m +
          ' ' +
          defs[o.a].name +
          '</span>',
        'entry deal',
        !o.left || !ok
      );
    })
    .join('');
  show(
    'trade',
    heading(d[1], d[0] + ' · Local market', 'sling') +
      '<div class="scroll">' +
      (received || G.housewarming() === 'waiting' ? housewarmingCard(G.housewarming()) : '') +
      text(d[2]) +
      marketAdvice(first) +
      line('Trust', standing < 4 ? standing + ' / 4 to unlock rare trades' : 'Regular customer') +
      section('Give  →  Receive', goods) +
      text(
        'Everyday goods trade two for one with no limit. Local offers change every two days. Traders accept usable goods from your pack or accessible storage. Equipped items stay with you.'
      ) +
      loadBar() +
      '</div>' +
      row(btn('pack', 'Inventory'), btn('play', 'Leave market')),
    'guide',
    mode === 'trade'
  );
}
// Read the building at Mae's feet, including workshops with their roofs gone.
function leakLabel(lot) {
  return lot.holes + (lot.holes === 1 ? ' leak' : ' leaks');
}
function roofAlert(lot, survey = false) {
  if (!lot?.holes || lot.owner) return '';
  return btn(
    'baseplan:roof',
    svg('water') +
      (G.isOpenRoof(lot) ? 'Open roof' : (survey ? 'Roof · ' : '') + leakLabel(lot)) +
      ' <b>Fix roof</b>' +
      svg('next'),
    'roof-alert',
    false,
    'Fix roof · ' + leakLabel(lot) + ' in ' + lot.label
  );
}
function roofGuide(lot, base, roof, ready) {
  const scope = G.isOpenRoof(lot)
    ? 'covers all ' + lot.holes + ' exposed tiles'
    : lot.holes === 1
      ? 'seals the leak'
      : 'seals all ' + leakLabel(lot);
  return (
    '<div class="roof-repair"><h3>' +
    svg('water') +
    roof.name +
    '</h3>' +
    text(
      (base ? '' : '<strong>Claim this building first.</strong> ') +
        'One repair from anywhere inside ' +
        scope +
        ', shelters clothes on the rack and adds 12 insulation.'
    ) +
    '<div class="roof-needs">' +
    (ready ? '<span class="good">Materials ready</span>' : '<span class="warn">Materials missing</span>') +
    '<span>Have / need</span></div>' +
    needs(roof.req) +
    (!ready && lot.key >= 8 && lot.key <= 11 ? text(G.roofLead()) : '') +
    '</div>'
  );
}
// The workshop can be previewed at a doorway. Work starts from inside.
function buildingInRange() {
  const here = G.lotAt();
  if (here) return here;
  for (const gate of Coast.neighbours(S.p)) {
    const lot = G.lotAt(gate);
    if (lot && !lot.owner && lot.gates.includes(gate) && G.pass(gate)) return lot;
  }
}
function baseAlert() {
  const lot = G.lotAt();
  if (lot?.owner) return btn('base', svg('shield') + 'Occupied' + key('L'), 'base-alert');
  return roofAlert(lot);
}
function baseLink() {
  const lot = G.lotAt();
  const label = lot
    ? (lot.owner ? 'Occupied' : G.baseAt() ? 'Improve base' : 'Claim base') + ' · ' + lot.label
    : 'Find a base';
  return btn('base', svg('shield') + '<span>' + label + '</span>' + key('L') + svg('next'), 'base-link');
}
function propertyEntry(lot) {
  const base = S.bases[lot.key],
    p = base?.p ?? lot.gates.find((q) => G.seen[q]) ?? lot.tiles.find((q) => G.seen[q]);
  if (p == null) return '';
  const label = lot.key >= 200 && lot.landmark == null ? G.outName(lot.key - 200) : G.location(p);
  return btn(
    'point:' + p,
    svg(base ? 'shield' : 'pin') +
      '<span>' +
      lot.label +
      tag(label + ' · ' + x(p) + ' / ' + y(p)) +
      '</span>' +
      tag(base ? (base.shutters ? 'Secure' : 'Unsecured') : Coast.dist(S.p, p) + ' steps') +
      svg('next'),
    'entry'
  );
}
function baseIndex() {
  return Object.keys(S.bases)
    .map((k) => propertyEntry(G.world.lots[k]))
    .join('');
}
function nearbyBases() {
  const candidates = Object.values(G.world.lots)
    .filter((lot) => !lot.owner && !S.bases[lot.key] && lot.tiles.some((q) => G.seen[q]))
    .sort((a, b) => Coast.dist(S.p, a.tiles[0]) - Coast.dist(S.p, b.tiles[0]));
  return section(
    'Vacant buildings on your chart',
    candidates.slice(0, 5).map(propertyEntry).join('') ||
      text('Explore a settlement to find vacant buildings.')
  );
}
function basePanel(selected, filter = 'All', received = false) {
  const lot = buildingInRange();
  if (!lot || lot.owner) {
    return show(
      'base',
      heading(
        lot ? lot.label : 'Find a base',
        lot ? 'Occupied · ' + lot.owner : 'Surveyed buildings',
        'log'
      ) +
        '<div class="scroll">' +
        text(
          lot
            ? lot.owner + ' lives here. Look for a vacant building to settle in.'
            : 'Enter any vacant building, then press L or select Claim base. Mark as many safe places as you need along the coast.'
        ) +
        (Object.keys(S.bases).length ? section('Your bases', baseIndex()) : '') +
        nearbyBases() +
        '</div>' +
        row(btn('build', 'Build'), btn('map', 'Map'), btn('book', 'Journal')),
      'guide'
    );
  }
  if (!S.entered[lot.key])
    return show(
      'base',
      heading(lot.label, 'At the entrance', 'house') +
        text('Step inside to survey the floor, check the roof and plan the work.') +
        row(mainBtn('enterbase', 'Step inside'), btn('map', 'Map')),
      'compact'
    );
  buildingList(lot, selected, filter, received);
}
// One list covers work on the shell, new fixtures and individual upgrades.
function buildingProjects(lot) {
  const base = S.bases[lot.key],
    work = [];
  const stock = {};
  const all = G.stock();
  for (const o of all) if (G.available(o, all)) stock[o.i] = (stock[o.i] || 0) + 1;
  const add = (group, code, plan, block = '') => {
    const supplied = Object.entries(plan.req).every(([i, n]) => stock[i] >= n);
    const done = block === 'Complete' || block === 'Installed';
    work.push({ group, code, ...plan, block, done, supplied, ready: !block && supplied });
  };
  for (const [op, plan] of Object.entries(G.basePlans(lot))) {
    if (op === 'claim' && base) continue;
    add('Building', op, plan, G.projectBlock(lot, op));
  }

  const installed = {};
  for (const p of lot.tiles) {
    const object = G.get(p);
    const code = G.fittingKind(object);
    if (code) (installed[code] ??= []).push(p);
  }
  const fittings = ['bed', 'chest', 'clothesRack', 'bench', 'fire', 'fence'];
  const rest = Object.keys(structures).filter((k) => !fittings.includes(k));
  rest.sort((a, b) => structures[a][0].localeCompare(structures[b][0]));
  for (const kind of [...fittings, ...rest]) {
    const [name, icon, req, desc] = structures[kind];
    // An iron stove can take a smokehouse upgrade, but isn't a campfire.
    const sites = (installed[kind] || []).filter((p) => G.get(p).k === kind);
    add('Fittings', kind, {
      name,
      icon: kind === 'chest' ? 'storeBox' : icon,
      req,
      desc,
      count: sites.length,
      target: kind === 'bed' ? sites.find((p) => !G.get(p).up) ?? sites[0] : undefined,
    }, kind === 'bed' && G.hasBunk(lot) ? 'Installed' : '');
  }
  for (const fitting of work.filter((r) => r.group === 'Fittings')) {
    const spec = Stock.improvements[fitting.code];
    if (!spec) continue;
    const [name, req, desc] = spec;
    const units = installed[fitting.code] || [];
    const upgrade = { name, icon: fitting.icon, req, desc, kind: fitting.code };
    if (!units.length) add('Upgrades', 'up-' + fitting.code, upgrade, 'Build or move in · ' + fitting.name);
    for (const target of units) {
      const block = G.upgradeBlock(target);
      add(
        'Upgrades',
        'up-' + target,
        {
          ...upgrade,
          target,
          name:
            namedContainer(name, G.get(target)) +
            (units.length > 1 ? ' · ' + x(target) + ' / ' + y(target) : ''),
        },
        block
      );
    }
  }
  return work;
}

function buildingSurvey(lot, base, project) {
  const fuel = G.stoveUntil(lot) - S.t;
  const cells = G.structures('battery').filter((p) => G.lotAt(p) === lot).map((p) => G.get(p));
  const capacity = cells.reduce((n, f) => n + Almanac.bankCapacity(f), 0);
  const grid = G.gridLive(lot.tiles[0]);
  const heaters = G.structures('heater').filter((p) => G.lotAt(p) === lot);
  const powered = heaters.some((p) => G.get(p).on && G.get(p).active);
  const issue = powered ? G.enclosureIssue(lot) : '';
  const reach = issue ? 'Local · ' + issue : 'Whole building';
  const storage = lot.tiles.filter((p) => {
    const f = G.get(p);
    return f && !f.lock && (f.action === 'store' || (f.opened && Stock.cabinets.includes(f.k)));
  }).length;
  const bunk = G.hasBunk(lot);
  return (
    '<div class="base-survey"><div class="base-map"><canvas id="floor-plan" width="360" height="176" aria-label="Survey of the current building"></canvas><div>' +
    (lot === G.lotAt() ? tag('● You') : '') +
    (lot.holes
      ? '<span class="tag leak">' + (G.isOpenRoof(lot) ? '■ Open roof' : svg('water') + ' Leak') + '</span>'
      : '') +
    '<span class="tag door">▰ Door</span>' +
    (project?.target != null ? tag('□ Target') : '') +
    (lot.hazards ? '<span class="tag hazard">× Hazard</span>' : '') +
    '</div></div><div class="base-stats">' +
    line('Access', base?.shutters ? '<span class="good">Secured</span>' : lot.gates.length + ' openings') +
    line(
      'Roof',
      lot.holes
        ? '<span class="leak">' + (G.isOpenRoof(lot) ? 'Open' : leakLabel(lot)) + '</span>'
        : base?.roof
          ? '<span class="good">Sealed · Dry</span>'
          : 'Intact'
    ) +
    (capacity || grid ? line('Power', (grid ? 'Live' : 'Battery') +
      (capacity ? ' · ' + floor(Almanac.reserve(cells)) + '/' + capacity : ' · no storage')) : '') +
    (heaters.length ? line('Heater', powered ? reach : 'Inactive') : '') +
    line('Insulation', '+' + G.baseWarmth(lot.tiles[0])) +
    line('Stove', fuel > 0 ? heatDuration(fuel) : G.stoveSite(lot) != null ? 'Cold' : 'Unfitted') +
    line('Bunk', !bunk ? 'None' : G.lotAt(S.homeBunk ?? S.home) === lot ? 'Home' : 'Available') +
    line('Storage', storage) +
    '</div></div>'
  );
}
function heatDuration(m) {
  return floor(m / 60) + ' h ' + pad(m % 60) + ' min';
}

function projectDescription(lot, base, plan) {
  const { code, group, name, desc, req, supplied, kind, target, block } = plan;
  if (plan.done)
    return (
      '<div class="roof-done" role="status">' +
      svg('check') +
      (code === 'roof' ? 'Roof sealed · Rain stays out' : name + ' · ' + block) +
      '</div>' +
      text(desc) +
      (code === 'bed' && target != null
        ? row(btn('baseplan:up-' + target, G.get(target).up ? 'View warm berth' : 'Upgrade to warm berth'),
            G.near('bed', 1) ? btn('rest', 'Rest at nearby bunk') : '')
        : '') +
      (code === 'stove' && base ? row(btn('baseplan:stoke', 'Stoke the stove')) : '')
    );
  const stockNote = storageNote();
  if (code === 'roof' && lot.holes) return roofGuide(lot, base, plan, supplied) + stockNote;
  let extra = '';
  if (group === 'Fittings') {
    const next = Stock.improvements[code];
    if (next) extra = line('Upgrades to', next[0]);
    if (plan.count) extra += line('In this building', plan.count);
    const parts = G.ingredients(req);
    if (parts) extra += fittingBenefit(FittingQualities.preview(code, parts));
    extra += row(btn('facility:' + code, 'Choose components' + svg('next'), 'small'));
  } else if (group === 'Upgrades') {
    extra = line(
      'Upgrades',
      structures[kind][0] + (target == null ? '' : ' · ' + x(target) + ' / ' + y(target))
    );
  } else if (code === 'stoke') {
    if (supplied) extra += line('Heat added', heatDuration(G.logMinutes(base)));
    const fuel = G.stoveUntil(lot) - S.t;
    if (fuel > 0)
      extra +=
        fireForecast(fuel) +
        row(btn('crafttab:Fire', 'Cook on stove'), btn('weather', 'Check warmth'));
  }
  const supplies = Object.keys(req).length
    ? '<div class="roof-needs"><span class="' +
      (supplied ? 'good">Materials ready' : 'warn">Materials missing') +
      '</span><span>Have / need</span></div>' +
      needs(req) +
      stockNote
    : '';
  return (
    '<div class="work-info"><h3>' +
    name +
    '</h3>' +
    text(desc) +
    supplies +
    extra +
    '</div>'
  );
}

function projectAction(lot, base, plan) {
  const { code, group, name, block, ready, target, kind } = plan;
  if (G.lotAt() !== lot) return mainBtn('enterbase', 'Step inside');
  if (group === 'Building' && !base) {
    const why = G.projectBlock(lot, 'claim');
    return (
      (why ? '<p class="warn">' + why + '</p>' : '') +
      mainBtn('basework:claim', 'Claim building', !!why)
    );
  }
  if (plan.done) return '';
  if (group === 'Fittings') {
    const room = G.buildSites(lot, code).length;
    const wall = ['solar', 'windmill', 'relay'].includes(code);
    const prompt = wall
      ? room ? 'Choose a highlighted outer wall.' : 'Stand beside a free outer wall, clear of the flue and windows.'
      : room ? 'Choose a highlighted tile beside you.' : 'Move beside a clear indoor tile first. Keep the doorway open.';
    return (
      '<p class="' + (room ? 'fine' : 'warn') + '">' + prompt + '</p>' +
      mainBtn('place:' + code, (plan.count ? 'Place another · ' : 'Place ') + name, !ready || !room)
    );
  }
  if (group === 'Upgrades') {
    if (target == null) return mainBtn('baseplan:' + kind, 'View ' + structures[kind][0]);
    if (range(S.p, target) > 1) return mainBtn('approachbase:' + target, 'Walk to ' + structures[kind][0]);
    return mainBtn('baseupgrade:' + target, 'Upgrade', !ready);
  }
  return (
    (block ? '<p class="warn">' + block + '</p>' : '') +
    mainBtn('basework:' + code, name, !ready)
  );
}

// Only redraw an open crew menu when this building changes. Unrelated
// world updates must not interrupt scrolling or a tap on an upgrade.
function buildingProgress(lot) {
  const base = S.bases[lot.key];
  const progress = [lot.key, !!base, base?.shutters, base?.roof, base?.insulation,
    base?.clear, base?.stove, G.stoveUntil(lot)];
  for (const p of lot.tiles) {
    const f = G.get(p);
    if (f) progress.push(p, f.k, !!f.up);
  }
  return progress.join('/');
}
function syncBuildingList() {
  const panel = $('.base-room'), lot = buildingInRange();
  if (!panel || !lot || panel.dataset.progress === buildingProgress(lot)) return;
  const selected = panel.querySelector('.left .sel')?.dataset.a.split(':')[1];
  const filter = panel.querySelector('.tabs .on')?.dataset.a.split(':')[1];
  basePanel(selected, filter);
}
function buildingList(lot, selected, filter, received = false) {
  const base = S.bases[lot.key];
  const projects = buildingProjects(lot);
  const matches = projects.filter(
    (r) => filter === 'All' || (filter === 'Ready' ? r.ready && !r.count : filter === r.group)
  );
  const choice =
    matches.find((r) => r.code === selected) ||
    (lot.holes && matches.find((r) => r.code === 'roof')) ||
    matches.find((r) => r.ready && !r.count) ||
    matches.find((r) => !r.done && !r.count) ||
    matches[0];
  const tabs = tabList(
    ['All', 'Ready', 'Building', 'Fittings', 'Upgrades'].map((t) => [t, t]),
    'basefilter',
    filter
  );
  let group = '',
    list = '';
  for (const r of matches) {
    if (r.group !== group) {
      group = r.group;
      list +=
        '<div class="sub">' + tag(group) + tag(matches.filter((p) => p.group === group).length) + '</div>';
    }
    const status = r.block || (r.count ? 'In place · ' + r.count : r.supplied ? 'Ready' : 'Need supplies');
    const checked = r.done || r.count > 0;
    list += btn(
      'baseplan:' + r.code,
      picture(r.icon) +
        '<span>' +
        r.name +
        tag(status) +
        '</span>' +
        (checked ? svg('check') : ''),
      'entry plan' + (checked ? ' installed' : '') + (r === choice ? ' sel' : '')
    );
  }
  const survey = buildingSurvey(lot, base, choice);
  const action = choice ? projectAction(lot, base, choice) : '';
  const materials =
    choice && Object.keys(choice.req).length && !choice.done
      ? IngredientChoice.requirements(choice, G.stock())
      : '';
  const detail =
    '<div class="scroll">' +
    materials +
    (received || (choice?.code === 'roof' && G.housewarming() !== 'given')
      ? housewarmingCard(G.housewarming(), base?.roof) : '') +
    survey +
    row(
      btn('homelife', 'Household', 'small'),
      btn('rstShow', 'Restoration', 'small'),
      btn('hmsurfaces', 'Furnish', 'small')
    ) +
    (choice ? projectDescription(lot, base, choice) : text('Gather supplies or check the other projects.')) +
    '</div>' +
    (action ? '<div class="foot">' + action + '</div>' : '');
  const caption =
    (base ? 'Your base' : 'Vacant') +
    ' · ' +
    (lot.key >= 200 && lot.landmark == null ? G.outName(lot.key - 200) : G.location(lot.tiles[0])) +
    ' · ' +
    lot.width +
    ' × ' +
    lot.height;
  show(
    'base',
    heading(lot.label, caption, 'log') +
      '<div class="layout-links">' +
      tabs +
      layoutHeading() +
      '</div>' +
      split(list || text('No projects ready.'), detail),
    'wide base-room',
    mode === 'base'
  );
  $('.base-room').dataset.progress = buildingProgress(lot);
  $('.base-room .right .scroll').scrollTop = 0;
  $('.base-room .left .sel')?.scrollIntoView({ block: 'nearest' });
  $('.base-room .tabs .on').scrollIntoView({ inline: 'nearest', block: 'nearest' });
  drawFloorPlan(lot, choice?.target);
}

function drawFloorPlan(lot, target) {
  const canvas = $('#floor-plan'),
    c = canvas.getContext('2d');
  const { width, height, X, Y } = lot;
  const grid = floor(min((canvas.width - 24) / width, (canvas.height - 14) / height));
  const left = round((canvas.width - grid * width) / 2),
    top = round((canvas.height - grid * height) / 2);
  const box = (colour, a, b, w, h) => {
    c.fillStyle = colour;
    c.fillRect(a, b, w, h);
  };
  const ink = '#14272a',
    droplet = new Path2D(paths.water),
    open = G.isOpenRoof(lot);
  box(ink, 0, 0, canvas.width, canvas.height);
  for (let a = left % grid; a < canvas.width; a += grid) box('#24383b', a, 0, 1, canvas.height);
  for (let b = top % grid; b < canvas.height; b += grid) box('#24383b', 0, b, canvas.width, 1);
  const half = floor(grid / 2),
    size = max(2, floor(grid / 5));
  for (const p of lot.tiles) {
    if (!G.seen[p] && !G.baseAt(p)) continue;
    const a = left + grid * (x(p) - X),
      b = top + grid * (y(p) - Y);
    const terrain = G.world.ground[p],
      f = G.get(p);
    if (terrain === 'h') {
      box('#ccb891', a + 1, b + 1, grid - 1, grid - 1);
      box('#977f5f', a + 1, b + grid - 3, grid - 1, 3);
      if (p === target) {
        c.strokeStyle = '#ffba61';
        c.lineWidth = 2;
        c.strokeRect(a + 1, b + 1, grid - 2, grid - 2);
      }
      continue;
    }
    const gap = G.world.roofs[p] == null;
    box(gap ? (open ? '#568da5' : '#315d71') : '#425a56', a + 1, b + 1, grid - 1, grid - 1);
    if (gap && !open) {
      c.save();
      c.translate(a, b);
      c.scale(grid / 24, grid / 24);
      c.fillStyle = '#99eaff';
      c.fill(droplet);
      c.restore();
    }
    if (lot.gates.includes(p)) {
      if (x(p) === X || x(p) === X + width - 1) box('#84d6ad', a + half - 1, b, 3, grid);
      else box('#84d6ad', a, b + half - 1, grid, 3);
    }
    if ('tj'.includes(terrain))
      for (let j = 2; j < grid - 1; j++) {
        box('#ef7246', a + j, b + j, 2, 2);
        box('#ef7246', a + j, b + grid - j, 2, 2);
      }
    if (f) {
      if (gap && !open) box(ink, a + 1, b + 1, size, size);
      else box('#243839', a + half - size, b + half - size, size * 2 + 1, size * 2 + 1);
    }
    if (p === target) {
      c.strokeStyle = '#ffba61';
      c.lineWidth = 2;
      c.strokeRect(a + 1, b + 1, grid - 2, grid - 2);
    }
    if (p === S.p) {
      c.strokeStyle = ink;
      c.lineWidth = 2;
      c.fillStyle = '#ffdda7';
      c.beginPath();
      // Keep the drip visible when you stand directly under a leak.
      const offset = gap && !open ? grid * 0.26 : 0;
      c.arc(a + half - offset, b + half + offset, offset ? size : size + 2, 0, 2 * Math.PI);
      c.fill();
      c.stroke();
    }
  }
}
function activities(k, v, u) {
  if (meshCommand(k, v, u)) return;
  const p = Number(v);
  switch (k) {
    case 'deviceCell': {
      const [serial, old, spare, view] = u.split('/');
      const n = Number(serial), expected = Number(old), replacement = Number(spare);
      const refresh = () => {
        if (view === 'coast') return CoastLife.open(p);
        if (view === 'tent') return bedMenu(p);
        if (view === 'surface') return HomeLife.arrangement(p);
        if (view === 'structure') return passage(p);
        if (view === 'mesh') return mesh();
        inventory(selected, lootP, currentTab, true);
      };
      if (Coop.active)
        return CrewPacking.send({ op: 'deviceCell', p, n, expected, replacement }, refresh);
      if (G.deviceCell(p, n, expected, replacement)) {
        queueSave();
        refresh();
      }
      break;
    }
    case 'insertCell':
    case 'removeCell': {
      const [socket, n] = u.split('-').map(Number);
      const insert = k === 'insertCell';
      if (Coop.active)
        return CrewPacking.send({ op: 'chargeSocket', p, socket, n, insert }, () => chargerPanel(p));
      if (G.chargeSocket(p, socket, n, insert)) {
        queueSave();
        chargerPanel(p);
      }
      break;
    }
    case 'stoke':
      if (Coop.active) return Coop.send({ op: 'stoke', p, n: Number(u) }, refreshFirePanel);
      G.stokeFire(p, Number(u));
      if (!finish()) firePanel(p);
      break;
    case 'base':
      basePanel();
      break;
    case 'baseplan': {
      const filter = $('.base-room .tabs .on')?.dataset.a.split(':')[1];
      const clicked = $('.base-room .left [data-a="baseplan:' + v + '"]');
      basePanel(v, clicked ? filter : 'All');
      break;
    }
    case 'basefilter':
      basePanel(undefined, v);
      break;
    case 'basework': {
      const selected = $('.base-room .left .sel')?.dataset.a.split(':')[1];
      const expectingPan = v === 'roof' && G.housewarming() === 'promised';
      Work.base(v, () => basePanel(selected === 'claim' ? undefined : selected, 'All',
        expectingPan && G.housewarming() === 'given'));
      break;
    }
    case 'baseupgrade':
      if (G.lotAt() && G.lotAt(p) === G.lotAt() && G.canAlter(p)) Work.improve(p, () => basePanel('up-' + p));
      break;
    case 'enterbase': {
      const gate = buildingInRange()?.gates.find((q) => Coast.dist(S.p, q) === 1 && G.pass(q));
      if (gate != null) {
        const selected = $('.base-room .left .sel')?.dataset.a.split(':')[1];
        play();
        beginWalk(gate);
        if (route.length) goal = () => basePanel(selected);
      }
      break;
    }
    case 'approachbase':
      if (G.lotAt() && G.lotAt(p) === G.lotAt()) {
        play();
        beginWalk(p);
        if (route.length) goal = () => basePanel('up-' + p);
      }
      break;
    case 'machine':
      recipeList(
        false,
        null,
        Object.keys(Almanac.stations).find((key) => Almanac.stations[key] === v)
      );
      break;
    case 'deal':
      G.barter(p, Number(u));
      if (!finish()) trade(p);
      break;
    case 'sow':
    case 'irrigate':
    case 'feed':
    case 'reap':
    case 'bait':
    case 'checktrap':
    case 'heater':
    case 'honey': {
      const f = G.get(p);
      if (k === 'bait') G.setTrap(p, u);
      else if (k === 'checktrap') G.checkTrap(p);
      else if (k === 'heater') {
        f.on = !f.on;
        if (!f.on) f.active = false;
        G.advance(1);
      } else if (k === 'honey') {
        if (f.honey >= 100 && !f.items.length) {
          f.honey = 0;
          f.items = ['honey', 'honey', 'wax', 'wax'].map((i) => G.create(i, 'Home apiary', 100, 100));
          G.advance(9);
        }
      } else G.farm(p, { sow: 'plant', irrigate: 'water', feed: 'feed', reap: 'reap' }[k], u);
      if (!finish()) {
        if (f?.items?.length) inventory(0, p);
        else passage(p);
      }
      break;
    }
    case 'cast':
      G.cast();
      if (!finish()) linePanel();
      break;
    case 'reel':
      G.reel(v);
      if (!finish()) linePanel();
      break;
    case 'dig':
      Work.dig();
      break;
    case 'study': {
      G.study(p, supplySource(p));
      if (!finish()) inventory(p, lootP, currentTab, true);
      break;
    }
  }
}

// The float moves towards the landing stage as the line comes in.
const fishingView = '<canvas id="angling" width="282" height="54" aria-hidden="true"></canvas>';
function drawFishing(t) {
  const canvas = $('#angling');
  if (!canvas || (canvas.painted != null && (opts.reduce || t - canvas.painted < 1 / 14))) return;
  canvas.painted = t;
  if (opts.reduce) t = 0;
  const ctx = canvas.getContext('2d'),
    dark = G.night,
    wet = ['rain', 'storm', 'fog'].includes(G.weather);
  const ink = dark ? '#0c1720' : '#1c343a',
    glint = dark ? '#a0cfce' : wet ? '#bdd2c6' : '#ffe4a3';
  function fill(c, x, y, w = 1, h = 1) {
    ctx.fillStyle = c;
    ctx.fillRect(round(x), round(y), w, h);
  }
  const hash = (n) => Coast.hash(n + S.seed);
  const sky = dark
    ? ['#203743', '#334752', '#516165']
    : wet
      ? ['#7a9192', '#9cafaa', '#ccd0b7']
      : ['#b4bcac', '#e9bf8e', '#ffdb96'];
  const sea = dark
    ? ['#244355', '#1e3949', '#1b303e', '#122431']
    : ['#618987', '#467876', '#356568', '#2a535a'];
  for (let i = 0; i < 3; i++) fill(sky[i], 0, 7 * i, 282, 7);
  if (!wet) {
    for (let j = -5; j <= 5; j++) {
      const a = floor(Math.sqrt(30 - j * j));
      fill('#fff4c8', 205 - a, 10 + j, 2 * a + 1);
    }
  }
  for (let i = 1; i < 23; i++)
    fill(
      dark ? '#293941' : '#7e898842',
      hash(i) % 282,
      hash(i + 1) % 15,
      6 + (hash(i + 3) % 36),
      1 + (i % 3)
    );
  for (let i = 0; i < 282; i += 2)
    fill(dark ? '#263644' : '#798a80', i, 18 + 2 * Math.sin(i / 15) + Math.sin(i / 5), 2, 6);
  for (let i = 0; i < 34; i++) {
    const a = hash(i + 81) % 280,
      h = 1 + (hash(i + 8) % 6);
    if (a < 150 || a > 221) fill(dark ? '#142838' : '#536c6a', a, 21 - h, 3 + (i % 11), h);
  }
  // A lit marker on the far breakwater.
  fill(ink, 223, 19, 53, 3);
  fill(ink, 240, 7, 5, 13);
  fill('#cdaa85', 240, 8, 3, 10);
  fill('#b5533c', 240, 10, 4, 4);
  fill(ink, 239, 6, 7, 2);
  fill(ink, 240, 3, 5, 3);
  fill('#fff6ac', 241, 4, 3, 2);
  fill(ink, 242, 1, 1, 3);
  for (let i = 0; i < 4; i++) fill(sea[i], 0, 21 + i * 8, 282, 9);
  for (let i = 0; i < 165; i++) {
    const a = (hash(i + 3) % 280) + 3 * Math.sin(t + i),
      b = (hash(i + 87) % 32) + 21;
    const mirror = !wet && Math.abs(a - 202) < 8 + (b - 21) / 2;
    fill(mirror ? glint : i % 3 ? '#b7e2c533' : '#05192844', a, b, 1 + (hash(i + 2) % 10));
  }
  const l = S.line,
    pull = (l?.strain || 20) / 100;
  const fx = round(l ? 78 + l.dist * 2.9 : 170),
    fy = round((l ? 45 - l.dist * 0.32 : 33) + Math.sin(t * 3));
  const bend = round(6 + pull * 13 + Math.sin(t * 2));
  for (let x = 0; x < 64; x++) {
    const y = round(bend + (1 - x / 64) ** 2 * (50 - bend));
    fill(ink, x, y, 2, 3);
    if (x % 12 < 3) fill('#d7864c', x, y, 2, 2);
  }
  for (let x = 64; x < fx; x++) {
    const q = (x - 64) / (fx - 64);
    fill(
      pull > 0.83 ? '#ffc08b' : '#f5f3d7b0',
      x,
      bend + q * (fy - 6 - bend) + q * (1 - q) * (1 - pull) * 19
    );
  }
  for (let i = 0; i < 2; i++) {
    const r = ((t * (l ? 11 : 6) + i * 8) % 16) + 2;
    fill('#afdfd5aa', fx - r, fy + 1, 4);
    fill('#afdfd5aa', fx + r - 4, fy, 4);
  }
  fill(ink, fx - 2, fy - 7, 5, 8);
  fill('#ff6434', fx - 1, fy - 6, 3, 4);
  fill('#fff4dc', fx - 1, fy - 2, 3, 2);
  if (l) {
    const dx = fx + 5 + Math.sin(t * 3) * 3,
      dy = fy + 5 + Math.sin(t * 5);
    fill('#1124329e', dx, dy, 14, 3);
    fill('#11243288', dx + 3, dy - 1, 8, 5);
    fill(ink, dx + 14, dy - 1, 2, 5);
    for (let j = 0; j < 6; j++) fill(glint, dx + j * 2, fy - 5 * Math.abs(Math.sin(j + t * 4)) * pull);
  }
  fill(ink, 0, 45, 29, 10);
  fill('#84674b', 0, 45, 29, 2);
  fill(ink, 8, 32, 9, 21);
  fill('#aa7956', 8, 32, 9, 2);
  fill('#98724f', 14, 35, 2, 8);
  if (wet && G.weather !== 'fog')
    for (let i = 1; i < 80; i++)
      fill(
        '#cfdcc95e',
        ((hash(i) % 294) + 282 - ((t * 15) % 282)) % 282,
        ((hash(i + 321) % 54) + t * 55) % 54,
        1,
        3
      );
}
