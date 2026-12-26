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

function roadListing({ id, anchor, district, bearing }) {
  const { name, icon } = Landmarks.info(id);
  const hints = {
    diner: 'Hot food · Bring tinned fish',
    net: 'Internet café · Terminals and charging',
    mill: 'Saw bench · Kiln and treatment bath',
    hospital: 'Emergency care · Outpatient entrance',
    power: 'District supply · Turbine house',
    rescue: 'Mountain shelter · Across the runway',
  };
  const label =
    picture(icon) +
    '<span><strong>' +
    escapedText(name) +
    '</strong>' +
    tag(escapedText(district) + ' · ' + bearing) +
    '<small>' +
    hints[id] +
    '</small></span>';
  return Landmarks.posted(G, id) || G.visible(anchor)
    ? btn('point:' + anchor, label + svg('pin') + 'Chart', 'entry')
    : '<div class="entry">' + label + '</div>';
}

// One tab per person actually met. The paper, handwritten notes and trust
// belong to this traveller, even in a shared world.
function roadContacts(selected, action) {
  if (!G.world.services) return;
  const surname = (id) => Landmarks.info(id).person.split(' ').at(-1);
  const entries = roadStops(S.p)
    .filter((stop) => S.contacts[stop.id]?.met)
    .sort((a, b) => surname(a.id).localeCompare(surname(b.id)));
  const stop = entries.find((s) => s.id === selected) || entries[0];
  const id = stop?.id;
  if (action === 'save') {
    const field = $('#address-note');
    if (mode !== 'contacts' || !field || field.dataset.id !== id || selected !== id) return;
    const cmd = { op: 'service', key: 'addressNote', id, value: field.value };
    const finish = (ok) => {
      if (!field.isConnected) return;
      if (!ok) return note('Could not save this entry.', 'warn');
      if (field.value === cmd.value) $('.address-status').textContent = 'Saved';
      if (!Coop.active) queueSave();
    };
    if (Coop.active) Coop.send(cmd, finish);
    else finish(Landmarks.perform(G, cmd));
    return;
  }
  const tabs = entries
    .map(({ id: code }) =>
      btn('contacts:' + code, surname(code), 'address-tab' + (id === code ? ' current' : ''))
    )
    .join('');
  const rings = '<div class="address-rings" aria-hidden="true">' + '<i></i>'.repeat(6) + '</div>';
  let content = '';
  if (stop) {
    const local = Landmarks.info(id),
      record = Landmarks.entry(G, id),
      trust = Stock.clamp(Landmarks.trust(G, id) | 0, 0, 3);
    const needs = record.repairs
      .map(({ label, req }) => {
        const pieces = Object.entries(req).map(([i, n]) => n + ' × ' + defs[i].name);
        return '<li><b>' + escapedText(label) + '</b> · ' + escapedText(pieces.join(', ')) + '</li>';
      })
      .join('');
    const role = escapedText(local.role) + ' · ' + escapedText(Landmarks.hours(id));
    content =
      '<div class="address-top"><figure><canvas width="48" height="48" aria-hidden="true"></canvas><figcaption>Day ' +
      escapedText(record.day) +
      '</figcaption></figure><div><h3>' +
      escapedText(local.person) +
      '</h3><strong>' +
      escapedText(local.name) +
      '</strong><small>' +
      role +
      '</small><span class="address-stamp">' +
      (Landmarks.present(G, id) ? 'On duty' : 'Away') +
      '</span></div></div>' +
      '<div class="address-route">' +
      btn('point:' + stop.anchor, svg('pin') + 'Chart') +
      '<b>' +
      escapedText(stop.district) +
      '</b><small>' +
      escapedText(stop.bearing) +
      '</small></div>' +
      '<div class="address-rows"><div><h4>Daily trade</h4><strong>' +
      escapedText(record.order) +
      '</strong><small>Returns · ' +
      escapedText(record.reward) +
      '</small><p>' +
      escapedText(record.request) +
      '</p></div>' +
      '<div><h4>Trust · ' +
      trust +
      ' / 3</h4><b class="address-rating" aria-hidden="true">' +
      '★'.repeat(trust) +
      '☆'.repeat(3 - trust) +
      '</b><small>' +
      escapedText(record.gift) +
      '</small><p>' +
      (record.received
        ? 'Collected'
        : trust === 3
          ? 'Collect at the counter.'
          : 'Help with work or deliveries.') +
      '</p></div></div>' +
      (needs ? '<h4>Still to repair</h4><ul>' + needs + '</ul>' : '') +
      '<div class="address-writing"><label for="address-note">My notes</label><span class="address-status" role="status"></span>' +
      btn('contacts:' + id + ':save', 'Save note') +
      '</div>' +
      '<textarea rows="3" maxlength="240" id="address-note" data-id="' +
      id +
      '" placeholder="What to bring next time…"></textarea>';
  } else {
    content =
      '<div class="address-empty">' +
      picture('fieldbook') +
      '<h3>People I’ve met</h3><p>Speak to someone at a staffed counter to start a page. The sign by Home Quay points to the roadside café.</p><p>Bearings from other travellers go on your chart.</p></div>';
  }
  show(
    'contacts',
    heading(
      'Address book',
      'Journal · ' + entries.length + (entries.length === 1 ? ' person' : ' people'),
      'fieldbook'
    ) +
      '<div class="address-leaves">' +
      rings +
      '<div class="address-page">' +
      (tabs ? '<nav aria-label="People met">' + tabs + '</nav>' : '') +
      '<div class="scroll address-sheet">' +
      content +
      '</div></div></div>' +
      row(btn('book', svg('back') + 'Journal'), btn('play', 'Close')),
    'addressbook'
  );
  if (stop) {
    Locals.portrait($('.address-top canvas'), id, true, Landmarks.online(G, id));
    const field = $('#address-note');
    field.value = S.contacts[id].personal || '';
    field.addEventListener('input', () => {
      $('.address-status').textContent = field.value.length + '/240';
    });
  }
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
    signs += section(homeQuay ? 'Roadside café' : 'Nearest service', roadListing(nearby));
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
      row(mainBtn('play', 'Keep walking')),
    'guide'
  );
}
