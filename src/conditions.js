// Read the same material and climate values that the simulation uses.
function wetLoad() {
  return S.bag.reduce((grams, o) => grams + mass(o) - Stock.dryMass(o) - (o.waterMl || 0), 0);
}
const signed = (v) => (v > 0 ? '+' : '') + v;
const changeLabel = (n) => '<span class="' + (n < 0 ? 'warn' : 'good') + '">' + signed(n) + '</span>';
function skyIcon(c) {
  return svg(c.weather === 'clear' && !c.sun ? 'moon' : c.weather);
}
function roofExposure(c, p = S.p) {
  if (c.sheltered || !G.roofGap(p)) return '';
  if (G.isOpenRoof(G.lotAt(p))) return 'Open roof';
  return c.weather === 'snow' ? 'Snow coming in' : c.rain ? 'Roof leaking here' : 'Roof gap overhead';
}
function fieldStatus(c) {
  return c.sheltered ? 'Under cover' : 'No cover';
}
// The HUD uses the same heat rate and individual item effects as the clock
// and the Effects screen. Different containers can dry and take on water at once.
function fieldChanges(c, counts) {
  const tags = [];
  const add = (label, tone) => tags.push('<b class="' + tone + '">' + label + '</b>');
  add(fieldStatus(c), c.sheltered ? 'safe' : 'outside');
  const gap = roofExposure(c);
  if (gap) add(gap, 'damp');
  if (c.shallows) add('Wading', 'damp');
  if (c.heatRate < 0) add(S.heat > 0 ? 'Cooling' : 'Freezing', 'cold');
  else if (c.heatRate > 0 && S.heat < 100) add('Warming', 'warm');
  else if (c.hot) add('Heated', 'warm');
  if (counts.drying) add('Drying' + (counts.wetting ? ' ×' + counts.drying : ''), 'safe');
  if (counts.wetting) add('Getting wetter' + (counts.drying ? ' ×' + counts.wetting : ''), 'damp');
  for (const k of ['rusting', 'corroding', 'softening', 'contactWear', 'wetWear']) {
    if (counts[k]) add(ItemEffects.catalog[k].label, 'wear');
  }
  if (G.ground === 't') add('Mist · ' + pct(G.stat('filter')) + ' filtered', 'wear');
  if (G.ground === 'j') add(G.equipped('feet') ? 'Feet protected' : 'Cut hazard', 'outside');
  return tags.join(' ');
}
function weatherBar(time, { c, counts }) {
  const extra = wetLoad(),
    gap = roofExposure(c);
  const env = $('#env');
  env.classList.toggle('exposed', !c.sheltered || c.heatRate < 0 || !!counts.wetting);
  env.classList.toggle('roof-gap', !!gap);
  const reading =
    time.source === 'estimate' ? '≈ ' + time.phase : time.source === 'watch' ? clockTime(S.t) : time.phase;
  env.title =
    time.source === 'estimate'
      ? 'Time estimated by daylight · Weather (Q)'
      : 'Time from ' + (time.source === 'watch' ? 'wristwatch' : 'radio') + ' · Weather (Q)';
  env.innerHTML =
    '<span class="now">' +
    tag('Day ' + G.day + ' · ' + reading) +
    '<span class="sky-tide"><span>' +
    skyIcon(c) +
    c.temp +
    '° ' +
    caps(c.weather) +
    '</span><span>' +
    svg('tide') +
    (G.tide ? 'High' : 'Low') +
    '</span></span></span>' +
    '<span class="coverRead">' +
    svg('water') +
    'Rain protection ' +
    pct(c.dry) +
    '<b>' +
    (extra ? '+' + extra + ' g' : counts.wetting || counts.drying ? '' : 'Dry') +
    '</b>' +
    key('Q') +
    svg('next') +
    '</span>' +
    '<span class="impact">' +
    fieldChanges(c, counts) +
    '</span>';
  env.setAttribute('aria-label', 'Weather and protection (Q). ' + env.querySelector('.impact').textContent);
}
function weatherConsequences(c) {
  const sky = {
    rain: 'Rain wets exposed gear and waters outdoor plots. Fish bite more often.',
    storm:
      'Driving rain soaks gear. Storms cut effective radio range by 20%. Turbines generate more power and fish bite less often.',
    clear: c.sun
      ? 'Daylight and dry air help you travel. Damp kit dries gradually away from water.'
      : 'Darkness limits how far you can survey. Light a pitch torch, equip a head torch or wait for daylight.',
    fog: 'Fog reduces new surveys by three tiles, down to a minimum of four. Explored ground stays visible. A survey compass extends your mapping radius.',
    snow: 'Snow wets exposed kit. Cold drains warmth faster. Winter frost stops most crops without a heater or glasshouse.',
  };
  const notes = [];
  if (c.shallows) notes.push('Wading soaks your equipment. Waders shorten the crossing.');
  if (G.ground === 't')
    notes.push(
      'Contaminated mist increases illness. A respirator filters ' +
        pct(G.stat('filter')) +
        ' with your current equipment.'
    );
  if (G.ground === 'j')
    notes.push(
      G.equipped('feet')
        ? 'Your footwear protects against sharp debris.'
        : 'Broken scrap cuts bare feet. Equip footwear.'
    );
  notes.push(sky[c.weather]);
  if (c.hot)
    notes.push(
      G.heaterAt() && G.enclosed()
        ? 'A powered heater warms the whole building and dries gear in your pack and in storage.'
        : 'Nearby heat warms you and dries gear.'
    );
  const lot = G.lotAt();
  if (G.isOpenRoof(lot)) {
    notes.push(
      c.sheltered
        ? 'This tile is covered. Most of this roof is missing.'
        : 'Most of this roof is missing. The blue area on the floor plan is exposed to the weather.'
    );
  } else if (lot?.holes) {
    notes.push(
      c.sheltered
        ? 'You are under cover here. The blue drops mark gaps elsewhere in this roof.'
        : 'You are standing under a gap. For cover, move to a roofed tile away from the blue drops.'
    );
  } else if (c.sheltered) notes.push('This roof keeps precipitation off you and your gear.');
  else if (!c.hot && (c.rain || c.heatRate < 0))
    notes.push(
      'Get under a roof to stop the weather reaching your gear. A fire or powered heater speeds drying.'
    );
  return notes.join(' ');
}
function protectionBar(label, n) {
  return '<div class="shield">' + line(label, pct(n)) + '<i><b style="width:' + pct(n) + '"></b></i></div>';
}
function weatherBag(bag, c) {
  const { used, capacity } = G.bagLoad(bag);
  const shield = G.bagShield(bag, S.bag, c.dry);
  return btn(
    'openbag:' + bag.n,
    picture(bag.i) +
      '<span>' +
      bagName(bag) +
      tag(volume(used) + ' / ' + volume(capacity)) +
      '</span><b>' +
      pct(shield) +
      ' blocked</b>' +
      svg('next'),
    'entry'
  );
}
function statusItem(data) {
  const { o } = data;
  const parent = o.bagId && G.item(o.bagId);
  const label = data.sealed
    ? 'Sealed · ' + ceil((o.seal - S.t) / 60) + ' h'
    : pct(o.w) + ' wet → ' + pct(data.wet) + ' in 1 h';
  const risk = data.wear >= 2.4 || data.change > 1;
  return btn(
    'gear:' + o.n,
    picture(o.lit ? 'litTorch' : o.i) +
      '<span>' +
      (G.isBag(o) ? bagName(o) : defs[o.i].name) +
      (parent ? tag(bagName(parent) + ' · ' + pct(data.shield) + ' blocked') : '') +
      tag(label) +
      '</span><b class="' +
      (risk ? 'warn' : 'good') +
      '">' +
      (data.extra
        ? '+' + data.extra + ' g'
        : data.sealed
          ? 'Sealed'
          : o.w >= 0.5
            ? 'Damp'
            : risk
              ? 'At risk'
              : 'Dry') +
      '</b>' +
      svg('next'),
    'entry'
  );
}
function timeAdvice() {
  const reading = G.timeReading();
  if (reading.source === 'estimate') {
    return (
      '<div class="time-advice">' +
      line('Judged by light', '≈ ' + reading.phase) +
      text(
        'Darkness and poor weather make this less reliable. Carry a wristwatch or powered radio for exact time.'
      ) +
      '</div>'
    );
  }
  return line(
    reading.source === 'watch' ? 'Wristwatch' : 'Radio clock',
    reading.phase + ' · ' + clockTime(S.t)
  );
}
function weatherPanel() {
  const c = G.conditions(),
    rate = Number((c.heatRate * 60).toFixed(1));
  const exposure = S.bag
    .map((o) => ({ o, ...G.itemWeather(o, c) }))
    .sort(
      (a, b) =>
        b.wet * materials[defs[b.o.i].material].wetWear +
        b.extra -
        (a.wet * materials[defs[a.o.i].material].wetWear + a.extra)
    );
  const layers = Object.values(S.kit)
    .map((n) => G.item(n))
    .filter((o) => o && (effective(o, 'dry') || effective(o, 'warm')));
  const bags = G.containers();
  const lot = G.lotAt();
  const base = G.baseAt();
  const layersText =
    layers
      .map((o) =>
        btn(
          'gear:' + o.n,
          picture(o.lit ? 'litTorch' : o.i) +
            '<span>' +
            defs[o.i].name +
            tag(pct(effective(o, 'dry')) + ' waterproof · ' + effective(o, 'warm') + ' insulation') +
            '</span>' +
            svg('next'),
          'entry'
        )
      )
      .join('') || text('Equip a coat, boots or a hood to resist the weather.');
  const conditions =
    '<div class="forecast">' +
    skyIcon(c) +
    '<div>' +
    tag(fieldStatus(c)) +
    '<strong>' +
    c.temp +
    '°C · ' +
    caps(c.weather) +
    '</strong></div></div>' +
    protectionBar('Clothing · water blocked', c.dry) +
    line('Warmth per hour', changeLabel(rate)) +
    roofAlert(lot, true) +
    text(weatherConsequences(c)) +
    line('Insulation', c.warm) +
    timeAdvice() +
    (lot
      ? btn(
          'base',
          svg('shield') +
            '<span>' +
            lot.label +
            tag(
              (lot.owner || (base ? 'Your base' : 'Vacant')) +
                (c.insulation ? ' · +' + c.insulation + ' insulation' : '') +
                (G.protectedAt() ? ' · Secure' : '')
            ) +
            '</span>' +
            svg('next'),
          'entry'
        )
      : '') +
    line('Survey radius', G.visibility + ' tiles') +
    section(
      'Bags, pockets & hands',
      text(
        'Total rain protection includes clothing and outer layers. Pockets block 45% of the remaining water. Hands give no extra cover.'
      ) + bags.map((bag) => weatherBag(bag, c)).join('')
    ) +
    section('Protective layers', layersText);
  const details =
    '<div class="scroll">' +
    '<div class="sub"><h3>Carried gear</h3>' +
    btn('effects', svg('effects') + 'Effects', 'small') +
    tag('Water weight +' + wetLoad() + ' g') +
    '</div>' +
    text(
      'The arrows show wetness after an hour if conditions hold. Select an item to see wear, weight and sealing options.'
    ) +
    exposure.map(statusItem).join('') +
    '</div>' +
    '<div class="foot">' +
    row(btn('wear', 'Wear'), btn('crafttab:Wear', 'Craft protection'), btn('crafttab:Bags', 'Craft bags')) +
    '</div>';
  show(
    'weather',
    heading('Weather & shelter', Tales.sites[G.site][0] + ' · ' + when(S.t), 'coat') +
      split(conditions, details),
    'wide'
  );
}
function itemProtection(o, f) {
  const c = G.conditions(),
    d = defs[o.i],
    m = materials[d.material];
  const a = G.itemWeather(o, c, f);
  const items = f ? f.items || [] : S.bag;
  const parent = o.bagId && G.container(o.bagId, items);
  const place = parent
    ? bagName(parent, items)
    : f
      ? f.k === 'fridge'
        ? 'Cold storage'
        : f.action === 'store'
          ? 'Supply chest'
          : 'Stored'
      : a.worn
        ? d.slot === 'hand'
          ? 'In hand'
          : 'Worn'
        : 'Slung';
  const label = a.sealed
    ? 'Water blocked 100%'
    : f && !parent
      ? 'Moisture ' + pct(f.wet ?? 5)
      : G.isBag(o)
        ? 'Outside · ' + pct(a.shield) + ' blocked'
        : 'Water blocked ' + pct(a.shield);
  let details = [];
  if (G.isBag(o)) details.push('Contents · ' + pct(G.bagShield(o, items, f ? 0 : c.dry)) + ' water blocked');
  if (f && f === G.get(lootP) && G.roofGap(lootP)) details.push('Stored under a roof gap');
  if (f && parent) details.push('Storage moisture ' + pct(f.wet ?? 5));
  if (a.extra) details.push('+' + a.extra + ' g of water');
  if (d.stats && o.w >= 1) {
    const dry = { ...o, w: 0 };
    for (const [key, label] of [
      ['damage', 'strike'],
      ['dry', 'waterproofing'],
      ['liner', 'liner protection'],
    ]) {
      const diff = effective(dry, key) - effective(o, key);
      if (diff > 0) details.push('−' + diff + ' ' + label + ' while wet');
    }
  }
  if (d.slot && o.w >= 1) details.push('+' + pct(o.w * 0.6) + ' wear per use');
  if (a.sealed) details.push('Expires day ' + day(o.seal) + ' · ' + when(o.seal));
  else if (!f && d.slot) {
    const supply = G.treatment(o);
    details.push(
      (G.isBag(o) ? 'Seal the outside with ' : 'Seal with ') + defs[supply].name.toLowerCase() + ' for 3 days'
    );
  }
  if (!m.absorption && !m.wetWear && !d.slot) details.push('No water weight or wet wear');
  return (
    effectRows(a.effects) +
    '<div class="itemWeather">' +
    '<div class="sub">' +
    tag(place) +
    '<b>' +
    label +
    '</b></div>' +
    '<div class="moisture"><span>' +
    pct(o.w) +
    ' wet</span><i><em style="width:' +
    pct(o.w) +
    '"></em><b style="left:' +
    min(99, round(a.wet)) +
    '%"></b></i><span>' +
    pct(a.wet) +
    ' in 1 h</span></div>' +
    (details.length ? text(details.join(' · ')) : '') +
    '</div>'
  );
}
function medicalOptions() {
  const aids = S.bag.filter((o) => defs[o.i].use === 'Treat' && o.d > 0);
  if (!aids.length)
    return text('No treatment on hand. Look in surgeries or craft a field dressing from a canvas strip.');
  return aids.map(treatmentButton).join('');
}
function sleepAdvice() {
  const rest = G.restMode(),
    blocks = G.recovery();
  const intro = G.threat
    ? 'Animals are too close to rest.'
    : rest === 'sit'
      ? 'Rest restores energy. Sleep beside a bunk or carry a bivvy to heal.'
      : (rest === 'sleep' ? 'Bunk' : 'Bivvy') +
        ' · Sleep restores up to ' +
        (rest === 'sleep' && G.boosted('bed', 1) ? 6 : 4) +
        ' health per hour.';
  const help = blocks.length
    ? blocks.join(' · ') + ' before sleeping.'
    : 'Keep food and water above 10 and stop bleeding to heal.';
  const bed = rest === 'sleep' && G.near('bed', 1);
  const shelter = bed && G.world.roofs[bed[0]] == null ? ' This bunk is exposed to rain and snow.' : '';
  return text(intro + shelter) + '<p class="' + (blocks.length ? 'warn' : 'fine') + '">' + help + '</p>';
}
function aidPanel(keep = false) {
  const reasons = [];
  if (S.bleed >= 1)
    reasons.push('Bleeding costs ' + fmt(S.bleed * 0.6) + ' health per hour at this rate. Use a dressing.');
  if (S.sick > 32) reasons.push('Illness is draining health. Blue tablets or salve can help.');
  if (!S.water || !S.hunger || !S.energy || !S.heat)
    reasons.push('Empty survival meters cost health. Restore them first.');
  show(
    'aid',
    heading('First aid', 'Mae · ' + round(S.hp) + ' / 100 health', 'firstaid') +
      '<div class="scroll">' +
      bar(...bars[0]) +
      '<div class="numbers">' +
      line('Bleeding', S.bleed > 0 ? fmt(S.bleed) : 'None') +
      line('Illness', pct(S.sick)) +
      line('Food', pct(S.hunger)) +
      line('Water', pct(S.water)) +
      '</div>' +
      (reasons.length ? '<p class="warn">' + reasons.join(' ') + '</p>' : '') +
      section('Treatment', medicalOptions()) +
      section('Recovery', sleepAdvice() + text('Hot porridge, stew and smoked fish also restore health.')) +
      '</div>' +
      row(mainBtn('rest', 'Rest'), btn('crafttab:Aid', 'Craft aid'), btn('food', 'Eat or drink')),
    'guide',
    keep
  );
}
function sleepOption(hours) {
  const preview = G.previewRest(hours);
  const label = (hours === 1 && G.restMode() === 'sit' ? 'Rest ' : 'Sleep ') + hours + ' h';
  if (!preview) return btn('sleep:' + hours, label + tag(G.threat ? 'Danger' : 'Need bunk'), 'sleep', true);
  const delta = round(preview.hp) - round(S.hp);
  const result = preview.falls ? '<b class="warn">Collapse</b>' : changeLabel(delta) + ' health';
  return btn(
    'sleep:' + hours,
    '<strong>' +
      label +
      '</strong><span>' +
      result +
      '</span>' +
      tag(pct(preview.energy) + ' energy') +
      tag(pct(preview.heat) + ' warmth'),
    'sleep'
  );
}
// All panels read the same effect records. They never age inventory.
const effectIcon = (id) =>
  svg(
    {
      burning: 'flame',
      spent: 'flame',
      tooWet: 'water',
      wetting: 'water',
      drying: 'clear',
      sealed: 'shield',
      rusting: 'rust',
      corroding: 'rust',
      contactWear: 'energy',
      spoiling: 'clock',
      spoiled: 'hunger',
      softening: 'book',
      wetWear: 'water',
      broken: 'tools',
      damaged: 'tools',
    }[id] || 'effects'
  );
function effectRows(effects) {
  if (!effects.length) return '';
  return (
    '<div class="effect-rows">' +
    effects
      .map(
        (e) =>
          '<div class="effect-row tone-' +
          e.tone +
          '" data-effect="' +
          e.id +
          '"><b>' +
          effectIcon(e.id) +
          e.label +
          '</b><span>' +
          e.detail +
          '</span></div>'
      )
      .join('') +
    '</div>'
  );
}
function carriedEffects() {
  const c = G.conditions(),
    counts = {},
    entries = [];
  for (const o of S.bag) {
    const effects = G.itemEffects(o, c);
    if (!effects.length) continue;
    for (const e of effects) counts[e.id] = (counts[e.id] || 0) + 1;
    entries.push({ o, effects });
  }
  return { c, counts, entries };
}
function effectAlert(counts) {
  const id = [
    'broken',
    'contactWear',
    'softening',
    'rusting',
    'corroding',
    'spoiled',
    'wetting',
    'drying',
  ].find((k) => counts[k]);
  if (!id) return '';
  const { label, tone } = ItemEffects.catalog[id];
  return btn(
    'effectfilter:' + id,
    effectIcon(id) + '<span>' + label + '</span><b>' + counts[id] + '</b>',
    'effect-alert tone-' + tone
  );
}
function effectsPanel(filter = 'all') {
  const { c, counts, entries } = carriedEffects();
  const groups = Object.entries(ItemEffects.catalog).map(([id, meta]) => ({
    ...meta,
    id,
    count: counts[id] || 0,
  }));
  // Put changes the player can act on first. Keep inactive properties
  // available as a field reference, even when nothing is affected.
  const priority = (e) => ({ flame: 0, warn: 1, food: 2, water: 3, good: 4, muted: 5 })[e.tone] ?? 6;
  const order = (a, b) => priority(a) - priority(b);
  const focus = groups.find((g) => g.id === filter);
  const choice = ({ id, tone, label, count }) =>
    btn(
      'effectfilter:' + id,
      (id === 'all' ? svg('effects') : effectIcon(id)) + '<span>' + label + '</span><b>' + count + '</b>',
      'effect-choice tone-' + tone + (id === filter ? ' sel' : '')
    );
  const list =
    choice({ id: 'all', label: 'All affected gear', tone: 'all', count: entries.length }) +
    groups
      .filter((g) => g.count)
      .sort(order)
      .map(choice)
      .join('') +
    '<div class="sub">' +
    tag('Inactive · field guide') +
    '</div>' +
    groups
      .filter((g) => !g.count)
      .map(choice)
      .join('');
  const matches = entries.filter(({ effects }) => !focus || effects.some((e) => e.id === filter));
  for (const record of matches) record.effects.sort(order);
  matches.sort((a, b) => order(a.effects[0], b.effects[0]) || a.o.d - b.o.d);
  const headingText = focus ? focus.label : 'Active effects';
  const description = focus
    ? focus.advice
    : 'Choose an effect to see its cause and remedies. Select an item to inspect it.';
  const details =
    '<div class="scroll">' +
    '<div class="sub"><h3>' +
    headingText +
    '</h3>' +
    tag(itemCount(matches.length)) +
    '</div>' +
    text(description) +
    (matches
      .map(({ o, effects }) => {
        const badges = effects
          .map((e) => '<span class="tone-' + e.tone + '">' + effectIcon(e.id) + e.label + '</span>')
          .join('');
        const main = effects.find((e) => e.id === filter) || effects[0];
        return btn(
          'gear:' + o.n,
          picture(o.lit ? 'litTorch' : o.i) +
            '<span>' +
            itemName(o) +
            tag(itemPlace(o, S.bag) + ' · ' + pct(o.d) + ' condition') +
            '<span class="effect-flags">' +
            badges +
            '</span><small>' +
            main.detail +
            '</small></span>' +
            svg('next'),
          'entry affected'
        );
      })
      .join('') || text(focus ? 'No carried items currently have this effect.' : 'Your gear is stable.')) +
    '</div><div class="foot">' +
    row(
      btn('pack', 'Inventory'),
      btn('weather', 'Weather'),
      filter === 'burning' || filter === 'spent' || filter === 'tooWet'
        ? btn('recipe:' + projectId('torch'), 'Craft torch')
        : btn('crafttab:Bags', 'Craft bags')
    ) +
    '</div>';
  show(
    'effects',
    heading('Item effects', 'Carried gear · ' + when(S.t) + ' · ' + caps(c.weather), 'toolkit') +
      split(list, details),
    'wide effect-guide',
    true
  );
  $('.right .scroll').scrollTop = 0;
}
