'use strict';

// The fieldbook holds personal notes and the state of the quay lights.
const HistoryBook = (() => {
  const { hash, range } = Coast;
  const { defs } = Stock;
  const fittings = [
    ['cutkey', 'Numbered brass key', 'copper', 23, 14, 'The cut matches one particular lock on this coast.'],
    ['pennant', 'Quay pennant', 'cotton', 81, 123, 'A double-stitched cotton flag in harbour colours.'],
  ];
  for (const [i, name, material, m, v, desc] of fittings)
    defs[i] = { i, name, material, m, v, desc, cat: 'Salvage' };
  Stock.fittings.piano = ['wood', 'wire', 'bearings', 'plank'];
  Coast.names.piano = 'Upright piano';
  const supplies = {
    house: ['hook', 'cord', 'lure', 'wireless', 'wire', 'reelTape', 'seeds', 'carrot', 'mug', 'linen'],
    clinic: ['bandage', 'herb', 'spirit'],
    lab: ['wireless', 'wire', 'reelTape', 'bearings', 'parts', 'oil'],
    works: ['bearings', 'parts', 'oil', 'wireless', 'wire', 'reelTape'],
    boat: ['hook', 'cord', 'lure', 'bearings', 'parts', 'oil'],
    inn: ['mug', 'tea', 'oats', 'reelTape', 'linen'],
    store: ['seeds', 'carrot', 'mug', 'tea', 'oats'],
    shed: ['bearings', 'parts', 'oil'],
  };
  const makers = {
    steel: ['Humber Enamel Co.', 'Rudd & Co.', 'Tideway Works'],
    electrical: ['Finch Instruments', 'Crown Marine', 'Leeward Radio'],
    glass: ['Glasshaven Bottle Works', 'East Fen Optics'],
    copper: ['Atlas Cable', 'North Sea Electrical'],
    cotton: ['Fen Mill', 'Ropewalk Stores'],
    wool: ['Reed Knitwear', 'Beacon Textiles'],
    hide: ['Malt Stairs Leather'],
    iron: ['Anchor Works', 'Cinder Foundry'],
    rubber: ['Shore Tyre Co.'],
    polymer: ['Brightday Plastics'],
  };
  const appearances = [
    'Dull blue',
    'Buff',
    'Dark green',
    'Burgundy',
    'Slate',
    'Faded cream',
    'Saffron',
    'Bottle green',
  ];
  const pick = (list, n) => list[n % list.length];
  const code = (seed, n) => hash((seed ^ Math.imul(n + 237, 2654435761)) >>> 0) >>> 0;
  // Called before inventory packing, including on the separate personal
  // records of offline co-op survivors. Never renumber retained possessions.
  const retired = new Set(['postcard', 'print', 'negative', 'boxcamera', 'blankfilm']);
  const places = new Set([...Tales.sites.map(([name]) => name), ...Tales.outposts.flat()]);
  function cleanMark(value) {
    if (value === 'G · WKS / 86') return 'G · WKS / B6';
    return CoastLife.clearedMark(value);
  }
  function migrate(s) {
    const air = s.restorations?.air;
    Airwaves.refreshRecording(air?.last);
    for (const entry of air?.log || []) Airwaves.refreshRecording(entry);
    const removed = new Set();
    const notes = s.archive?.notes;
    const saved = new Set();
    function preserve(o, copy) {
      if (!notes || !copy || saved.has(o.n + '-' + copy)) return;
      saved.add(o.n + '-' + copy);
      notes.push({ copy, p: o.p ?? s.p, t: o.t ?? s.t ?? 0, place: 'Saved inscription' });
    }
    function keep(o) {
      if (o.recording) Airwaves.refreshRecording(o.recording);
      if (retired.has(o.i)) {
        removed.add(o.n);
        preserve(o, o.personal);
        preserve(o, o.note);
        return false;
      }
      // Only generated origin and maker fields contained the assigned names.
      // Player inscriptions, notes and bag labels are independent.
      if (o.resident != null) {
        delete o.resident;
        o.cabinetStock = true;
        o.h = o.h?.split(' · ').slice(1).join(' · ') || 'Cabinet';
        if (o.i !== 'cutkey') delete o.marking;
      }
      // Display records kept only a source string, including for spare
      // materials without an engraving. Preserve normal place-based sources.
      if (o.found && s.archive?.clippings) {
        const [source, place, detail] = o.found.split(' · ');
        if (
          place &&
          !detail &&
          !places.has(source) &&
          (source === o.marking || /^[A-Z][a-z]+ [A-Z][a-z]+$/.test(source))
        ) {
          o.found = place;
          if (source === o.marking) delete o.marking;
        }
      }
      if (typeof o.marking === 'string') {
        if (o.marking.startsWith('Scratched initials · ')) delete o.marking;
        else o.marking = cleanMark(o.marking.replace(/ · 19\d{2}$/, ''));
      }
      return true;
    }
    function clean(f) {
      if (!f) return f;
      if (f.under) f.under = clean(f.under);
      if (f.cargo) clean(f.cargo.object);
      if (f.heirloom) {
        delete f.examined;
        if (f.heirloom === 'door') delete f.heirloom;
      }
      if (f.items?.length) {
        f.items = f.items.filter(keep);
        if (f.returnSlots)
          for (const n of Object.keys(f.returnSlots)) if (removed.has(+n)) delete f.returnSlots[n];
        if (!f.items.length && !f.cargo && ['pile', 'bag', 'corpse'].includes(f.k)) return f.under || null;
      }
      return f;
    }
    if (s.bag) s.bag = s.bag.filter(keep);
    if (s.houseBook) s.houseBook = s.houseBook.filter(keep);
    if (s.archive) {
      for (const item of s.archive.clippings || []) if (retired.has(item.i)) preserve(item, item.personal);
      delete s.archive.clippings;
      delete s.archive.filed;
    }
    clean(s.haul?.object);
    for (const [p, f] of Object.entries(s.changes || {})) {
      const next = clean(f);
      if (next === f) continue;
      s.changes[p] = next;
      if (next?.k !== 'bag' && s.piles) {
        s.piles = s.piles.filter((q) => q !== +p);
        if (f.k === 'bag' && s.pin === +p) s.pin = null;
      }
    }
    for (const f of Object.values(s.restorations?.sites || {})) clean(f);
    for (const [p, parcel] of Object.entries(s.coast?.parcels || {})) {
      clean(parcel);
      if (parcel.items?.length === 0) delete s.coast.parcels[p];
    }
    for (const [slot, n] of Object.entries(s.kit || {})) if (removed.has(n)) delete s.kit[slot];
    if (s.lastCraft?.ids?.some((n) => removed.has(n))) delete s.lastCraft;
    if (s.journal)
      s.journal = s.journal.filter(
        ({ text }) =>
          !/^(The shutter clicked\.|A print emerges\.)|\b(Postcard|Photograph|Box camera|Exposed film|Roll film)\b/.test(
            text
          )
      );
    const glossary = s.coast?.glossary;
    for (const [key, entry] of Object.entries(glossary || {})) {
      const mark = cleanMark(entry.mark);
      if (mark === entry.mark) continue;
      delete glossary[key];
      entry.mark = mark;
      const name = entry.i + '-' + entry.colour + '-' + mark;
      if (glossary[name]) glossary[name].n += entry.n;
      else glossary[name] = entry;
    }
  }
  function init(g) {
    const s = g.s;
    s.archive ??= {};
    s.archive.notes ??= [];
    s.archive.grid ??= {};
    s.archive.undated = true;
    s.archive.found ??= {};
    g.numberedLocks = new Map();
    for (const [key, f] of Object.entries(g.world.objects)) {
      const point = Number(key);
      if (!f.lock || !g.canAlter(point)) continue;
      const site = g.world.site(point);
      if (!g.numberedLocks.has(site)) g.numberedLocks.set(site, []);
      g.numberedLocks.get(site).push(point);
    }
    g.supplyCabinets = new Map();
    for (const lot of Object.values(g.world.lots)) {
      if (lot.owner) continue;
      const containers = lot.tiles.filter((q) => g.get(q)?.pool && !g.get(q).renew);
      const cabinet =
        containers.find((q) => ['desk', 'suitcase', 'shelf', 'cupboard', 'toolbox'].includes(g.get(q).k)) ??
        containers[0];
      if (cabinet != null) g.supplyCabinets.set(lot.key, cabinet);
    }
    if (!s.archive.installed) {
      s.archive.installed = true;
      installPiano(g);
    }
    g.harbourPositions = new Map(g.world.marks.map((p, j) => [p, j]).filter(([, j]) => j % 4 === 2));
  }
  function installPiano(g) {
    const lots = Object.values(g.world.lots).filter(
      (l) => !l.owner && !g.s.bases[l.key] && Math.floor(l.key / 4) === 21
    );
    for (const lot of lots) {
      const p = lot.tiles.find(
        (q) =>
          !Object.hasOwn(g.s.changes, q) &&
          q !== g.s.p &&
          q !== g.s.home &&
          !g.get(q) &&
          !g.beast(q) &&
          !Object.values(g.s.restorations.sites).some((a) => a.p === q) &&
          'fc'.includes(g.world.ground[q]) &&
          (g.world.version < 3 ||
            (Coast.x(q) !== lot.X + Math.floor(lot.width / 2) &&
              Coast.y(q) !== lot.Y + Math.floor(lot.height / 2))) &&
          !lot.gates.some((t) => range(t, q) < 2) &&
          Coast.neighbours(q).some((t) => g.world.ground[t] === 'h') &&
          !g.blocksExit(q)
      );
      if (p != null) {
        g.change(p, { k: 'piano', decor: true, heirloom: 'piano' });
        return;
      }
    }
  }
  function identify(g, o) {
    const d = defs[o.i],
      n = code(g.s.seed, o.n);
    if (!d) return;
    if (
      d.slot ||
      ['mug', 'pot', 'wireless', 'handlamp', 'watch', 'pan', 'knife', 'belt', 'bottle'].includes(o.i)
    ) {
      const choices = makers[d.material];
      if (choices) o.make = pick(choices, n >>> 9);
      o.finishColour = o.i === 'mug' ? 'Cream · blue rim' : pick(appearances, n >>> 4);
      if (o.h?.startsWith('Crafted')) {
        o.make = 'Mae · hand made';
        o.marking = 'M / ' + g.day;
      } else if (o.i === 'mug') o.make = 'Marsh & Barlow No. 4';
      else if (o.i === 'watch') o.make = 'East Pier · mechanical';
    }
  }
  function find(g, p, f) {
    const lot = g.lotAt(p);
    if (!lot || f.opened || f.renew || g.supplyCabinets.get(lot.key) !== p || g.s.archive.found[lot.key])
      return;
    // A searched cabinet can be moved. Its stock must never reroll.
    g.s.archive.found[lot.key] = true;
    const n = code(g.s.seed, lot.key);
    const add = (i) => {
      const o = g.create(
        i,
        lot.label,
        n % 3 === 2 ? 114 : 78 + (n % 22),
        72 + (n % 25),
        Math.min(25, f.wet ?? 5)
      );
      o.cabinetStock = true;
      f.items.push(o);
      return o;
    };
    const stock = supplies[lot.kind] || supplies.house;
    const item = add(pick(stock, n >>> 8));
    if (n % 3 === 1) add('wire');
    if ((lot.key === 9 || lot.kind === 'inn') && item.i !== 'mug') add('mug');
    // A distinctive key works only on its named lock and is not consumed.
    const lock = g.numberedLocks.get(g.world.site(p))?.find((q) => q !== p && g.get(q)?.lock);
    if (lock != null && n % 3 === 0) {
      const token = add('cutkey');
      token.lock = lock;
      token.marking =
        'No. ' +
        lock +
        ' · ' +
        (Coast.names[g.get(lock).k] || 'Locker') +
        ' · ' +
        (g.lotAt(lock)?.label || 'Outdoors');
    }
  }
  function at(g, p) {
    return g.get(p)?.heirloom;
  }
  function focus(p) {
    if (!at(G, p) || range(p, S.p) > 1 || !G.visible(p)) return false;
    layoutPanel(p);
    return true;
  }
  const pianoSteps = [
    ['Dry the action', 'wood', { wood: 2, cloth: 1 }, 45, 'turn'],
    ['Restring the bass', 'wire', { wire: 3, parts: 1 }, 80, 'turn'],
    ['Carve a replacement key', 'bone', { bone: 1, resin: 1 }, 38, 'saw'],
  ];
  function heirloom(p) {
    const f = G.get(p);
    if (!f?.heirloom || !G.visible(p) || range(p, S.p) > 1) return '';
    const stage = f.tuned || 0,
      task = pianoSteps[stage];
    return (
      section(
        'Upright piano',
        text(
          stage === 3
            ? 'The action moves freely and all keys sound.'
            : 'The action needs work and a key is missing.'
        )
      ) +
      (task
        ? needs(task[2]) +
          row(btn('piano:' + p, task[0] + ' · ' + task[3] + ' min', '', !G.ingredients(task[2])))
        : row(btn('piano:' + p, 'Play piano')))
    );
  }
  const onMains = (g, z) => g.world.services?.power?.column === Number(z) && Landmarks.online(g, 'power');
  function gridState(g, z) {
    if (onMains(g, z)) return true;
    const a = g.s.archive?.grid?.[z];
    return a?.reserve > 0 || !!(a?.stage >= 3 && g.climate().sun);
  }
  function advance(g, previous) {
    const s = g.s;
    for (const [z, a] of Object.entries(s.archive.grid)) {
      if (a.stage < 2) continue;
      const market = g.world.marks[Number(z) * 4 + 2];
      const supplied = onMains(g, z);
      for (let t = previous; t < s.t; ) {
        const dt = Math.min(s.t - t, 60 - (t % 60));
        if (g.climate(t).sun) {
          if (a.stage === 3)
            a.reserve = Math.min(900, a.reserve + dt * 1.5 * (1 + (a.bonuses?.solarGain || 0) / 100));
        } else if (!supplied) {
          // Long rests can use several banks. Recheck the fullest at each draw.
          const bank = a.reserve < dt ? g.bank(market) : null;
          if (bank?.charge >= 1) {
            bank.charge--;
            a.reserve += 240 + (a.bonuses?.boardTime || 0);
          }
          a.reserve = Math.max(0, a.reserve - dt);
        }
        t += dt;
      }
    }
  }
  const lighting = [
    ['Run the cable', { cable: 2, wood: 3, nails: 2 }, 80],
    ['Fit a switchboard', { fuse: 1, circuit: 1, lamp: 1 }, 94],
    ['Wire a solar roof', { panel: 2, wire: 3, parts: 2 }, 130],
  ];
  function quay() {
    const z = G.zone,
      p = G.world.marks[z * 4 + 2],
      near = range(p, S.p) <= 1 && G.visible(p);
    const a = S.archive.grid[z],
      stage = a?.stage || 0,
      part = lighting[stage];
    const location = Tales.sites[z * 4 + 2][0];
    const grid = Tales.districts
      .map((district, j) => {
        const q = G.world.marks[j * 4 + 2],
          house = S.archive.grid[j];
        const desc = onMains(G, j)
          ? 'Station power'
          : !house
            ? 'Disconnected'
            : house.stage === 1
              ? 'Cable only'
              : gridState(G, j)
                ? 'Power on'
                : 'No charge';
        return G.known(q)
          ? btn('point:' + q, svg('pin') + Tales.sites[j * 4 + 2][0] + tag(desc), 'entry')
          : line(district, 'No survey');
      })
      .join('');
    show(
      'quays',
      heading('Quayside lighting', location, 'lamp') +
        '<div class="scroll">' +
        text(
          onMains(G, z)
            ? 'Trent Power Station lights this quay and extends the harbour radio by 40 tiles. The quay lights draw no charge from your local reserve or battery bank.'
            : 'Bring power to the market. A working switchboard lights the quay at night and extends the harbour radio by 40 tiles. One bank unit within nine tiles supplies four hours after dark. A solar roof adds an independent daylight supply.'
        ) +
        line('Switchboard', stage + ' / 3 stages') +
        (a?.bonuses ? fittingBenefit(a) : '') +
        (part
          ? section(part[0], needs(part[1])) +
            fittingBenefit(FittingQualities.preview('quayside', G.ingredients(part[1]) || [])) +
            (near
              ? mainBtn('powerQuay', part[0] + ' · ' + part[2] + ' min', !G.ingredients(part[1]))
              : text('Work from beside the trade stall in ' + location + '.'))
          : text('The solar roof is complete.')) +
        section('Harbours', grid) +
        '</div>' +
        row(btn('fieldbook', 'Fieldbook')),
      'guide'
    );
  }
  function improveQuay(G, z, task) {
    const S = G.s;
    const parts = G.ingredients(task[1]);
    if (!parts) return false;
    parts.forEach((o) => G.remove(o));
    G.advance(task[2]);
    const a = (S.archive.grid[z] ??= { stage: 0, reserve: 0 });
    const result = FittingQualities.preview('quayside', parts);
    if (result.traits.length) {
      a.traits = [...new Set([...(a.traits || []), ...result.traits])];
      a.bonuses = { ...a.bonuses, ...result.bonuses };
    }
    a.stage++;
    a.inputs = [...(a.inputs || []), ...parts.map((o) => o.n)];
    if (a.stage === 2) {
      S.standing[z]++;
      const flag = G.create('pennant', G.merchant(z), 100, 100);
      flag.marking = Tales.sites[z * 4 + 2][0];
      G.give(flag);
    }
    G.log(task[0] + ' · ' + Tales.sites[z * 4 + 2][0], 'goal');
    return true;
  }
  function power(command) {
    const z = G.zone,
      p = G.world.marks[z * 4 + 2],
      stage = S.archive.grid[z]?.stage || 0,
      task = lighting[stage];
    if (!task || range(p, S.p) > 1 || !G.visible(p)) return;
    const job = { p, site: Tales.sites[z * 4 + 2][0], name: task[0], kind: 'weld', icon: 'lamp' };
    if (command) return Work.shared(job, { ...command, stage, n: p }, quay);
    Work.custom(job, () => improveQuay(G, z, task), quay);
  }
  function details(o, f) {
    const rows = [];
    if (o.make) rows.push(line('Maker', escapedText(o.make)));
    if (o.finishColour) rows.push(line('Finish', escapedText(o.finishColour)));
    if (o.marking && !o.catchGrams && (!o.colour || Stock.shade(o)))
      rows.push(line('Marking', escapedText(o.marking)));
    const actions = [];
    if (CoastLife.canDrift(G, o)) actions.push(btn('drift:' + o.n, 'Release to current…', 'small'));
    if (o.personal) rows.push(text('Your inscription · ' + escapedText(o.personal)));
    actions.push(btn('inscribe:' + o.n, 'Add inscription', 'small'));
    return '<div class="provenance">' + rows.join('') + row(...actions) + '</div>';
  }
  function quick(o) {
    return (
      '<div class="history-tools">' +
      btn(
        'protect:' + o.n,
        (o.protected ? '★ Protected' : '☆ Protect') + (G.isBag(o) ? ' bag' : ''),
        'small' + (o.protected ? ' protected' : ''),
        false,
        'Keep out of crafting and trade'
      ) +
      (o.i === 'mug' || o.i === 'wireless' || o.i === 'handlamp'
        ? btn('showUse', 'Object controls', 'small')
        : '') +
      '</div>'
    );
  }
  function local(n) {
    return G.item(n) || G.get(lootP)?.items?.find((o) => o.n === n);
  }
  function again(n) {
    inventory(n, lootP, currentTab, true);
  }
  function notebook() {
    const old = S.archive.notes
      .map(
        (a, i) =>
          '<article class="pencil">' +
          escapedText(a.copy) +
          row(
            btn('point:' + a.p, svg('pin') + escapedText(a.place) + ' · Day ' + day(a.t), 'small'),
            btn('forget:' + i, 'Erase', 'small')
          ) +
          '</article>'
      )
      .join('');
    show(
      'notes',
      heading('Field notes', 'Day ' + G.day + ' · ' + G.location(), 'fieldbook') +
        '<div class="scroll"><textarea id="scribble" aria-label="Field note" maxlength="420" rows="4" placeholder="What did you notice here?"></textarea>' +
        row(mainBtn('writeHere', 'Note this place'), btn('fieldbook', 'Fieldbook')) +
        old +
        '</div>',
      'guide'
    );
  }
  function fieldbook() {
    const loc = G.location(),
      time = when(S.t);
    const card = (action, i, heading, copy, hot = '') =>
      btn(
        action,
        picture(i) +
          '<span><strong>' +
          heading +
          '</strong>' +
          tag(copy) +
          '</span>' +
          (hot ? key(hot) : svg('next')),
        'life-card'
      );
    const close = G.nearby(1).find(([p, f]) => f.heirloom && G.visible(p));
    const note = close
      ? row(btn('layout:' + close[0], svg('next') + ' Examine ' + G.fixtureName(close[1])))
      : '';
    show(
      'fieldbook',
      heading('Life on the Wash', loc + ' · Day ' + G.day + ' · ' + time, 'fieldbook') +
        '<div class="scroll">' +
        note +
        '<div class="life-pages">' +
        card('coast:tides', 'tidepost', 'Tide table', 'Crossings and gauges') +
        card('shore', 'rod', 'Fishing', 'Bait and casting', 'F') +
        card('coast:catch', 'strandfloat', 'Angling book', 'Rig a line and record catches') +
        card('homelife', 'mug', 'Household', 'Rooms, lighting and warmth') +
        card('hmsurfaces', 'handlamp', 'Furnish the room', 'Shelves, tools and drying') +
        card('rstShow', 'bearings', 'Restoration', 'Workshop, travel and light', 'U') +
        card('swRadio', 'wireless', 'Shortwave', 'Tune, listen and record') +
        card('powerBook', 'lamp', 'Quayside lighting', 'Connect the markets') +
        card('hmbook', 'pennant', 'Collection', 'Objects put on display') +
        card('notesHere', 'fieldbook', 'Field notes', 'Write on your chart') +
        '</div></div>' +
        row(btn('book', 'Journal'), btn('map', 'Chart'), btn('radio', 'Shore mesh')),
      'life-panel'
    );
  }
  function tune(G, n, f, task) {
    const parts = G.ingredients(task[2]);
    if (!parts) return false;
    parts.forEach((o) => G.remove(o));
    f.tuned = (f.tuned || 0) + 1;
    G.change(n, f);
    G.advance(task[3]);
    G.log(task[0] + ' · Upright piano', 'craft');
    return true;
  }
  // Only the host resolves materials.
  // Include the displayed project stage to reject two attempts at the same step.
  function action(G, c) {
    const { task, n, stage, text } = c,
      S = G.s;
    switch (task) {
      case 'writeHere':
        S.archive.notes.unshift({ copy: text.trim(), t: S.t, p: S.p, place: G.location() });
        return true;
      case 'forget':
        if (!S.archive.notes[n] || S.archive.notes[n].t !== c.time || S.archive.notes[n].copy !== text)
          return false;
        S.archive.notes.splice(n, 1);
        return true;
      case 'powerQuay': {
        const z = G.zone;
        if (
          n !== G.world.marks[z * 4 + 2] ||
          !G.visible(n) ||
          range(n, S.p) > 1 ||
          stage !== (S.archive.grid[z]?.stage || 0) ||
          !lighting[stage]
        )
          return false;
        return improveQuay(G, z, lighting[stage]);
      }
      case 'piano': {
        const f = G.get(n);
        return (
          f?.heirloom === 'piano' &&
          range(n, S.p) <= 1 &&
          G.visible(n) &&
          stage === (f.tuned || 0) &&
          !!pianoSteps[stage] &&
          tune(G, n, f, pianoSteps[stage])
        );
      }
      default:
        return false;
    }
  }
  function handle(k, v, u, command) {
    const n = Number(v);
    switch (k) {
      case 'fieldbook':
        fieldbook();
        break;
      case 'notesHere':
        notebook();
        break;
      case 'powerBook':
        quay();
        break;
      case 'powerQuay':
        power(command);
        break;
      case 'piano': {
        const f = G.get(n);
        if (f?.heirloom !== 'piano' || range(n, S.p) > 1 || !G.visible(n)) break;
        const task = pianoSteps[f.tuned || 0];
        if (!task) {
          Sound.shortwave(1, [262, 330, 392, 523, 494, 392, 330, 294, 262]);
          if (!command) G.advance(4);
          if (!finish()) layoutPanel(n);
          break;
        }
        const job = { p: n, site: 'Upright piano', name: task[0], kind: task[4], icon: task[1] };
        if (command) Work.shared(job, { ...command, stage: f.tuned || 0 }, () => layoutPanel(n));
        else
          Work.custom(
            job,
            () => tune(G, n, f, task),
            () => layoutPanel(n)
          );
        break;
      }
      case 'showUse':
        $('.provenance')?.scrollIntoView({ block: 'start' });
        break;
      case 'protect': {
        const o = local(n);
        if (!o || o.virtual) break;
        o.protected = !o.protected;
        queueSave();
        again(n);
        break;
      }
      case 'inscribe': {
        const o = local(n);
        if (!o) break;
        show(
          'inscribe',
          heading('Inscribe', defs[o.i].name, o.i) +
            '<textarea id="scribble" aria-label="Inscription" rows="3" maxlength="90"></textarea>' +
            row(btn('backToItem:' + n, 'Cancel'), mainBtn('writeOn:' + n, 'Save inscription')),
          'compact'
        );
        $('#scribble').value = o.personal || '';
        $('#scribble').focus();
        break;
      }
      case 'writeOn': {
        const o = local(n);
        if (!o) break;
        o.personal = $('#scribble').value.trim();
        queueSave();
        again(n);
        break;
      }
      case 'backToItem':
        again(n);
        break;
      case 'writeHere': {
        const copy = $('#scribble').value.trim();
        if (copy) {
          if (command) return CrewCoast.send({ ...command, text: copy }, notebook);
          S.archive.notes.unshift({ copy, t: S.t, p: S.p, place: G.location() });
          queueSave();
          notebook();
        }
        break;
      }
      case 'forget':
        if (command)
          return CrewCoast.send(
            { ...command, text: S.archive.notes[n]?.copy, time: S.archive.notes[n]?.t },
            notebook
          );
        S.archive.notes.splice(n, 1);
        queueSave();
        notebook();
        break;
      case 'drift': {
        const o = G.item(n);
        if (!CoastLife.canDrift(G, o)) break;
        show(
          'drift',
          heading('Give to the tide?', defs[o.i].name, o.i) +
            text(
              'The current carries this item and everything inside to a beach. Manoeuvring it back may take a long trip.'
            ) +
            row(btn('backToItem:' + n, 'Keep'), mainBtn('adrift:' + n, 'Cast off · 2 min')),
          'compact'
        );
        break;
      }
      case 'adrift':
        if (command) return CrewCoast.send(command, play);
        if (CoastLife.castOff(G, G.item(n)) && !finish()) play();
        break;
      default:
        return false;
    }
    return true;
  }
  function draw(c, g, p, u, v, t, lights) {
    const site = g.harbourPositions.get(p);
    if (site == null || !gridState(g, site >> 2)) return;
    c.fillStyle = '#241e19';
    c.fillRect(u + 11, v - 30, 3, 34);
    c.fillRect(u + 5, v - 31, 10, 3);
    c.fillStyle = g.night ? '#ffdc80' : '#c3b786';
    c.fillRect(u + 6, v - 28, 5, 6);
    if (g.night) lights.push([u + 9, v - 24, true]);
  }
  function upright(c, u, v, stage = 0) {
    const r = (a, b, w, h, col) => {
      c.fillStyle = col;
      c.fillRect(u + a, v + b, w, h);
    };
    r(-16, -23, 32, 31, '#1a1518');
    r(-14, -21, 28, 26, '#6d3d2c');
    r(-15, -23, 30, 3, '#bf8554');
    r(-12, -17, 24, 7, '#4b3029');
    r(-5, -15, 10, 1, '#cc9f5a');
    r(-15, -8, 30, 7, '#291f20');
    r(-14, -7, 28, 4, '#f5dcac');
    for (let i = 0; i < 13; i++) r(-13 + 2 * i, -7, 1, i % 4 ? 2 : 3, '#45302a');
    if (stage < 3) r(4, -7, 2, 4, '#120f13');
    else r(4, -7, 2, 4, '#fff6de');
    r(-13, 1, 25, 4, '#472629');
    r(-15, 5, 3, 5, '#2a1b17');
    r(12, 5, 3, 5, '#2a1b17');
    for (let j = 0; j < stage; j++) r(-5 + j * 4, 4, 2, 3, '#d59a4a');
  }
  return {
    init,
    migrate,
    identify,
    action,
    find,
    at,
    focus,
    handle,
    details,
    quick,
    draw,
    heirloom,
    upright,
    advance,
    gridState,
  };
})();
