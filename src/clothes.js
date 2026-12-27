'use strict';

// The Change page previews clothes from carried gear and searched storage.
// Every action at a rack moves one real garment or swaps one pair directly.
const Clothes = (() => {
  const slots = { body: 'Body', feet: 'Feet', head: 'Head', face: 'Face' };
  const empty = { body: 'Shirt only', feet: 'Bare feet', head: 'No headwear', face: 'No mask' };
  let origin, wardrobe, onRack, rack, set, destination, picker, receipt, manualStore;
  const pegs = new Map();
  let rackSnapshot;
  function open(p = -1) {
    origin = { mode, p: mode === 'loot' ? lootP : -1, selected, filter: currentTab, bag: openBagId, at: p };
    onRack = p !== -1;
    rack = p;
    refresh();
    if (p !== -1 && wardrobe.stores.get(p)?.k !== 'clothesRack')
      return note('Move closer to the rack.', 'warn');
    render();
  }
  function refresh(message = '') {
    wardrobe = new Wardrobe(G, origin.at !== -1 ? origin.at : origin.p);
    if (wardrobe.stores.get(rack)?.k !== 'clothesRack') rack = wardrobe.racks()[0]?.[0];
    if (rack == null) onRack = false;
    set = wardrobe.current();
    manualStore = false;
    destination = wardrobe.destination(set);
    receipt = message;
    picker = '';
  }
  function back() {
    if (picker) {
      picker = '';
      render();
      return;
    }
    const previous = origin;
    wardrobe = set = origin = null;
    if (previous.mode === 'weather') return weatherPanel();
    if (['pack', 'loot'].includes(previous.mode))
      return inventory(previous.selected, previous.p, previous.filter, false, previous.bag);
    play();
  }
  function storeTitle(p) {
    const f = wardrobe.stores.get(p);
    if (!f) return 'Carry with me';
    const title = G.fixtureName(f);
    return namedContainer(title, f) + (containerLabel(f) ? '' : ' · ' + x(p) + ' / ' + y(p));
  }
  function storageClimate(p) {
    const f = wardrobe.stores.get(p);
    if (!f) return G.containers().length > 1 ? 'Use space in your equipped bags' : 'Use your equipped bag';
    if (f.k === 'clothesRack') {
      const env = HomeLife.rackEnvironment(G, p);
      if (env.wet) return env.source + ' · clothes exposed to water';
      if (env.heat) return 'Heated · fastest drying';
      return (env.sheltered ? 'Under cover' : 'No cover') + ' · air drying';
    }
    const heated = G.heated(p) || G.dryingFire(p);
    if (G.roofGap(p) || (Stock.storageDamp(f) && !heated)) return 'Damp storage · find a dry spot';
    return heated ? 'Heated · faster drying' : 'Dry storage · air drying';
  }
  function location({ o, p }) {
    if (G.worn(o)) return 'Wearing now';
    const f = wardrobe.stores.get(p),
      items = f ? f.items : S.bag;
    const bag = o.bagId && G.container(o.bagId, items);
    return [bag ? bagName(bag, items) : '', f ? storeTitle(p) : ''].filter(Boolean).join(' · ') || 'Carried';
  }
  function weatherTrend({ o, p }) {
    const data = G.itemWeather(o, G.conditions(), wardrobe.stores.get(p));
    return data.effects.find((e) => e.id === 'drying' || e.id === 'wetting')?.id;
  }
  function condition(piece) {
    const { o } = piece;
    const trend = weatherTrend(piece);
    const items = [ItemStatus.condition(o), ItemStatus.moisture(o)];
    if (Stock.leaky(o)) items.push('Leaky seams');
    if (trend) items.push(trend === 'drying' ? 'Drying' : 'Getting wetter');
    return '<span class="layer-condition">' + items.join('') + '</span>';
  }
  function layer(k, ref, worn, plan) {
    const piece = wardrobe.pieces.get(ref?.n);
    const o = piece?.o;
    const same = ref?.n === G.equipped(k)?.n;
    const title = ref ? defs[ref.i]?.name || 'Missing piece' : empty[k];
    const target = plan.bags?.get(o?.n);
    let detail = '';
    if (o) {
      detail = condition(piece);
      if (!worn) detail += '<small>' + location(piece) + '</small>';
      else if (o.n !== set[k]?.n && !plan.error)
        detail += '<small>→ ' + (target ? bagName(target) : storeTitle(destination)) + '</small>';
    } else if (ref) detail = '<small class="warn">Out of reach</small>';
    const content =
      (ref && defs[ref.i] ? picture(o || ref.i) : '<i>' + svg('clothes') + '</i>') +
      '<span><b>' +
      title +
      '</b>' +
      (o ? colourTag(o) : '') +
      detail +
      '</span>';
    if (worn) return btn('dressSlot:' + k, content, 'layer current' + (!ref ? ' bare' : ''));
    if (same)
      return btn(
        'dressSlot:' + k,
        '<span>' + (ref ? 'Change or remove' : 'Choose') + '</span>' + svg('next'),
        'layer same'
      );
    return btn('dressSlot:' + k, content + svg('next'), 'layer edited' + (!ref ? ' bare' : ''));
  }
  function storeIcon(p) {
    const f = wardrobe.stores.get(p);
    return picture(f ? containerIcon(f) : 'pack');
  }
  function storeLine(p) {
    const f = wardrobe.stores.get(p);
    const count = f?.k === 'clothesRack' ? ' · ' + f.items.length + '/' + Stock.rackCapacity : '';
    return (
      storeIcon(p) +
      '<span><b>' +
      storeTitle(p) +
      count +
      '</b><small>' +
      storageClimate(p) +
      '</small></span>'
    );
  }
  function chooser() {
    const storage = picker === 'store',
      hanging = picker === 'hang',
      racks = picker === 'rack';
    const head = racks
      ? 'Choose a rack'
      : storage
        ? 'Put removed clothes in'
        : hanging
          ? 'Hang worn or stored clothing'
          : 'Choose · ' + slots[picker];
    const active = racks ? rack : storage ? destination : (set[picker]?.n ?? 0);
    const choice = (id, body) =>
      btn(
        'dressPick:' + id,
        body + (active === id ? svg('check') : svg('next')),
        'layer choice' + (active === id ? ' chosen' : '')
      );
    let body = '';
    if (storage || racks) {
      for (const [p, f] of racks ? wardrobe.racks() : [[-1], ...wardrobe.stores]) {
        if (storage && f?.k === 'clothesRack') continue;
        body += choice(p, storeLine(p));
      }
      if (!wardrobe.stores.size)
        body += text('Use a rack or searched cupboard within reach, or storage in your claimed building.');
    } else {
      if (!hanging)
        body += choice(0, '<i>' + svg('clothes') + '</i><span><b>' + empty[picker] + '</b></span>');
      let count = 0;
      const shown = new Set();
      for (const piece of wardrobe.pieces.values()) {
        const { o, p } = piece,
          slot = defs[o.i].slot;
        if (
          hanging ? p === rack || packed(o) : slot !== picker || wardrobe.stores.get(p)?.k === 'clothesRack'
        )
          continue;
        if (groupedSupply(o)) {
          if (shown.has(o.i)) continue;
          shown.add(o.i);
        }
        count++;
        const stats = [];
        const warm = BodyReading.insulation(o);
        if (warm) stats.push(warm);
        if (Stock.waterproof(o)) stats.push('Waterproof');
        if (slot === 'feet') stats.push(Stock.hardSoles(o) ? 'Hard soles' : 'Soft soles');
        body += choice(
          o.n,
          picture(o) +
            '<span><b>' +
            defs[o.i].name +
            '</b>' +
            colourTag(o) +
            condition(piece) +
            '<small>' +
            location(piece) +
            (stats.length ? ' · ' + stats.join(' · ') : '') +
            '</small></span>' +
            (hanging ? (G.worn(o) ? 'Take off & hang' : 'Hang') : '')
        );
      }
      if (hanging)
        body += text(
          count ? 'Hanging a worn piece takes it off immediately.' : 'No other clothing within reach.'
        );
      else {
        body += text(
          'Choose from worn or carried clothes, searched storage within reach and stores in your base.'
        );
        if (count < 2) body += btn('crafttab:Wear', 'Craft clothing' + svg('next'), 'small');
      }
    }
    show(
      'clothes',
      heading(head, onRack ? 'Clothes rack' : 'Change clothes') +
        '<div class="scroll">' +
        body +
        '</div>' +
        btn('dressBack', svg('back') + (onRack ? ' Back to rack' : ' Back to clothes')),
      'wardrobe choosing-clothes'
    );
  }
  function packed(o) {
    return wardrobe.pieces.get(o.n)?.p === -1 && G.containers().some((bag) => bag.n === o.bagId);
  }
  function rackPiece(o, label) {
    const warmth = Stock.effective(o, 'warm');
    const stats = [
      warmth ? '+' + warmth + ' warmth' : '',
      Stock.waterproof(o) ? 'Waterproof' : '',
      Stock.hardSoles(o) ? 'Hard soles' : '',
    ].filter(Boolean);
    return (
      '<div class="rack-piece">' +
      picture(o) +
      '<span>' +
      (label ? tag(label) : '') +
      '<b>' +
      defs[o.i].name +
      '</b>' +
      colourTag(o) +
      condition(wardrobe.pieces.get(o.n)) +
      (stats.length ? '<small>' + stats.join(' · ') + '</small>' : '') +
      '</span></div>'
    );
  }
  function hangingRow(o, index) {
    const slot = defs[o.i].slot;
    const worn = G.equipped(slot);
    pegs.set(o.n, worn?.n ?? 0);
    const { bag, error: packError } = wardrobe.rackMove(o.n, rack, false);
    const bags = G.containers();
    const packLabel = !packError && bags.length > 1 ? 'To bag ' + (bags.indexOf(bag) + 1) : 'To bag';
    const change = wardrobe.plan({ ...wardrobe.current(), [slot]: Wardrobe.ref(o) }, rack);
    const label = worn ? 'Swap' : 'Wear';
    const reason = [change.error, packError].filter(Boolean).join(' ');
    return (
      '<div class="hanging">' +
      rackPiece(o, 'Peg ' + (index + 1)) +
      '<span class="peg-arrow" aria-hidden="true">' +
      (worn ? '⇄' : '→') +
      '</span>' +
      (worn
        ? rackPiece(worn, 'Wearing')
        : '<div class="rack-piece empty">' + tag(slots[slot]) + empty[slot] + '</div>') +
      '<div class="rack-buttons">' +
      btn(
        'dressExchange:' + o.n,
        label,
        '',
        !!change.error,
        label + ' ' + garmentName(o) + (worn ? ' with ' + garmentName(worn) : '')
      ) +
      btn('dressPack:' + o.n, packLabel, '', !!packError, packLabel + ' · ' + garmentName(o)) +
      '</div>' +
      (reason ? '<small class="rack-result warn">' + escapedText(reason) + '</small>' : '') +
      '</div>'
    );
  }
  // Changes to a shared rack should appear while it is open. Rebuild only
  // when a visible value changes, preserving the scroll and keyboard focus.
  function rackStamp() {
    const f = G.get(rack);
    const info = (o) => [o.n, Math.round(o.w), Math.round(o.d), o.bagId];
    return JSON.stringify([
      S.p,
      S.kit,
      S.bag.map(info),
      f?.k,
      f?.nickname,
      f?.items?.map(info),
      f?.k === 'clothesRack' ? storageClimate(rack) : '',
    ]);
  }
  function sync() {
    if (!Coop.active || mode !== 'clothes' || !onRack || picker || ui.inert) return;
    if (ui.querySelector('[aria-busy="true"], button:active') || $('dialog[open]')) return;
    if (rackSnapshot === rackStamp()) return;
    const focused = document.activeElement?.dataset.a;
    const old = rack;
    refresh();
    if (old !== rack) {
      note('That rack has moved.', 'warn');
      return back();
    }
    render(true);
    if (focused) ui.querySelector('[data-a="' + focused + '"]')?.focus({ preventScroll: true });
  }
  function rackPanel(header, tabs, retain) {
    pegs.clear();
    const f = wardrobe.stores.get(rack);
    const full = f.items.length >= Stock.rackCapacity;
    const bags = G.containers();
    if (Coop.active) rackSnapshot = rackStamp();
    const clothes = S.bag.filter(packed);
    const other = wardrobe.pieces.size > clothes.length + f.items.length;
    const { kg, maxKg } = G.load();
    const several = wardrobe.racks().length > 1;
    const rackTitle =
      escapedText(containerLabel(f)) || (several ? 'Rack ' + x(rack) + ' / ' + y(rack) : 'On rack');
    const select = several
      ? btn('dressSlot:rack', rackTitle + svg('next'), 'small')
      : '<b>' + rackTitle + '</b>';
    const packedRows = bags.map((bag, index) => {
      const space = G.bagLoad(bag);
      const rows = clothes.filter((o) => o.bagId === bag.n).map((o) =>
        '<div class="to-hang">' +
        rackPiece(o) +
        btn('dressHang:' + o.n, 'Hang', '', full, 'Hang ' + garmentName(o) + ' from bag') +
        '</div>'
      ).join('');
      return (
        '<div class="rack-title bag-title">' + picture(bag) + '<b>' +
        (bags.length > 1 ? 'Bag ' + (index + 1) + ' · ' : '') + bagName(bag) + '</b>' +
        tag(volume(space.used) + ' / ' + volume(space.capacity)) + '</div>' +
        (rows ? '<div class="rack-bag">' + rows + '</div>' : text('No clothing in this bag.'))
      );
    }).join('');
    show(
      'clothes',
      header +
        tabs +
        '<div class="scroll rack-list">' +
        '<div class="rack-title">' +
        select +
        btn('dressRename', svg('pencil'), 'small', false, 'Rename clothes rack') +
        tag(f.items.length + ' / ' + Stock.rackCapacity + (full ? ' · Full' : ' pegs')) +
        '</div>' +
        (f.items.map(hangingRow).join('') ||
          '<div class="empty-rack">' + svg('clothes') + 'Hang a garment here to dry.</div>') +
        (packedRows || tag('No bag equipped')) +
        (other
          ? btn('dressSlot:hang', 'Hang worn or stored clothing' + svg('next'), 'other-clothes', full)
          : '') +
        fittingBenefit(f) +
        '<div class="rack-tools">' +
        layoutLink(rack) +
        (f.built && range(S.p, rack) <= 1
          ? btn('dismantle:' + rack, 'Dismantle', '', !!f.items.length)
          : '') +
        '</div></div>' +
        '<div class="rack-status" role="status"><span>' +
        (receipt ||
          (full
            ? 'Rack full. Swap or take a garment.'
            : f.items.length
              ? 'Swap leaves your worn piece on the peg.'
              : 'Each peg holds one garment.')) +
        '</span><b>' +
        kg +
        ' / ' +
        maxKg +
        ' kg</b></div>',
      'wardrobe rack-panel',
      retain || (!!receipt && !!ui.querySelector('.rack-panel'))
    );
  }
  function exchange(n) {
    const piece = wardrobe.pieces.get(n);
    const expected = pegs.get(n);
    if (piece?.p !== rack || expected === undefined) {
      refresh('That garment has moved.');
      return;
    }
    const previous = wardrobe.pieces.get(expected)?.o;
    const result =
      'Wearing ' + garmentName(piece.o) + '.' + (previous ? ' Hung ' + garmentName(previous) + '.' : '');
    if (Coop.active) {
      CrewPacking.send({ op: 'rack', n, p: rack, exchange: expected }, (ok) => {
        refresh(ok ? result : 'Check the rack again.');
        render();
      });
      return true;
    }
    if (wardrobe.exchange(n, rack, expected) && !finish()) refresh(result);
  }
  function render(retain = false) {
    if (picker) return chooser();
    const now = wardrobe.current(),
      changed = !Wardrobe.same(now, set);
    const conditions = G.conditions();
    const feel = G.comfort(conditions);
    const status = [
      feel.moisture,
      feel.warmth,
      feel.drying ? 'Drying off' : feel.wetting ? 'Getting wet' : '',
    ].filter(Boolean);
    // Keep the same live figure as the field HUD. The preview stays in
    // its own column until Change clothes commits the selected pieces.
    const header =
      '<header>' +
      (onRack ? picture('clothesRack') : BodyReading.portrait(conditions)) +
      '<div>' +
      tag(onRack ? storageClimate(rack) : 'Wearing now · ' + status.join(' · ')) +
      '<h2>' +
      (onRack ? 'Clothes rack' : 'Clothes') +
      '</h2></div>' +
      closeBtn() +
      '</header>';
    const f = wardrobe.stores.get(rack);
    const tabs =
      f && origin.at === -1
        ? '<div class="outfit-tabs">' +
          btn(
            'dressTab:change',
            svg('clothes') + 'Change' + (changed ? ' *' : ''),
            'outfit-tab' + (!onRack ? ' on' : '')
          ) +
          btn(
            'dressTab:rack',
            picture('clothesRack') + 'Rack · ' + f.items.length + '/' + Stock.rackCapacity,
            'outfit-tab' + (onRack ? ' on' : ''),
            changed
          ) +
          '</div>'
        : '';
    if (onRack && f) return rackPanel(header, tabs, retain);
    const plan = wardrobe.plan(set, destination);
    const rows = Wardrobe.slots
      .map(
        (k) =>
          '<div class="layer-pair">' +
          layer(k, now[k], true, plan) +
          '<div class="layer-slot">' +
          slots[k] +
          '</div>' +
          layer(k, set[k], false, plan) +
          '</div>'
      )
      .join('');
    let feedback = '';
    const coat = wardrobe.pieces.get(set.body?.n)?.o;
    if (plan.error) feedback = '<p class="warn">' + escapedText(plan.error) + '</p>';
    else if (receipt) feedback = '<p class="good">' + receipt + '</p>';
    else if (!changed && Stock.leaky(coat))
      feedback =
        '<p class="warn">Your jacket is leaking. Use a canvas strip to repair the seams in Items, or change your jacket.</p>';
    else if (!changed)
      feedback = text(
        'Tap a layer to replace or remove it.' + (f ? '' : ' Build a clothes rack to hang and air your gear.')
      );
    else if (plan.incoming.some(({ o }) => o.w >= 0.5))
      feedback = '<p class="warn">This change includes damp or wet clothing.</p>';
    else if (G.conditions().rain && !Stock.waterproof(coat))
      feedback = '<p class="warn">These clothes will let the rain through.</p>';
    else feedback = '';
    if (changed && !plan.error)
      feedback = text('Preview only. Select Change clothes to wear this outfit.') + feedback;
    const before = G.load().kg,
      after = plan.grams / 1000;
    const weight = before + ' kg' + (changed && after !== before ? ' → ' + after + ' kg' : '');
    const count = plan.hanging == null ? '' : ' · ' + plan.hanging + '/' + Stock.rackCapacity + ' after';
    const dest = btn(
      'dressSlot:store',
      storeIcon(destination) +
        '<span>' +
        tag('Put removed clothes in') +
        '<b>' +
        storeTitle(destination) +
        count +
        '</b><small>' +
        storageClimate(destination) +
        '</small></span>' +
        svg('next'),
      'layer clothes-destination'
    );
    show(
      'clothes',
      header +
        tabs +
        '<div class="scroll clothes-scroll"><div class="outfit-compare">' +
        '<div class="outfit-titles">' +
        tag('Wearing now') +
        tag('Change to') +
        '</div>' +
        rows +
        '</div>' +
        dest +
        '</div>' +
        '<div class="change-note" role="status">' +
        feedback +
        '</div>' +
        '<div class="clothes-actions"><span>' +
        tag('Carried') +
        '<b>' +
        weight +
        '</b></span>' +
        (changed ? btn('dressReset', 'Reset') : '') +
        btn('dressWear', 'Change clothes' + svg('check'), 'primary', !changed || !!plan.error) +
        '</div>',
      'wardrobe'
    );
  }
  function tryOn(slot, piece) {
    set[slot] = Wardrobe.ref(piece?.o);
    if (!manualStore) destination = wardrobe.destination(set);
    onRack = false;
  }
  function garmentName(o) {
    const shade = Stock.shade(o);
    return defs[o.i].name + (shade ? ' (' + shade.name + ')' : '');
  }
  function transfer(n, hang) {
    const piece = wardrobe.pieces.get(n);
    if (!piece || !Wardrobe.same(wardrobe.current(), set) || (hang && !picker && !packed(piece.o))) {
      refresh('That garment has moved.');
      return;
    }
    const result = () => {
      const bag = !hang && G.item(G.item(n)?.bagId);
      return garmentName(piece.o) + (hang ? ' hung on the rack.' : bag ? ' packed in ' + bagName(bag) + '.' : ' packed.');
    };
    if (Coop.active) {
      CrewPacking.send({ op: 'rack', p: rack, n, hang }, (ok) => {
        refresh(ok ? result() : 'Check the rack again.');
        render();
      });
      return true;
    }
    if (wardrobe.transfer(n, rack, hang) && !finish()) refresh(result());
  }
  function handle(action, v) {
    if (action === 'clothes') {
      open();
      return true;
    }
    if (action === 'clothesRack') {
      open(Number(v));
      return true;
    }
    if (mode !== 'clothes') return false;
    const n = Number(v);
    // Synchronized snapshots replace item records. Keep the chosen serials
    // and refresh the live pieces before calculating any volume or swaps.
    if (Coop.active && action.startsWith('dress')) {
      wardrobe = new Wardrobe(G, wardrobe.open);
      const missingRack = rack != null && wardrobe.stores.get(rack)?.k !== 'clothesRack';
      const missingChoice =
        action === 'dressPick' &&
        n > 0 &&
        (picker === 'store' || picker === 'rack' ? !wardrobe.stores.has(n) : !wardrobe.pieces.has(n));
      if (missingRack || missingChoice) {
        refresh('That piece or container has moved.');
        render();
        return true;
      }
    }
    receipt = '';
    switch (action) {
      case 'dressRename':
        renameContainer('store', rack, () => {
          // Rebind the rack after a network update.
          if (Coop.active) {
            wardrobe = new Wardrobe(G, wardrobe.open);
            if (wardrobe.stores.get(rack)?.k !== 'clothesRack') refresh('The rack has moved.');
          }
          render();
        });
        return true;
      case 'dressTab':
        if (v === 'rack' && !Wardrobe.same(wardrobe.current(), set)) return true;
        onRack = v === 'rack';
        break;
      case 'dressReset':
        refresh();
        break;
      case 'dressBack':
        back();
        return true;
      case 'dressSlot':
        picker = v;
        break;
      case 'dressHang':
      case 'dressPack':
        if (transfer(n, action === 'dressHang')) return true;
        break;
      case 'dressExchange':
        if (exchange(n)) return true;
        break;
      case 'dressPick': {
        if (picker === 'store') {
          destination = n;
          manualStore = true;
          if (wardrobe.stores.get(n)?.k === 'clothesRack') rack = n;
        } else if (picker === 'rack') rack = n;
        else if (picker === 'hang') {
          if (transfer(n, true)) return true;
        } else {
          const piece = wardrobe.pieces.get(n);
          if (piece && !piece.o.d) {
            note('Repair this piece first.', 'warn');
            return true;
          }
          tryOn(picker, piece);
        }
        picker = '';
        break;
      }
      case 'dressWear': {
        const plan = wardrobe.plan(set, destination);
        const incoming = plan.incoming.map(({ o }) => garmentName(o));
        let result = incoming.length ? 'Now wearing ' + incoming.join(', ') + '.' : 'Clothes changed.';
        if (plan.outgoing.length)
          result +=
            ' Removed pieces ' +
            (destination === -1 ? 'packed.' : 'left in ' + storeTitle(destination) + '.');
        if (Coop.active) {
          const outfit = Object.fromEntries(Wardrobe.slots.map((key) => [key, set[key]?.n ?? 0]));
          CrewPacking.send({ op: 'wear', outfit, destination }, (ok) => {
            refresh(ok ? result : '');
            render();
          });
          return true;
        }
        if (!wardrobe.wear(set, destination) || finish()) return true;
        refresh(result);
        break;
      }
      default:
        return false;
    }
    if (mode === 'clothes') render();
    return true;
  }
  return { open, back, handle, sync };
})();
