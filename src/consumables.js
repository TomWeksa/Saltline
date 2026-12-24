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

// Loot can be compared in place. Using a supply still requires carrying it.
function supplyControl(o, carried) {
  const d = defs[o.i],
    after = G.previewUse(o);
  if (!after) return carried ? mainBtn('use:' + o.n, d.use, d.cat === 'Aid' && !o.d) : '';
  const meters = useMeters(o, after);
  if (!carried) return '<div class="stored-use">' + tag('If used') + meters + '</div>';
  const unneeded = d.use === 'Treat' && !needsTreatment(after);
  return btn(
    'use:' + o.n,
    '<span class="use-verb">' + (unneeded ? 'No need' : d.use + svg('next')) + '</span>' + meters,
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
    picture(o.i) +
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

// Commit once, before drawing feedback. In co-op the host rolls for illness
// and returns the resulting meters before the animation starts.
function useSupply(o, firstAid) {
  if (!o || (firstAid && defs[o.i].use !== 'Treat')) return;
  const control = ui.querySelector('[data-a="' + (firstAid ? 'heal:' : 'use:') + o.n + '"]');
  if (!control || control.disabled) return;
  // Stay in this filter and container. Prefer the next matching serving,
  // otherwise the row occupying the same position in the refreshed list.
  const visible = $$('.item-list .movable').map((row) => Number(row.dataset.a.split(':')[1]));
  const at = visible.indexOf(o.n);
  const alternatives = [...visible.slice(at + 1), ...visible.slice(0, at).reverse()];
  const next = alternatives.find((n) => G.item(n)?.i === o.i) ?? alternatives[0] ?? openBagId;
  function resume() {
    if (firstAid) return aidPanel(true);
    inventory(next, lootP, currentTab, true);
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
    return CrewPacking.send({ op: 'use', n: o.n }, (ok) => {
      if (!ok) return firstAid ? aidPanel(true) : inventory(o.n, lootP, currentTab, true);
      animateSupply(control, firstAid, before, resume);
    });
  }
  if (!G.use(o) || finish()) return;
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
      resume();
    }, 240);
  }
  draw(started);
}
