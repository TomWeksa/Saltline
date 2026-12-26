'use strict';

// Keep the field HUD's names, icons and colours. The last two meters are
// symptoms, so a smaller value is an improvement.
function useMeter([key, icon, name, colour], current, projected) {
  const start = round(sat(current)),
    end = round(sat(projected));
  const symptom = key === 'sick' || key === 'bleed';
  const harm = end !== start && (symptom ? end > start : end < start);
  return (
    '<span class="use-meter' +
    (harm ? ' harmful' : '') +
    '" data-vital="' +
    key +
    '" style="--meter:' +
    colour +
    ';--now:' +
    start +
    '%;--after:' +
    end +
    '%">' +
    svg(icon) +
    '<span>' +
    name +
    '</span>' +
    '<span class="use-track" aria-hidden="true"></span>' +
    '<span class="use-values"><span>' +
    start +
    '</span><span>→</span><strong>' +
    end +
    '</strong></span></span>'
  );
}

const illnessMeter = ['sick', 'illness', 'Illness', '#cfacdb'];

function useMeters(o, after) {
  const d = defs[o.i];
  const rows = [...bars, ['bleed', 'bleed', 'Bleeding', '#f2775d'], illnessMeter]
    .filter(([key]) => key in after)
    .map((meter) => useMeter(meter, S[meter[0]], after[meter[0]]));
  if (d.risk && !('sick' in after))
    rows.push('<span class="use-risk">' + svg('illness') + pct(d.risk) + ' illness risk</span>');
  return '<span class="use-meters">' + rows.join('') + '</span>';
}

function needsTreatment(after) {
  return Object.keys(after).some((k) => after[k] !== S[k]);
}

// Craft results and open storage use the same preview as the field kit.
function supplyControl(o, action = 'use:' + o.n) {
  const d = defs[o.i],
    mug = o.i === 'mug',
    after = mug ? HomeLife.sipVitals(G, o) : G.previewUse(o);
  if (!after) return mug ? '' : mainBtn(action, d.use, d.cat === 'Aid' && !o.d);
  const meters = useMeters(o, after);
  const unneeded = d.use === 'Treat' && !needsTreatment(after);
  const verb = mug ? 'Drink' : d.use;
  const bonus = Meals.describe(Meals.serving(o), S.meal);
  return btn(
    action,
    '<span class="use-verb">' +
      (unneeded ? 'No need' : verb + svg('next')) +
      '</span>' +
      meters +
      (bonus ? '<span class="meal-preview">' + escapedText(bonus) + '</span>' : ''),
    'primary supply-use',
    unneeded
  );
}

function treatmentButton(o) {
  const d = defs[o.i],
    after = G.previewUse(o);
  const useful = needsTreatment(after);
  return btn(
    'heal:' + o.n,
    picture(o) +
      '<span class="treatment-name">' +
      d.name +
      useMeters(o, after) +
      '</span><b class="use-verb">' +
      (useful ? 'Treat' : 'No need') +
      '</b>',
    'entry treatment',
    !useful
  );
}

function supplySource(n) {
  return mode === 'loot' && !G.item(n) ? lootP : -1;
}

// Commit once, before drawing feedback. In co-op the host rolls for illness
// and returns the resulting meters before the animation starts.
function useSupply(n, firstAid, redraw, action = (firstAid ? 'heal:' : 'use:') + n, p = supplySource(n)) {
  const control = ui.querySelector('[data-a="' + action + '"]');
  if (!control || control.disabled) return;
  const o = G.usableItem(n, p);
  const stack = o && groupedSupply(o) ? o.i : null;
  const place = lootP,
    original = G.get(place)?.k,
    bag = openBagId,
    filter = currentTab;
  function refresh(selected) {
    if (redraw) return redraw();
    if (firstAid) return aidPanel(true);
    // Finishing a loose pile can uncover another container. Return to the
    // pack instead of silently opening the new fixture underneath it.
    const here = original && G.openStorage(place)?.k === original ? place : -1;
    if (stack && here === p)
      selected = G.get(here)?.items?.find((a) => a.i === stack && groupedSupply(a))?.n ?? selected;
    inventory(selected, here, filter, true, bag);
  }
  if (!o || (firstAid && defs[o.i].use !== 'Treat')) {
    note('That supply has moved or is out of reach.', 'warn');
    return refresh(n);
  }
  // Stay in this filter and container. Prefer another serving from this
  // same source, then a neighbouring row. An emptied mug stays selected.
  const visible = $$('.item-list .movable')
    .map((row) => Number(row.dataset.a.split(':')[1]))
    .filter((id) => supplySource(id) === p);
  const at = visible.indexOf(n);
  const alternatives = [...visible.slice(at + 1), ...visible.slice(0, at).reverse()];
  const next =
    o.i === 'mug' ? n : (alternatives.find((id) => G.usableItem(id, p)?.i === o.i) ?? alternatives[0] ?? bag);
  function resume() {
    refresh(next);
    if (redraw || firstAid) return;
    const list = $('.item-list');
    const row = list?.querySelector('.sel');
    if (!row) return;
    const area = list.getBoundingClientRect(),
      bounds = row.getBoundingClientRect();
    if (bounds.top < area.top) list.scrollTop += bounds.top - area.top;
    else if (bounds.bottom > area.bottom) list.scrollTop += bounds.bottom - area.bottom;
  }
  const before = Object.fromEntries([...bars.map(([k]) => k), 'bleed', 'sick'].map((k) => [k, S[k]]));
  if (Coop.active) {
    return CrewPacking.send({ op: 'use', n, p }, (ok) => {
      if (!ok) return refresh(n);
      if (!control.isConnected) return refresh(next);
      animateSupply(control, firstAid, before, resume);
    });
  }
  if (!G.use(o, p)) return refresh(n);
  if (finish()) return;
  animateSupply(control, firstAid, before, resume);
}

function animateSupply(control, firstAid, before, resume) {
  const meters = control.querySelector('.use-meters');
  if (!meters) return resume(); // Hand flare.
  const risk = meters.querySelector('.use-risk');
  if (risk) {
    if (S.sick > before.sick) risk.outerHTML = useMeter(illnessMeter, before.sick, S.sick);
    else risk.textContent = 'No increase in illness';
  }
  const lines = Array.from(meters.querySelectorAll('[data-vital]'), (row) => {
    const key = row.dataset.vital,
      start = round(sat(before[key])),
      end = round(sat(S[key]));
    row.style.setProperty('--after', end + '%');
    const values = row.querySelector('.use-values');
    values.innerHTML = '<strong>' + start + '</strong> / 100';
    return { row, start, end, number: values.firstElementChild };
  });
  const healthBar = firstAid && ui.querySelector('.bar');
  const healthFill = healthBar && healthBar.querySelector('u');
  const healthNumber = healthBar && healthBar.querySelector('span');
  cancelPackingDrag();
  ui.inert = true;
  control.classList.add('consuming');
  control.querySelector('.use-verb').innerHTML = svg('check') + 'Used';
  const started = performance.now(),
    duration = opts.reduce ? 0 : 460;
  function draw(now) {
    if (!control.isConnected) return;
    const progress = duration ? min(1, max(0, (now - started) / duration)) : 1;
    const eased = 1 - (1 - progress) ** 3;
    for (const { row, start, end, number } of lines) {
      const value = start + (end - start) * eased;
      row.style.setProperty('--now', value + '%');
      number.textContent = round(value);
      if (healthBar && row.dataset.vital === 'hp') {
        healthFill.style.width = value + '%';
        healthNumber.textContent = round(value);
        healthBar.style.setProperty('--meter', round(value) > 20 ? bars[0][3] : '#ff5943');
      }
    }
    if (progress < 1) return requestAnimationFrame(draw);
    setTimeout(() => {
      if (!control.isConnected) return;
      ui.inert = false;
      resume();
    }, 240);
  }
  draw(started);
}
