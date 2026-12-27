// Projects sit on the walking surface, so old doorways, roads and save files
// remain usable. Installed parts retain the serial, day and grade of each input.
const Restoration = (() => {
  'use strict';
  const { range, dist, neighbours, hash, id, x, y } = Coast;
  for (const [i, name, m, v, desc] of [
    [
      'cabochon',
      'Polished sea glass',
      32,
      36,
      'A rounded, translucent pebble. Wire-wrap it at the barrel polisher in Glasshaven.',
    ],
    [
      'pendant',
      'Glass pendant',
      55,
      60,
      'A coil of copper follows the edge of the glass. Keep it, put it on display or offer it at Mill Wharf.',
    ],
  ])
    Stock.defs[i] = { i, name, m, v, material: 'glass', cat: 'Salvage', desc };

  const designs = {
    cycle: {
      name: 'Post round bicycle',
      icon: 'bearings',
      region: 'Ropewalk · Lampwick',
      site: 1,
      hint: 'Look for a black roadster near the middle of Ropewalk. The brass bell shows through the rust.',
      note: 'The chain is rusted solid and both tyres are flat. A working bicycle saves energy on the road.',
      ready: 2,
      parts: [
        ['Free the chain', 'The links have set hard around the cog.', { oil: 1, chain: 1 }, 30, 'turn'],
        [
          'Patch both tubes',
          'Ride roads, paths, hardstanding and bridges faster. Riding saves energy.',
          { rubber: 1, tape: 1 },
          28,
          'turn',
        ],
        [
          'Rear panniers',
          'Two post bags. Carry 16 L up to 12 kg separately from your kit.',
          { leather: 2, cord: 2, wire: 1 },
          55,
          'stitch',
        ],
        [
          'Hub dynamo',
          'A hundred ridden tiles tops up a carried shortwave receiver by ten points.',
          { coil: 1, bearings: 1, wire: 1 },
          60,
          'weld',
        ],
      ],
    },
    tumbler: {
      name: 'Barrel polisher',
      icon: 'dynamo',
      region: 'Jubilee Row · Glasshaven',
      site: 5,
      hint: 'Look for the barrel polisher near the centre of Jubilee Row. It takes sea glass from the strand.',
      note: 'Fine green grit coats the bottom of the drum. Try the strand at Bell Sands for bottle glass.',
      ready: 2,
      parts: [
        [
          'Seat the bearings',
          'The shaft has worn two long grooves in the mounting.',
          { bearings: 1, wire: 1 },
          35,
          'turn',
        ],
        [
          'Line the barrel',
          'Turn it by hand to polish glass from the beaches.',
          { rubber: 1, resin: 1, plank: 1 },
          55,
          'hammer',
        ],
        [
          'Wind the motor',
          'Use live power or one stored unit for a quicker finish.',
          { coil: 1, belt: 1, fuse: 1 },
          70,
          'weld',
        ],
      ],
    },
    cutter: {
      name: 'Sailing dinghy',
      icon: 'raft',
      region: 'Breakers Quay · Herringby',
      site: 18,
      hint: 'A fourteen-foot clinker dinghy lies on the nearest strand to the centre of Breakers Quay. There’s red paint under the tar.',
      note: 'Two coats of pitch cover the planks. Check the seams before launching from Breakers Quay.',
      ready: 3,
      parts: [
        [
          'Sister the ribs',
          'A split runs from the stern to the centre thwart.',
          { plank: 3, nails: 2 },
          100,
          'saw',
        ],
        [
          'Caulk the hull',
          'Seal the seams before the tide lifts her.',
          { resin: 3, cloth: 2, rope: 1 },
          85,
          'stitch',
        ],
        [
          'Hang the rudder',
          'Launch under oars with a 36 L open hold and 28 kg capacity.',
          { plank: 2, scrap: 1, parts: 1 },
          95,
          'hammer',
        ],
        [
          'Rig a patchwork sail',
          'Shorten crossings. The sail draws best outside storms.',
          { fabric: 3, rope: 2, wood: 2 },
          140,
          'stitch',
        ],
        [
          'Fit a deck locker',
          'Keep cargo dry. Capacity rises to 96 L and 72 kg.',
          { plank: 3, sheet: 2, tape: 1, nails: 1 },
          105,
          'hammer',
        ],
        [
          'Fit the outboard',
          'Motor through deep water in one minute per tile, even in a storm.',
          { motor: 1, parts: 1, oil: 1 },
          95,
          'turn',
        ],
      ],
    },
    light: {
      name: 'East Pier light',
      icon: 'lens',
      region: 'Lantern House · Last Light',
      site: 26,
      remote: 79,
      hint: 'Find Lantern House near East Pier, on the Last Light coast.',
      note: 'Salt crusts the lens housing. The gallery has a clear view over the approach to East Pier.',
      ready: 4,
      parts: [
        [
          'Shore up the gallery',
          'The last stair and half the landing have gone.',
          { brickwork: 2, ingot: 1, plank: 3 },
          120,
          'hammer',
        ],
        [
          'Free the carriage',
          'A broken bearing and a seized reduction gear.',
          { bearings: 2, parts: 2, oil: 2 },
          100,
          'turn',
        ],
        [
          'Rebuild the optic',
          'Three sections of the Fresnel have fallen out of the frame.',
          { lens: 3, resin: 2, glass: 2 },
          135,
          'turn',
        ],
        [
          'Connect the lamps',
          'Run on a charged bank or a reserve cell. Survey four extra tiles after dark in Last Light.',
          { accumulator: 1, cable: 2, fuse: 2, coil: 1 },
          145,
          'weld',
        ],
        [
          'Commission the beacon',
          'Restore the 7,180 kHz identification signal while the lamp is operational.',
          { circuit: 2, wire: 2, cable: 1 },
          105,
          'weld',
        ],
        [
          'Replace the solar roof',
          'Charge the reserve automatically by daylight.',
          { panel: 2, cable: 2, ingot: 1 },
          180,
          'hammer',
        ],
      ],
    },
  };
  const names = Object.keys(designs);
  function spot(g, k, design) {
    const anchor = design.remote != null ? g.world.remote[design.remote].p : g.world.home[design.site];
    let choice = null,
      score = Infinity;
    // Select public frontage, never a resident's home or a passage.
    for (let r = 0; r <= 58; r++) {
      for (let dx = -r; dx <= r; dx++)
        for (let dy = -r; dy <= r; dy++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const X = x(anchor) + dx,
            Y = y(anchor) + dy;
          if (X < 1 || Y < 1 || X >= Coast.W - 1 || Y >= g.world.height - 1) continue;
          const p = id(X, Y),
            ch = g.world.ground[p];
          if (
            !'dgcsruabf'.includes(ch) ||
            g.s.coast.parcels[p] ||
            g.s.coast.pots[p] ||
            g.s.coast.posts[p] ||
            g.get(p) ||
            g.lotAt(p)?.owner ||
            g.lotAt(p)?.gates.includes(p)
          )
            continue;
          const ns = neighbours(p),
            water = ns.some((q) => 'wm'.includes(g.world.ground[q]));
          if (k === 'cutter' && !water) continue;
          if (!ns.some((q) => g.pass(q, false))) continue;
          const points =
            dist(p, anchor) +
            (g.lotAt(p) ? 7 : 0) +
            (k === 'cycle' && ch !== 'r' && ch !== 'd' ? 3 : 0) +
            (k === 'cutter' && !ns.some((q) => g.world.ground[q] === 'w') ? 3 : 0) +
            (hash(g.s.seed ^ p) % 100) / 100;
          if (points < score) {
            choice = p;
            score = points;
          }
        }
      if (score < r + 1) break;
    }
    return choice ?? anchor;
  }
  function init(g) {
    const world = (g.s.restorations ??= {});
    world.sites ??= {};
    for (const [key, d] of Object.entries(designs)) {
      world.sites[key] ??= { key, p: spot(g, key, d), parts: [], items: [], wet: 7 };
    }
    const boat = world.sites.cutter;
    boat.hull ??= { i: 'raft', d: 100, q: 110, w: 0, uses: 0 };
    boat.name ??= 'Redwing';
    world.sites.light.reserve ??= 0;
    world.sites.light.fittedCell ??= null;
    world.sites.light.battery ??= 0;
    world.air ??= { frequency: 6030, log: [] };
  }
  function label(a) {
    return a.key === 'cutter' && a.parts.length >= 3
      ? designs.cutter.name + ' · ' + a.name
      : designs[a.key].name;
  }
  const ready = (a) => a.parts.length >= designs[a.key].ready;
  const nearby = (g, a) => range(g.s.p, a.p) <= 1 && (a.p === g.s.p || g.visible(a.p));
  const known = (g, a) => !!g.seen[a.p] || a.parts.length > 0 || nearby(g, a);
  function at(g, p) {
    const a = g.s.restorations?.sites;
    if (!a) return;
    // Called on every rendered tile, including distant zooms.
    if (a.cycle.p === p) return a.cycle;
    if (a.cutter.p === p) return a.cutter;
    if (a.tumbler.p === p) return a.tumbler;
    if (a.light.p === p) return a.light;
  }
  const boat = (g) => (g.s.restorations?.ride === 'cutter' ? g.s.restorations.sites.cutter.hull : null);
  const riding = (g) => g.s.restorations?.ride === 'cycle';
  // The permanent accumulator and the removable backup have separate charge.
  const cellMinutes = 12 * 60;
  const lightReserve = (a) => (a?.reserve || 0) + (a?.fittedCell ? (a.battery * cellMinutes) / 100 : 0);
  const light = (g) => (lightReserve(g.s.restorations?.sites.light) > 0 && g.zone === 6 && g.night ? 4 : 0);
  const park = (g) => {
    if (g.s.restorations) delete g.s.restorations.ride;
  };
  const road = (g, p) => 'drbc'.includes(g.world.ground[p]);
  const beach = (g, p) =>
    'wmus'.includes(g.world.ground[p]) || neighbours(p).some((q) => 'wm'.includes(g.world.ground[q]));
  function cost(g, p, raw) {
    if (riding(g) && road(g, p)) return 1 + (g.s.stealth ? 1 : 0) + (g.s.haul ? 1 : 0);
    if (!boat(g) || g.groundAt(p) !== 'w') return raw;
    const a = g.s.restorations.sites.cutter;
    const fast = a.hull.d >= 20 && (a.parts.length === 6 || (a.parts.length >= 4 && g.weather !== 'storm'));
    // A loose motor is only fitted automatically to the folding coracle.
    return Math.max(1, raw + (g.tool('motor') ? 2 : 0) - (fast ? 2 : 0));
  }
  function move(g, p) {
    const s = g.s,
      w = s.restorations;
    if (!w?.ride) return;
    const a = w.sites[w.ride];
    if (w.ride === 'cycle' && road(g, p) && !s.haul) {
      a.distance = (a.distance || 0) + 1;
      // At ordinary load the roadster saves much of the exertion of each step.
      s.energy = Math.min(100, s.energy + 0.045);
      if (a.parts.length >= 4 && a.distance % 10 === 0) {
        const radio = g.tool('wireless');
        if (radio && radio.fittedCell !== null) radio.power = Math.min(100, (radio.power ?? 100) + 1);
      }
    } else if (w.ride === 'cycle' || !beach(g, p)) {
      g.log(
        (w.ride === 'cycle' ? 'Parked the bicycle' : 'Beached the sailing dinghy') +
          ' at ' +
          x(a.p) +
          ' / ' +
          y(a.p) +
          '.',
        'pack'
      );
      park(g);
      return;
    }
    a.p = p;
  }
  function advance(g, previousTime) {
    const w = g.s.restorations;
    if (!w) return;
    const lamp = w.sites.light;
    if (ready(lamp)) {
      // One unit on the bank buys six hours, drawn only in darkness.
      for (let t = previousTime; t < g.s.t; ) {
        const dt = Math.min(g.s.t - t, 60 - (t % 60));
        if (g.climate(t).sun) {
          if (lamp.parts.length >= 6) lamp.reserve = Math.min(1440, lamp.reserve + dt * 2);
        } else {
          if (lamp.reserve <= dt && g.drawPower(lamp.p, 1)) {
            lamp.reserve += 360;
          }
          if (lamp.reserve < dt && lamp.fittedCell) {
            const remaining = lamp.battery - ((dt - lamp.reserve) * 100) / cellMinutes;
            lamp.battery = remaining > 1e-8 ? remaining : 0;
          }
          lamp.reserve = Math.max(0, lamp.reserve - dt);
        }
        t += dt;
      }
    }
    for (const a of [w.sites.cycle, w.sites.cutter])
      if (a.items.length) {
        const exposed = g.world.roofs[a.p] == null;
        a.wet =
          a.parts.length >= 5
            ? 3
            : exposed && ['rain', 'snow', 'storm'].includes(g.weather)
              ? 55
              : exposed && beach(g, a.p)
                ? 22
                : 6;
        g.freshen(a);
      }
  }

  // A cleared slot can be revisited indefinitely. Every action validates
  // again before removing real copies so recipe previews and costs agree.
  function projectJob(g, a, name, icon, kind, minutes, req, apply) {
    return {
      job: { p: a.p, site: label(a), name, icon, kind },
      run() {
        if (!nearby(g, a)) return g.fail('Stand beside the project first.');
        const ingredients = g.ingredients(req);
        if (!ingredients) return g.fail('Gather the missing materials first.');
        const grade = ingredients.length
          ? Math.round(ingredients.reduce((v, o) => v + 100 * Stock.quality(o), 0) / ingredients.length)
          : 100;
        for (const o of ingredients) g.remove(o);
        if (apply(ingredients, grade) === false) return false;
        g.log(name + ' · ' + designs[a.key].name, 'repair');
        g.advance(minutes);
        return true;
      },
    };
  }
  function restore(g, a) {
    const n = a.parts.length,
      d = designs[a.key],
      part = d.parts[n];
    if (!part) return;
    const [name, , required, minutes, kind] = part;
    const req = a.motorRemoved && n === 2 ? { motor: 1, belt: 1, fuse: 1 } : required;
    return projectJob(g, a, name, d.icon, kind, minutes, req, (items, grade) => {
      a.parts.push({ day: g.day, grade, serials: items.map((o) => o.n) });
      if (a.key === 'light' && n === 3) a.reserve = 1440;
      if (a.key === 'cutter' && n === 2) a.hull.q = Math.max(65, grade);
      if (a.key === 'tumbler' && n === 2) delete a.motorRemoved;
    });
  }
  function glass(g, a, wrap) {
    if (!ready(a)) return;
    const fast = !wrap && a.parts.length >= 3 && g.gridAvailable(a.p);
    const i = wrap ? 'pendant' : 'cabochon';
    return projectJob(
      g,
      a,
      wrap ? 'Wrap the pendant' : 'Polish sea glass',
      i,
      'turn',
      wrap ? 15 : fast ? 12 : 50,
      wrap ? { cabochon: 1, wire: 1 } : { seaglass: 1 },
      (items, grade) => {
        if (fast) g.drawPower(a.p, 1);
        const first = items[0],
          o = g.create(i, 'Jubilee Row · from ' + first.h, grade, 100, 0, false);
        Traits.apply(o, Traits.preview({ i }, items));
        o.colour = first.colour || 'Bottle green';
        o.marking = first.marking || 'Rounded by the tide';
        o.from = items.map(Traits.reference).join(', ');
        g.give(o);
      }
    );
  }
  function salvage(g, a) {
    if (a.motorRemoved || a.parts.length >= 3) return;
    return projectJob(g, a, 'Lift out the motor', 'motor', 'turn', 35, {}, () => {
      g.give(g.create('motor', 'Jubilee Row · barrel polisher', 89, 67));
      a.motorRemoved = true;
    });
  }
  function exchange(g) {
    const offer = g.ingredients({ pendant: 1 });
    if (!offer || range(g.s.p, g.world.marks[6]) > 1 || !g.visible(g.world.marks[6])) return;
    g.remove(offer[0]);
    g.give(g.create('oil', 'Mill Wharf · exchanged for a pendant', 100, 100));
    for (let n = 0; n < 1 + (offer[0].bonuses?.trade || 0); n++)
      g.give(g.create('cell', 'Mill Wharf · exchanged for a pendant', 100, 100));
    g.advance(5);
    return true;
  }
  function capacity(a) {
    if (a.key === 'cycle') return a.parts.length >= 3 ? [16000, 12000] : null;
    if (a.key === 'cutter' && ready(a)) return a.parts.length >= 5 ? [96000, 72000] : [36000, 28000];
    return null;
  }
  function space(a, g = G) {
    const used = a.items.reduce((total, o) => total + Stock.volumeOf(o), 0);
    const [ml, grams] = capacity(a);
    return [ml - used, grams - g.grams(a.items)];
  }
  function loadError(a, o, g = G) {
    if (g.worn(o) && !g.isBag(o)) return 'Equipped';
    const [ml, grams] = space(a, g);
    if (g.packedVolume(o) > ml) return 'Full';
    if (g.grams(g.bundle(o)) > grams) return 'Too heavy';
    return g.moveError(o, null, g.s.bag, a.items);
  }
  function transfer(g, a, n, dest, take) {
    if (!capacity(a) || !nearby(g, a)) return;
    const o = g.item(n);
    if (!take) {
      if (!o || loadError(a, o, g)) return;
      if (!g.moveItem(o, null, g.s.bag, a.items)) return;
    } else {
      const item = a.items.find((v) => v.n === n);
      if (!item) return;
      const bag = dest != null ? g.item(dest) : g.isBag(item) ? null : g.roomFor(item, a.items) || g.equipped('bag');
      if (dest != null && !bag) return g.fail('The selected bag has moved.');
      if (!g.moveItem(item, bag, a.items, g.s.bag)) return;
    }
    return true;
  }
  let cargoFilter = 'All';
  function cargo(a, target, retain = false) {
    if (!capacity(a) || !nearby(G, a)) return menu(a.key);
    // The filter affects the rows on both sides, never the actual
    // displacement or weight of the vehicle and its stowed bags.
    const matches = (o) => cargoFilter === 'All' || Stock.defs[o.i].cat === cargoFilter;
    const [ml, g] = space(a),
      targetItem = a.items.find((o) => o.n === target && matches(o));
    const empty = text(cargoFilter === 'All' ? 'Empty' : 'No items in this category.');
    const entry = (id, o, items, desc, disabled = false) =>
      btn(
        id,
        picture(o) + '<span>' + itemName(o, items) + tag(desc) + '</span>' + svg('next'),
        'entry',
        disabled
      );
    const stash = S.bag.filter(matches)
      .map((o) => {
        const block = loadError(a, o);
        return entry(
          'rstLoad:' + a.key + ':' + o.n,
          o,
          S.bag,
          block || 'Stow · ' + G.packedVolume(o) + ' ml',
          !!block
        );
      })
      .join('');
    const stored = a.items.filter(matches)
      .map((o) =>
        entry(
          'rstCargo:' + a.key + ':' + o.n,
          o,
          a.items,
          (o.bagId ? 'Inside ' + itemName(G.container(o.bagId, a.items), a.items) + ' · ' : '') +
            G.grams(G.bundle(o, a.items)) +
            ' g'
        )
      )
      .join('');
    let targets = '';
    if (targetItem) {
      const bags = G.containers();
      const incoming = G.isBag(targetItem);
      const choices = incoming || !bags.length ? [null] : bags;
      targets = section(
        itemName(targetItem, a.items),
        choices.map((bag) => {
          const error = G.moveError(targetItem, bag, a.items);
          const title = incoming ? 'Equip bag' : bag ? 'Take → ' + bagName(bag) : 'Take';
          let hint = error ? escapedText(error) : '';
          if (!error && bag) {
            const { used, capacity } = G.bagLoad(bag);
            hint = volume(used + G.packedVolume(targetItem, a.items)) + ' / ' + volume(capacity);
          }
          return btn(
            'rstTake:' + a.key + ':' + target + (bag ? '~' + bag.n : ''),
            title + (hint ? tag(hint) : ''),
            'entry',
            !!error
          );
        }).join('')
      );
    }
    show(
      'restoration',
      heading(
        escapedText(label(a)),
        'Cargo · ' + ml + ' ml and ' + fmt(g / 1000) + ' kg free',
        designs[a.key].icon
      ) +
        row(
          btn('rstShow:' + a.key, 'Back to project'),
          targetItem ? btn('rstCargo:' + a.key + ':0', 'Back to cargo') : ''
        ) +
        tabList(catList.map((k) => [k, k]), 'rstFilter:' + a.key, cargoFilter) +
        split(
          section('Carried · choose one to stow', stash || empty),
          '<div class="scroll">' +
            (targets || section('Stowed · choose one to take', stored || empty)) +
            '</div>'
        ),
      'wide salvage-bay',
      retain
    );
    $('.salvage-bay .tabs .on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  function toggle(g, a) {
    if (!ready(a) || !nearby(g, a) || g.s.haul) return;
    const w = g.s.restorations;
    if (w.ride === a.key) {
      if (g.ground === 'w') return g.fail('Reach dry land before leaving the boat.');
      park(g);
      return true;
    }
    if (w.ride || g.ground === 'w') return g.fail('Park the current vehicle on shore first.');
    // Board from a neighbouring tile. Movement starts at the existing mooring.
    if (a.key === 'cycle' && !road(g, g.s.p) && !neighbours(g.s.p).some((q) => road(g, q)))
      return g.fail('Step onto a nearby road or path to mount.');
    w.ride = a.key;
    if (a.key === 'cycle') a.p = g.s.p;
    return true;
  }
  function ridingNotice(a) {
    note(
      a.key === 'cycle'
        ? 'Riding · leaving a road or path parks the bike.'
        : 'Aboard ' + a.name + ' · sail along the water. Go inland to beach her.'
    );
  }
  function actions(a) {
    const n = a.parts.length;
    if (a.key === 'tumbler') {
      const fast = n >= 3 && G.gridAvailable(a.p);
      const buttons = [];
      if (n < 3 && !a.motorRemoved) buttons.push(btn('rstStrip', 'Salvage motor' + Airwaves.duration(35)));
      if (ready(a))
        buttons.push(
          btn(
            'rstGlass',
            fast ? 'Polish' + Airwaves.duration(12) + ' · 1 unit' : 'Hand polish' + Airwaves.duration(50),
            '',
            !G.ingredients({ seaglass: 1 })
          ),
          btn('rstWire', 'Make pendant' + Airwaves.duration(15), '', !G.ingredients({ cabochon: 1, wire: 1 }))
        );
      return (
        (buttons.length ? row(...buttons) : '') +
        (a.motorRemoved
          ? text('Motor removed. Hand polishing still works after you line the barrel.')
          : text(
              !ready(a)
                ? 'You can salvage the motor now. A replacement will be needed to automate the barrel.'
                : 'Polish one piece of sea glass. Wrap the polished stone with copper wire. Exchange a pendant for oil and a dry cell at Mill Wharf through Projects.'
            )) +
        (ready(a)
          ? section('Polish', needs({ seaglass: 1 })) + section('Pendant', needs({ cabochon: 1, wire: 1 }))
          : '')
      );
    }
    if (!ready(a)) return '';
    if (a.key === 'light') {
      const cell = G.cellSupply(null, a),
        action = 'rstFill:' + (a.fittedCell?.n || 0) + ':';
      return (
        line('Night reserve', Math.ceil(lightReserve(a) / 60) + ' h') +
        line('Backup cell', a.fittedCell ? Stock.cellPercent({ cellCharge: a.battery }) + '%' : 'Empty') +
        text(
          'The lantern uses its accumulator and live or stored power first. One stored unit lasts six hours. A full backup cell adds twelve.'
        ) +
        row(
          btn(
            action + (cell?.n || 0),
            (a.fittedCell ? 'Swap cell' : 'Fit cell') +
              (cell ? ' · ' + Stock.cellPercent(cell) + '%' : '') + Airwaves.duration(5),
            '',
            !cell
          ),
          a.fittedCell ? btn(action + '0', 'Remove cell' + Airwaves.duration(5)) : '',
          Airwaves.button()
        ) +
        (!cell ? text('Bring a charged dry cell or put one in a nearby supply store.') : '')
      );
    }
    const active = S.restorations.ride;
    const rider =
      typeof Coop !== 'undefined' &&
      Coop.active &&
      Coop.players.find((p) => p.id !== Coop.id && p.ride === a.key);
    const ride = rider
      ? 'In use'
      : active === a.key
        ? 'Park here'
        : a.key === 'cycle'
          ? 'Ride bicycle'
          : 'Cast off';
    let content = row(
      mainBtn('rstRide:' + a.key, ride, !!rider || !!S.haul || !!(active && active !== a.key)),
      capacity(a) ? btn('rstCargo:' + a.key, 'Cargo · ' + a.items.length) : ''
    );
    if (S.haul) content += text('Set down the furniture before travelling.');
    if (a.key === 'cutter') {
      content +=
        line('Hull', ItemStatus.condition(a.hull)) +
        text('Under 20% condition only the oars work. Walk inland to beach her. Supplies stay in the hold.') +
        '<div class="row rst-name"><input id="rstName" autocomplete="off" maxlength="26" aria-label="Dinghy name">' +
        btn('rstName', 'Rename') +
        '</div>' +
        row(
          btn(
            'rstHull',
            'Patch hull · pitch + timber' + Airwaves.duration(40),
            '',
            a.hull.d >= 100 || !G.ingredients({ resin: 1, wood: 1 })
          )
        ) +
        (a.hull.d < 100 ? needs({ resin: 1, wood: 1 }) : '');
    } else
      content += text(
        'Leaving a road, path or bridge parks the bike. Distance ridden · ' + (a.distance || 0) + ' tiles.'
      );
    return content;
  }
  function menu(key) {
    const w = S.restorations,
      all = names.map((k) => w.sites[k]);
    const a =
      w.sites[key] ||
      all.find((o) => nearby(G, o)) ||
      w.sites[w.ride] ||
      all.find((o) => known(G, o)) ||
      w.sites.cycle;
    const d = designs[a.key],
      seen = known(G, a),
      near = nearby(G, a);
    const rows = all
      .map((o) => {
        const def = designs[o.key],
          found = known(G, o);
        const status = nearby(G, o) ? 'Here' : found ? dist(S.p, o.p) + ' tiles' : 'Word of mouth';
        return btn(
          'rstShow:' + o.key,
          picture(def.icon) +
            '<span>' +
            escapedText(label(o)) +
            tag(def.region) +
            '<small>' +
            status +
            (found ? ' · ' + o.parts.length + ' / ' + def.parts.length + ' parts' : '') +
            '</small></span>' +
            svg('next'),
          'entry' + (o === a ? ' sel' : '')
        );
      })
      .join('');
    const n = a.parts.length;
    let details =
      '<div class="rst-brief"><canvas id="rstArt" width="64" height="52"></canvas><div>' +
      tag(seen ? (ready(a) ? 'In service' : 'Under repair') : 'Rumour') +
      '<h3>' +
      escapedText(label(a)) +
      '</h3>' +
      (seen ? x(a.p) + ' / ' + y(a.p) : d.region) +
      '</div></div>';
    const here = range(S.p, G.world.marks[6]) <= 1 && G.visible(G.world.marks[6]);
    if (here && a.key === 'tumbler')
      details += section(
        'Len’s counter',
        needs({ pendant: 1 }) +
          row(
            btn(
              'rstTrade',
              G.ingredients({ pendant: 1 })?.[0].bonuses?.trade
                ? 'Pendant for oil and two cells'
                : 'Pendant for oil and a cell',
              '',
              !G.ingredients({ pendant: 1 })
            )
          )
      );
    details += text(seen ? d.note : d.hint);
    if (seen) {
      if (!near) details += row(btn('rstPin:' + a.key, svg('pin') + 'Mark location'));
      else details += actions(a);
      if (n < d.parts.length) {
        const [name, why, materials, minutes] = d.parts[n];
        const req = a.motorRemoved && n === 2 ? { motor: 1, belt: 1, fuse: 1 } : materials;
        details += section(
          name + (ready(a) ? ' · optional' : ''),
          text(why) +
            needs(req) +
            row(
              mainBtn(
                'rstFix:' + a.key,
                near ? 'Fit parts' + Airwaves.duration(minutes) : 'Move closer to fit parts',
                !near || !G.ingredients(req)
              )
            )
        );
      }
      details += section(
        'Service book',
        d.parts
          .map(([name], i) => {
            const part = a.parts[i];
            return (
              line(
                name,
                part
                  ? '<span class="good">Day ' + part.day + ' · ' + part.grade + '%</span>'
                  : i === n
                    ? 'Next'
                    : 'Pending'
              ) +
              (part
                ? '<div class="rst-sources">Stock ' + part.serials.map((n) => '#' + n).join(' · ') + '</div>'
                : '')
            );
          })
          .join('')
      );
    }
    show(
      'restoration',
      heading('Projects', 'Repair & transport · U', 'toolkit') +
        '<div class="tabs">' +
        btn('fieldbook', 'Fieldbook') +
        btn('rstShow:' + a.key, 'Restoration', 'on') +
        Airwaves.button() +
        '</div>' +
        split(rows, '<div class="scroll">' + details + '</div>'),
      'wide salvage-bay',
      key === a.key && mode === 'restoration'
    );
    $('#rstArt').dataset.part = String(n);
    const input = $('#rstName');
    if (input) input.value = a.name;
    const c = $('#rstArt').getContext('2d');
    render(c, a, 32, 36, 0, seen);
  }
  function focus(p) {
    const a = at(G, p);
    if (!a || !nearby(G, a) || G.beast(p) || G.get(p) || S.restorations.ride === a.key || building)
      return false;
    menu(a.key);
    return true;
  }
  function project(g, action, a, cmd) {
    if (!a) return;
    switch (action) {
      case 'rstFix':
        return restore(g, a);
      case 'rstStrip':
        if (a.key === 'tumbler') return salvage(g, a);
        break;
      case 'rstGlass':
      case 'rstWire':
        if (a.key === 'tumbler') return glass(g, a, action === 'rstWire');
        break;
      case 'rstHull':
        if (a.key === 'cutter' && a.hull.d < 100 && ready(a))
          return projectJob(g, a, 'Pitch the seams', 'resin', 'hammer', 40, { wood: 1, resin: 1 }, () => {
            a.hull.d = 100;
          });
        break;
      case 'rstFill':
        if (a.key === 'light' && ready(a)) {
          const { expected, n } = cmd;
          const name = !n ? 'Remove cell' : expected ? 'Swap cell' : 'Fit cell';
          return projectJob(g, a, name, 'cell', 'turn', 5, {}, () => {
            if (expected !== (a.fittedCell?.n || 0) || !Number.isSafeInteger(n) || n < 0 || n === expected)
              return g.fail('Check the backup cell again.');
            const cell = n ? g.cellSupply(n) : null;
            if (n && !cell) return g.fail('That cell is no longer available.');
            return g.changeCell(a, cell);
          });
        }
    }
  }

  // Commands identify the project and the part the player saw. Resolve
  // ingredients and costs here, never from a remote recipe or inventory.
  function perform(g, c) {
    const { action, key, n, dest, name } = c;
    const a = names.includes(key) && g.s.restorations.sites[key];
    if (!a) return false;
    switch (action) {
      case 'rstTrade':
        return exchange(g);
      case 'rstPin':
        if (!known(g, a)) return false;
        g.s.pin = a.p;
        return true;
      case 'rstRide':
        if (!['cutter', 'cycle'].includes(key) || !!c.park !== (g.s.restorations.ride === key)) return false;
        return toggle(g, a);
      case 'rstLoad':
      case 'rstTake':
        if (!Number.isInteger(n) || n <= 0 || (dest != null && !Number.isInteger(dest))) return false;
        return transfer(g, a, n, dest, action === 'rstTake');
      case 'rstName':
        if (
          key !== 'cutter' ||
          !nearby(g, a) ||
          !ready(a) ||
          typeof name !== 'string' ||
          !name.trim() ||
          name.length > 26 ||
          /[<>\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(name)
        )
          return false;
        a.name = name.trim();
        return true;
      default:
        if (c.part !== a.parts.length) return g.fail('This project has changed. Check the next step.');
        return project(g, action, a, c)?.run();
    }
  }

  function handle(k, v, u, shared = false) {
    if (/^sw[A-Z]/.test(k)) {
      if (!shared || k === 'swRadio') return Airwaves.handle(k, v);
      const cmd = {
        op: 'restore',
        action: k,
        value: v === 'seek' ? v : Number(v),
        expected: Airwaves.receiver(G)?.n,
      };
      const back = () => Airwaves.present(k);
      if (k === 'swInstall') Work.shared(Airwaves.aerialJob(G), cmd, back);
      else {
        const prior = mode;
        Coop.send(cmd, (ok) => {
          if (ok && mode === prior) back();
        });
      }
      return true;
    }
    if (!k.startsWith('rst')) return false;
    const key = names.includes(v)
      ? v
      : ['rstName', 'rstHull'].includes(k)
        ? 'cutter'
        : k === 'rstFill'
          ? 'light'
          : 'tumbler';
    const a = S.restorations.sites[key];
    if (k === 'rstShow') {
      menu(names.includes(v) ? v : undefined);
      return true;
    }
    if (k === 'rstCargo' || k === 'rstFilter') {
      if (k === 'rstFilter') cargoFilter = catList.includes(u) ? u : 'All';
      else if (!u) cargoFilter = 'All';
      cargo(a, k === 'rstCargo' ? Number(u) : null);
      return true;
    }
    if (shared && k === 'rstFix' && Number($('#rstArt')?.dataset.part) !== a.parts.length) {
      menu(key);
      note('A crewmate fitted this part. Check the next step.', 'warn');
      return true;
    }
    const cmd = { op: 'restore', action: k, key, part: a.parts.length };
    if (k === 'rstFill') {
      cmd.expected = Number(v);
      cmd.n = Number(u);
    }
    if (k === 'rstName') cmd.name = $('#rstName')?.value.trim().replace(/\s+/g, ' ').slice(0, 26);
    if (k === 'rstRide') cmd.park = S.restorations.ride === key;
    if (k === 'rstLoad' || k === 'rstTake') {
      const [n, dest] = u.split('~');
      cmd.n = Number(n);
      if (dest) cmd.dest = Number(dest);
    }
    const back = () => {
      const current = S.restorations.sites[key];
      switch (k) {
        case 'rstPin':
          play();
          note('Marked ' + label(current) + '.');
          break;
        case 'rstRide':
          play();
          if (S.restorations.ride) ridingNotice(current);
          break;
        case 'rstLoad':
        case 'rstTake':
          Sound.play('pack');
          cargo(current, null, true);
          break;
        default:
          menu(key);
      }
    };
    const task = project(G, k, a, cmd);
    if (task) {
      if (shared) Work.shared(task.job, cmd, back);
      else Work.custom(task.job, task.run, back);
    } else if (shared) {
      const prior = mode;
      Coop.send(cmd, (ok) => {
        if (mode === prior) {
          if (ok) back();
          else menu(key);
        }
      });
    } else if (perform(G, cmd)) {
      if (k === 'rstTrade' && finish()) return true;
      if (['rstTake', 'rstLoad', 'rstName'].includes(k)) queueSave();
      back();
    }
    return true;
  }
  function facts(g, p) {
    const a = at(g, p);
    return a
      ? '<span>' +
          escapedText(label(a)) +
          '</span><b class="good">' +
          (ready(a) ? 'Working' : 'Repair') +
          ' · U</b>'
      : '';
  }
  function render(c, a, u, v, t, visible = true) {
    c.save();
    c.translate(Math.round(u), Math.round(v));
    if (!visible) c.globalAlpha = 0.35;
    const ink = '#0c181e',
      pine = '#ac7145',
      gold = '#ffc071',
      brass = '#cd9554',
      shade = '#445350',
      cherry = '#b45235',
      sea = '#61b1a3',
      sail = '#f1e4c5',
      n = visible ? a.parts.length : 0;
    function box(x, y, w, h, col = ink) {
      c.fillStyle = col;
      c.fillRect(x, y, w, h);
    }
    function line(x, y, X, Y, col = ink, size = 1) {
      const steps = Math.max(1, Math.abs(x - X), Math.abs(y - Y));
      for (let i = 0; i <= steps; i++)
        box(Math.round(x + ((X - x) * i) / steps), Math.round(y + ((Y - y) * i) / steps), size, size, col);
    }
    function ring(x, y, r, col) {
      for (let i = 0; i < 36; i++) {
        const z = (i * Math.PI) / 18;
        box(x + Math.round(r * Math.cos(z)), y + Math.round(r * Math.sin(z)), 1, 1, col);
      }
    }
    box(-14, 6, 28, 3, '#0d161890');
    if (a.key === 'cycle') {
      for (const x of [-9, 9]) {
        ring(x, 2, 6, ink);
        ring(x, 2, 5, n >= 2 ? '#c7cdab' : '#9a6644');
        if (n < 2) box(x - 4, 6, 9, 3, ink);
        line(x, 2, x > 0 ? 4 : -4, -6, cherry, 2);
      }
      line(-9, 2, 0, 2, ink, 2);
      line(-4, -6, 0, 2, ink, 2);
      line(0, 2, 5, -5, ink, 2);
      line(-4, -6, 5, -6, n ? '#879e86' : pine, 2);
      box(-6, -8, 5, 2);
      line(5, -6, 4, -10, ink, 2);
      box(3, -10, 6, 2);
      box(6, -11, 2, 2, n === 4 ? sail : brass);
      ring(0, 2, 2, n ? gold : pine);
      if (n >= 3) {
        box(-14, -5, 7, 8);
        box(-13, -4, 5, 6, cherry);
        box(-12, -2, 3, 1, gold);
      }
    } else if (a.key === 'cutter') {
      line(0, 1, 0, -24, pine, 2);
      if (n >= 4) {
        const wind = Math.round(Math.sin(t * 2));
        for (let j = 0; j < 17; j++) {
          const w = 1 + Math.floor(j * 0.64);
          box(-w + wind, -22 + j, w, 1, j === 9 ? '#c09765' : j > 9 && w > 8 ? '#c4bc99' : sail);
          if (j > 3) box(3, -22 + j, w - 2, 1, j > 10 ? '#d87146' : sail);
        }
        line(-12, -5, 10, -5, pine);
        line(1, -24, 9, -24, cherry, 2);
      } else line(-11, 1, 0, -22, '#594534');
      for (let j = 0; j < 8; j++)
        box(
          -15 + j,
          -1 + j,
          31 - j * 2,
          1,
          j === 0 || j === 7 ? ink : j === 1 ? gold : j > 4 ? cherry : n ? pine : shade
        );
      if (n < 2) box(-4, 2, 4, 3);
      if (n >= 3) box(11, 1, 3, 7, pine);
      if (n >= 5) {
        box(4, -4, 7, 4, shade);
        box(4, -4, 7, 1, sea);
      }
      if (n >= 6) {
        box(12, -4, 4, 7);
        box(12, -3, 4, 3, cherry);
      }
    } else if (a.key === 'tumbler') {
      box(-13, 1, 26, 6);
      box(-12, 2, 24, 3, pine);
      box(-11, -9, 17, 11);
      box(-10, -8, 15, 8, n >= 2 ? sea : pine);
      for (const x of [-9, 1]) box(x, -9, 2, 10, n ? gold : shade);
      box(-9, -8, 13, 1, '#f2d69c');
      if (!a.motorRemoved) {
        box(6, -5, 7, 8);
        box(7, -4, 5, 6, cherry);
      }
      ring(8, -2, 3, n === 3 ? gold : shade);
      if (n >= 3) box(8 + Math.round(Math.cos(t * 3) * 2), -2 + Math.round(Math.sin(t * 3) * 2), 1, 2, sail);
    } else {
      for (let j = 0; j < 22; j++) {
        const w = 4 + Math.floor(j / 5);
        box(-w, -15 + j, w * 2 + 1, 1);
        box(-w + 1, -15 + j, w * 2 - 1, 1, j > 4 && j < 10 ? cherry : n ? sail : '#9e9078');
        box(2, -15 + j, w - 2, 1, j > 4 && j < 10 ? '#743833' : '#8b8975');
      }
      box(-2, -2, 4, 8);
      box(-8, -16, 16, 2);
      box(-5, -25, 11, 9, ink);
      const lit = n >= 4 && lightReserve(a) > 0;
      box(-4, -24, 9, 7, lit ? gold : n >= 3 ? sea : shade);
      if (lit) {
        box(-2, -23, 5, 5, '#fffce5');
        box(-9, -21, 3, 1, gold);
        box(7, -21, 4, 1, gold);
      }
      box(-6, -26, 13, 2, cherry);
      box(-4, -28, 9, 2, pine);
      box(-1, -30, 3, 2);
      if (n >= 5) line(-6, -17, -6, -33, brass);
      if (n === 6) box(7, 2, 8, 4, sea);
    }
    c.restore();
  }
  function draw(c, g, p, u, v, t) {
    const a = at(g, p);
    if (a) {
      render(c, a, u, v, t);
      if (a.key === 'light' && lightReserve(a) > 0 && g.night) {
        const beam = c.createRadialGradient(u, v - 20, 2, u, v - 20, 25);
        beam.addColorStop(0, '#fff4b088');
        beam.addColorStop(1, '#fbe97c00');
        c.fillStyle = beam;
        c.fillRect(u - 25, v - 45, 50, 50);
      }
    }
    if (g.baseAt(p)?.aerial && g.lotAt(p)?.flue === p) {
      c.fillStyle = '#b8d2bb';
      c.fillRect(u + 8, v - 30, 1, 26);
      for (let j = 0; j < 3; j++) c.fillRect(u + 2 + j, v - 28 + 4 * j, 13 - j * 2, 1);
      c.fillStyle = '#ff8448';
      c.fillRect(u + 8, v - 32, 2, 2);
    }
  }
  return {
    init,
    advance,
    facts,
    draw,
    menu,
    handle,
    perform,
    boat,
    riding,
    park,
    light,
    lightReserve,
    cost,
    move,
    focus,
    occupies: (g, p) => !!at(g, p),
    radioButton: Airwaves.button,
    item: Airwaves.item,
  };
})();

const CrewRestore = {
  handle(k, v, u) {
    return Restoration.handle(k, v, u, true);
  },
};
