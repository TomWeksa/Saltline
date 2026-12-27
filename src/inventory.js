'use strict';

// Scope 0 shows all carried gear, including clothing and the active tool.
// Positive IDs open an individual bag here or in the current stash.
let openBagId = 0,
  packingPanel = '';

function volume(ml) {
  return ml / 1000 + ' L';
}
function itemCount(n) {
  return n + (n === 1 ? ' item' : ' items');
}
function containerLabel(o) {
  if (!o) return '';
  const value = o.nickname;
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
  const type = o === f ? Paint.here(G, place) : defs[o.i].name;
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
    if (o.testSupply && name !== containerLabel(o)) delete o.testSupply;
    if (name) o.nickname = name;
    else delete o.nickname;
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
  return picture(slot);
}
function bagMeter(bag, items) {
  const { used, capacity } = G.bagLoad(bag, items);
  const percent = capacity ? min(100, (100 * used) / capacity) : 0;
  return (
    '<b>' +
    used / 1000 +
    ' / ' +
    volume(capacity) +
    '</b>' +
    '<i data-used="' + used + '" data-capacity="' + capacity + '"><u style="width:' +
    percent +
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
    (hint || 'This bag is empty.') +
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
  const choice = (id, title, info, icon = '', stored = false) =>
    btn(
      'openbag:' + id,
      (icon ? packingIcon(icon) : '') +
        '<span><b class="container-type">' +
        title +
        '</b>' +
        tag(info) +
        '</span>',
      (id === openBagId ? 'current ' : '') + (icon ? 'hasBag ' + (stored ? 'stored' : 'equipped') : '')
    );
  // Only the rows are filtered. Always measure against the owner's complete
  // inventory, including items hidden by the current category or search.
  const equipped = G.containers();
  const bags = (rows, items) => rows
    .filter((o) => G.isBag(o))
    .map((o) => choice(
      o.n, (items === S.bag ? '' : 'Stored · ') + bagName(o, items), bagMeter(o, items), o, items !== S.bag
    )).join('');
  return (
    '<nav class="bag-rail" aria-label="Equipped and stored bags">' +
    choice(0, 'All carried', 'Bags ' + equipped.length + ' / ' + G.bagLimit) +
    bags(equipped, S.bag) +
    (f ? bags(supplyRows(f.items, f), f.items) : '') +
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
// Sort display copies only. Item serial order controls crafting, recoveries
// and the next serving offered by a grouped workshop stack.
let itemSort = 'default';
function spoilMinutes(o, f) {
  return Stock.defs[o.i].hours ? Math.ceil((Stock.hours(o) * o.d * 0.6) / (f ? G.storageRate(f) : 1)) : Infinity;
}
function sortedItems(rows, items, f = null) {
  if (itemSort === 'default') return rows;
  const rank = (o) => {
    if (itemSort === 'spoil') return spoilMinutes(o, f);
    if (itemSort === 'volume') return -G.packedVolume(o, items);
    return -G.grams(G.bundle(o, items));
  };
  return rows.map((o) => ({ o, score: rank(o) })).sort((a, b) => a.score - b.score).map(({ o }) => o);
}
function itemRow(o, items, count = 0) {
  const bag = G.isBag(o);
  const info = [];
  const allCarried = items === S.bag && !G.item(openBagId);
  if (items === S.bag && G.worn(o) && defs[o.i].cat === 'Wear')
    info.push('Equipped · ' + caps(defs[o.i].slot));
  else if (allCarried) info.push(itemPlace(o, items));
  if (o.folded) info.push('Folded sample');
  if (o.i === 'cell') info.push(cellLevel(o));
  if (Stock.cellDevice(o)) info.push(G.hasCell(o) ? 'Cell ' + devicePowerLabel(o) : 'No cell');
  if (itemSort === 'spoil' && defs[o.i].hours) {
    const left = spoilMinutes(o, items === S.bag ? null : G.get(lootP));
    info.push(!left ? 'Spoiled' : left < 60 ? left + ' min left' : Math.floor(left / 60) + ' h left');
  }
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
  if (bag && openBagId !== o.n) {
    actions += mainBtn('openbag:' + o.n, 'Open bag') + renameButton(o.n);
  } else if (bag && (f || G.containers().length > 1)) actions += mainBtn('additems:' + o.n, 'Add items');
  if (mine || G.usableItem(o.n, lootP)) {
    if (o.i === 'manual' && !o.studied) actions += mainBtn('study:' + o.n, 'Study · 90 min');
    if (a.hours && o.d === 0) {
      const protectedItem = G.reserved(o, items);
      actions += btn('destroySpoiled:' + o.n, protectedItem ? 'Protected · spoiled' : 'Destroy spoiled item', 'spoil-destroy', protectedItem);
    } else if (a.use || o.i === 'mug') actions += supplyControl(o);
  }
  if (!mine) {
    const takeButton = (action, label, off) =>
      actions && !bag ? btn(action, label, '', off) : mainBtn(action, label, off);
    const into = pickupBag(o, items);
    const error = G.moveError(o, into, items);
    const verb = bag ? 'Equip bag' : 'Take';
    const label = error || (into ? verb + ' · ' + (escapedText(containerLabel(into)) || bagName(into)) : verb);
    const repack = (!bag && G.containers().length > 1) || o.bagId || f.items.some((a) => a !== o && G.isBag(a));
    return row(actions, takeButton('take:' + o.n, label, !!error), repack ? move : '');
  }
  if (o.i === 'cell' && o.d && Stock.cellCharge(o) < 100 && !G.reserved(o)) {
    const station = G.nearby(1).find(([p, fixture]) => fixture.k === 'charger' && G.chargerAt(p) && fixture.items.length < 2);
    if (station) {
      const [p, fixture] = station;
      const socket = fixture.items.some((a) => a.socket === 1) ? 2 : 1;
      actions += mainBtn('insertCell:' + p + ':' + socket + '-' + o.n, 'Charge in slot ' + socket);
    }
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
  if (a.slot && a.slot !== 'tool' && a.slot !== 'bag') {
    const label = a.slot === 'hand' ? (G.worn(o) ? 'Lower' : 'Wield') : G.worn(o) ? 'Remove' : 'Wear';
    actions += a.burn ? btn('equip:' + o.n, label) : mainBtn('equip:' + o.n, label);
  }
  if (!bag && (f || G.containers().length > 1)) actions += move;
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
  if (Stock.waterproof(bag)) return 'Waterproof';
  return G.bagShield(bag, items) ? 'Outer cover' : 'Not waterproof';
}

// Both the Move picker and the Add items list use the actual transfer checks.
// In particular an inner bag may have space but its outer bag may be full.
function packingChoice(o, dest, from, to, adding) {
  const error = G.moveError(o, dest, from, to);
  const size = G.packedVolume(o, from);
  const bag = dest && bagProjection(dest, to, size, G.parents(o, from));
  const remaining = bag && volume(bag.capacity - bag.after) + ' left';
  const name = adding
    ? itemName(o, from) + inventoryColour(o)
    : dest
      ? bagName(dest, to)
      : to === S.bag
        ? 'Equip bag'
        : storeName(G.get(lootP));
  const info = adding
    ? itemPlace(o, from) + ' · ' + volume(size) + ' → ' + remaining
    : bag
      ? remaining + ' · ' + packingCover(dest, to)
      : to === S.bag
        ? 'Keep the contents together'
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

// An open carried bag is an explicit destination. In All carried or
// inside a stored bag, choose the first equipped bag with enough room.
function pickupBag(o, items) {
  if (G.isBag(o)) return null;
  const selectedBag = G.item(openBagId);
  return G.isBag(selectedBag) ? selectedBag : G.roomFor(o, items) || G.equipped('bag');
}
function takeIntoPack(n) {
  const items = G.get(lootP)?.items;
  const o = items?.find((a) => a.n === n);
  if (!o) return note('That item has moved.', 'warn');
  transferItem(n, pickupBag(o, items)?.n ?? 0);
}

function destroySpoiled(n) {
  const p = supplySource(n);
  const previous = G.get(lootP)?.k;
  const refresh = () => {
    const here = previous && G.openStorage(lootP)?.k === previous ? lootP : -1;
    inventory(0, here, currentTab, true);
  };
  if (Coop.active) return CrewPacking.send({ op: 'destroySpoiled', p, n }, refresh);
  if (G.destroySpoiled(n, p)) {
    queueSave();
    refresh();
  }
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
    if (!G.item(o.n)) return takeIntoPack(o.n);
    if (G.isBag(o)) return respond('openbag:' + o.n);
    if (G.worn(o)) return select(row, o);
    if (f) return transferItem(o.n, openStashBag(f)?.n ?? 'store');
    respond('drop:' + o.n);
  });
}

function packingOptions(o, items, f) {
  const adding = packingPanel === 'additems';
  const group = (list) => {
    const source = !adding && list === S.bag ? G.containers() : supplyRows(list, f);
    const candidates = source.filter((a) => {
      if (a === o || (list === S.bag && !adding && G.isBag(o))) return false;
      if (adding) return a.bagId !== o.n && !G.worn(a) && !(items === S.bag && G.isBag(a)) &&
        !G.parents(o, items).includes(a);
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
  const o = find(n);
  let dest = id && id !== 'store' ? find(id) : null;
  if (!o || (id && id !== 'store' && !dest)) return;
  const from = G.item(n) ? S.bag : f.items;
  const to = id === 'store' || (dest && !G.item(id)) ? f?.items : S.bag;
  if (!to) return;
  // Dropping on All carried uses the first bag with room. Never replace
  // an explicit drag target with the primary bag.
  if (!dest && from !== to && to === S.bag && !G.isBag(o))
    dest = G.roomFor(o, from) || G.equipped('bag');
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
  const scope = openBagId;
  // Reveal the actual receiving bag, including when taking a packed bag
  // itself or dropping a loose find onto All carried.
  const received = to === S.bag && from !== to ? (G.isBag(o) ? n : dest?.n ?? id) : id;
  if (Coop.active) {
    const location = (list) => (list === S.bag ? -1 : lootP);
    return CrewPacking.send(
      { op: 'transfer', n, dest: dest?.n ?? 0, from: location(from), to: location(to) },
      (ok) => {
        if (ok) showTransfer(n, received, dragged, from !== to, scope);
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
  showTransfer(n, received, dragged, from !== to, scope);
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
function showTransfer(n, id, dragged, moved, scope) {
  const adding = !dragged && packingPanel === 'additems';
  inventory(adding ? id : moved ? 0 : n, lootP, currentTab, true, scope, adding ? packingPanel : '');
  if (!adding) {
    const chip = $('.inventory [data-drop="' + id + '"]');
    if (chip) {
      chip.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      chip.classList.add('received');
    }
  }
}

function inventoryDetail(o, f, picker) {
  if (!o) return text('Select an item to inspect or move it.');
  const location = G.item(o.n) ? null : f;
  if (picker) return packingOptions(o, location?.items || S.bag, f);
  return (
    '<div class="scroll">' +
    itemDesc(o, location, deviceCellControls(o, location ? lootP : -1)) +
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
  if (f?.k === 'charger') return chargerPanel(p);
  if (f) G.freshen(f);
  lootP = p;
  const candidate = scope ? G.item(scope) || f?.items.find((a) => a.n === scope) : null;
  const bag = G.isBag(candidate) ? candidate : null;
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
  let carried = S.bag.filter((a) => {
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
  outside = outside.filter(matches);
  if (f?.testStash) outside.sort((a, b) => defs[a.i].name.localeCompare(defs[b.i].name));
  carried = sortedItems(carried, S.bag);
  outside = sortedItems(outside, f?.items, f);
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
      (f || G.containers().length > 1
        ? btn('additems:' + bag.n, svg('plus') + '<span>Add items</span>', 'small add-contents', false, 'Add items')
        : '') +
      '</div>'
    : f
      ? '<div class="container-top store-top" data-drop="store">' +
        picture(containerIcon(f)) +
        '<div><b>' +
        storeName(f) +
        '</b>' +
        tag(
          itemCount(f.items.length) +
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
      sortedItems(wearing, S.bag).map((a) => itemRow(a, S.bag)).join('') +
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
              ? (f || G.containers().length > 1 ? 'Empty. Choose Add items to put something here.' : 'Empty. Take supplies from a container to fill your bag.')
              : 'Nothing carried.'
      ));
  const rows =
    (f && !bag ? deviceCellControls(f, p) : '') +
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
  const tabs = tabList(catList.map((k) => [k, k]), 'invtab', filter);
  const scroll = keep ? $('.bag-rail')?.scrollLeft : null;
  show(
    loot ? 'loot' : 'pack',
    header + bagRail(f) + packingHint(loot) + tabs + split(list, inventoryDetail(o, f, picker)),
    'wide inventory' + (picker ? ' choosing' : ''),
    keep
  );
  const sort = $('#inventorySort');
  if (sort) {
    sort.value = itemSort;
    sort.addEventListener('change', () => {
      itemSort = sort.value;
      inventory(0, p, filter, true, scope);
      $('.item-list').scrollTop = 0;
      $('#inventorySort')?.focus({ preventScroll: true });
    });
  }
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
