'use strict';

// Body temperature is a shared core reading. Fabric colours come from the
// individual items worn now, independent of wet spares in the pack.
const BodyReading = (() => {
  const percent = (n) => Math.round(Stock.clamp(n)) + '%';
  function fabric(slot) {
    const o = G.equipped(slot);
    return o && G.wornClothing(o) && !Stock.waterproof(o) ? o.w || 0 : 0;
  }
  function colour(wet, dry) {
    return wet >= 65 ? '#49bde9' : wet >= 35 ? '#71c5ce' : wet >= 4 ? '#91b7a8' : dry;
  }
  // Bare toes, knitted heels, steel caps and tall waterproof boots keep
  // different silhouettes even when wetness gives them the same tint.
  function footwear(skin) {
    const item = G.equipped('feet');
    if (!item) return '<path fill="' + skin + '" d="M38 59h7v7H35v-3h3zm13 0h7v4h3v3H51z"/>';
    const type = item.i;
    const dry = { boots: '#b87844', waders: '#488582', snowboots: '#788c98', socks: '#f2e4c8' };
    const tone = colour(fabric('feet'), dry[type] || '#98957c');
    const tall = type === 'waders' || type === 'snowboots';
    const ankle = tall ? 47 : 54;
    // Paint the other foot by reflection so the steel toecaps point out.
    const foot =
      type === 'socks'
        ? `<path fill="${tone}" d="M37 57h9v9H34v-3h3z"/>
         <path fill="#96575b" d="M37 58h9v2h-9zm-3 5h4v3h-4z"/>`
        : `<path fill="#16282a" d="M34 ${ankle}h13V67H30v-6h4z"/>
         <path fill="${tone}" d="M35 ${ankle}h11V65H31v-3h4z"/>
         <rect x="34" y="${ankle}" width="13" height="3" fill="${type === 'snowboots' ? '#e6dbc3' : '#59463b'}"/>
         <path fill="#293538" d="M30 65h17v2H30z"/>` +
          (type === 'boots'
            ? '<path fill="#d2d5c9" d="M31 62h7v3h-7zm6-5h5v1h-5zm1 2h4v1h-4z"/>'
            : '<path fill="#98c2bc" d="M36 51h2v9h-2zm-5 11h6v1h-6z"/>');
    return `<g data-footwear="${type}">${foot}<g transform="translate(96 0) scale(-1 1)">${foot}</g></g>`;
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
    const hat = colour(fabric('head'), G.equipped('head') ? '#ba7b4c' : '#745849');
    const coat = colour(fabric('body'), G.equipped('body') ? core : '#b9b5a6');
    function gauge(x, value, ink, icon) {
      const h = Math.round((44 * Stock.clamp(value)) / 100);
      return (
        '<g transform="translate(' +
        x +
        ' 0)" fill="' +
        ink +
        '"><rect x="4" y="8" width="5" height="44" fill="#3b5050"/>' +
        '<rect x="4" y="' +
        (52 - h) +
        '" width="5" height="' +
        h +
        '"/>' +
        '<path d="M1 8h2v1H1zm0 11h2v1H1zm0 11h2v1H1zm0 11h2v1H1zm0 10h2v1H1z"/>' +
        '<path transform="translate(0 55) scale(.54)" fill="none" stroke="' +
        ink +
        '" stroke-width="3" d="' +
        paths[icon] +
        '"/></g>'
      );
    }
    return `<svg class="body-reading" viewBox="0 0 96 72" aria-hidden="true" shape-rendering="crispEdges">
      <path fill="#102128" d="M0 0h96v72H0z"/>
      <path stroke="#283e42" d="M20 17h56M20 37h56M20 57h56"/>
      ${gauge(5, heat, core, 'heat')}${gauge(78, wet, '#74d6ed', 'water')}
      <g stroke="none">
      <path fill="#08151a" d="M30 66h36v3H30z"/>
      <path fill="${skin}" d="M41 8h14v8h-2v3h-3v5h-5v-5h-2v-3h-2z"/>
      <path fill="${hat}" d="M40 7h2V5h3V3h7v2h3v2h1v8h-2v-4H42v4h-2z"/>
      <path fill="#1e2e30" d="M44 12h2v2h-2zm7 0h2v2h-2z"/>
      <path fill="#dfa16a" d="M47 16h3v1h-3z"/>
      <path fill="${skin}" d="M26 38h6v6h-2v2h-4zm38 0h6v8h-4v-2h-2z"/>
      <path fill="${colour(S.damp, '#81938d')}" d="M36 40h24v8h-1v11h-9V47h-4v12h-9V48h-1z"/>
      ${footwear(skin)}
      <path fill="${coat}" d="M40 20h16v2h6v3h3v5h3v6h2v5h-7v-4h-2v-5h-2v6h2v6H35v-6h2v-6h-2v5h-2v4h-7v-5h2v-6h3v-5h3v-3h6z"/>
      <path opacity=".28" fill="#193039" d="M55 23h4v15h2v6h-6zM35 28h2v9h-2zm4 8h6v5h-6zm12 0h6v5h-6z"/>
      <path fill="#374444" d="M40 19h16v3h-3v2h-4v19h-2V24h-4v-2h-3z"/>
      <path fill="${core}" d="M43 19h10v2H43z"/>
      <path fill="#fbf2d1" d="M39 26h6v2h-6zm12 0h6v2h-6z"/>
      ${['head', 'body', 'feet'].map((part, n) => (fabric(part) >= 4 ? '<path fill="#82e1fe" transform="translate(70 ' + (8 + n * 23) + ')" d="M0 0l3 5-1 3h-4l-1-3z"/>' : '')).join('')}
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
    const feet = G.equipped('feet');
    const title = map
      ? 'Show body warmth and wetness'
      : [feel.warmth, feel.moisture, feet ? Stock.defs[feet.i].name : 'Bare feet', 'Tap for minimap'].join(
          ' · '
        );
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
  function panel(c) {
    const feel = G.comfort(c);
    const air = HomeLife.air(G, S.p);
    const detail = (slot, label) => {
      const item = G.equipped(slot);
      if (!item) return slot === 'feet' ? line(label, 'Bare feet') : '';
      const status = Stock.waterproof(item) ? 'Waterproof' : percent(item.w || 0) + ' wet';
      const soles = Stock.hardSoles(item) ? ' · Hard soles' : '';
      return line(label, Stock.defs[item.i].name + '<small>' + status + soles + '</small>');
    };
    return (
      '<div class="body-detail">' +
      portrait(c) +
      '<div>' +
      line('Skin', percent(S.damp) + ' wet') +
      detail('head', 'Head') +
      detail('face', 'Face') +
      detail('body', 'Body') +
      detail('feet', 'Feet') +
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
  return { hud, panel, portrait };
})();
