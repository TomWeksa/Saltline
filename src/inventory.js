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
function renameContainer(id) {
  const f = lootP >= 0 ? G.get(lootP) : null;
  const o = id === 'store' ? f : G.item(id) || f?.items?.find((a) => a.n === id);
  if (!o || (o !== f && !G.isBag(o))) return;
  const type = o === f ? Paint.here(G, lootP) : o.virtual ? o.name : defs[o.i].name;
  const dialog = document.createElement('dialog');
  dialog.className = 'panel nameplate';
  dialog.setAttribute('aria-labelledby', 'nameTitle');
  dialog.innerHTML =
    '<form method="dialog"><header>' +
    picture(o === f ? containerIcon(f) : o.i) +
    '<div>' +
    tag('Rename container') +
    '<h2 id="nameTitle">' +
    type +
    '</h2></div></header>' +
    '<label for="containerName">Secondary name</label>' +
    '<input id="containerName" maxlength="24" autocomplete="off" placeholder="e.g. Medical supplies">' +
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
    if (dialog.returnValue !== 'save') return;
    const name = field.value.trim().replace(/\s+/g, ' ');
    // The same physical object can move between the pack and world storage.
    const target = o.virtual ? (S.slotNames ??= {}) : o;
    const key = o.virtual ? o.n : 'nickname';
    if (name) target[key] = name;
    else delete target[key];
    if (o === f || f?.items?.includes(o)) G.change(lootP, f);
    inventory(selected, lootP, currentTab, true, openBagId, packingPanel);
    queueSave();
  });
  document.body.append(dialog);
  dialog.showModal();
  field.select();
}
function itemName(o, items = S.bag) {
  const normal = G.isBag(o) ? bagName(o, items) : defs[o.i].name;
  return (o.protected ? '<span class="keepsake" title="Protected">★</span> ' : '') + normal;
}
function itemPlace(o, items) {
  if (o.displaySlot) return 'On display · ' + o.displaySlot;
  const parent = o.bagId && G.container(o.bagId, items);
  if (parent) return bagName(parent, items) + (G.worn(o) ? ' · Active' : '');
  return G.worn(o) ? 'Equipped' : items === S.bag ? 'Slung' : 'Stored';
}
function bagMeter(bag, items) {
  const { used, capacity } = G.bagLoad(bag, items);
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
function bagRail(f) {
  const choice = (id, title, info, icon = '') =>
    btn(
      'openbag:' + id,
      (icon ? picture(icon) : '') +
        '<span><b class="container-type">' +
        title +
        '</b>' +
        tag(info) +
        '</span>',
      (id === openBagId ? 'current ' : '') + (id < 0 ? 'hasBag fixed' : icon ? 'hasBag' : '')
    );
  const slots = G.slots()
    .map((o) => choice(o.n, bagName(o), bagMeter(o, S.bag), o.i))
    .join('');
  const bags = (items) =>
    items
      .filter((o) => G.isBag(o))
      .map((o) =>
        choice(o.n, (items !== S.bag ? 'Stored · ' : '') + bagName(o, items), bagMeter(o, items), o.i)
      )
      .join('');
  return (
    '<nav class="bag-rail" aria-label="Open a bag, pocket or hand">' +
    choice(0, 'All carried', itemCount(S.bag.length)) +
    bags(S.bag) +
    slots +
    (f ? bags(f.items) : '') +
    '</nav>'
  );
}
function itemRow(o, items) {
  const bag = G.isBag(o);
  const info = [];
  if (!openBagId && items === S.bag) info.push(itemPlace(o, items));
  if (bag) {
    const { used, capacity } = G.bagLoad(o, items);
    info.push(used / 1000 + ' / ' + volume(capacity));
  } else info.push(volume(Stock.volumeOf(o)));
  info.push(
    bag && !openBagId && items === S.bag
      ? mass(o) / 1000 + ' kg empty'
      : G.grams(G.bundle(o, items)) / 1000 + ' kg'
  );
  return btn(
    'inspect:' + o.n,
    picture(o.lit ? 'litTorch' : o.i) +
      '<span>' +
      itemName(o, items) +
      tag(info.map((part) => part.replace(/ (kg|L)\b/, ' $1')).join(' · ')) +
      '</span>' +
      (o.lit
        ? '<span class="burningTag">' + svg('flame') + o.fuel + 'm</span>'
        : o.seal > S.t
          ? '<span class="sealTag">Sealed</span>'
          : o.w >= 1
            ? '<span class="wetTag">' + svg('water') + pct(o.w) + '</span>'
            : '') +
      '<span class="dur ' +
      (o.d < 30 ? 'warn' : '') +
      '">' +
      pct(o.d) +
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
  if (!mine) {
    const into = G.item(openBagId);
    if (!into && !bag) {
      const heavy = !G.fits(o, f.items);
      return row(mainBtn('moveitem:' + o.n, heavy ? 'Too heavy' : 'Take into…', heavy));
    }
    const error = G.moveError(o, into, f.items);
    const label = error
      ? G.fits(o, f.items)
        ? 'No room'
        : 'Too heavy'
      : into
        ? 'Take → ' + (escapedText(containerLabel(into)) || bagName(into))
        : 'Carry bag';
    return row(actions, mainBtn('take:' + o.n, label, !!error), move);
  }
  if (['radio', 'laptop', 'phone'].includes(o.i)) actions += mainBtn('radio', 'Open radio');
  if (o.i === 'manual' && !o.studied) actions += mainBtn('study:' + o.n, 'Study · 90 min');
  if (o.i === 'rod') actions += mainBtn('shore', 'Fishing');
  if (a.use) actions += supplyControl(o, true);
  if (a.stats?.ammo) actions += btn('ammo:' + a.stats.ammo, 'Craft ammo');
  if (a.burn)
    actions += o.lit
      ? mainBtn('extinguish:' + o.n, 'Snuff torch')
      : mainBtn('ignite:' + o.n, 'Light torch', !!G.ignitionError(o));
  if (a.slot && a.slot !== 'tool' && !bag) {
    const label = a.slot === 'hand' ? (G.worn(o) ? 'Lower' : 'Wield') : G.worn(o) ? 'Remove' : 'Equip';
    actions += a.burn ? btn('equip:' + o.n, label) : mainBtn('equip:' + o.n, label);
  }
  actions += move;
  if (f) actions += btn('store:' + o.n, full ? 'Store bag' : 'Store');
  if (a.slot && o.d < 99) {
    const need = G.repairCost(o);
    actions += btn(
      'repair:' + o.n,
      'Repair · 1 ' + defs[Object.keys(need)[0]].name,
      '',
      !G.ingredients(need, o)
    );
  }
  if (a.slot && !(o.seal > S.t) && G.ingredients({ [G.treatment(o)]: 1 }))
    actions += btn('treat:' + o.n, 'Seal · 1 ' + defs[G.treatment(o)].name);
  if (a.recycle && !full && !G.reserved(o)) actions += btn('strip:' + o.n, 'Strip');
  if (!f) actions += btn('drop:' + o.n, full ? 'Drop bag' : 'Drop');
  return row(actions);
}

// Both the Move picker and the Add items list use the actual transfer checks.
// In particular an inner bag may have space but its outer bag may be full.
function packingChoice(o, dest, from, to, adding) {
  const error = G.moveError(o, dest, from, to);
  const bag = dest && G.bagLoad(dest, to);
  const name = adding
    ? itemName(o, from)
    : dest
      ? bagName(dest, to)
      : to === S.bag
        ? 'Sling by strap'
        : storeName(G.get(lootP));
  const base = to === S.bag ? sat(G.stat('dry')) : 0;
  const blocked = pct(dest ? G.bagShield(dest, to, base) : base);
  const info = adding
    ? itemPlace(o, from) + ' · ' + volume(G.packedVolume(o, from))
    : bag
      ? volume(bag.capacity - bag.used) + ' free · ' + blocked
      : to === S.bag
        ? 'Carry as a separate bag'
        : 'Outside your inventory';
  const target = dest?.n ?? (to === S.bag ? 0 : 'store');
  return btn(
    'moveto:' + o.n + ':' + target,
    (adding ? picture(o.i) : dest ? picture(dest.i) : svg(to === S.bag ? 'up' : 'back')) +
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
function packingOptions(o, items, f) {
  const adding = packingPanel === 'additems';
  const group = (list) => {
    const source = !adding && list === S.bag ? G.containers() : list;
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
        ? tag(adding ? 'Carried' : (items !== S.bag ? 'Take into' : 'Move to') + ' · Water blocked')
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
    picture(o.lit ? 'litTorch' : o.i) +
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
    '</h3></div>' +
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
  const find = (key) => G.item(key) || f?.items.find((a) => a.n === key);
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
  if (!move || move.unchanged) return;
  const { o, dest, from, to } = move;
  let ok;
  if (from === to) ok = G.moveItem(o, dest, from, to);
  else if (to === S.bag) ok = G.take(lootP, n, dest);
  else ok = G.stash(lootP, o, dest);
  if (!ok) return;
  if (from === to) {
    if (from !== S.bag) G.change(lootP, G.get(lootP));
    Sound.play('pack');
  }
  const adding = !dragged && packingPanel === 'additems';
  queueSave();
  inventory(
    adding ? id : from !== to ? 0 : n,
    lootP,
    currentTab,
    true,
    openBagId,
    adding ? packingPanel : ''
  );
  if (!adding) {
    const chip = $('.inventory [data-drop="' + id + '"]');
    if (chip) {
      chip.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      chip.classList.add('received');
    }
  }
}

function slotDetail(bag) {
  const protection = sat(G.stat('dry'));
  return (
    '<div class="scroll"><div class="itemtop">' +
    picture(bag.i) +
    '<div>' +
    tag(bag.hand ? 'In hand' : 'Clothing') +
    '<h3>' +
    bagName(bag) +
    '</h3></div></div>' +
    bagSummary(bag) +
    protectionBar('Total water blocked', G.bagShield(bag, S.bag, protection)) +
    line('Clothing', pct(protection)) +
    line('Extra cover', pct(bag.dry)) +
    text(
      bag.hand
        ? 'Your active weapon uses space here. A free hand can carry bulky finds. Keep paper and electronics in a dry bag when it rains.'
        : 'This pocket keeps out 45% of the water that gets through clothing. Use it for small tools and supplies.'
    ) +
    '</div><div class="foot">' +
    mainBtn('additems:' + bag.n, 'Add items') +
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
    (location && defs[o.i].use ? supplyControl(o, false) : '') +
    itemActions(o, f) +
    '</div>'
  );
}

function inventory(n = 0, p = -1, filter = 'All', keep = false, scope = keep ? openBagId : 0, picker = '') {
  const loot = p !== -1,
    f = loot ? G.get(p) : null;
  if (loot && (!f?.items || f.cargo)) return play();
  if (f) G.freshen(f);
  lootP = p;
  const bag = scope ? G.item(scope) || f?.items.find((a) => a.n === scope) : null;
  const stored = bag && !G.item(scope);
  const items = stored ? f.items : S.bag;
  openBagId = bag ? scope : 0;
  currentTab = filter;
  const continueAdding = picker === 'additems' && packingPanel === picker;
  packingPanel = picker;

  const carried = S.bag.filter((a) => {
    if (filter !== 'All' && filter !== defs[a.i].cat) return false;
    if (bag) return !stored && a.bagId === bag.n;
    return true;
  });
  const outside = !loot ? [] : stored ? G.contents(bag, f.items) : f.items.filter((a) => !a.bagId);
  const pool = bag ? [...carried, ...outside] : [...outside, ...carried];
  const o = (bag && n === bag.n ? bag : pool.find((a) => a.n === n)) || pool[0] || bag;
  selected = o?.n || 0;
  // The open container stays above the scrolling rows, even in filtered views.
  const summary = bag
    ? '<div class="bag-tools container-top">' +
      btn(
        'inspect:' + bag.n,
        picture(bag.i) +
          '<span>' +
          bagName(bag, items) +
          tag(
            itemCount(G.contents(bag, items).length) +
              ' · ' +
              G.grams(G.bundle(bag, items)) / 1000 +
              ' kg · ' +
              pct(G.bagShield(bag, items, stored ? 0 : sat(G.stat('dry')))) +
              ' water blocked'
          ) +
          '</span>',
        'bag-inspect' + (bag === o ? ' active' : '')
      ) +
      renameButton(bag.n) +
      btn(
        'additems:' + bag.n,
        svg('plus') + '<span>Add items</span>',
        'small add-contents',
        false,
        'Add items'
      ) +
      '</div>'
    : f
      ? '<div class="container-top store-top" data-drop="store">' +
        picture(containerIcon(f)) +
        '<div><b>' +
        storeName(f) +
        '</b>' +
        tag(
          itemCount(outside.length) +
            ' · ' +
            G.grams(f.items) / 1000 +
            ' kg · ' +
            pct(f.wet ?? 5) +
            ' moisture'
        ) +
        '</div>' +
        layoutLink(p) +
        renameButton('store') +
        '</div>'
      : '';
  const lootList = !loot
    ? ''
    : (bag && !stored ? '<div class="sub">' + tag(storeName(f) + ' · ' + outside.length) + '</div>' : '') +
      outside.map((a) => itemRow(a, f.items)).join('') +
      (outside.length
        ? ''
        : text(stored ? 'This bag is empty.' : 'Empty. Leave items here to pick up later.'));
  const ownList = stored
    ? ''
    : (!bag
        ? '<div class="sub">' +
          tag('Carried · ' + carried.length) +
          btn('weather', svg('water') + 'Protection', 'small') +
          '</div>'
        : '') +
      (carried.map((a) => itemRow(a, S.bag)).join('') ||
        text(
          filter !== 'All'
            ? 'No items in this category.'
            : bag
              ? 'Empty. Choose Add items to put something here.'
              : 'Nothing carried.'
        ));
  const list =
    summary +
    '<div class="scroll item-list">' +
    (!loot && filter === 'Aid'
      ? btn('aid', 'First aid · ' + round(S.hp) + ' health ' + svg('next'), 'entry')
      : '') +
    (bag ? ownList + lootList : lootList + ownList) +
    '</div>';
  const title = loot ? Paint.here(G, p) : 'Inventory';
  const header =
    '<header>' +
    picture(f ? containerIcon(f) : 'pack') +
    '<div>' +
    tag(loot ? Tales.sites[G.site][0] : 'Mae · Field kit') +
    '<h2>' +
    title +
    '</h2></div>' +
    loadBar() +
    (bag && f ? layoutLink(p) : '') +
    btn('effects', svg('effects') + 'Effects' + key('K'), 'effect-link') +
    closeBtn() +
    '</header>';
  const tabs = !loot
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
    'wide inventory',
    keep
  );
  installPackingDrag();
  // Keyboard browsing keeps focus in the list. Pointer selection still waits
  // for a click so grabbing an item for a transfer never changes the target.
  if (!picker)
    $('.item-list').addEventListener('focusin', (e) => {
      if (!e.target.matches('.movable:focus-visible')) return;
      const id = Number(e.target.dataset.a.split(':')[1]);
      const item = pool.find((a) => a.n === id);
      if (!item || selected === id) return;
      selected = id;
      $('.item-list .sel')?.classList.remove('sel');
      $('.bag-inspect.active')?.classList.remove('active');
      e.target.classList.add('sel');
      $('.inventory .right').innerHTML = inventoryDetail(item, f, '');
    });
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
  if (scroll != null) rail.scrollLeft = scroll;
  else $('.bag-rail .current')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  if (!continueAdding && $('.right .scroll')) $('.right .scroll').scrollTop = 0;
}
