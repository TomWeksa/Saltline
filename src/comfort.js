'use strict';

// The same scale appears on storage, clothing and the field portrait.
// Grade is separate. A well-made coat can still be worn through.
const ItemStatus = (() => {
  const shades = ['#ff9384', '#f7ac77', '#edcd86', '#afd5aa', '#7ad7b2'];
  const wear = ['Broken', 'Damaged', 'Worn', 'Good', 'Excellent'];
  const food = ['Spoiled', 'Turning', 'Stale', 'Fresh', 'Fresh'];
  function state(o) {
    const tier = o.d <= 0 ? 0 : o.d < 30 ? 1 : o.d < 60 ? 2 : o.d < 90 ? 3 : 4;
    const label = (Stock.defs[o.i]?.hours ? food : wear)[tier];
    return { label, colour: shades[tier] };
  }
  function condition(o) {
    const { label, colour } = state(o);
    return '<span class="item-condition" style="color:' + colour + '">' + label + '</span>';
  }
  // Clipping the liquid avoids document-wide SVG IDs when a piece
  // appears twice. Even a trace of damp leaves a visible sliver.
  function drop(w) {
    const level = w >= 0.5 ? Math.max(10, Math.round(Stock.clamp(w))) : 0;
    const path = 'M8 1C6 5 1.6 9 1.6 13a6.4 6.4 0 0 0 12.8 0C14.4 9 10 5 8 1Z';
    return (
      '<path d="' +
      path +
      '" fill="#102831" stroke="none"/>' +
      (level
        ? '<path d="' +
          path +
          '" fill="#53d3fc" stroke="none" style="clip-path:inset(' +
          (100 - level) +
          '% 0 0) fill-box"/>'
        : '') +
      '<path d="' +
      path +
      '" fill="none" stroke="' +
      (level ? '#a2e7ff' : '#739497') +
      '" stroke-width="1.5"/>'
    );
  }
  function wet(w = 0, label = Stock.wetLabel(w)) {
    return (
      '<svg viewBox="0 0 16 21" role="img" aria-label="' +
      label +
      '" class="item-drop"><title>' +
      label +
      '</title>' +
      drop(w) +
      '</svg>'
    );
  }
  function moisture(o) {
    if (!Stock.clothing(o)) return '';
    const label = Stock.wetLabel(o.w);
    return (
      '<span class="item-moisture' + (label === 'Dry' ? ' dry' : '') + '">' + wet(o.w) + label + '</span>'
    );
  }
  return { state, condition, wet, moisture, drop };
})();

// Body temperature is a shared core reading. Fabric colours come from the
// individual items worn now, independent of wet spares in the pack.
const BodyReading = (() => {
  const parts = { head: 'Head', face: 'Face', body: 'Body', waist: 'Waist', hand: 'In hand', feet: 'Feet', wrist: 'Wrist', radio: 'Radio clip' };
  const uncovered = { head: 'No headwear', face: 'No mask', body: 'Shirt only', feet: 'Bare feet' };
  function fabric(slot) {
    const item = G.equipped(slot);
    if (!item) return null;
    const shade = Stock.shade(item);
    return {
      type: item.i,
      id: shade?.id || '',
      tone: shade?.hex || '#98957c',
      shade: shade?.tones[1] || '#50615e',
      shine: shade?.tones[3] || '#ccd1bf',
      item,
    };
  }
  function colour(wet, dry) {
    return wet >= 65 ? '#49bde9' : wet >= 35 ? '#71c5ce' : wet >= 4 ? '#91b7a8' : dry;
  }
  // Keep a strip of the original colour visible even on soaked fabric.
  // The drops mark wet layers independently of the two body gauges.
  function footwear(skin, feet) {
    if (!feet) return '<path fill="' + skin + '" d="M38 59h7v7H35v-3h3zm13 0h7v4h3v3H51z"/>';
    const { type, tone, shade, shine } = feet;
    const tall = type === 'waders' || type === 'snowboots';
    const ankle = tall ? 47 : 54;
    // Paint the other foot by reflection so the steel toecaps point out.
    const foot =
      type === 'socks'
        ? `<path fill="${tone}" d="M37 57h9v9H34v-3h3z"/>
         <path fill="${shade}" d="M37 58h9v2h-9zm-3 5h4v3h-4z"/>
         <path fill="${shine}" d="M37 60h9v1h-9z"/>`
        : `<path fill="#16282a" d="M34 ${ankle}h13V67H30v-6h4z"/>
         <path fill="${tone}" d="M35 ${ankle}h11V65H31v-3h4z"/>
         <rect x="34" y="${ankle}" width="13" height="3" fill="${type === 'snowboots' ? '#e6dbc3' : shade}"/>
         <path fill="#293538" d="M30 65h17v2H30z"/>` +
          (type === 'boots'
            ? '<path fill="#d2d5c9" d="M31 62h7v3h-7zm6-5h5v1h-5zm1 2h4v1h-4z"/>'
            : `<path fill="${shine}" d="M36 51h2v9h-2zm-5 11h6v1h-6z"/>`);
    return `<g data-footwear="${type}" data-colour="${feet.id}">${foot}<g transform="translate(96 0) scale(-1 1)">${foot}</g></g>`;
  }
  function headwear(hat) {
    const hair = '<path fill="#745849" d="M40 7h2V5h3V3h7v2h3v2h1v8h-2v-4H42v4h-2z"/>';
    if (!hat) return hair;
    const { type, id, tone, shade, shine } = hat;
    if (type === 'lamp')
      return `${hair}<g data-colour="${id}">
        <path fill="${tone}" d="M39 6h18v5H39z"/>
        <path fill="${shade}" d="M39 10h18v1H39z"/>
        <path fill="#253032" d="M44 5h8v6h-8z"/>
        <path fill="#fbe6a5" d="M46 6h4v4h-4z"/>
      </g>`;
    return `<g data-colour="${id}">
      <path fill="${tone}" d="M37 8h2V5h3V3h12v2h3v3h2v12h-4V10H41v10h-4z"/>
      <path fill="${shine}" d="M41 6h3V4h6v1h-6v2h-3z"/>
      <path fill="${shade}" d="M38 9h20v2H38zm-1 8h4v3h-4zm18 0h4v3h-4z"/>
    </g>`;
  }
  function respirator(mask) {
    if (!mask) return '<path fill="#dfa16a" d="M47 16h3v1h-3z"/>';
    return `<g data-colour="${mask.id}">
      <path fill="${mask.shade}" d="M39 14h18v4h-4v2H43v-2h-4z"/>
      <path fill="${mask.tone}" d="M45 14h6v1h4v3h-4v2h-6v-2h-4v-3h4z"/>
      <path fill="#273839" d="M40 16h4v3h-4zm12 0h4v3h-4z"/>
      <path fill="${mask.shine}" d="M46 15h4v1h-4z"/>
    </g>`;
  }
  function trim(coat) {
    if (!coat) return '<path fill="#6a7776" d="M42 20h3v2h6v-2h3v3H42z"/>';
    const { type, shade, shine } = coat;
    const collar = `<path fill="${shade}" d="M40 19h16v3h-3v2h-4v19h-2V24h-4v-2h-3z"/>`;
    switch (type) {
      case 'jumper':
        return `<path fill="${shade}" d="M41 19h14v4H41zm-6 21h26v4H35zm-9-3h7v4h-7zm37 0h7v4h-7z"/>
          <path fill="${shine}" d="M36 27h24v2H36zm2 2h4v2h-4zm8 0h4v2h-4zm8 0h4v2h-4zM36 32h24v1H36z"/>`;
      case 'cardigan':
        return `${collar}<path fill="${shine}" d="M39 21h4v2h-4zm4 2h4v2h-4zm6 0h4v2h-4zm4-2h4v2h-4z"/>
          <path fill="#efd594" d="M47 26h2v2h-2zm0 5h2v2h-2zm0 5h2v2h-2z"/>`;
      case 'poncho':
        return `<path fill="${coat.tone}" d="M27 34h42v4h3v5H24v-5h3z"/>
          <path fill="${shade}" d="M24 40h48v3H24zM38 22h6v3h8v-3h6v2h-4v3H42v-3h-4z"/>
          <path fill="${shine}" d="M28 37h40v2H28z"/>`;
      case 'vest':
      case 'oilcoat':
        return `${collar}<path fill="#67757a" d="M32 24h9v6H30v-3h2zm23 0h9v3h2v3H55z"/>
          <path fill="#c2c7be" d="M32 24h9v2h-9zm23 0h9v2h-9z"/>
          <path fill="${shade}" d="M37 33h8v6h-8zm14 0h8v6h-8z"/>`;
      default:
        return `${collar}<path fill="#fbf2d1" d="M39 26h6v2h-6zm12 0h6v2h-6z"/>`;
    }
  }
  // Fixed locations make a missing layer and a worn one distinguishable.
  // Durability is available on inspection. Only damp clothing gets a drop here.
  const conditionValue = (o) => o.d > 0 ? Math.max(1, Math.round(Stock.clamp(o.d))) : 0;
  function itemGauge(slot, x, y) {
    const o = G.equipped(slot);
    if (!o) return '';
    const wet = Stock.clothing(o) && o.w >= 0.5;
    const name = escapedText(Stock.defs[o.i].name);
    const description = [parts[slot], name, wet && Stock.wetLabel(o.w)].filter(Boolean).join(' · ');
    return `<g data-slot="${slot}" transform="translate(${x} ${y})">
      <title>${description}</title>
      <rect width="26" height="23" fill="#21383e"/>
      <image href="${Icons.url(o.lit ? 'litTorch' : o)}" x="${wet ? 0 : 2}" y="${wet ? 2 : 0}" width="${wet ? 18 : 22}" height="${wet ? 18 : 22}" style="image-rendering:pixelated"/>
      ${wet ? '<g data-channel="wetness" transform="translate(15 5) scale(.66)">' + ItemStatus.drop(o.w) + '</g>' : ''}
    </g>`;
  }
  function trends(c, feel = G.comfort(c)) {
    return {
      heat: c.heatRate > 0 && S.heat < 100 ? 1 : c.heatRate < 0 && S.heat > 0 ? -1 : 0,
      wet: feel.wetting ? 1 : feel.drying ? -1 : 0,
    };
  }
  function portrait(c) {
    const heat = S.heat;
    const core =
      heat <= 20
        ? '#a9b9ff'
        : heat < 40
          ? '#84c7e6'
          : heat < 60
            ? '#c5dbd9'
            : heat < 80
              ? '#f2ca84'
              : '#ef9c58';
    const wet = Math.max(S.damp, c.wetLayer);
    const skin = colour(S.damp, heat < 40 ? '#b8ced1' : '#e4ae85');
    const hat = fabric('head'),
      mask = fabric('face'),
      coat = fabric('body'),
      feet = fabric('feet');
    const change = trends(c);
    function gauge(x, value, ink, icon, direction) {
      const h = Math.round((41 * Stock.clamp(value)) / 100);
      const arrow = direction > 0 ? 'M2 6L7 1l5 5H9v4H5V6z'
        : direction < 0 ? 'M2 5l5 5 5-5H9V1H5v4z' : 'M3 4h8v3H3z';
      return (
        '<g transform="translate(' +
        x +
        ' 0)" fill="' +
        ink +
        '" data-gauge="' + icon + '" data-trend="' + (direction > 0 ? 'up' : direction < 0 ? 'down' : 'steady') + '">' +
        '<path d="' + arrow + '" fill="' + (direction ? ink : '#789493') + '"/>' +
        '<rect x="4" y="12" width="5" height="41" fill="#3b5050"/>' +
        '<rect x="4" y="' +
        (53 - h) +
        '" width="5" height="' +
        h +
        '"/>' +
        '<path d="M1 12h2v1H1zm0 10h2v1H1zm0 10h2v1H1zm0 10h2v1H1zm0 10h2v1H1z"/>' +
        '<path transform="translate(0 55) scale(.54)" fill="none" stroke="' +
        ink +
        '" stroke-width="3" d="' +
        paths[icon] +
        '"/></g>'
      );
    }
    return `<svg class="body-reading" viewBox="-15 0 126 73" aria-hidden="true" shape-rendering="crispEdges">
      <path fill="#102128" d="M-15 0h126v73H-15z"/>
      <path stroke="#283e42" d="M20 17h56M20 37h56M20 57h56"/>
      ${gauge(11, heat, core, 'heat', change.heat)}${gauge(72, wet, '#74d6ed', 'water', change.wet)}
      <g stroke="none">
      <path fill="#08151a" d="M30 66h36v3H30z"/>
      <path fill="${skin}" d="M41 8h14v8h-2v3h-3v5h-5v-5h-2v-3h-2z"/>
      ${headwear(hat)}
      <path fill="#1e2e30" d="M44 12h2v2h-2zm7 0h2v2h-2z"/>
      ${respirator(mask)}
      <path fill="${skin}" d="M26 38h6v6h-2v2h-4zm38 0h6v8h-4v-2h-2z"/>
      <path fill="${colour(S.damp, '#81938d')}" d="M36 40h24v8h-1v11h-9V47h-4v12h-9V48h-1z"/>
      ${footwear(skin, feet)}
      <g data-colour="${coat?.id || ''}">
      <path fill="${coat?.tone || '#b9b5a6'}" d="M40 20h16v2h6v3h3v5h3v6h2v5h-7v-4h-2v-5h-2v6h2v6H35v-6h2v-6h-2v5h-2v4h-7v-5h2v-6h3v-5h3v-3h6z"/>
      <path opacity=".28" fill="#193039" d="M55 23h4v15h2v6h-6zM35 28h2v9h-2zm4 8h6v5h-6zm12 0h6v5h-6z"/>
      ${trim(coat)}
      ${G.equipped('wrist') ? '<g data-slot="wrist"><path fill="#112329" d="M63 39h7v4h-7z"/><path fill="#ffdb94" d="M65 39h3v3h-3z"/></g>' : ''}
      ${G.equipped('radio') ? '<g data-slot="radio"><path fill="#0a1a22" d="M36 26h8v11h-8zm1-5h2v5h-2z"/><path fill="#89bcb0" d="M37 28h6v3h-6z"/><path fill="#697983" d="M38 33h4v1h-4z"/></g>' : ''}
      </g>
      <path fill="${core}" d="M43 19h10v2H43z"/>
      ${itemGauge('head', -14, 1)}
      ${itemGauge('body', -14, 25)}
      ${itemGauge('feet', -14, 49)}
      ${itemGauge('face', 84, 1)}
      ${itemGauge('waist', 84, 25)}
      ${itemGauge('hand', 84, 49)}
      </g></svg>`;
  }
  function hud(c) {
    const toggle = $('#body-view'),
      mini = $('#mini'),
      panel = $('#body-icon');
    const feel = G.comfort(c);
    const map = !!opts.miniMap;
    mini.hidden = !map;
    panel.hidden = map;
    const worn = Object.keys(parts).map((slot) => {
      const item = G.equipped(slot);
      if (!item) return slot === 'feet' ? 'Bare feet' : '';
      return [
        parts[slot],
        Stock.shade(item)?.name,
        Stock.defs[item.i].name,
        Stock.clothing(item) && Stock.wetLabel(item.w),
      ]
        .filter(Boolean)
        .join(' ');
    });
    const change = trends(c, feel);
    const title = map
      ? 'Show body warmth and wetness'
      : [feel.warmth, warmthTrend(c), feel.moisture,
          change.wet > 0 ? 'Getting wetter' : change.wet < 0 ? 'Drying' : 'Wetness steady',
          ...worn, 'Tap to inspect layers'].filter(Boolean).join(' · ');
    const flip = toggle.querySelector('.view-flip');
    if (flip) flip.hidden = !map;
    toggle.title = title;
    toggle.setAttribute('aria-label', title);
    if (map) Paint.atlas(mini, G, true);
    else {
      const reading = portrait(c);
      if (panel._art !== reading) {
        panel._art = reading;
        panel.innerHTML = reading;
      }
    }
    const bonus = $('#comfort-gain');
    bonus.textContent = feel.walkSaving
      ? '−' + feel.walkSaving + '% walk cost'
      : c.shivering
        ? 'Energy loss'
        : !feel.dry
          ? 'Dry off'
          : 'Warm up';
    bonus.className = feel.walkSaving ? 'good' : c.shivering ? 'warn' : 'cool';
  }
  // Show the effective insulation that feeds Journey.conditions.
  // Separate the recoverable losses from wear and water.
  function insulation(o, includeTotal = true) {
    const now = Stock.effective(o, 'warm');
    const dry = Stock.effective({ ...o, w: 0 }, 'warm');
    const mended = Stock.effective({ ...o, w: 0, d: 100 }, 'warm');
    if (!mended) return '';
    const benefits = includeTotal ? ['+' + now + ' warmth'] : [];
    if (dry > now) benefits.push('Damp −' + (dry - now));
    if (mended > dry) benefits.push('Wear −' + (mended - dry));
    return benefits.join(' · ');
  }
  function contribution(o) {
    const details = [insulation(o, false)];
    if (Stock.leaky(o)) details.push('Leaky seams');
    else if (Stock.waterproof(o)) details.push('Waterproof');
    if (Stock.hardSoles(o)) details.push('Hard soles');
    const filter = Stock.effective(o, 'filter');
    if (filter) details.push(filter + '% filtration');
    const strength = Stock.effective(o, 'kg');
    if (strength) details.push('+' + strength + ' kg carry');
    if (Stock.effective(o, 'light') && (Stock.defs[o.i].slot === 'head' || o.lit)) details.push('Light');
    return details.filter(Boolean).join(' · ');
  }
  function slotRow(slot) {
    const o = G.equipped(slot),
      label = parts[slot];
    if (!o)
      return uncovered[slot]
        ? '<div class="body-slot uncovered">' + tag(label) + uncovered[slot] + '</div>'
        : '';
    const info = contribution(o);
    const { colour, label: state } = ItemStatus.state(o);
    const value = conditionValue(o);
    const warmth = Stock.effective(o, 'warm');
    const insulates = Stock.defs[o.i].stats?.warm || o.bonuses?.warm;
    return `<button class="body-slot" data-slot="${slot}" data-a="gear:${o.n}">
      ${picture(o)}
      <span class="layer-info">
        <span class="layer-title">${tag(label)}<strong>${itemName(o)}</strong>
          ${insulates ? '<span data-channel="warmth">+' + warmth + ' warmth</span>' : ''}
        </span>
        <span class="layer-condition">
          <span class="layer-wear">
            <span class="layer-label">Condition</span>
            ${ItemStatus.condition(o)}
            <span class="layer-meter" role="meter" data-channel="condition" data-value="${value}"
              aria-label="Condition" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${value}"
              aria-valuetext="${state}" style="--remaining:${value}%;--ink:${colour}"></span>
          </span>
          ${ItemStatus.moisture(o)}
        </span>
        ${info ? '<small>' + info + '</small>' : ''}
      </span>
    </button>`;
  }
  function panel(c) {
    const feel = G.comfort(c);
    const air = HomeLife.air(G, S.p);
    const trend = feel.drying ? 'Drying off' : feel.wetting ? 'Getting wetter' : '';
    return (
      '<div class="body-detail"><div class="body-summary">' +
      portrait(c) +
      '<div>' +
      tag('Skin') +
      ItemStatus.wet(S.damp, G.moisture(S.damp)) +
      G.moisture(S.damp) +
      (trend ? '<small>' + trend + '</small>' : '') +
      '</div><div>' +
      tag('Warmth') +
      '+' +
      G.stat('warm') +
      '</div>' +
      btn('bodyView', opts.miniMap ? 'Show figure' : 'Minimap', 'small') +
      '</div>' +
      '<div class="body-layers">' +
      Object.keys(parts).map(slotRow).join('') +
      '</div></div>' +
      (air && !air.hole ? line('Indoors', air.temp + '°C · ' + air.humidity + '% humidity') : '') +
      '<p class="comfort-note ' +
      (feel.walkSaving ? 'good' : '') +
      '">' +
      (feel.walkSaving
        ? 'Walking costs ' +
          feel.walkSaving +
          '% less energy. Sleep restores ' +
          feel.sleepBonus +
          '% more energy and health.'
        : !feel.dry
          ? 'Dry your skin and clothing to spend less energy walking and fight illness during sleep.'
          : 'Warm up to save energy walking. Snug sleep under cover or near heat adds 25% to recovery.') +
      '</p>'
    );
  }
  return { hud, panel, portrait, insulation, trends };
})();
