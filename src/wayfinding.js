'use strict';

// Reading a post gives bearings without extending the survey or setting a pin.
function showWayfinding(p) {
  if (!G.visible(p) || range(S.p, p) > 1) return;
  const sign = G.get(p);
  const { landmarks, home } = G.world;
  if (sign?.action !== 'wayfinding' || !landmarks) return;
  const { column, band } = sign;
  const district = Tales.districts[column];
  const arrows = { N: '↑', NE: '↗', E: '→', SE: '↘', S: '↓', SW: '↙', W: '←', NW: '↖' };

  // The two older stops are the road junctions, not the notebooks inside
  // buildings. A radio bearing alone doesn't make a stop a visited place.
  function stopAt(row, col = column) {
    if (col < 0 || col >= 7) return null;
    if (row >= 0) return landmarks[row * 7 + col];
    const site = 4 * col + (row === -2 ? 2 : 0);
    return {
      p: home[site],
      name: Tales.sites[site][0],
      description: row === -2 ? 'Quayside market' : Districts.industries[col],
    };
  }

  function board(stop) {
    const { p: q, n, name, description } = stop;
    const bearing = North.direction(p, q);
    const steps = max(10, round(Coast.dist(p, q) / 10) * 10);
    const region = North.region(G.world, q) || district;
    const label =
      '<span><strong>' +
      escapedText(name) +
      '</strong>' +
      tag(escapedText(region) + ' · ' + bearing + ' · about ' + steps + ' steps') +
      '<small>' +
      escapedText(description) +
      '</small>' +
      (stop.store ? tag('Manifest · ' + escapedText(North.cargoLabel(stop))) : '') +
      '</span>';
    const arrow = '<b class="good" aria-hidden="true">' + arrows[bearing] + '</b>';
    if (G.visible(q) && (n == null || S.landmarks?.includes(n)))
      return btn('point:' + q, arrow + label + svg('pin') + 'Chart', 'entry');
    return '<div class="entry">' + arrow + label + '</div>';
  }

  const here = stopAt(band);
  let signs = '';
  if (here.store) {
    signs += section(
      'Freight manifest',
      text(escapedText(North.cargoLabel(here))) +
        line(escapedText(here.store), (here.locked ? 'Locked · ' : '') + Coast.names[here.cabinet]) +
        '<small>Listed before the flood. Other salvagers may have been here.</small>'
    );
  }
  if (band < 2) {
    const ahead = [stopAt(band + 1)];
    if (band === -2) ahead.push(stopAt(0));
    signs += section('Inland road', ahead.map(board).join(''));
  }
  if (band >= 0) {
    // As in Coast.buildRoads, a cross-link belongs to its eastern end.
    const roads = [],
      country = [];
    for (const col of [column - 1, column + 1]) {
      const next = stopAt(band, col);
      if (!next) continue;
      const east = col > column ? next : here;
      (band === 0 || east.crossLink ? roads : country).push(board(next));
    }
    if (roads.length) signs += section('Side roads', roads.join(''));
    if (country.length) signs += section('Across country', country.join(''));
  }
  if (band > -2) signs += section('Towards the coast', board(stopAt(band - 1)));

  const location = North.region(G.world, p) || district;
  show(
    'wayfinding',
    heading(escapedText(here.name), 'Road sign · ' + escapedText(location), 'compass') +
      '<div class="scroll">' +
      signs +
      '<p class="fine">Distances are from this post. Allow extra steps for bends and crossings. Visit a place to mark it on your chart.</p></div>' +
      row(mainBtn('play', 'Keep walking')),
    'guide'
  );
}
