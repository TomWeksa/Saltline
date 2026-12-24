'use strict';

// Profiles are regenerated from the survey. Only handled objects, read
// letters, the player's own writing and the two movable heirlooms persist.
const HistoryBook = (() => {
  const { hash, range, x, y } = Coast;
  const { defs } = Stock;
  const relics = [
    ['postcard', 'Postcard', 'paper', 7, 5, 'A faint rectangle marks the spot where the stamp was.'],
    [
      'print',
      'Photograph',
      'paper',
      10,
      6,
      'Cotton paper, deckled on two edges. Turn it over for the inscription.',
    ],
    [
      'negative',
      'Exposed film',
      'polymer',
      26,
      34,
      'Develop in a dark, dry workshop. A packet of charcoal makes a lightproof sleeve.',
    ],
    [
      'boxcamera',
      'Box camera',
      'electrical',
      460,
      770,
      'A little brown camera with a cloudy finder. A fresh strip of film fits behind the rear flap.',
    ],
    ['blankfilm', 'Roll film', 'polymer', 36, 40, 'One roll records a contact print of a place you visit.'],
    ['cutkey', 'Numbered brass key', 'copper', 23, 14, 'The cut matches one particular lock on this coast.'],
    [
      'pennant',
      'Quay pennant',
      'cotton',
      81,
      123,
      'The market keeper stitched this from the lining of an old mailbag.',
    ],
  ];
  for (const [i, name, material, m, v, desc] of relics)
    defs[i] = {
      i,
      name,
      material,
      m,
      v,
      desc,
      cat: i === 'boxcamera' ? 'Tools' : 'Salvage',
      ...(i === 'boxcamera' ? { slot: 'tool', recycle: ['glass', 'parts'] } : {}),
    };
  Stock.plans.push({ i: 'boxcamera', req: { lens: 1, parts: 1, leather: 1 }, time: 42, at: 'Bench', n: 1 });
  Stock.fittings.piano = ['wood', 'wire', 'bearings', 'plank'];
  Coast.names.piano = 'Upright piano';
  const first = [
    'Sylvia',
    'George',
    'Arthur',
    'Ida',
    'Frank',
    'Betty',
    'Ray',
    'Joyce',
    'Irene',
    'Douglas',
    'Suki',
    'Olive',
    'Tariq',
    'Rosa',
    'Ruth',
    'Alf',
  ];
  const last = [
    'Cole',
    'Atkinson',
    'Rook',
    'Bray',
    'Webb',
    'Dunn',
    'Hall',
    'Ali',
    'Sato',
    'Sands',
    'Reeve',
    'Fox',
    'Bell',
    'Curtis',
    'Price',
    'Shore',
    'Reed',
  ];
  const trades = {
    nets: [
      'net maker',
      'hook cord lure',
      'Never sat with their back to the window. Could mend a net in the dark.',
      'I’ll send the float back when you’ve finished painting the boat.',
    ],
    wireless: [
      'radio enthusiast',
      'wireless wire reelTape',
      'Kept a list of every ship they heard. The kettle shared a plug with the set.',
      'Try the receiver after dark. The voices carry better over water.',
    ],
    nurse: [
      'district nurse',
      'bandage herb spirit',
      'Marked the children’s heights on the pantry door. Kept an emergency tin by the stairs.',
      'Leave the unmade beds for me. The surgery is staying open late.',
    ],
    photos: [
      'amateur photographer',
      'boxcamera blankfilm negative',
      'Dark cloth over the window, little rectangles clipped along the washing line.',
      'I made two prints. Your copy is in with the letters.',
    ],
    grower: [
      'allotment keeper',
      'seeds carrot mug',
      'Kept seed envelopes folded from old racing slips.',
      'This year’s onions will grow to the size of a fist if the water stays down.',
    ],
    machinist: [
      'turner',
      'bearings parts oil',
      'Saved the useful ends of every bit of wire and kept them in a tobacco tin.',
      'I left the small pulley on the windowsill. The machine runs a little fast.',
    ],
    singer: [
      'chapel singer',
      'reelTape mug linen',
      'The good cups came out only after choir practice on Thursdays.',
      'We are one voice short for the service. Bring your copy of the music.',
    ],
    inn: [
      'publican',
      'mug tea oats',
      'Kept a little room upstairs for the stranded postman.',
      'Put the evening takings in the biscuit tin and mind the loose stair.',
    ],
  };
  const occupations = {
    house: ['nets', 'wireless', 'photos', 'grower', 'singer'],
    clinic: ['nurse'],
    lab: ['wireless', 'machinist'],
    works: ['machinist', 'wireless'],
    boat: ['nets', 'machinist'],
    inn: ['inn', 'singer'],
    store: ['grower', 'inn'],
    shed: ['machinist', 'photos'],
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
  const profile = (g, key) => {
    const lot = g.world.lots[key],
      n = code(g.s.seed, key),
      jobs = occupations[lot.kind] || occupations.house;
    const trade =
      key === 9 ? 'photos' : key === 20 ? 'machinist' : key === 96 ? 'wireless' : pick(jobs, n >>> 3);
    const name = pick(first, n >>> 6) + ' ' + pick(last, n >>> 11);
    const job = trades[trade];
    return {
      name,
      trade,
      job: job[0],
      supplies: job[1].split(' '),
      habit: job[2],
      letter: job[3],
      family: pick(
        ['Lived alone', 'Two generations', 'Shared with a lodger', 'A family of four', 'A couple'],
        n >>> 16
      ),
      resources: pick(['Reused what came to hand', 'Kept spares', 'Bought for life'], n >>> 13),
    };
  };
  const doorRubbing = 'Susan, no shoes. Half an inch taller since spring. Number ten, Jubilee Row.';
  // Only revise the old generated captions. Field notes, radio messages and
  // personal inscriptions stay exactly as the player wrote them.
  function updateCaptions(s) {
    const records = [
      s.bag,
      s.changes,
      s.haul,
      s.restorations,
      s.coast.parcels,
      s.archive.clippings,
      s.houseBook,
    ];
    while (records.length) {
      const o = records.pop();
      if (!o || typeof o !== 'object') continue;
      if (o.i) {
        if (typeof o.marking === 'string') {
          o.marking = o.marking.replace(/ · 19\d{2}$/, '');
          if (o.marking === 'G · WKS / 86') o.marking = 'G · WKS / B6';
        }
        if (o.i === 'print' && o.resident != null && typeof o.copy === 'string')
          o.copy = o.copy.replace(/ · 19\d{2} · Print /, ' · Print ');
        if (o.i === 'postcard' && o.h === 'Lookout Row · traced in soft pencil') o.copy = doorRubbing;
      }
      for (const value of Object.values(o)) if (value && typeof value === 'object') records.push(value);
    }
    const glass = s.coast.glossary;
    for (const [key, entry] of Object.entries(glass)) {
      if (entry.mark !== 'G · WKS / 86') continue;
      delete glass[key];
      entry.mark = 'G · WKS / B6';
      glass[entry.i + '-' + entry.colour + '-' + entry.mark] = entry;
    }
  }
  function init(g) {
    const s = g.s,
      lots = Object.values(g.world.lots);
    if (s.archive && !s.archive.undated) updateCaptions(s);
    s.archive ??= { clippings: [], notes: [], grid: {}, filed: [] };
    s.archive.undated = true;
    s.archive.found ??= {};
    const households = [];
    g.numberedLocks = new Map();
    for (const [key, f] of Object.entries(g.world.objects)) {
      const point = Number(key);
      if (!f.lock || !g.canAlter(point)) continue;
      const site = g.world.site(point);
      if (!g.numberedLocks.has(site)) g.numberedLocks.set(site, []);
      g.numberedLocks.get(site).push(point);
    }
    g.households = new Map();
    for (const lot of lots) {
      const who = profile(g, lot.key);
      const containers = lot.tiles.filter((q) => g.get(q)?.pool && !g.get(q).renew);
      who.cabinet =
        containers.find((q) => ['desk', 'suitcase', 'shelf', 'cupboard', 'toolbox'].includes(g.get(q).k)) ??
        containers[0];
      g.households.set(lot.key, who);
      if (!lot.owner) households.push(lot.key);
    }
    // Links are reciprocal. Both halves of a shared photo carry the same
    // image number and names even if discovered many seasons apart.
    households.sort((a, b) => code(s.seed, a + 790) - code(s.seed, b + 790));
    for (let j = 0; j + 1 < households.length; j += 2) {
      const a = households[j],
        b = households[j + 1];
      g.households.get(a).friend = b;
      g.households.get(b).friend = a;
    }
    if (!s.archive.installed) {
      s.archive.installed = true;
      install(g, 21, 'piano');
      install(g, 25, 'door');
    }
    g.harbourPositions = new Map(g.world.marks.map((p, j) => [p, j]).filter(([, j]) => j % 4 === 2));
  }
  function install(g, site, kind) {
    const lots = Object.values(g.world.lots).filter(
      (l) => !l.owner && !g.s.bases[l.key] && Math.floor(l.key / 4) === site
    );
    for (const lot of lots) {
      const table = lot.tiles.find(
        (p) => g.get(p)?.k === 'table' && g.get(p)?.decor && !Object.hasOwn(g.s.changes, p)
      );
      if (kind === 'door' && table != null) {
        g.change(table, { ...g.get(table), heirloom: kind });
        return;
      }
    }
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
        g.change(p, { k: kind === 'piano' ? 'piano' : 'table', decor: true, heirloom: kind });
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
      ['mug', 'pot', 'wireless', 'handlamp', 'boxcamera', 'watch', 'pan', 'knife', 'belt', 'bottle'].includes(
        o.i
      )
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
    if (o.i === 'negative') o.plate = n;
  }
  function find(g, p, f) {
    const lot = g.lotAt(p),
      who = g.households.get(lot?.key);
    if (!who || f.opened || lot.owner || f.renew) return;
    for (const o of f.items) {
      if (o.make && !o.marking)
        o.marking =
          'Scratched initials · ' +
          who.name
            .split(' ')
            .map((a) => a[0])
            .join('.');
    }
    if (who.cabinet !== p || g.s.archive.found[lot.key]) return;
    // Moving the searched cabinet must never reroll its owner's belongings.
    g.s.archive.found[lot.key] = true;
    const n = code(g.s.seed, lot.key),
      source = who.name + ' · ' + lot.label;
    const add = (i) => {
      const o = g.create(
        i,
        source,
        who.resources === 'Bought for life' ? 114 : 78 + (n % 22),
        72 + (n % 25),
        Math.min(25, f.wet ?? 5)
      );
      o.resident = lot.key;
      f.items.push(o);
      return o;
    };
    const tool = add(pick(who.supplies, n >>> 8));
    tool.marking = who.name;
    if (who.trade === 'photos') {
      if (tool.i !== 'blankfilm') add('blankfilm');
      if (tool.i !== 'negative') add('negative');
    }
    if (who.trade === 'wireless' && tool.i !== 'wireless' && n % 3 === 0) add('wireless');
    if (who.resources === 'Kept spares') add('wire');
    if (lot.key === 9 || who.trade === 'inn') add('mug').marking = who.name;
    const friend = g.households.get(who.friend);
    const stamp = friend ? Math.min(lot.key, who.friend) : lot.key;
    const letter = add('postcard');
    letter.copy =
      (friend
        ? friend.name +
          ' · ' +
          g.world.lots[who.friend].label +
          ' near ' +
          Tales.sites[g.world.site(g.world.lots[who.friend].tiles[0])][0]
        : 'Dear ' + who.name) +
      ' — ' +
      (friend?.letter || who.letter);
    if (Math.floor(lot.key / 4) === 5)
      letter.copy +=
        ' Ruth wants the pale green necks from Bell Sands. Bring them to the machine here at Jubilee Row.';
    const photo = add('print');
    photo.plate = code(g.s.seed, stamp);
    photo.copy =
      [who.name, friend?.name].filter(Boolean).sort().join(' and ') +
      ' · Print ' +
      ((photo.plate % 943) + 17);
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
    if (f.heirloom === 'door')
      return (
        section(
          'The cutting table',
          text(
            'This is a kitchen door laid across two trestles. Pencil lines climb one edge. The last reads “Susan, no shoes”. A removals docket at Jubilee Row mentions a door like this.'
          )
        ) + btn('archiveRub:' + p, 'Copy the markings', 'small')
      );
    const stage = f.tuned || 0,
      task = pianoSteps[stage];
    return (
      section(
        'Herringby upright',
        text(
          'A customs seal hangs from the lower panel. A crane hook scored the back. One key is ' +
            (stage === 3 ? 'a paler colour than the rest.' : 'missing.')
        )
      ) +
      (f.examined
        ? text('Empty tobacco tins. A chalk arrow points at the name of the chapel.')
        : row(btn('archivePanel:' + p, 'Open lower panel'))) +
      (task
        ? needs(task[2]) +
          row(btn('piano:' + p, task[0] + ' · ' + task[3] + ' min', '', !G.ingredients(task[2])))
        : row(btn('piano:' + p, 'Play the chapel tune')))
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
            : 'Bring power to the market. A live board lights the quay at night and extends the harbour radio by 40 tiles. One bank unit within nine tiles supplies four hours after dark. A solar roof adds an independent daylight supply.'
        ) +
        line('Local board', stage + ' / 3 stages') +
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
    if (o.copy) rows.push('<p class="pencil">' + escapedText(o.copy) + '</p>');
    const actions = [];
    const carried = !f && G.item(o.n) === o;
    if (o.i === 'boxcamera' && carried)
      actions.push(
        btn('expose:' + o.n, 'Expose roll · 4 min', 'small', !G.ingredients({ blankfilm: 1 }) || !o.d)
      );
    if (o.i === 'negative' && carried) {
      rows.push(
        text(
          'Develop under a sound roof after dark. Keep clean water and charcoal close to a bench or tool roll.'
        )
      );
      actions.push(btn('film:' + o.n, 'Develop · 35 min', 'small', !darkroom(o)));
    }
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
      (o.copy || o.resident != null
        ? btn('studycopy:' + o.n, o.i === 'print' ? 'View print' : 'Read markings', 'small')
        : '') +
      (o.i === 'negative' || o.i === 'boxcamera' || o.i === 'mug' || o.i === 'wireless' || o.i === 'handlamp'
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
  function darkroom(o, game = G) {
    return (
      game.inside &&
      !game.roofGap() &&
      game.night &&
      game.station('Bench') &&
      !!game.ingredients({ water: 1, charcoal: 1 }) &&
      !game.reserved(o)
    );
  }
  function takePhoto(G, camera) {
    const S = G.s;
    const film = G.ingredients({ blankfilm: 1 })?.[0];
    if (!film || camera?.i !== 'boxcamera' || !camera.d) return;
    const p = S.p;
    const plate = code(S.seed, p + S.t);
    const surroundings = G.sight().tiles;
    const f = G.nearby(4).find(([q]) => G.visible(q));
    const shot = {
      p,
      time: S.t,
      weather: G.weather,
      night: G.night,
      inside: G.inside,
      shore: surroundings.some((q) => 'wm'.includes(G.groundAt(q))),
      scene: f?.[1]?.k || '',
    };
    G.remove(film);
    G.wear(camera, 1);
    G.advance(4);
    const negative = G.create('negative', 'Exposed at ' + G.location(), camera.q, 100);
    Object.assign(negative, {
      shot,
      plate,
      marking: G.location() + ' · Day ' + (Math.floor(shot.time / 1440) + 1),
    });
    G.give(negative);
    G.log('The shutter clicked. Develop the film indoors after dark.', 'craft');
    return negative;
  }
  function contactPrint(G, o) {
    const parts = G.ingredients({ water: 1, charcoal: 1 });
    if (!parts) return false;
    parts.forEach((a) => G.remove(a));
    G.remove(o);
    G.advance(35);
    const photo = G.create('print', 'Developed by Mae', o.q, 100);
    photo.plate = o.plate;
    photo.shot = o.shot;
    photo.copy = o.shot
      ? o.marking + ' · ' + o.shot.weather
      : 'The old flood wall. Someone has written “Before the breach” on the sleeve.';
    photo.resident = o.resident;
    photo.from = 'Film #' + o.n;
    G.give(photo);
    G.log('A print emerges.', 'craft');
    return photo;
  }
  function develop(o, command) {
    if (o?.i !== 'negative' || !darkroom(o)) return;
    const p = G.stationTile('Bench') ?? S.p;
    const job = { name: 'Develop contact print', p, site: 'Darkroom', icon: 'print', kind: 'stir' };
    const after = () => {
      const photo = S.bag.find((a) => a.from === 'Film #' + o.n);
      if (photo) read(photo, !!command);
      else play();
    };
    if (command) return Work.shared(job, command, after);
    Work.custom(job, () => !!contactPrint(G, o), after);
  }
  // A tiny contact print records the scene at exposure, never the later state
  // of the world. Paired household prints share the exact same negative.
  function print(canvas, o) {
    const c = canvas.getContext('2d'),
      roll = Coast.rand(o.plate || 1),
      r = (n) => Math.floor(roll() * n);
    const shade = ['#19191a', '#4a413a', '#776859', '#a89273', '#d3be99', '#faedcc'];
    const px = (i, u, v, w = 1, h = 1) => {
      c.fillStyle = shade[i];
      c.fillRect(u, v, w, h);
    };
    const shot = o.shot;
    px(shot?.night ? 1 : 4, 0, 0, 160, 88);
    if (shot?.inside) {
      px(1, 0, 0, 160, 88);
      for (let i = 0; i < 160; i += 8) px(2, i, 0, 7, 65);
      px(0, 50, 8, 60, 42);
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 2; j++) px(shot.night ? 1 : 5, 53 + 19 * i, 11 + 18 * j, 16, 16);
      px(3, 33, 61, 110, 5);
      px(4, 53, 50, 9, 11);
      px(0, 54, 50, 7, 1);
      px(0, 39, 66, 6, 22);
      px(0, 131, 66, 6, 22);
      px(3, 113, 42, 18, 18);
      px(0, 117, 46, 9, 9);
    } else {
      for (let i = 0; i < 23; i++) px(shot?.night ? 3 : 5, r(160), r(30), r(17) + 1, 1 + r(3));
      for (let i = 0; i < 160; i += 2) px(2 + r(2), i, 34 + r(4), 2, 11);
      for (let j = 0; j < 7; j++) {
        const left = r(150),
          top = 26 + r(11),
          w = 8 + r(14);
        px(3, left, top, w, 43 - top);
        px(1, left - 1, top - 2, w + 2, 3);
        for (let i = 0; i < w - 3; i += 5) px(1, left + 1 + i, top + 2, 2, 4);
      }
      px(shot && !shot.shore ? 2 : 3, 0, 42, 160, 46);
      for (let i = 0; i < 170; i++) px(2 + r(3), r(160), 42 + r(43), 1 + r(11));
      if (!shot || shot.shore) {
        const dx = 12 + r(32);
        px(0, dx, 9, 7, 33);
        px(5, dx + 1, 10, 3, 31);
        px(1, dx - 2, 6, 11, 6);
        px(5, dx, 7, 7, 3);
        for (let i = 0; i < 5; i++) px(1, 75 + i, 48 + i, 48 - 2 * i);
        px(0, 93, 15, 1, 35);
        for (let i = 0; i < 28; i++) px(5, 95, 17 + i, 1 + Math.floor(i * 0.64));
      }
      if (!shot)
        for (let i = 0; i < 2; i++) {
          const u = 85 + r(4) + i * 21,
            v = 42 + r(10);
          px(0, u + 1, v, 9, 11);
          px(3, u + 2, v + 4, 7, 7);
          px(1, u - 2, v + 11, 15, 30);
          px(0, u - 3, v + 14, 3, 24);
          px(0, u + 8, v + 12, 4, 24);
        }
    }
    if (shot?.scene && !shot.inside) Props.draw(c, shot.scene, 52, 75, 2);
    const photo = c.getImageData(0, 0, 160, 88);
    for (let i = 0; i < photo.data.length; i += 4) {
      const d = photo.data,
        l = d[i] * 0.31 + d[i + 1] * 0.6 + d[i + 2] * 0.09 + r(18) - 9;
      d[i] = l * 1.12;
      d[i + 1] = l;
      d[i + 2] = l * 0.83;
    }
    c.putImageData(photo, 0, 0);
  }
  function fileClipping(book, o) {
    if (book.clippings.some((a) => a.n === o.n)) return;
    book.clippings.unshift({
      i: o.i,
      n: o.n,
      copy: o.copy,
      plate: o.plate,
      marking: o.marking,
      shot: o.shot,
      resident: o.resident,
      h: o.h,
      personal: o.personal,
    });
  }
  function read(o, fromFile = false) {
    const book = S.archive;
    if (!o) return;
    if (!fromFile && !book.clippings.some((a) => a.n === o.n)) {
      fileClipping(book, o);
      queueSave();
    }
    const who = G.households.get(o.resident);
    const match = o.plate && book.clippings.find((a) => a.n !== o.n && a.plate === o.plate);
    show(
      'archive',
      heading(defs[o.i].name, 'From ' + escapedText(o.h), o.i) +
        '<div class="scroll">' +
        (o.i === 'print' ? '<canvas id="contact" width="160" height="88"></canvas>' : '') +
        '<div class="pencil">' +
        escapedText(o.copy || o.marking || o.h) +
        '</div>' +
        (who
          ? section(
              who.name,
              line('Occupation', who.job) +
                line('Household', who.family) +
                line('Buying habits', who.resources) +
                text(who.habit)
            )
          : '') +
        (match ? text('Same negative as the photograph from ' + escapedText(match.h) + '.') : '') +
        (o.shot ? btn('point:' + o.shot.p, 'Locate photograph') : '') +
        '</div>' +
        row(btn('archive', 'Scrapbook'), btn('fieldbook', 'Fieldbook')),
      'guide'
    );
    if (o.i === 'print') print($('#contact'), o);
  }
  function scrapbook() {
    const entries = S.archive.clippings
      .map((o) =>
        btn(
          'clipping:' + o.n,
          picture(o) +
            '<span>' +
            escapedText(o.h) +
            tag(escapedText(o.marking || defs[o.i].name)) +
            '</span>' +
            svg('next'),
          'entry'
        )
      )
      .join('');
    show(
      'archive',
      heading('Scrapbook', 'Copies kept by Mae', 'print') +
        '<div class="scroll">' +
        (entries ||
          text(
            'Read a letter or turn over a photograph in inventory. Mae keeps a copy here, even after the original changes hands.'
          )) +
        '</div>' +
        row(btn('fieldbook', 'Fieldbook')),
      'guide'
    );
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
        (G.world.services
          ? card('contacts', 'compass', 'Road contacts', 'Directions and opening hours')
          : '') +
        card('coast', 'seashell', 'Walk the strand', 'Pools, drift and wildlife', 'O') +
        card('coast:tides', 'tidepost', 'Tide table', 'Crossings and gauges') +
        card('shore', 'rod', 'Fishing', 'Bait and casting', 'F') +
        card('coast:catch', 'strandfloat', 'Angling book', 'Rig a line and record catches') +
        card('homelife', 'mug', 'Household', 'Rooms, lighting and warmth') +
        card('hmsurfaces', 'handlamp', 'Furnish the room', 'Shelves, tools and drying') +
        card('rstShow', 'bearings', 'Restoration', 'Workshop, travel and light', 'U') +
        card('swRadio', 'wireless', 'Shortwave', 'Tune, listen and record') +
        card('powerBook', 'lamp', 'Quayside lighting', 'Connect the markets') +
        card('hmbook', 'pennant', 'Collection', 'Objects put on display') +
        card('archive', 'print', 'Scrapbook', 'Photographs and letters') +
        card('notesHere', 'postcard', 'Field notes', 'Write on your chart') +
        '</div></div>' +
        row(btn('book', 'Journal'), btn('map', 'Chart'), btn('radio', 'Shore mesh')),
      'life-panel'
    );
  }
  function examine(G, n, f) {
    const page = G.create(
      'postcard',
      f.heirloom === 'door' ? 'Lookout Row · traced in soft pencil' : 'White Marsh · customs ticket'
    );
    page.copy =
      f.heirloom === 'door'
        ? doorRubbing
        : 'Herringby upright. Deliver to the chapel at Lye Reach. Thirty-six tins retained at Customs. Key still missing.';
    G.give(page);
    f.examined = true;
    G.change(n, f);
    G.advance(3);
    return page;
  }
  function tune(G, n, f, task) {
    const parts = G.ingredients(task[2]);
    if (!parts) return false;
    parts.forEach((o) => G.remove(o));
    f.tuned = (f.tuned || 0) + 1;
    G.change(n, f);
    G.advance(task[3]);
    G.log(task[0] + ' · Herringby upright', 'craft');
    return true;
  }
  // Only the host resolves materials, camera scene and physical discoveries.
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
      case 'studycopy': {
        const p = c.store;
        const near =
          Number.isInteger(p) && p >= 0 && p < G.world.ground.length && range(p, S.p) <= 1 && G.visible(p);
        const f = near && G.get(p);
        const o = G.item(n) || (f && !f.lock && f.items?.find((a) => a.n === n));
        if (!o || o.virtual || !(o.copy || o.resident != null)) return false;
        fileClipping(S.archive, o);
        return true;
      }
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
      case 'archiveRub':
      case 'archivePanel':
      case 'piano': {
        const f = G.get(n);
        if (!f?.heirloom || range(n, S.p) > 1 || !G.visible(n)) return false;
        if (task === 'piano')
          return (
            f.heirloom === 'piano' &&
            stage === (f.tuned || 0) &&
            !!pianoSteps[stage] &&
            tune(G, n, f, pianoSteps[stage])
          );
        if (f.examined) return false;
        fileClipping(S.archive, examine(G, n, f));
        return true;
      }
      case 'expose':
        return !!takePhoto(G, G.item(n));
      case 'film': {
        const o = G.item(n);
        if (o?.i !== 'negative' || !darkroom(o, G)) return false;
        const photo = contactPrint(G, o);
        if (!photo) return false;
        fileClipping(S.archive, photo);
        return true;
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
      case 'archive':
        scrapbook();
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
      case 'archiveRub':
      case 'archivePanel': {
        const f = G.get(n);
        if (!f?.heirloom || !G.visible(n) || range(n, S.p) > 1) break;
        if (!f.examined) {
          if (command) return CrewCoast.send(command, () => read(S.archive.clippings[0], true));
          const page = examine(G, n, f);
          if (!finish()) read(page);
        } else scrapbook();
        break;
      }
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
        const job = { p: n, site: 'Herringby upright', name: task[0], kind: task[4], icon: task[1] };
        if (command) Work.shared(job, { ...command, stage: f.tuned || 0 }, () => layoutPanel(n));
        else
          Work.custom(
            job,
            () => tune(G, n, f, task),
            () => layoutPanel(n)
          );
        break;
      }
      case 'studycopy':
        if (command)
          return CrewCoast.send({ ...command, store: lootP }, () =>
            read(
              S.archive.clippings.find((a) => a.n === n),
              true
            )
          );
        read(local(n));
        break;
      case 'clipping':
        read(
          S.archive.clippings.find((a) => a.n === n),
          true
        );
        break;
      case 'film':
        develop(G.item(n), command);
        break;
      case 'expose': {
        if (command) {
          const prior = S.serial;
          return CrewCoast.send(command, () =>
            again(S.bag.find((o) => o.n > prior && o.i === 'negative')?.n || n)
          );
        }
        const negative = takePhoto(G, G.item(n));
        if (negative && !finish()) again(negative.n);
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
