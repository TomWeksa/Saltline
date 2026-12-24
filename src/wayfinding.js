'use strict';

// Directions lead to a yard or public square. They never identify the tile
// behind the counter or mark the interior of the building as seen.
function roadStops(from) {
  return Landmarks.ids
    .map((id) => {
      const { anchor, column } = G.world.services[id];
      const steps = Coast.dist(from, anchor);
      const district = North.region(G.world, anchor) || Tales.districts[column];
      const bearing =
        steps < 5
          ? 'At this stop'
          : North.direction(from, anchor) + ' · about ' + max(10, round(steps / 10) * 10) + ' steps';
      return { id, anchor, steps, district, bearing };
    })
    .sort((a, b) => a.steps - b.steps);
}

function roadListing({ id, anchor, district, bearing }, brief = false) {
  const { name, person, role, icon } = Landmarks.info(id);
  const known = Landmarks.posted(G, id) || G.visible(anchor);
  const hints = {
    diner: 'Bring tinned sprats for chowder. Ask Nell about the road to get a bearing for your chart.',
    net: 'Take a phone or laptop to the internet café. Once the server works, copy all six bearings.',
    mill: 'Bring timber to the saw bench. Add charcoal for kiln drying or resin for weatherproofing.',
    hospital: 'Take cloth to the outpatient desk. Saira can dress a wound even during a power cut.',
    power:
      'Follow the cable trenches to the main turbine house. Restore the pumps, turbine and switchyard to light the district.',
    rescue:
      'Across the runway at White Tor Airstrip, bring a log to dry off or wire and spare parts for the weather mast.',
  };
  const standing =
    known && !brief
      ? tag(
          (Landmarks.present(G, id) ? 'On duty' : 'Away') +
            ' · Trust ' +
            escapedText(Landmarks.trust(G, id)) +
            '/3' +
            (id === 'diner' ? '' : Landmarks.online(G, id) ? ' · Equipment ready' : ' · Repairs needed')
        )
      : '';
  const label =
    picture(icon) +
    '<span><strong>' +
    escapedText(name) +
    '</strong>' +
    tag(escapedText(district) + ' · ' + bearing) +
    '<small>' +
    escapedText(person) +
    (brief ? '' : ' · ' + escapedText(role)) +
    ' · ' +
    Landmarks.hours(id) +
    '</small>' +
    (standing || '<br>') +
    '<small>' +
    hints[id] +
    (brief ? '' : '<br>' + escapedText(Landmarks.order(G, id))) +
    '</small></span>';
  return known
    ? btn('point:' + anchor, label + svg('pin') + 'Chart', 'entry')
    : '<div class="entry">' + label + '</div>';
}

function roadContacts() {
  if (!G.world.services) return;
  const sign = mode === 'wayfinding' ? G.near('wayfinding', 1)?.[0] : null;
  const back =
    sign != null ? btn('act:' + sign, svg('back') + 'Road sign') : btn('fieldbook', svg('back') + 'Life');
  show(
    'contacts',
    heading('Road contacts', 'Day ' + G.day + ' · ' + when(S.t), 'compass') +
      '<div class="scroll">' +
      text('Bearings start where you stand. Survey a stop or get a report to find it on your chart.') +
      roadStops(S.p)
        .map((stop) => roadListing(stop))
        .join('') +
      '</div>' +
      row(back, mainBtn('play', 'Keep walking')),
    'guide'
  );
}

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
  if (G.world.services) {
    const stops = roadStops(p);
    const homeQuay = band === -2 && column === 0;
    const nearby = homeQuay ? stops.find((stop) => stop.id === 'diner') : stops[0];
    signs += section(homeQuay ? 'Roadside café' : 'Nearest service', roadListing(nearby, true));
  }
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
      row(mainBtn('play', 'Keep walking'), G.world.services ? btn('contacts', 'Road contacts') : ''),
    'guide'
  );
}
