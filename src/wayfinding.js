'use strict';

// Directions lead to a yard or public square. They never identify the tile
// behind the counter or mark the interior of the building as seen.
function roadStops(from) {
  return Landmarks.ids.map((id) => {
    const { anchor, column } = G.world.services[id];
    const steps = Coast.dist(from, anchor);
    const district = North.region(G.world, anchor) || Tales.districts[column];
    const bearing =
      steps < 5
        ? 'At this stop'
        : North.direction(from, anchor) + ' · about ' + max(10, round(steps / 10) * 10) + ' steps';
    return { id, anchor, district, bearing };
  });
}

// One tab per person actually met. The paper, handwritten notes and trust
// belong to this traveller, even in a shared world.
function roadContacts(selected, action) {
  if (!G.world.services) return;
  const surname = (id) => Landmarks.info(id).person.split(' ').at(-1);
  const stops = roadStops(S.p);
  const entries = stops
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
      '<h3>People I’ve met</h3><p>Speak to someone at a staffed counter to start a page.</p>' +
      '<p>The Last Turn · Roadside café<br>' +
      escapedText(stops.find((place) => place.id === 'diner').bearing) +
      '</p></div>';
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
