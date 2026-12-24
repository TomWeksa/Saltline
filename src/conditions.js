// Read the same material and climate values that the simulation uses.
// The forecast, tile readout and minimap share one description, including
// the point where a full warmth bar can no longer rise.
function warmthTrend(c) {
  if (c.heatRate <= 0 && S.heat <= 0) return 'Freezing';
  if (c.heatRate < 0) return 'Cooling';
  if (c.heatRate > 0 && S.heat < 100) return 'Warming';
  return 'Steady';
}
function waterproofLabel(protectedGear) {
  return protectedGear ? 'Waterproof' : 'Not waterproof';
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
  if (c.camp) return c.camp.roof ? 'Tent · indoors' : c.camp.pine ? 'Tent · pine cover' : 'In tent';
  if (c.sealedRoom) return 'Sealed room';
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
  if (c.shivering) add('Shivering · energy loss', 'wear');
  if (c.hot) {
    const fire = G.fireMinutes();
    if (fire) add('Fire · ' + burnTime(fire), fire < 60 ? 'outside' : 'warm');
    else add('Heater on', 'warm');
  }
  if (c.shallows) add('Wading', 'damp');
  const feel = G.comfort(c);
  add(feel.moisture, feel.moisture === 'Dry' ? 'safe' : 'damp');
  add(feel.warmth, S.heat <= 20 ? 'wear' : S.heat < 60 ? 'cold' : 'warm');
  const trend = warmthTrend(c);
  if (trend !== feel.warmth) add(trend, trend === 'Steady' ? 'steady' : c.heatRate > 0 ? 'warm' : 'cold');
  if (feel.drying) add('Drying off', 'safe');
  if (feel.wetting) add('Getting wet', 'damp');
  if (counts.drying) add('Kit · Drying' + (counts.wetting ? ' ×' + counts.drying : ''), 'safe');
  if (counts.wetting) add('Kit · Getting wetter' + (counts.drying ? ' ×' + counts.wetting : ''), 'damp');
  for (const k of ['rusting', 'corroding', 'softening', 'contactWear', 'wetWear']) {
    if (counts[k]) add(ItemEffects.catalog[k].label, 'wear');
  }
  if (G.ground === 't') add('Mist · ' + pct(G.stat('filter')) + ' filtered', 'wear');
  if (G.ground === 'j') add(Stock.hardSoles(G.equipped('feet')) ? 'Feet protected' : 'Cut hazard', 'outside');
  return tags.join(' ');
}
// Read only when the world HUD is refreshed. The first paint of a save
// establishes a baseline, and a long rest reports the actual end state.
let previousWeather;
function announceWeather(c) {
  const feel = G.comfort(c);
  const prevailing = warmthTrend(c);
  const next = {
    game: G,
    position: S.p,
    sky: c.weather,
    wet: feel.moisture,
    soaking: feel.wetting,
    drying: feel.drying,
    leaking: c.leaky && c.rain > 0,
    shivering: c.shivering,
    cold: S.heat < 40,
    trend: prevailing,
    cover: c.sheltered,
    hot: c.hot,
    snug: feel.snug,
    wading: c.shallows,
    time: S.t,
  };
  const was = previousWeather;
  previousWeather = next;
  if (!was || was.game !== G || was.time > S.t) return;
  const cooling = prevailing === 'Cooling';
  const warming = prevailing === 'Warming';
  const turn = next.trend !== was.trend;
  const advice = G.tool('tent') ? 'Pitch your tent' : 'Find shelter';
  let alert = '';
  let tone = 'cold';
  if (next.shivering && !was.shivering) {
    tone = 'danger';
    alert = 'Shivering · losing energy. ' + advice + '.';
  } else if (next.cold && !was.cold && cooling) {
    tone = 'danger';
    alert = 'Cold and falling · find heat.';
  } else if (next.wet === 'Wet through' && next.wet !== was.wet) {
    tone = 'danger';
    alert = 'Wet through · change into dry clothes.';
  } else if (next.leaking && !was.leaking) {
    alert = 'Seams leaking' + (cooling ? ' · cooling' : '') + '. Repair with a canvas strip.';
  } else if (next.shivering === false && was.shivering) {
    tone = 'safe';
    alert = 'Shivering stopped' + (warming ? ' · warming up.' : '.');
  } else if (next.wading && !was.wading && !c.waders) {
    alert = 'Wading · clothes and pockets getting wet.';
  } else if (was.hot && !next.hot && was.game === G && was.position === S.p) {
    alert = 'Heat has faded. Check your fuel or power.';
  } else if (next.snug && !was.snug && next.wet === was.wet) {
    tone = 'safe';
    alert = 'Snuggly · sleep restores 25% more health and energy.';
  } else if (turn && cooling) {
    alert =
      (c.wind ? caps(c.weather) + ' · ' : '') +
      'Cooling' +
      (c.sheltered ? ' · find heat.' : '. ' + advice + '.');
  } else if (turn && warming) {
    tone = 'safe';
    alert =
      (c.hot ? 'Heat nearby' : next.cover ? fieldStatus(c) : 'Warming up') +
      (c.hot || next.cover ? ' · warming' : '') +
      (next.drying ? ' and drying.' : '.');
  } else if (next.drying && !was.drying) {
    tone = 'safe';
    alert = c.sheltered ? 'Under cover · drying off.' : 'Drying off.';
  } else if (next.wet === 'Dry' && was.wet !== 'Dry') {
    tone = 'safe';
    alert = 'Dry again · ' + feel.warmth.toLowerCase() + '.';
  } else if (next.soaking && !was.soaking) {
    alert = 'Getting wet · ' + advice.toLowerCase() + '.';
  } else if (next.sky !== was.sky) {
    tone = c.wind ? 'cold' : 'safe';
    alert = {
      clear: 'The sky is clearing.',
      fog: 'Fog rolling in.',
      rain: 'Rain setting in.',
      storm: 'Storm moving in.',
      snow: 'Snow falling.',
    }[next.sky];
  } else if (!was.cover && next.cover && Almanac.precipitation[c.weather]) {
    tone = 'safe';
    alert = 'Under cover · kit protected.';
  }
  if (!alert) return;
  // A door crossing can immediately reverse a message. Retire stale
  // weather text without displacing combat, injury or inventory feedback.
  const notices = $('#notices');
  notices.querySelector('.weather-turn')?.remove();
  if (notices.children.length < 3 || tone === 'danger') note(alert, 'weather-turn ' + tone);
}
function weatherBar(time, { c, counts }) {
  const gap = roofExposure(c);
  const protection =
    c.leaky && (!c.shallows || (c.rain && c.waders)) ? 'Leaky seams' : waterproofLabel(c.pockets);
  const env = $('#env');
  env.classList.toggle('exposed', !c.sheltered || c.heatRate < 0 || !!counts.wetting);
  env.classList.toggle('roof-gap', !!gap);
  env.classList.toggle('shivering', c.shivering);
  announceWeather(c);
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
    (c.shallows ? (c.rain ? 'Rain &amp; wading' : 'Wading gear') : 'Rain gear') +
    '<b>' +
    protection +
    '</b>' +
    key('Q') +
    svg('next') +
    '</span>' +
    '<span class="impact">' +
    fieldChanges(c, counts) +
    '</span>';
  env.setAttribute(
    'aria-label',
    'Weather and protection (Q). ' +
      env.querySelector('.coverRead').textContent +
      '. ' +
      env.querySelector('.impact').textContent
  );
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
  if (c.shallows)
    notes.push(
      c.waders
        ? 'Waders keep out shallow water.'
        : 'Wear waders to cross the shallows without soaking your clothes and pockets.'
    );
  if (G.ground === 't')
    notes.push(
      'Contaminated mist increases illness. A respirator filters ' +
        pct(G.stat('filter')) +
        ' with your current equipment.'
    );
  if (G.ground === 'j')
    notes.push(
      Stock.hardSoles(G.equipped('feet'))
        ? 'Your footwear protects against sharp debris.'
        : 'Broken scrap cuts through socks. Put on boots or waders.'
    );
  notes.push(sky[c.weather]);
  if (c.hot)
    notes.push(
      G.heaterAt() && G.enclosed()
        ? 'A powered heater warms the whole building and dries gear in your pack and in storage.'
        : 'Nearby heat warms you and dries gear.'
    );
  const lot = G.lotAt();
  if (c.camp) notes.push(campDescription(c.camp));
  else if (G.isOpenRoof(lot)) {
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
function weatherBag(bag) {
  const { used, capacity } = G.bagLoad(bag);
  return btn(
    'openbag:' + bag.n,
    picture(bag.i) +
      '<span>' +
      bagName(bag) +
      tag(volume(used) + ' / ' + volume(capacity)) +
      '</span><b>' +
      packingCover(bag, S.bag) +
      '</b>' +
      svg('next'),
    'entry'
  );
}
function statusItem(data) {
  const { o, effects } = data;
  const parent = o.bagId && G.item(o.bagId);
  const trend = effects.find((e) => e.id === 'wetting' || e.id === 'drying');
  const location = parent ? bagName(parent) : data.worn ? 'Worn' : 'Slung';
  const detail = data.sealed ? 'Sealed' : trend?.label || (data.shield ? 'Protected' : '');
  return btn(
    'gear:' + o.n,
    picture(o.lit ? 'litTorch' : o.i) +
      '<span>' +
      (G.isBag(o) ? bagName(o) : defs[o.i].name) +
      tag(location + (detail ? ' · ' + detail : '')) +
      '</span><b class="' +
      (o.w >= 35 || trend?.id === 'wetting' ? 'warn' : 'good') +
      '">' +
      Stock.wetLabel(o.w) +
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
  const c = G.conditions();
  const feel = G.comfort(c);
  const exposure = S.bag
    .map((o) => ({ o, ...G.itemWeather(o, c) }))
    .sort((a, b) => b.loss - a.loss || b.wet - a.wet);
  const layers = Object.values(S.kit)
    .map((n) => G.item(n))
    .filter((o) => o && ['body', 'feet', 'head', 'face'].includes(defs[o.i].slot));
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
            tag(
              Stock.wetLabel(o.w) +
                ' · ' +
                (Stock.leaky(o) ? 'Leaky seams' : waterproofLabel(Stock.waterproof(o))) +
                (effective(o, 'warm') ? ' · ' + effective(o, 'warm') + ' insulation' : '')
            ) +
            '</span>' +
            svg('next'),
          'entry'
        )
      )
      .join('') || text('Wear an oilskin or poncho for rain and waders for the shallows.');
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
    line('How you feel', feel.moisture + ' · ' + feel.warmth) +
    BodyReading.panel(c) +
    line('Warmth', '<span class="' + (c.heatRate < 0 ? 'warn' : 'good') + '">' + warmthTrend(c) + '</span>') +
    (feel.wetting
      ? text(
          c.shallows && !c.waders
            ? 'You’re getting wet. Step out of the shallows or put on waders.'
            : 'You’re getting wet. Find cover or put on waterproof outerwear.'
        )
      : feel.drying
        ? text(
            c.wetLayer >= 4
              ? 'You’re drying off. Change into dry clothes to warm up sooner.'
              : 'You’re drying off. Heat speeds it up.'
          )
        : '') +
    line('Rain gear', c.leaky ? 'Leaky seams' : waterproofLabel(c.rainproof)) +
    (c.leaky
      ? text(
          'Below 60% condition, rain seeps through the seams into clothes and pockets. A storm pushes more through.'
        ) + btn('gear:' + S.kit.body, 'Inspect seams · Repair with a canvas strip', 'small')
      : '') +
    (c.shivering
      ? text(
          'Shivering costs extra energy. Get under cover or beside heat to stop it. Exposed sleep cannot heal you while you shiver.'
        )
      : '') +
    (c.sealedRoom ? text('Out of the draught. Clothes and gear dry faster here.') : '') +
    row(
      btn('rest', c.camp ? 'Rest or pack tent' : G.tool('tent') ? 'Pitch tent…' : 'Rest & shelter'),
      btn('findhome', 'Show home on map')
    ) +
    line('Wading gear', waterproofLabel(c.waders)) +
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
        'A waterproof coat keeps rain off worn clothes and pockets. Waders do the same in shallow water. Hands are exposed. Bags need their own waterproofing.'
      ) + bags.map(weatherBag).join('')
    ) +
    section('Protective layers', layersText + btn('wear', 'Browse clothing', 'small'));
  const details =
    '<div class="scroll">' +
    '<div class="sub"><h3>Carried gear</h3>' +
    btn('effects', svg('effects') + 'Effects', 'small') +
    '</div>' +
    text('Wet gear dries under cover. Heat speeds it up. Select an item to check its condition.') +
    exposure.map(statusItem).join('') +
    '</div>' +
    '<div class="foot">' +
    row(
      btn('clothes', 'Change clothes'),
      btn('crafttab:Wear', 'Craft protection'),
      btn('crafttab:Bags', 'Craft bags')
    ) +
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
  const details = [];
  if (parent && a.shield && !Stock.waterproof(o) && !a.sealed) {
    const layer = G.waterBarrier(parent, items, c);
    if (layer) details.push('Protected by ' + bagName(layer, items));
  }
  if (!f && a.shield && G.wornClothing(o) && !Stock.waterproof(o) && !a.sealed)
    details.push('Protected by your outerwear');
  if (G.isBag(o)) details.push(G.bagShield(o, items) ? 'Contents protected' : 'Contents exposed');
  if (f && f === G.get(lootP) && G.roofGap(lootP)) details.push('Stored under a roof gap');
  if (o.w >= 0.5 && m.wetWear && !a.sealed && !Stock.waterproof(o)) {
    if (d.slot) details.push('Wears faster while wet');
    if (effective(o, 'damage') < effective({ ...o, w: 0 }, 'damage')) details.push('Weaker strike');
  }
  if (Stock.leaky(o)) details.push('Repair seams with a canvas strip. Waterproof from 60% condition.');
  if (a.sealed) details.push('Seal expires on day ' + day(o.seal) + ' · ' + when(o.seal));
  else if (!f && d.slot && !Stock.waterproof(o) && !Stock.rainShell(o)) {
    details.push(
      (G.isBag(o) ? 'Seal the outside with ' : 'Seal with ') +
        defs[G.treatment(o)].name.toLowerCase() +
        ' for 3 days'
    );
  }
  return (
    '<div class="itemWeather">' +
    '<div class="sub">' +
    tag(place) +
    '<b>' +
    Stock.wetLabel(o.w) +
    '</b></div>' +
    effectRows(a.effects) +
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
function campDescription(site) {
  if (site.roof) return 'Under a roof. The canvas stays dry and traps extra warmth.';
  if (site.pine) return 'A standing pine breaks the wind. Extra warmth and less rain on the canvas.';
  return 'Rain stays outside. Pitch beside a standing pine or under a roof for extra warmth.';
}
function tentControls(roll) {
  const f = G.campAt();
  const site = G.campSite();
  const nearest = [...G.camps]
    .filter((p) => p !== S.p)
    .sort((a, b) => Coast.dist(a, S.p) - Coast.dist(b, S.p))[0];
  const locate =
    nearest == null
      ? ''
      : btn('showtent:' + nearest, 'Show tent · ' + Coast.dist(nearest, S.p) + ' steps', 'small');
  if (!f && !roll) return row(btn('ammo:tent', 'Craft trail tent'), locate, btn('findhome', 'Home bunk'));
  const o = f ? f.roll : roll;
  const title = f ? 'Pitched tent' : 'Trail tent';
  const detail =
    pct(o.d) + ' condition · ' + Stock.wetLabel(o.w) + (o.bonuses?.bedding ? ' · Insulated' : '');
  const caution = !f
    ? G.pitchError(roll)
    : !o.d
      ? 'Torn canvas. Pack it and repair it to restore cover.'
      : '';
  let controls;
  if (f) {
    const targets = G.containers().filter((b) => !G.moveError(o, b, [o]));
    const options = targets
      .map(
        (b) =>
          '<option value="' +
          b.n +
          '"' +
          (b.n === f.parent ? ' selected' : '') +
          '>' +
          bagName(b) +
          '</option>'
      )
      .join('');
    controls = targets.length
      ? '<div class="tent-pack"><select aria-label="Pack tent into" id="tentDestination">' +
        options +
        '</select>' +
        btn('packtent:' + S.p, 'Pack up · 3 min', '', !!G.threat) +
        '</div>'
      : text(
          G.fits(o, [o])
            ? 'Make room in a bag before packing up.'
            : 'Too heavy to pack. Leave some other gear here.'
        );
  } else controls = row(mainBtn('pitch:' + o.n, 'Pitch here · 6 min', !!caution), locate);
  return (
    '<section class="trail-camp"><div>' +
    picture(f ? 'pitchedTent' : 'tent') +
    '<span><strong>' +
    title +
    '</strong>' +
    tag(detail) +
    '</span></div>' +
    (caution ? '<p class="warn">' + caution + '</p>' : text(campDescription(site))) +
    controls +
    '</section>'
  );
}
function burnTime(minutes) {
  const h = floor(minutes / 60),
    m = floor(minutes % 60);
  return [h ? h + 'h' : '', m ? m + 'm' : ''].filter(Boolean).join(' ') || 'under 1m';
}
function sleepHeat() {
  const bed = G.restMode() === 'sleep' && G.near('bed', 1);
  return G.fireMinutes(bed ? bed[0] : S.p);
}
// List only ongoing harm, independently of the rounded health number.
function healthWarning(current) {
  const activity = Coop.sharedRest ? G.restMode() : 'work';
  const c = activity === 'work' ? current : G.conditions(activity);
  const feel = G.comfort(c);
  const rate = G.sleepFactor(activity) * (1 + feel.sleepBonus / 100);
  const { hp, losses } = G.healthChange(1, c, feel, rate);
  if (hp >= S.hp) return null;
  const labels = {
    bleeding: 'Bleeding',
    dehydration: 'Dehydration',
    starvation: 'Starvation',
    exhaustion: 'Exhaustion',
    freezing: 'Freezing',
    illness: 'Illness ' + ceil(S.sick) + '%',
  };
  const causes = Object.keys(losses)
    .filter((key) => losses[key] > 0)
    .map((key) => labels[key]);
  return { losses, causes };
}
function energyReadout() {
  const illness = G.illness(),
    load = G.load();
  const perHour = (activity) => {
    const c = G.conditions(activity);
    return fmt(60 * G.energyDrain(activity, c, G.comfort(c), load.ratio, illness));
  };
  return (
    (illness.extra ? line('Extra effort while ill', '+' + illness.extra + '%') : '') +
    line('Walking · ' + round(load.ratio * 100) + '% load', '−' + perHour('walk') + ' / h') +
    line('Work', '−' + perHour('work') + ' / h') +
    line('Per attack', '−' + fmt(G.attackEnergy())) +
    text(
      'Rates include load, comfort, shivering and illness. The attack cost is extra. Strikes weaken below 7 energy. At zero you lose health.'
    )
  );
}
function sleepAdvice() {
  if (G.threat) return '<p class="warn">Animals are too close to rest.</p>';
  const rest = G.restMode(),
    blocks = G.recovery();
  const exposure = G.conditions(rest),
    feel = G.comfort(exposure);
  const fire = sleepHeat();
  const at = rest === 'sleep' ? 'Bunk' : rest === 'bivvy' ? 'Tent' : 'Short rest';
  const heat = fire
    ? line('Fire warmth', burnTime(fire) + ' left')
    : exposure.hot
      ? line('Heat', 'Electric heater')
      : '';
  const advice =
    rest === 'sit'
      ? 'Rest restores energy. Use a bunk or pitched tent to heal and fight illness.'
      : exposure.shivering
        ? 'Shivering stops healing. Find cover or heat.'
        : !feel.dry
          ? 'Dry off to recover from illness. Change wet layers or sleep near a fire.'
          : !feel.comfortable
            ? S.sick > 0
              ? 'Warm up to stop illness damage and heal.'
              : 'Warm up for deeper sleep.'
            : '+' +
              feel.sleepBonus +
              '% sleep recovery while ' +
              (feel.snug ? 'snug' : 'warm and dry') +
              '.' +
              (S.sick > 0 && !blocks.length ? ' Sleep stops illness damage and helps you recover.' : '');
  return (
    '<div class="rest-state">' +
    line(at, feel.warmth + ' · ' + feel.moisture) +
    heat +
    (S.sick > 0 ? line('Illness', ceil(S.sick) + '%') : '') +
    '<p class="' +
    (feel.comfortable && rest !== 'sit' ? 'good' : 'fine') +
    '">' +
    advice +
    '</p>' +
    (blocks.length ? '<p class="warn">' + blocks.join(' · ') + ' to resume healing.</p>' : '') +
    '</div>'
  );
}
function aidPanel(keep = false) {
  const reasons = [];
  if (S.bleed > 0)
    reasons.push('Bleeding costs ' + fmt(S.bleed * 0.6) + ' health per hour at this rate. Use a dressing.');
  if (S.sick > 0) {
    const { healthPerHour, floor } = G.illness();
    reasons.push(
      S.hp > floor
        ? 'Illness costs about ' + round(healthPerHour) + ' health per hour until ' + floor + '%.'
        : 'Illness stops costing health at ' + floor + '%.'
    );
    reasons.push(
      'Other harm can take you lower. Take blue tablets or salve, or sleep warm and dry after eating, drinking and stopping any bleeding.'
    );
  }
  if (!S.water || !S.hunger || !S.energy || !S.heat)
    reasons.push('Empty survival meters cost health. Restore them first.');
  show(
    'aid',
    heading('First aid', 'Mae · ' + round(S.hp) + ' / 100 health', 'firstaid') +
      '<div class="scroll">' +
      bar(...bars[0]) +
      bar(...bars[3]) +
      '<div class="numbers">' +
      line('Bleeding', S.bleed > 0 ? fmt(S.bleed) : 'None') +
      line('Illness', ceil(S.sick) + '%') +
      line('Food', pct(S.hunger)) +
      line('Water', pct(S.water)) +
      '</div>' +
      (reasons.length ? '<p class="warn">' + reasons.join(' ') + '</p>' : '') +
      section('Treatment', medicalOptions()) +
      section('Energy on the trail', energyReadout()) +
      section('Recovery', sleepAdvice() + text('Hot porridge, stew and smoked fish also restore health.')) +
      '</div>' +
      row(mainBtn('rest', 'Rest'), btn('crafttab:Aid', 'Craft aid'), btn('food', 'Eat or drink')),
    'guide',
    keep
  );
}
function sleepOption(hours) {
  const proposal = Coop.active && Coop.players.length > 1;
  const label = (proposal ? 'Propose ' : G.restMode() === 'sit' ? 'Rest ' : 'Sleep ') + hours + ' h';
  const preview = G.previewRest(hours);
  if (!preview)
    return btn('sleep:' + hours, label + tag(G.threat ? 'Danger' : 'Bunk or tent'), 'sleep', true);
  const delta = round(preview.hp) - round(S.hp);
  const result = preview.falls ? '<b class="warn">Collapse</b>' : changeLabel(delta) + ' health';
  const fire = sleepHeat();
  const duration =
    fire > 0
      ? fire >= 60 * hours
        ? '<b class="good">Fire lasts</b>'
        : '<b class="warn">Fire short by ' + burnTime(60 * hours - fire) + '</b>'
      : '';
  const illness =
    S.sick > 0 && !preview.falls
      ? preview.sick <= 0
        ? '<b class="good">Illness clears</b>'
        : tag(ceil(preview.sick) + '% ill')
      : '';
  return btn(
    'sleep:' + hours,
    '<strong>' +
      label +
      '</strong><span>' +
      result +
      '</span>' +
      tag(pct(preview.energy) + ' energy') +
      tag(preview.warmth) +
      tag(preview.moisture) +
      illness +
      duration +
      (preview.torn ? '<b class="warn">Tent will tear</b>' : ''),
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
