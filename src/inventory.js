'use strict';

// Scope 0 shows everything carried. Negative IDs are hands and pockets.
// Positive IDs open an individual bag here or in the current stash.
let openBagId = 0,
  packingPanel = '';

function volume(ml) {
  return ml / 1000 + ' L';
}
function itemCount(n) {
  return n + (n === 1 ? ' item' : ' items');
}
// Nicknames travel with physical objects. Hands and pockets are immutable
// shared definitions, so each save keeps a separate label for those slots.
function containerLabel(o) {
  if (!o) return '';
  const value = o.virtual ? S.slotNames?.[o.n] : o.nickname;
  return typeof value === 'string' ? value.slice(0, 24) : '';
}
function namedContainer(title, o) {
  const label = containerLabel(o);
  return title + (label ? ' · ' + escapedText(label) : '');
}
function plainName(name) {
  return name.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
}
function storeName(f) {
  return namedContainer(Paint.here(G, lootP), f);
}
function bagName(bag, items = S.bag) {
  if (bag.virtual) return namedContainer(bag.name, bag);
  const same = items.some((o) => o.n !== bag.n && o.i === bag.i);
  return namedContainer(defs[bag.i].name + (same ? ' #' + bag.n : ''), bag);
}
function containerIcon(f) {
  if (f.k === 'clothesRack') return 'clothesRack';
  if (f.k === 'bag' || f.k === 'suitcase') return 'pack';
  if (f.k === 'medkit') return 'bandage';
  if (f.k === 'toolbox') return 'toolkit';
  return 'storeBox';
}
function renameButton(id) {
  return btn(
    'rename:' + id,
    svg('pencil') + '<span>Rename</span>',
    'small edit-name',
    false,
    'Rename container'
  );
}
function renameContainer(id, place = lootP, afterRename = null) {
  const f = place >= 0 ? G.get(place) : null;
  const o = id === 'store' ? f : G.item(id) || f?.items?.find((a) => a.n === id);
  if (!o || (o !== f && !G.isBag(o))) return;
  const panel = ui.firstElementChild;
  const stored = o === f || f?.items?.includes(o);
  const type = o === f ? Paint.here(G, place) : o.virtual ? o.name : defs[o.i].name;
  const dialog = document.createElement('dialog');
  dialog.className = 'panel nameplate';
  dialog.setAttribute('aria-labelledby', 'nameTitle');
  dialog.innerHTML =
    '<form method="dialog"><header>' +
    packingIcon(o === f ? containerIcon(f) : o) +
    '<div>' +
    tag('Rename container') +
    '<h2 id="nameTitle">' +
    type +
    '</h2></div></header>' +
    '<label for="containerName">Secondary name</label>' +
    '<input id="containerName" maxlength="24" autocomplete="off" placeholder="e.g. ' +
    (f?.k === 'clothesRack' ? 'By the stove' : 'Medical supplies') +
    '">' +
    text('The original name stays visible. Leave this blank to remove the label.') +
    '<div class="row"><button type="button">Cancel</button><button class="primary" type="submit" value="save">Save name' +
    svg('check') +
    '</button></div></form>';
  const field = dialog.querySelector('input');
  field.value = containerLabel(o);
  dialog.querySelector('[type=button]').onclick = () => dialog.close();
  dialog.addEventListener('keydown', (e) => e.stopPropagation());
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (dialog.returnValue !== 'save' || panel !== ui.firstElementChild) return;
    const name = field.value.trim().replace(/\s+/g, ' ');
    const refresh =
      afterRename || (() => inventory(selected, place, currentTab, true, openBagId, packingPanel));
    if (Coop.active)
      return CrewPacking.send(
        { op: 'rename', n: o === f ? 0 : o.n, p: stored ? place : -1, value: name },
        refresh
      );
    // The same physical object can move between the pack and world storage.
    const target = o.virtual ? (S.slotNames ??= {}) : o;
    const key = o.virtual ? o.n : 'nickname';
    if (o.testSupply && name !== containerLabel(o)) delete o.testSupply;
    if (name) target[key] = name;
    else delete target[key];
    if (stored) G.change(place, f);
    refresh();
    queueSave();
  });
  document.body.append(dialog);
  dialog.showModal();
  field.select();
}
function itemName(o, items = S.bag) {
  const normal = G.isBag(o)
    ? bagName(o, items)
    : Landmarks.itemName(o) || (o.dish && escapedText(o.dish)) || defs[o.i].name;
  return (o.protected ? '<span class="keepsake" title="Protected">★</span> ' : '') + normal;
}
function itemPlace(o, items) {
  if (o.displaySlot) return 'On display · ' + o.displaySlot;
  const parent = o.bagId && G.container(o.bagId, items);
  if (parent) return bagName(parent, items) + (G.worn(o) ? ' · Active' : '');
  return G.worn(o) ? 'Equipped' : items === S.bag ? 'Slung' : 'Stored';
}
function packingIcon(slot) {
  if (!slot?.virtual || !slot.hand) return picture(slot);
  const item = G.contents(slot)[0];
  const right = slot.i === 'rightHand';
  const art = Icons.grip(right, item);
  const side = right ? ' hand-right' : ' hand-left';
  const state = item ? ' occupied' : ' free';
  return (
    '<img class="pixel hand-grip' +
    side +
    state +
    '" src="' +
    art +
    '" draggable="false" alt="' +
    (item ? 'Holding ' + defs[item.i].name : 'Empty hand') +
    '">'
  );
}
function bagMeter(bag, items) {
  const { used, capacity } = G.bagLoad(bag, items);
  if (bag.hand) {
    const full = G.contents(bag, items).length > 0;
    return (
      '<b>' +
      (full ? '1 / 1' : 'Free') +
      ' · ' +
      volume(full ? used : capacity) +
      '</b><i><u style="width:' +
      (full ? 100 : 0) +
      '%"></u></i>'
    );
  }
  return (
    '<b>' +
    used / 1000 +
    ' / ' +
    volume(capacity) +
    '</b>' +
    '<i><u style="width:' +
    min(100, (100 * used) / capacity) +
    '%"></u></i>'
  );
}
function loadBar() {
  const { ratio, kg, maxKg } = G.load();
  return (
    '<div class="capacity ' +
    (ratio > 0.92 ? 'warn' : '') +
    '"><span>' +
    (ratio > 1 ? 'Overloaded' : 'Carried') +
    '</span><b>' +
    kg +
    ' / ' +
    maxKg +
    ' kg</b><i><u style="width:' +
    min(100, ratio * 100) +
    '%"></u></i></div>'
  );
}
function bagSummary(bag, items = S.bag) {
  const contents = G.contents(bag, items);
  const inside = [...new Set(contents.map((a) => itemName(a, items)))];
  const hint = inside.slice(0, 3).join(', ') + (inside.length > 3 ? '…' : '');
  return (
    '<div class="bag-summary"><div class="capacity"><span>' +
    itemCount(contents.length) +
    ' · ' +
    G.grams(G.bundle(bag, items)) / 1000 +
    ' kg packed</span>' +
    bagMeter(bag, items) +
    '</div>' +
    (hint || (bag.virtual ? 'Empty' : 'This bag is empty.')) +
    '</div>'
  );
}
// Keep one real, individually transferable piece at the front of each test
// stack. Player deposits and contents of stored bags are always independent.
function groupedSupply(o) {
  return o.testSupply && !o.bagId && !o.protected && !o.personal && !o.studied && !o.nickname;
}
function supplyRows(items, f, counts = new Map()) {
  if (!f?.testStash || items !== f.items) return items;
  return items.filter((o) => {
    if (!groupedSupply(o)) return true;
    const count = counts.get(o.i) || 0;
    counts.set(o.i, count + 1);
    return !count;
  });
}
function bagRail(f) {
  const choice = (id, title, info, icon = '') =>
    btn(
      'openbag:' + id,
      (icon ? packingIcon(icon) : '') +
        '<span><b class="container-type">' +
        title +
        '</b>' +
        tag(info) +
        '</span>',
      (id === openBagId ? 'current ' : '') + (id < 0 ? 'hasBag fixed' : icon ? 'hasBag' : '')
    );
  const slots = G.slots()
    .map((o) => choice(o.n, bagName(o), bagMeter(o, S.bag), o))
    .join('');
  const bags = (items) =>
    items
      .filter((o) => G.isBag(o))
      .map((o) =>
        choice(o.n, (items !== S.bag ? 'Stored · ' : '') + bagName(o, items), bagMeter(o, items), o)
      )
      .join('');
  return (
    '<nav class="bag-rail" aria-label="Open a bag, pocket or hand">' +
    choice(0, 'All carried', itemCount(S.bag.length)) +
    bags(S.bag) +
    slots +
    (f ? bags(supplyRows(f.items, f)) : '') +
    '</nav>'
  );
}
const traitNames = (o) => o.traits.map((k) => escapedText(Traits.label(k))).join(' · ');
function qualitiesPanel(o) {
  if (!o.traits?.length) return '';
  const uses = Traits.hints(o);
  const benefits = Traits.describe(o);
  return (
    '<div class="material-qualities">' +
    '<b>' +
    traitNames(o) +
    '</b>' +
    (benefits.length ? '<p>' + benefits.map(escapedText).join(' · ') + '</p>' : '') +
    (uses.length
      ? tag('Useful for') + uses.map((s) => '<small>' + escapedText(s) + '</small>').join('')
      : '') +
    '</div>'
  );
}
// Keep names on garments and their possible inputs so two otherwise
// identical pieces can be distinguished without opening their details.
function inventoryColour(o) {
  return Stock.colourRelevant(o) ? colourTag(o) : '';
}
function itemRow(o, items, count = 0) {
  const bag = G.isBag(o);
  const info = [];
  const allCarried = items === S.bag && !G.item(openBagId);
  if (items === S.bag && G.worn(o) && defs[o.i].cat === 'Wear')
    info.push('Equipped · ' + caps(defs[o.i].slot));
  else if (allCarried) info.push(itemPlace(o, items));
  if (bag) {
    const { used, capacity } = G.bagLoad(o, items);
    info.push(used / 1000 + ' / ' + volume(capacity));
  } else info.push(volume(Stock.volumeOf(o)));
  info.push(G.grams(G.bundle(o, items)) / 1000 + (bag ? ' kg packed' : ' kg'));
  return btn(
    'inspect:' + o.n,
    picture(o.lit ? 'litTorch' : o) +
      '<span>' +
      (count ? '<b class="supply-count">×' + count + '</b> ' : '') +
      itemName(o, items) +
      inventoryColour(o) +
      (o.traits?.length ? '<span class="material-mark">' + traitNames(o) + '</span>' : '') +
      tag(info.map((part) => part.replace(/ (kg|L)\b/, ' $1')).join(' · ')) +
      '</span>' +
      '<span class="dur">' +
      ItemStatus.condition(o) +
      (o.lit
        ? '<span class="burningTag">' + svg('flame') + o.fuel + 'm</span>'
        : o.seal > S.t
          ? '<span class="sealTag">Sealed</span>'
          : '') +
      (o.w >= 0.5 ? ItemStatus.moisture(o) : '') +
      '</span>',
    'entry movable' + (bag ? ' bag-row' : '') + (selected === o.n ? ' sel' : '')
  );
}

function itemActions(o, f) {
  const a = defs[o.i],
    mine = !!G.item(o.n),
    bag = G.isBag(o);
  const items = mine ? S.bag : f.items;
  const full = bag && G.contents(o, items).length;
  const move = btn('moveitem:' + o.n, 'Move', 'repack');
  let actions = '';
  if (bag)
    actions +=
      openBagId === o.n ? mainBtn('additems:' + o.n, 'Add items') : mainBtn('openbag:' + o.n, 'Open bag');
  if (bag && openBagId !== o.n) actions += renameButton(o.n);
  if (mine || G.usableItem(o.n, lootP)) {
    if (o.i === 'manual' && !o.studied) actions += mainBtn('study:' + o.n, 'Study · 90 min');
    if (a.use || o.i === 'mug') actions += supplyControl(o);
  }
  if (!mine) {
    const takeButton = (action, label, off) =>
      actions && !bag ? btn(action, label, '', off) : mainBtn(action, label, off);
    const into = G.item(openBagId);
    if (!into && !bag) {
      const heavy = !G.fits(o, f.items);
      // Changing bags within a cupboard never adds to Mae's carried mass.
      // Keep the same choices available through taps and direct dragging.
      const canRepack = o.bagId || f.items.some((a) => G.isBag(a));
      if (heavy && canRepack) return row(actions, move);
      return row(actions, takeButton('moveitem:' + o.n, heavy ? 'Too heavy' : 'Take into…', heavy));
    }
    const error = G.moveError(o, into, f.items);
    const label = error
      ? G.fits(o, f.items)
        ? 'No room'
        : 'Too heavy'
      : into
        ? 'Take → ' + (escapedText(containerLabel(into)) || bagName(into))
        : 'Carry bag';
    return row(actions, takeButton('take:' + o.n, label, !!error), move);
  }
  if (['radio', 'laptop', 'phone'].includes(o.i)) actions += mainBtn('radio', 'Open radio');
  if (o.i === 'rod') actions += mainBtn('shore', 'Fishing');
  if (CoastLife.placing(o.i))
    actions += mainBtn('coastPlace:' + o.n, 'Set ' + defs[o.i].name.toLowerCase() + '…');
  if (o.i === 'tent' && o.d) actions += mainBtn('campmenu:' + o.n, 'Pitch tent…');
  if (a.stats?.ammo) actions += btn('ammo:' + a.stats.ammo, 'Craft ammo');
  if (a.burn)
    actions += o.lit
      ? mainBtn('extinguish:' + o.n, 'Snuff torch')
      : mainBtn('ignite:' + o.n, 'Light torch', !!G.ignitionError(o));
  if (a.slot && a.slot !== 'tool' && !bag) {
    const label = a.slot === 'hand' ? (G.worn(o) ? 'Lower' : 'Wield') : G.worn(o) ? 'Remove' : 'Wear';
    actions += a.burn ? btn('equip:' + o.n, label) : mainBtn('equip:' + o.n, label);
  }
  actions += move;
  if (f) {
    const inside = openStashBag(f);
    actions += inside
      ? btn('moveto:' + o.n + ':' + inside.n, 'Store → ' + bagName(inside, f.items))
      : btn('store:' + o.n, full ? 'Store bag' : 'Store');
  }
  if (a.slot && o.d < 99) {
    const need = G.repairCost(o);
    actions += btn(
      'repair:' + o.n,
      (Stock.leaky(o) ? 'Repair seams' : 'Repair') + ' · 1 ' + defs[Object.keys(need)[0]].name,
      '',
      !G.ingredients(need, o)
    );
  }
  if (
    a.slot &&
    !Stock.waterproof(o) &&
    !Stock.rainShell(o) &&
    !(o.seal > S.t) &&
    G.ingredients({ [G.treatment(o)]: 1 })
  )
    actions += btn('treat:' + o.n, 'Seal · 1 ' + defs[G.treatment(o)].name);
  if (a.recycle && !full && !G.reserved(o)) actions += btn('strip:' + o.n, 'Strip');
  if (!f) actions += btn('drop:' + o.n, full ? 'Drop bag' : 'Drop');
  return row(actions);
}

// Moving a bundle out of an inner bag into an ancestor has no extra volume
// cost. Both touch choices and the drag preview show the resulting free space.
function bagProjection(dest, to, size, parents) {
  const { used, capacity } = G.bagLoad(dest, to);
  const after = used + (parents.includes(dest) ? 0 : size);
  return { after, capacity };
}

// A waterproof outer bag also shelters everything in smaller bags.
function packingCover(bag, items) {
  if (!bag.virtual && Stock.waterproof(bag)) return 'Waterproof';
  if (G.bagShield(bag, items)) return bag.virtual ? 'Covered' : 'Outer cover';
  if (bag.virtual && !bag.hand && Stock.leaky(G.equipped('body'))) return 'Leaky seams';
  return bag.virtual ? 'Exposed' : 'Not waterproof';
}

// Both the Move picker and the Add items list use the actual transfer checks.
// In particular an inner bag may have space but its outer bag may be full.
function packingChoice(o, dest, from, to, adding) {
  const error = G.moveError(o, dest, from, to);
  const size = G.packedVolume(o, from);
  const bag = dest && bagProjection(dest, to, size, G.parents(o, from));
  const remaining = dest?.hand ? 'One item' : bag && volume(bag.capacity - bag.after) + ' left';
  const name = adding
    ? itemName(o, from) + inventoryColour(o)
    : dest
      ? bagName(dest, to)
      : to === S.bag
        ? 'Sling by strap'
        : storeName(G.get(lootP));
  const info = adding
    ? itemPlace(o, from) + ' · ' + volume(size) + ' → ' + remaining
    : bag
      ? remaining + ' · ' + packingCover(dest, to)
      : to === S.bag
        ? 'Carry as a separate bag'
        : 'Outside your inventory';
  const target = dest?.n ?? (to === S.bag ? 0 : 'store');
  return btn(
    'moveto:' + o.n + ':' + target,
    (adding ? picture(o) : dest ? packingIcon(dest) : svg(to === S.bag ? 'up' : 'back')) +
      '<span>' +
      name +
      tag(error || info) +
      (adding ? carryHint(o, from, to) : '') +
      '</span>' +
      (error ? '' : svg(adding ? 'plus' : 'next')),
    'entry',
    !!error
  );
}
function openStashBag(f) {
  return openBagId > 0 ? f?.items?.find((a) => a.n === openBagId && G.isBag(a)) : null;
}

// A carried bag selected in the rail takes priority. Otherwise the biggest
// separately slung bag is Mae's main pack. Keep a full pack in the same
// position with the reason it can't take the item.
function quickDestinations(o, from) {
  const offered = G.containers();
  const bags = offered.filter((a) => !a.virtual);
  const bySize = (a, b) => effective(b, 'litres') - effective(a, 'litres');
  const main =
    bags.find((a) => a.n === openBagId) ||
    bags.filter((a) => !a.bagId).sort(bySize)[0] ||
    bags.sort(bySize)[0];
  if (G.isBag(o)) offered.push(null);
  const preferred = main || (G.isBag(o) ? null : offered.find((a) => !G.moveError(o, a, from)) || offered[0]);
  return [preferred, ...offered.filter((a) => a !== preferred)];
}

// A click in the same place should confirm the first choice. Keep it outside
// the scrolling list so a crowded bag rail can't push it away from the pointer.
function quickTake(o, f, x, y) {
  const [preferred, ...others] = quickDestinations(o, f.items);
  const choice = (bag) => packingChoice(o, bag, f.items, S.bag, false);
  const dialog = document.createElement('dialog');
  dialog.className = 'quick-pack';
  dialog.setAttribute('aria-labelledby', 'quick-item');
  const title =
    '<div class="quick-head"><div id="quick-item">Take ' +
    itemName(o, f.items) +
    inventoryColour(o) +
    carryHint(o, f.items, S.bag) +
    '</div>' +
    '<button class="quick-close" aria-label="Cancel transfer">' +
    svg('close') +
    '</button></div>';
  const main = '<div class="quick-main">' + choice(preferred) + '</div>';
  const more = '<div class="quick-others">' + others.map(choice).join('') + '</div>';
  // At either edge let the list expand away from the selected item.
  dialog.innerHTML =
    y > innerHeight / 2 ? title + more + main : y < 110 ? main + title + more : title + main + more;
  $('.inventory').append(dialog);
  const target = dialog.querySelector('.quick-main button');
  dialog.addEventListener('keydown', (e) => e.stopPropagation());
  dialog.addEventListener('click', (e) => {
    e.stopPropagation();
    const button = e.target.closest('button');
    if (button?.disabled) return;
    if (!button) {
      const box = dialog.getBoundingClientRect();
      if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)
        dialog.close();
      return;
    }
    dialog.close();
    if (!button.dataset.a || mode !== 'loot') return;
    // An incoming world update may have replaced the fixture object.
    if (G.get(lootP)?.items?.some((item) => item.n === o.n)) respond(button.dataset.a);
    else if (Coop.active) inventory(0, lootP, currentTab, true);
  });
  dialog.showModal();
  // Position from the actual button bounds, including wrapped names and the
  // current font size. Keyboard users can also press Enter to confirm it.
  const place = () => {
    if (!dialog.open) return;
    const b = target.getBoundingClientRect(),
      r = dialog.getBoundingClientRect();
    dialog.style.left = max(0, min(innerWidth - r.width, x + r.left - b.left - b.width / 2)) + 'px';
    dialog.style.top = max(0, min(innerHeight - r.height, y + r.top - b.top - b.height / 2)) + 'px';
  };
  place();
  window.addEventListener('resize', place);
  dialog.addEventListener(
    'close',
    () => {
      window.removeEventListener('resize', place);
      dialog.remove();
    },
    { once: true }
  );
  if (!target.disabled) target.focus({ preventScroll: true });
}

function installItemSelection(pool, f) {
  const list = $('.item-list');
  let last = null;
  function select(row, item) {
    selected = item.n;
    list.querySelector('.sel')?.classList.remove('sel');
    $('.bag-inspect.active')?.classList.remove('active');
    row.classList.add('sel');
    $('.inventory .right').innerHTML = inventoryDetail(item, f, '');
  }
  const lookup = (row) => pool.find((o) => o.n === Number(row.dataset.a.split(':')[1]));
  list.addEventListener('focusin', (e) => {
    if (!e.target.matches('.movable:focus-visible')) return;
    const o = lookup(e.target);
    if (o && o.n !== selected) select(e.target, o);
  });
  const clear = () => {
    last = null;
  };
  const panel = list.closest('.inventory');
  panel.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0 || !list.contains(e.target)) clear();
  });
  list.addEventListener('pointerup', () => {
    if (panel.classList.contains('dragging')) clear();
  });
  list.addEventListener('scroll', clear);
  list.addEventListener('pointercancel', clear);
  list.addEventListener('pointermove', (e) => {
    if (e.buttons && last && Math.hypot(e.clientX - last.x, e.clientY - last.y) > 12) clear();
  });
  list.addEventListener('click', (e) => {
    const row = e.target.closest('.movable');
    if (!row || !e.detail || e.button !== 0) return clear();
    const o = lookup(row);
    if (!o) return;
    // Keep the actual row in place through the first inspection. Replacing
    // the whole inventory here would discard the second native click.
    e.stopPropagation();
    Sound.unlock();
    const now = { o, x: e.clientX, y: e.clientY, t: e.timeStamp };
    const twice = last?.o === o && now.t - last.t <= 440 && Math.hypot(now.x - last.x, now.y - last.y) <= 24;
    last = twice ? null : now;
    if (!twice) return select(row, o);
    if (!G.item(o.n)) return quickTake(o, f, now.x, now.y);
    if (f) return transferItem(o.n, openStashBag(f)?.n ?? 'store');
    if (G.isBag(o)) return respond('openbag:' + o.n);
    respond('moveitem:' + o.n);
  });
}

function packingOptions(o, items, f) {
  const adding = packingPanel === 'additems';
  const group = (list) => {
    const source = !adding && list === S.bag ? G.containers() : supplyRows(list, f);
    const candidates = source.filter((a) => {
      if (a === o) return false;
      if (adding) return a.bagId !== o.n && !G.worn(a) && !G.parents(o, items).includes(a);
      return G.isBag(a) && a.n !== o.bagId && !G.parents(a, list).includes(o);
    });
    const choices = candidates.map((a) =>
      adding ? packingChoice(a, o, list, items, true) : packingChoice(o, a, items, list, false)
    );
    if (!adding && (list !== items || o.bagId) && (list !== S.bag || G.isBag(o)))
      choices.push(packingChoice(o, null, items, list, false));
    if (!choices.length) return '';
    const where =
      list === S.bag
        ? tag(adding ? 'Carried' : items !== S.bag ? 'Take into' : 'Move to')
        : tag(storeName(f));
    return (
      where +
      (adding ? '' : carryHint(o, items, list)) +
      '<div class="pack-grid' +
      (!adding && choices.length <= 4 ? ' targets' : '') +
      '">' +
      choices.join('') +
      '</div>'
    );
  };
  const choices =
    adding && f && items === S.bag ? group(f.items) + group(S.bag) : group(S.bag) + (f ? group(f.items) : '');
  const detail = adding
    ? bagMeter(o, items)
    : volume(G.packedVolume(o, items)) + ' · ' + G.grams(G.bundle(o, items)) / 1000 + ' kg';
  return (
    '<div class="itemtop pack-title">' +
    picture(o.lit ? 'litTorch' : o) +
    '<div>' +
    tag(
      adding
        ? 'Add items to'
        : items !== S.bag
          ? 'Take from ' + storeName(f)
          : 'Move from ' + itemPlace(o, items)
    ) +
    '<h3>' +
    itemName(o, items) +
    '</h3>' +
    inventoryColour(o) +
    '</div>' +
    btn('inspect:' + o.n, adding ? 'Done' : 'Cancel', 'small') +
    '</div>' +
    '<div class="capacity"><span>' +
    (adding ? 'Packed' : 'Item size & weight') +
    '</span>' +
    detail +
    '</div>' +
    '<div class="scroll pack-options">' +
    (choices || text('There are no other items available. Remove worn gear before packing it.')) +
    '</div>'
  );
}
function findTransfer(n, id) {
  const f = lootP < 0 ? null : G.get(lootP);
  if (lootP >= 0 && (!f?.items || f.cargo || f.k === 'clothesRack')) return;
  const find = (key) => G.item(key) || f?.items?.find((a) => a.n === key);
  const o = find(n),
    dest = id && id !== 'store' ? find(id) : null;
  if (!o || o.virtual || (id && id !== 'store' && !dest)) return;
  const from = G.item(n) ? S.bag : f.items;
  const to = id === 'store' || (dest && !G.item(id)) ? f?.items : S.bag;
  if (!to) return;
  const unchanged = from === to && (o.bagId || null) === (dest?.n || null);
  return { o, dest, from, to, unchanged };
}
function transferItem(n, id, dragged = false) {
  const move = findTransfer(n, id);
  if (!move) {
    if (Coop.active) {
      note('An item or container has moved.', 'warn');
      inventory(0, lootP, currentTab, true);
    }
    return;
  }
  if (move.unchanged) return;
  const { o, dest, from, to } = move;
  if (Coop.active) {
    const location = (list) => (list === S.bag ? -1 : lootP);
    return CrewPacking.send(
      { op: 'transfer', n, dest: dest?.n ?? 0, from: location(from), to: location(to) },
      (ok) => {
        if (ok) showTransfer(n, id, dragged, from !== to);
        else inventory(selected, lootP, currentTab, true);
      }
    );
  }
  let ok;
  if (from === to) ok = G.moveItem(o, dest, from, to);
  else if (to === S.bag) ok = G.take(lootP, n, dest);
  else ok = G.stash(lootP, o, dest);
  if (!ok) return;
  if (from === to) {
    if (from !== S.bag) G.change(lootP, G.get(lootP));
    Sound.play('pack');
  }
  queueSave();
  showTransfer(n, id, dragged, from !== to);
}
function recoverLostPack(first) {
  const p = lootP;
  if (mode !== 'loot' || p < 0) return;
  const refresh = () => {
    if (G.lostPack(p)) inventory(0, p, 'All', true, 0);
    else play();
  };
  if (Coop.active) return CrewPacking.send({ op: 'recoverPack', p, n: first }, refresh);
  if (G.recoverPack(p, first)) {
    queueSave();
    refresh();
  }
}
function showTransfer(n, id, dragged, moved) {
  const adding = !dragged && packingPanel === 'additems';
  inventory(adding ? id : moved ? 0 : n, lootP, currentTab, true, openBagId, adding ? packingPanel : '');
  if (!adding) {
    const chip = $('.inventory [data-drop="' + id + '"]');
    if (chip) {
      chip.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      chip.classList.add('received');
    }
  }
}

function slotDetail(bag) {
  const c = G.conditions();
  return (
    '<div class="scroll"><div class="itemtop">' +
    packingIcon(bag) +
    '<div>' +
    tag(bag.hand ? 'In hand' : 'Clothing') +
    '<h3>' +
    bagName(bag) +
    '</h3></div></div>' +
    bagSummary(bag) +
    line('Rain', bag.hand ? 'Exposed' : c.rainproof ? 'Covered' : c.leaky ? 'Leaky seams' : 'Exposed') +
    line('Shallows', !bag.hand && c.waders ? 'Covered' : 'Exposed') +
    text(
      bag.hand
        ? 'Each hand holds one item. A bag in your hand can still hold other items. Keep paper and electronics in a dry bag when it rains.'
        : c.leaky
          ? 'Rain seeps into this pocket. Patch your jacket with a canvas strip or put sensitive items in a dry bag.'
          : 'Wear a waterproof coat to keep this pocket dry in rain. Waders protect it in the shallows.'
    ) +
    '</div><div class="foot">' +
    mainBtn('additems:' + bag.n, bag.hand ? 'Hold item' : 'Add items', bag.hand && !!G.contents(bag).length) +
    '</div>'
  );
}

function inventoryDetail(o, f, picker) {
  if (!o) return text('Select an item to inspect or move it.');
  const location = G.item(o.n) ? null : f;
  if (picker) return packingOptions(o, location?.items || S.bag, f);
  if (o.virtual) return slotDetail(o);
  return (
    '<div class="scroll">' +
    itemDesc(o, location) +
    HistoryBook.details(o, location) +
    CoastLife.itemInfo(o) +
    HomeLife.item(o, location) +
    Restoration.item(o, location) +
    '</div><div class="foot">' +
    itemActions(o, f) +
    '</div>'
  );
}

function inventory(
  n = 0,
  p = -1,
  filter = 'All',
  keep = false,
  scope = keep ? openBagId : 0,
  picker = '',
  typing = false
) {
  const loot = p !== -1,
    f = loot ? G.get(p) : null;
  if (loot && (!f?.items || f.cargo)) return play();
  if (f?.k === 'clothesRack') return Clothes.open(p);
  if (f) G.freshen(f);
  lootP = p;
  const bag = scope ? G.item(scope) || f?.items.find((a) => a.n === scope) : null;
  const stored = bag && !G.item(scope);
  const items = stored ? f.items : S.bag;
  openBagId = bag ? scope : 0;
  currentTab = filter;
  const continueAdding = picker === 'additems' && packingPanel === picker;
  packingPanel = picker;

  const searchable = S.testKit && (!loot || f.testStash);
  const search = searchable && (keep || typing) ? $('#supplyQuery')?.value || '' : '';
  const query = search.trim().toLowerCase();
  const matches = (a) => {
    if (filter !== 'All' && filter !== defs[a.i].cat) return false;
    return (
      !query ||
      [defs[a.i].name, a.dish, a.nickname, Landmarks.itemName(a)].some(
        (name) => typeof name === 'string' && name.toLowerCase().includes(query)
      )
    );
  };

  // Worn clothing belongs to Mae, never to the open bag. Keep these
  // exact pieces selectable after the equip action clears their bagId.
  const wearing = [];
  const carried = S.bag.filter((a) => {
    if (!matches(a)) return false;
    if (defs[a.i].cat === 'Wear' && G.worn(a)) {
      wearing.push(a);
      return false;
    }
    if (bag && !stored) return a.bagId === bag.n;
    return true;
  });
  const counts = new Map();
  let outside = !loot
    ? []
    : stored
      ? G.contents(bag, f.items)
      : supplyRows(f.items, f, counts).filter((a) => !a.bagId);
  if (f?.testStash)
    outside = outside.filter(matches).sort((a, b) => defs[a.i].name.localeCompare(defs[b.i].name));
  const carriedFirst = bag && !stored;
  const pool = carriedFirst ? [...carried, ...outside] : [...outside, ...carried];
  const wornFirst = filter === 'Wear' && !loot;
  if (wornFirst) pool.unshift(...wearing);
  else pool.push(...wearing);
  const first = stored ? outside[0] : carriedFirst && filter === 'All' ? carried[0] || outside[0] : pool[0];
  const o = (bag && n === bag.n ? bag : pool.find((a) => a.n === n)) || first || (query ? pool[0] : bag);
  selected = o?.n || 0;
  // The open container stays above the scrolling rows, even in filtered views.
  const lost = f?.k === 'bag' && G.lostPack(p);
  const summary = bag
    ? '<div class="bag-tools container-top">' +
      btn(
        'inspect:' + bag.n,
        packingIcon(bag) +
          '<span>' +
          bagName(bag, items) +
          tag(
            itemCount(G.contents(bag, items).length) +
              ' · ' +
              G.grams(G.bundle(bag, items)) / 1000 +
              ' kg · ' +
              packingCover(bag, items)
          ) +
          '</span>',
        'bag-inspect' + (bag === o ? ' active' : '')
      ) +
      renameButton(bag.n) +
      btn(
        'additems:' + bag.n,
        svg('plus') + (bag.hand ? '<span>Hold item</span>' : '<span>Add items</span>'),
        'small add-contents',
        !!bag.hand && !!G.contents(bag).length,
        bag.hand ? 'Hold item' : 'Add items'
      ) +
      '</div>'
    : f
      ? '<div class="container-top store-top" data-drop="store">' +
        picture(containerIcon(f)) +
        '<div><b>' +
        storeName(f) +
        '</b>' +
        tag(
          itemCount(f.testStash || lost ? f.items.length : outside.length) +
            ' · ' +
            G.grams(f.items) / 1000 +
            ' kg · ' +
            (Stock.storageDamp(f) ? 'Damp storage' : 'Dry storage')
        ) +
        '</div>' +
        (lost ? btn('recoverPack:' + f.items[0].n, 'Recover all', 'small primary') : layoutLink(p)) +
        renameButton('store') +
        '</div>'
      : '';
  const lootList = !loot
    ? ''
    : (f.relief && !stored
        ? text(
            'Neighbours refill this chest on their rounds every three days if empty. Moving it ends deliveries.'
          )
        : '') +
      (bag && !stored ? '<div class="sub">' + tag(storeName(f) + ' · ' + outside.length) + '</div>' : '') +
      outside.map((a) => itemRow(a, f.items, groupedSupply(a) ? counts.get(a.i) : 0)).join('') +
      (outside.length
        ? ''
        : text(
            query || filter !== 'All'
              ? 'No matching supplies here.'
              : stored
                ? 'This bag is empty.'
                : 'Empty. Leave items here to pick up later.'
          ));
  const wornList = wearing.length
    ? '<div class="wearing-now"><div class="sub">' +
      tag('Wearing now · ' + wearing.length) +
      '</div>' +
      wearing.map((a) => itemRow(a, S.bag)).join('') +
      '</div>'
    : '';
  const ownList =
    (!carriedFirst
      ? '<div class="sub">' +
        tag('Carried · ' + carried.length) +
        btn('weather', svg('water') + 'Protection', 'small') +
        '</div>'
      : '') +
    (carried.map((a) => itemRow(a, S.bag)).join('') ||
      text(
        query
          ? 'No matching items carried.'
          : filter !== 'All'
            ? wearing.length
              ? 'No spare clothing here.'
              : 'No items in this category.'
            : bag
              ? 'Empty. Choose Add items to put something here.'
              : 'Nothing carried.'
      ));
  const rows =
    (!loot && !query && filter === 'Aid'
      ? btn('aid', 'First aid · ' + round(S.hp) + ' health ' + svg('next'), 'entry')
      : '') +
    (wornFirst ? wornList + ownList : (carriedFirst ? ownList + lootList : lootList + ownList) + wornList);
  const list = summary + '<div class="scroll item-list">' + rows + '</div>';
  if (typing) {
    // Keep the input, caret and phone keyboard mounted while the list changes.
    const pane = $('.item-list');
    pane.innerHTML = rows;
    pane.scrollTop = 0;
    for (const row of pane.querySelectorAll('.bag-row')) row.dataset.drop = row.dataset.a.split(':')[1];
    $('.inventory .right').innerHTML = inventoryDetail(o, f, '');
    return;
  }
  const title = loot ? Paint.here(G, p) : 'Inventory';
  const header =
    '<header>' +
    picture(f ? containerIcon(f) : 'pack') +
    '<div>' +
    tag(loot ? G.location() : 'Mae · Field kit') +
    '<h2>' +
    title +
    '</h2></div>' +
    loadBar() +
    (bag && f ? layoutLink(p) : '') +
    btn('clothes', svg('clothes') + 'Clothes' + key('T'), 'clothes-link', false, 'Change clothes (T)') +
    btn('effects', svg('effects') + 'Effects' + key('K'), 'effect-link', false, 'Effects (K)') +
    closeBtn() +
    '</header>';
  const tabs =
    !loot || f.testStash
      ? tabList(
          catList.map((k) => [k, k]),
          'invtab',
          filter
        )
      : '';
  const scroll = keep ? $('.bag-rail')?.scrollLeft : null;
  show(
    loot ? 'loot' : 'pack',
    header + bagRail(f) + packingHint(loot) + tabs + split(list, inventoryDetail(o, f, picker)),
    'wide inventory' + (picker ? ' choosing' : ''),
    keep
  );
  installPackingDrag();
  if (searchable) {
    const field = document.createElement('input');
    field.type = 'search';
    field.id = 'supplyQuery';
    field.placeholder = 'Find item';
    field.setAttribute('aria-label', loot ? 'Find carried or stored items' : 'Find carried items');
    field.value = search;
    field.hidden = !!picker;
    field.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && field.value) e.stopPropagation();
    });
    field.addEventListener('input', () => inventory(0, p, filter, false, scope, '', true));
    $('.inventory .tabs').prepend(field);
  }
  // A search can reveal any item in the active category on the next keypress.
  if (!picker) installItemSelection(searchable ? [...S.bag, ...(f?.items || [])] : pool, f);
  const rail = $('.bag-rail');
  rail.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || e.deltaX || rail.scrollWidth <= rail.clientWidth) return;
      const before = rail.scrollLeft;
      rail.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 18 : 1);
      if (before !== rail.scrollLeft) e.preventDefault();
    },
    { passive: false }
  );
  if (wearing.includes(o)) {
    const pane = $('.item-list');
    const visible = pane.getBoundingClientRect();
    const row = pane.querySelector('.wearing-now .sel')?.getBoundingClientRect();
    if (row?.height) {
      if (row.top < visible.top) pane.scrollTop += row.top - visible.top;
      else if (row.bottom > visible.bottom) pane.scrollTop += row.bottom - visible.bottom;
    }
  }
  if (scroll != null) rail.scrollLeft = scroll;
  else $('.bag-rail .current')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  // Rebuilding the pane after a tap resets horizontal scrolling. Keep the
  // selected category reachable, including the last tab on a narrow screen.
  $('.inventory .tabs .on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  if (!continueAdding && $('.right .scroll')) $('.right .scroll').scrollTop = 0;
  if (Coop.active) CrewPacking.remember();
}
