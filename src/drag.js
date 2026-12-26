'use strict';

// Dragging is a preview. Only release over a valid destination makes a move.
let cancelPackingDrag = () => false;

function packingHint(loot) {
  const touch = document.body.classList.contains('touch-play');
  const f = loot ? G.get(lootP) : null,
    inside = openStashBag(f);
  const twice = touch ? 'Double-tap' : 'Double-click';
  const instruction = packingPanel
    ? packingPanel === 'additems' ? 'Choose an item to add' : 'Choose a destination'
    : loot ? twice + ' to take or store' : twice + ' a packed item to drop it';
  const sort = packingPanel ? '' :
    '<label class="inventory-sort">Sort<select id="inventorySort" aria-label="Sort items">' +
    '<option value="default">Default</option><option value="weight">Weight ↓</option>' +
    '<option value="volume">Volume ↓</option><option value="spoil">Spoil first</option></select></label>';
  return (
    '<div class="packing-hint">' + sort + '<span>' +
    instruction +
    '</span>' +
    (loot
      ? '<div data-drop="' +
        (inside?.n ?? 'store') +
        '">' +
        svg('store') +
        '<span>Drop to store</span><strong>' +
        (inside ? bagName(inside, f.items) : storeName(f)) +
        '</strong></div>'
      : '') +
    '</div>'
  );
}

// Count nested items and liquid in vessels. Keep the arithmetic in grams
// so the preview and the carry limit agree at the last gram.
function carryProjection(o, from, to) {
  const grams = G.grams(G.bundle(o, from));
  const replaced = from !== to && to === S.bag && G.isBag(o) && G.equipped('bag');
  const delta = from === to ? 0 : to === S.bag ? grams - (replaced ? Stock.mass(replaced) : 0) : -grams;
  const current = G.grams(S.bag);
  // Packing or storing an equipped hauling belt also removes its bonus.
  const limit = G.maxKg - (G.worn(o) ? effective(o, 'kg') : 0);
  const total = (current + delta) / 1000;
  const sign = delta < 0 ? '−' : '+';
  const change = delta ? sign + Math.abs(delta) / 1000 + ' kg' : 'No change';
  const load = total + ' / ' + limit + ' kg';
  return { delta, load, text: change + ' → ' + load, ratio: total / limit };
}

function carryHint(o, from, to) {
  const result = carryProjection(o, from, to);
  return '<small class="carry-hint' + (result.ratio > 1 ? ' warn' : '') + '">' + result.text + '</small>';
}

function installPackingDrag() {
  const panel = $('.inventory');
  const rail = panel.querySelector('.bag-rail');
  for (const target of panel.querySelectorAll('.bag-rail button, .bag-row, .bag-inspect')) {
    target.dataset.drop = target.dataset.a.split(':')[1];
  }
  if (packingPanel === 'moveitem') {
    for (const choice of panel.querySelectorAll('.right [data-a^="moveto:"]')) {
      choice.dataset.drop = choice.dataset.a.split(':')[2];
    }
  }
  // A normal vertical swipe should still scroll the list. Only take over
  // touch scrolling once a held item lifts off the row.
  panel.addEventListener(
    'touchmove',
    (e) => {
      if (panel.classList.contains('dragging') && e.cancelable) e.preventDefault();
    },
    { passive: false }
  );
  panel.addEventListener('contextmenu', (e) => {
    if (e.target.closest('.movable, .drag-title')) e.preventDefault();
  });
  panel.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' && !e.isPrimary) return cancelPackingDrag();
    const row = e.target.closest('.movable, .drag-title');
    if (!row || !e.isPrimary || e.button !== 0) return;
    cancelPackingDrag();
    beginPackingDrag(e, row, panel, rail);
  });
}

// Browsers can send a click to the capture owner even after a long drag.
function ignoreReleaseClick() {
  const guard = new AbortController();
  const clear = () => guard.abort();
  const opts = { capture: true, signal: guard.signal };
  document.addEventListener('pointerdown', clear, opts);
  document.addEventListener(
    'click',
    (e) => {
      if (!e.detail) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      clear();
    },
    opts
  );
  setTimeout(clear, 500);
}

function beginPackingDrag(start, row, panel, rail) {
  const n = row.classList.contains('drag-title') ? selected : Number(row.dataset.a.split(':')[1]);
  const source = findTransfer(n, 0);
  if (!source) return;
  const touch = TouchWorld.direct(start);
  const events = new AbortController();
  const opts = { signal: events.signal };
  const targets = new Map();
  const size = G.packedVolume(source.o, source.from);
  const massKg = G.grams(G.bundle(source.o, source.from)) / 1000;
  const meter = panel.querySelector('header .capacity');
  const meterValue = meter.querySelector('b');
  const original = meterValue.textContent;
  const before = min(100, G.load().ratio * 100);
  const inbound = carryProjection(source.o, source.from, S.bag);
  const stored = lootP >= 0 && carryProjection(source.o, source.from, G.get(lootP).items);
  let x = start.clientX,
    y = start.clientY,
    ghost,
    hint,
    weight,
    hover,
    timer,
    frame;

  function lift() {
    if (events.signal.aborted || !row.isConnected) return;
    row.setPointerCapture(start.pointerId);
    row.classList.add('lifted');
    panel.classList.add('dragging');
    const { o, from } = source;
    ghost = document.createElement('div');
    ghost.className = 'packing-ghost';
    ghost.setAttribute('aria-hidden', 'true');
    ghost.innerHTML =
      picture(o.lit ? 'litTorch' : o) +
      '<span>' +
      itemName(o, from) +
      '<small></small><small class="carry-hint"></small></span>';
    hint = ghost.querySelector('small');
    weight = ghost.querySelector('.carry-hint');
    document.body.append(ghost);
    const parents = G.parents(o, from);
    for (const chip of panel.querySelectorAll('[data-drop]')) {
      if (chip.dataset.a?.startsWith('moveto:') && n !== selected) continue;
      const key = chip.dataset.drop;
      const id = key === 'store' ? key : Number(key);
      const move = findTransfer(n, id);
      if (!move || chip === row) continue;
      const { dest, to, unchanged } = move;
      const error = unchanged ? 'Already here.' : G.moveError(o, dest, from, to);
      let name = dest ? bagName(dest, to) : id === 'store' ? storeName(G.get(lootP)) : G.isBag(o) ? 'Equip bag' : 'Equipped bag';
      name = plainName(name);
      if (!error && dest) {
        const { after, capacity } = bagProjection(dest, to, size, parents);
        name += ' · ' + volume(capacity - after) + ' left · ' + packingCover(dest, to);
        chip.style.setProperty('--filled', (after / capacity) * 100 + '%');
      }
      if (!error && to !== S.bag && G.roofGap(lootP)) name += ' · Under a roof gap';
      targets.set(chip, { id, name, error, unchanged, impact: to === S.bag ? inbound : stored });
      chip.classList.add(error ? 'blocked' : 'available');
    }
    preview();
  }

  function preview() {
    const target = document.elementFromPoint(x, y)?.closest('[data-drop]');
    if (target !== hover || !hint.textContent) {
      hover?.classList.remove('drop-hover');
      hover = target;
      const choice = targets.get(hover);
      if (choice) hover.classList.add('drop-hover');
      hint.textContent = choice ? choice.error || '→ ' + choice.name : volume(size) + ' · Choose a container';
      ghost.classList.toggle('refused', !!choice?.error);
      // A loose find initially previews taking it. Repacking carried gear
      // changes no weight until the player points at an external container.
      const impact = choice?.unchanged ? null : choice?.impact || (source.from !== S.bag ? inbound : null);
      weight.textContent = impact ? impact.text : massKg + ' kg';
      const after = impact ? min(100, impact.ratio * 100) : before;
      const over = impact && impact.ratio > 1;
      weight.classList.toggle('warn', !!over);
      meterValue.textContent = impact ? impact.load : original;
      meter.classList.toggle('projecting', !!impact);
      meter.classList.toggle('over-limit', !!over);
      meter.style.setProperty('--before-load', min(before, after) + '%');
      meter.style.setProperty('--after-load', max(before, after) + '%');
      meter.style.setProperty('--change-load', impact?.delta < 0 ? 'var(--good)' : 'var(--gold)');
    }
    // Leave the destination and its projected capacity visible.
    const edge = rail.getBoundingClientRect();
    const onRail = y >= edge.top && y <= edge.bottom;
    const left = touch || onRail ? x - ghost.offsetWidth / 2 : x + 16;
    const above = min(y - (touch ? 72 : 12), onRail ? edge.top - 8 : y) - ghost.offsetHeight;
    ghost.style.left = max(6, min(left, innerWidth - ghost.offsetWidth - 6)) + 'px';
    const below = onRail ? edge.bottom + 8 : y + 22;
    ghost.style.top = min(above < 6 ? below : above, innerHeight - ghost.offsetHeight - 6) + 'px';

    // Reach stored bags without releasing the item on a phone.
    const step = x < edge.left + 24 ? -5 : x > edge.right - 24 ? 5 : 0;
    cancelAnimationFrame(frame);
    if (step && onRail && x >= edge.left && x <= edge.right) {
      frame = requestAnimationFrame(() => {
        const before = rail.scrollLeft;
        rail.scrollLeft += step;
        if (rail.scrollLeft !== before) preview();
      });
    }
  }

  function cancel() {
    const active = !!ghost;
    cancelPackingDrag = () => false;
    events.abort();
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    if (active) {
      if (row.hasPointerCapture(start.pointerId)) row.releasePointerCapture(start.pointerId);
      for (const chip of targets.keys()) {
        chip.classList.remove('available', 'blocked', 'drop-hover');
        chip.style.removeProperty('--filled');
      }
      row.classList.remove('lifted');
      panel.classList.remove('dragging');
      meterValue.textContent = original;
      meter.classList.remove('projecting', 'over-limit');
      for (const key of ['--before-load', '--after-load', '--change-load']) meter.style.removeProperty(key);
      ghost.remove();
      ignoreReleaseClick();
    }
    return active;
  }

  cancelPackingDrag = cancel;
  if (touch) timer = setTimeout(lift, 220);
  window.addEventListener('blur', cancel, opts);
  row.addEventListener(
    'lostpointercapture',
    (e) => {
      if (e.target === row && e.pointerId === start.pointerId) cancel();
    },
    opts
  );
  document.addEventListener(
    'pointercancel',
    (e) => {
      if (e.pointerId === start.pointerId) cancel();
    },
    opts
  );
  document.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerId !== start.pointerId) return;
      x = e.clientX;
      y = e.clientY;
      if (ghost) return preview();
      if (Math.hypot(x - start.clientX, y - start.clientY) < (touch ? 9 : 5)) return;
      // A short swipe can finish before the browser starts scrolling. Do
      // not let its synthetic click select the item under the finger.
      if (touch) {
        cancel();
        ignoreReleaseClick();
      } else lift();
    },
    opts
  );
  document.addEventListener(
    'pointerup',
    (e) => {
      if (e.pointerId !== start.pointerId) return;
      const choice = targets.get(document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-drop]'));
      if (!cancel() || !choice || choice.unchanged) return;
      if (choice.error) return note(choice.error, 'warn');
      transferItem(n, choice.id, true);
    },
    opts
  );
}
