'use strict';

// The generated sites hold positions, never the changing state of a shift.
// Repairs and stores belong to the world. Trust and directions
// belong to the traveller, including on the playerless host.
const Landmarks = (() => {
  const people = {
    diner: {
      name: 'The Last Turn',
      person: 'Nell Pike',
      role: 'Cook',
      hours: [6, 22],
      icon: 'stew',
      hello: 'Pick a seat by the stove. Bring me a tin of fish and I’ll make you some chowder.',
      familiar: 'End seat’s yours. Best view of the road and the stove’s right under your feet.',
    },
    net: {
      name: 'Byte Back',
      person: 'Ivo Shaw',
      role: 'Network keeper',
      hours: [9, 21],
      icon: 'laptop',
      hello: 'Need directions? Terminal three has the road survey. Bring a phone or a laptop.',
      familiar: 'Your terminal’s on. Try the uplink while the repeater’s running.',
    },
    mill: {
      name: 'Rookery Timber',
      person: 'Ruth Bell',
      role: 'Sawyer',
      hours: [6, 18],
      icon: 'saw',
      hello:
        'Quarter-saw the oak. Keep the ash for a handle. Nobody ever thanks you for a handle that works.',
      familiar: 'Hear that little whistle? That’s a straight cut. You can run the carriage yourself.',
    },
    hospital: {
      name: 'St Aldwyn’s Hospital',
      person: 'Dr Saira Malik',
      role: 'Ward doctor',
      hours: null,
      icon: 'firstaid',
      hello:
        'If you’re here for the dispensary, the entrance is round the back. If you’re here because you’re bleeding, sit down.',
      familiar: 'I’ve put a roll of clean dressings aside. Can you take some back down to the coast?',
    },
    power: {
      name: 'Trent Power Station',
      person: 'Len Archer',
      role: 'Shift engineer',
      hours: [5, 21],
      icon: 'dynamo',
      hello:
        'We can light a whole district from this hall. First we need cooling water, a turning shaft and a safe line out.',
      familiar: 'Every time those street lights come on, somebody at the quay knows we’re still here.',
    },
    rescue: {
      name: 'White Tor Rescue',
      person: 'Kit Moss',
      role: 'Mountain rescue',
      hours: null,
      icon: 'compass',
      hello: 'You can see the sea from up here on a clear morning. I haven’t had one of those in a while.',
      familiar: 'Come in and get warm. I can show you the route back down to the hospital.',
    },
  };
  const ids = Object.keys(people);
  const info = (id) => people[id];
  const specials = {
    diner: [
      'Nell’s road parcel',
      'ration',
      'Travel food with extra energy and twice the shelf life.',
      { energy: 16, fresh: 100 },
    ],
    net: [
      'Ivo’s survey laptop',
      'laptop',
      'A reinforced terminal. Adds 20 tiles of range while paired with your mesh set.',
      { durability: 35 },
    ],
    mill: ['Ruth’s crosscut saw', 'saw', 'Cut one extra length of wood from each tree.', { durability: 30 }],
    hospital: [
      'Saira’s field kit',
      'firstaid',
      'Extra recovery and illness relief in one serving.',
      { hp: 15, sick: 25 },
    ],
    power: [
      'Len’s line radio',
      'radio',
      'A tuned transceiver with reduced battery drain and 25 extra tiles of range.',
      { efficiency: 30, durability: 25 },
    ],
    rescue: [
      'Kit’s survey sextant',
      'sextant',
      'Adds three tiles beyond a standard sextant’s survey range.',
      { survey: 3, durability: 25 },
    ],
    bowl: ['Last Turn chowder', 'stew', 'A hot meal with an extra ten energy.', { energy: 10 }],
    flask: ['Nell’s strong tea', 'tea', 'Extra energy for the next stretch of road.', { energy: 12 }],
    dressing: [
      'Ward dressing',
      'bandage',
      'An absorbent dressing with extra bleeding control.',
      { bleed: 12, hp: 4 },
    ],
    flare: ['White Tor flare', 'flare', 'Drives wildlife away for longer.', { scare: 15 }],
  };
  // Timber is ordinary recipe stock. Its species and treatment survive
  // processing even when a blank changes from a log to a plank.
  const timbers = {
    pine: ['Pine', 'light', 0.8, 'Light enough to carry out in bulk.'],
    oak: ['Oak', 'strong', 1, 'Strong stock for fittings and weapons.'],
    ash: ['Ash', 'springy', 0.92, 'Springy stock for bows and handles.'],
    cedar: ['Cedar', 'straight', 0.88, 'Straight grain. Loses condition half as fast when wet.'],
    birch: ['Birch', 'straight', 0.83, 'Straight boards for joinery and furniture.'],
    driftwood: ['Driftwood', 'straight', 1, 'Salvaged wood prepared at the mill.'],
  };
  const species = (g, p) => {
    if (!g.world.services) return null;
    const belt = g.world.belts[p];
    const pool =
      belt >= 4
        ? ['pine', 'cedar', 'pine', 'birch']
        : belt === 1
          ? ['ash', 'oak', 'birch', 'ash']
          : ['pine', 'oak', 'ash', 'cedar', 'birch'];
    const roll = Coast.hash(g.s.seed ^ Math.imul(p, 8719));
    return pool[roll % pool.length];
  };
  function timber(o, type, finish = '') {
    if (!Object.hasOwn(timbers, type)) return o;
    o.species = type;
    if (finish) o.finish = finish;
    const traits = new Set(o.traits || []);
    for (const trait of [
      timbers[type][1],
      finish === 'seasoned' ? 'straight' : null,
      finish === 'treated' ? 'strong' : null,
    ]) {
      if (Traits.pools[o.i]?.includes(trait)) traits.add(trait);
    }
    // Follow the existing plank quality table while retaining the species
    // so a handle cut from the same ash blank regains its spring.
    if (o.i === 'plank' && type === 'ash') traits.add('strong');
    if (traits.size) o.traits = [...traits];
    return o;
  }
  const woodName = (o) => (Object.hasOwn(timbers, o?.species) ? timbers[o.species][0] : '');
  const massFactor = (o) => (woodName(o) ? timbers[o.species][2] : 1);
  const wetFactor = (o) => (o.finish === 'treated' ? 0.2 : o.species === 'cedar' ? 0.5 : 1);
  function itemName(o) {
    if (Object.hasOwn(specials, o?.special)) return specials[o.special][0];
    if (!woodName(o)) return '';
    const prefix = o.finish === 'treated' ? 'Treated ' : o.finish === 'seasoned' ? 'Seasoned ' : '';
    const timberName = woodName(o);
    return (
      prefix +
      (prefix ? timberName.toLowerCase() : timberName) +
      ' ' +
      ({ wood: 'timber', plank: 'plank', handle: 'handle' }[o.i] || 'wood')
    );
  }
  function detail(o) {
    if (Object.hasOwn(specials, o?.special)) return specials[o.special][2];
    if (!woodName(o)) return '';
    return (
      timbers[o.species][3] +
      (o.finish === 'treated'
        ? ' Treated for 80% less saltwater damage.'
        : o.finish === 'seasoned'
          ? ' Kiln dried for a higher grade.'
          : '')
    );
  }
  function prepare(g, key) {
    const [name, i, , bonuses] = specials[key];
    const o = g.create(i, people[key]?.name || g.location(), 116, 100, 0, false);
    o.special = key;
    o.marking = name;
    o.bonuses = { ...bonuses };
    return o;
  }
  function init(g) {
    const s = g.s;
    s.places ??= {};
    s.contacts ??= {};
    if (s.places.net) delete s.places.net.notes;
    if (!g.world.services) return;
    for (const id of ids) {
      const roll = Coast.hash(s.seed ^ g.world.services[id].p);
      const state = (s.places[id] ??= { rev: 0, repairs: [], day: 0, used: 0, stock: 0 });
      // The hall can be intact, short of a fuse, or wholly stripped.
      // A different repair is needed first on different journeys.
      if (state.condition == null) state.condition = roll % 3;
      // A previously repaired or intact supply starts with its original cell.
      if (id === 'net' && !wired(g)) state.fittedCell = null;
    }
  }
  const contact = (g, id) => g.s.contacts?.[id] || {};
  const trust = (g, id) => contact(g, id).trust || 0;
  const posted = (g, id) => !!contact(g, id).reported || !!contact(g, id).visited;
  function report(g, id) {
    (g.s.contacts[id] ??= {}).reported = true;
  }
  function visit(g, lot) {
    if (!lot?.service) return;
    const id = lot.service;
    const record = (g.s.contacts[id] ??= {});
    if (record.visited) return;
    record.visited = true;
    g.log(
      people[id].name +
        ' · ' +
        (present(g, id) ? 'Introduce yourself at the counter.' : 'Check the hours at the counter.'),
      'discovery'
    );
  }
  function present(g, id) {
    const hours = people[id]?.hours;
    return !!g.world.services?.[id] && (!hours || (g.hour >= hours[0] && g.hour < hours[1]));
  }
  function hours(id) {
    const h = people[id].hours;
    return h ? h.map((n) => (n < 12 ? n + 'am' : n - 12 + 'pm')).join(' – ') : 'On call day and night';
  }
  const projects = {
    power: [
      ['cooling', 'Restart cooling pumps', { rubber: 1, pipe: 1 }, 'pipe', 'turn'],
      ['turbine', 'Rebuild the turbine', { bearings: 1, oil: 1, parts: 1 }, 'bearings', 'weld'],
      ['switch', 'Connect the switchyard', { cable: 1, fuse: 1 }, 'cable', 'turn'],
    ],
    net: [
      ['supply', 'Wire the standby supply', { wire: 1, cell: 1 }, 'cell', 'turn'],
      ['server', 'Recover the local server', { parts: 1, fuse: 1 }, 'laptop', 'turn'],
    ],
    mill: [
      ['belts', 'Fit the drive belt', { belt: 1 }, 'belt', 'hammer'],
      ['shaft', 'Service the shaft', { oil: 1, parts: 1 }, 'parts', 'turn'],
    ],
    hospital: [
      ['water', 'Connect the ward tank', { pipe: 1, filter: 1 }, 'filter', 'turn'],
      ['sterile', 'Restore the steriliser', { wire: 1, fuse: 1 }, 'wire', 'weld'],
    ],
    rescue: [['mast', 'Repair the weather mast', { wire: 1, parts: 1 }, 'wire', 'hammer']],
  };
  function needed(g, id) {
    const list = projects[id] || [];
    const state = g.s.places[id];
    // The regional power station always has all three physical faults.
    if (!list.length || id === 'power' || id === 'rescue' || !state.condition) return list;
    return [list[state.condition - 1]];
  }
  function wired(g) {
    return g.s.places.net.repairs.includes('supply') || !needed(g, 'net').some(([part]) => part === 'supply');
  }
  function online(g, id) {
    const state = g.s.places?.[id];
    return (
      !!state &&
      needed(g, id).every(([part]) => state.repairs.includes(part)) &&
      (id !== 'net' || g.deviceCharge(state) > 0)
    );
  }
  function lit(g, p) {
    const station = g.world.services?.power;
    return !!station && g.world.site(p) >> 2 === station.column && online(g, 'power');
  }
  function publicName(g, id) {
    return id === 'power' ? Tales.districts[g.world.services.power.column] : people[id].name;
  }
  function reserve(g, id) {
    const a = g.s.places[id];
    return Math.max(0, (id === 'diner' ? 3 : 2) + a.stock - (a.day === g.day ? a.used : 0));
  }
  function useStock(g, id) {
    const a = g.s.places[id];
    if (a.day !== g.day) {
      a.day = g.day;
      a.used = 0;
    }
    if (a.stock > 0) a.stock--;
    else a.used++;
  }
  // A single radio appeal for the entire crew. The cargo stays on the
  // survivor until Kit accepts it. Keep the count with the shared facility.
  const ridgeNeeds = { tins: 2, bandage: 2, coil: 1 };
  function ridgeOnline(g) {
    const received = g.s.places?.rescue?.supplies;
    return !!received && Object.entries(ridgeNeeds).every(([i, n]) => received[i] >= n);
  }
  function ridgeManifest(g) {
    const received = g.s.places.rescue.supplies || {};
    return Object.entries(ridgeNeeds).map(([i, need]) => ({
      i, need, delivered: received[i] || 0,
      carried: g.s.bag.filter((o) => o.i === i && g.available(o)).length,
    }));
  }
  function ridgeCall(g) {
    const names = {
      tins: ['a tin of sprats', 'two tins of sprats'],
      bandage: ['a field dressing', 'two field dressings'],
      coil: ['a field winding'],
    };
    const list = ridgeManifest(g).filter((r) => r.delivered < r.need)
      .map(({ i, need, delivered }) => names[i][need - delivered - 1]);
    if (!list.length) return ridgeReport(g);
    const last = list.pop();
    const cargo = list.length ? list.join(', ') + ' and ' + last : last;
    return 'Kit Moss, White Tor Rescue. Two crews still up on the ridge and the repeater’s burnt out. ' +
      'Can anyone bring ' + cargo + '? Head north to White Tor Airstrip. Our hut’s across the runway from the hangar.';
  }
  function ridgeReport(g) {
    const forecast = [0, 3, 6].map((h) => {
      const sky = g.climate(g.s.t + h * 60);
      return (h ? 'In ' + h + ' h' : 'Now') + ' · ' + sky.weather + ', ' + sky.temp + '°C';
    });
    return 'White Tor Rescue. Ridge repeater on air. ' + forecast.join('. ') + '.';
  }
  function supplyOffers(g, add) {
    const station = g.s.places.rescue;
    for (const { i, need, delivered, carried } of ridgeManifest(g)) {
      const left = need - delivered;
      if (left <= 0) continue;
      const count = Math.min(left, carried);
      const req = { [i]: count || left };
      const label = Stock.defs[i].name;
      const offer = add(
        'supply-' + i, 'Hand over ' + (count || left) + ' × ' + label.toLowerCase(),
        'At the hut · ' + delivered + '/' + need + ' received. Bring the rest in any order.',
        req, 0, i, null,
        () => {
          (station.supplies ??= {})[i] = delivered + count;
          if (!ridgeOnline(g)) return label + ' delivered · ' + (delivered + count) + '/' + need + ' at White Tor.';
          station.ridgeDay = g.day;
          g.finishTask('whiteTor');
          for (let j = 0; j < 2; j++) g.give(prepare(g, 'flare'));
          return 'White Tor is on air. Kit handed you two White Tor flares for the way down.';
        },
        count ? '' : 'Carry an unprotected, usable item to the counter.',
        'The night watch', false
      );
      // No chest or cabinet stock. Bind the serials just as for a repair.
      offer.have = { [i]: carried };
      offer.items = g.ingredients(req, null, g.s.bag);
    }
  }

  // These orders take ordinary physical goods. A traveller can supply
  // just one leg, using another player's work or their own workshop.
  const deliveries = {
    diner: [
      'bandage',
      'ward dressing',
      'Nell needs a clean dressing for a driver. Try St Aldwyn’s.',
      (o) => o.special === 'dressing',
      ['ration', 'ration'],
    ],
    net: [
      'stew',
      'Last Turn chowder',
      'Ivo’s overnight crew needs a meal from the roadside café.',
      (o) => o.special === 'bowl',
      ['cell', 'fuse'],
    ],
    mill: [
      'circuit',
      'precise circuit',
      'The log carriage misses a tooth. Ivo at Byte Back has a soldering station.',
      (o) => o.traits?.includes('precise'),
      ['belt', 'oil'],
    ],
    rescue: [
      'plank',
      'treated plank',
      'A shutter blew off the hut. Bring a board from the treatment bath at Rookery Timber.',
      (o) => o.finish === 'treated',
      ['flare'],
    ],
    power: [
      'flare',
      'White Tor flare',
      'Len needs a long-burning signal for the line crew. Ask at White Tor.',
      (o) => o.special === 'flare',
      ['cable'],
    ],
    hospital: [
      'cable',
      'insulated cable',
      'The night ward needs a reading light. Try the winding table at Trent.',
      (o) => o.traits?.includes('insulated'),
      ['dressing', 'dressing'],
    ],
  };
  function order(g, id) {
    return g.s.places[id].delivery === g.day ? 'Delivery received today' : 'Wanted · ' + deliveries[id][1];
  }
  // A report gives a bearing only. The resident signs your book in person,
  // once, without changing the shared stock revision or advancing the clock.
  function meet(g, id) {
    if (!present(g, id)) return false;
    const mine = (g.s.contacts[id] ??= {});
    if (!mine.met) {
      mine.met = g.day;
      mine.visited = true;
      g.log(people[id].person + ' · Added to Journal → Address book.', 'discovery');
    }
    g.hearCounter(id);
    return true;
  }
  function annotate(g, id, value) {
    if (
      typeof id !== 'string' ||
      !Object.hasOwn(people, id) ||
      !g.world.services?.[id] ||
      !contact(g, id).met
    )
      return false;
    if (typeof value !== 'string' || value.length > 240 || /[\x00-\x08\x0b-\x1f\x7f]/.test(value))
      return false;
    const mine = contact(g, id);
    if (value.trim()) mine.personal = value.trim();
    else delete mine.personal;
    return true;
  }
  function paymentFor(id) {
    const payment = deliveries[id][4].map((i) => specials[i]?.[0] || Stock.defs[i].name);
    return payment.length === 2 && payment[1] === payment[0] ? '2 × ' + payment[0] : payment.join(' + ');
  }
  function delivery(id) {
    const [item, description, request] = deliveries[id];
    return { item, description, request, reward: paymentFor(id) };
  }
  function entry(g, id) {
    const mine = contact(g, id);
    if (!mine.met) return null;
    const repairs = needed(g, id)
      .filter(([key]) => !g.s.places[id].repairs.includes(key))
      .map(([, label, req]) => ({ label, req }));
    if (id === 'net' && wired(g) && !g.deviceCharge(g.s.places.net))
      repairs.push({ label: 'Fit a charged standby cell', req: { cell: 1 } });
    return {
      day: mine.met,
      personal: mine.personal || '',
      order: order(g, id),
      reward: paymentFor(id),
      request: deliveries[id][2],
      gift: specials[id][0],
      received: !!mine.gift,
      repairs,
    };
  }
  const staffOnly = 'Come back during opening hours.';
  const closed = 'Restore the equipment first.';
  const messageOnly = new Set(['routes', 'report', 'gift', 'download', 'listen', 'meet', 'addressNote']);
  function animated(key) {
    return !messageOnly.has(key) && !(typeof key === 'string' && key.startsWith('supply-'));
  }
  function access(g, p) {
    if (
      !Number.isInteger(p) ||
      p < 0 ||
      p >= g.world.ground.length ||
      Coast.range(g.s.p, p) > 1 ||
      !g.visible(p)
    )
      return null;
    const f = g.get(p);
    if (
      f?.action !== 'service' ||
      !Object.hasOwn(people, f.place) ||
      g.world.services?.[f.place]?.p !== p ||
      g.lotAt()?.service !== f.place
    )
      return null;
    return f.place;
  }
  function options(g, p, id) {
    const s = g.s,
      a = s.places[id],
      mine = contact(g, id);
    const active = online(g, id),
      onShift = present(g, id),
      familiar = trust(g, id);
    const all = g.stock();
    const stock = all.filter((o) => g.available(o, all));
    const counts = {};
    for (const o of stock) counts[o.i] = (counts[o.i] || 0) + 1;
    const available = reserve(g, id);
    const actions = [],
      facts = [];
    const add = (
      key,
      label,
      detail,
      req,
      minutes,
      icon,
      kind,
      run,
      block = '',
      group = 'Services',
      credit = true
    ) => {
      const can = g.ingredients(req, null, stock);
      const version = a.rev + '.' + g.day;
      const reason = block || (g.threat ? 'Get clear of danger first.' : !can ? 'Missing supplies.' : '');
      const offer = {
        key,
        label,
        detail,
        req,
        have: counts,
        block: reason,
        minutes,
        icon,
        kind,
        version,
        group,
        run,
        items: can,
        credit,
      };
      actions.push(offer);
      return offer;
    };
    const fact = (label, value, p) => facts.push({ label, value, p });
    const short = available ? '' : 'Today’s supply is gone. Bring stock or return tomorrow.';
    const resident = onShift ? '' : staffOnly;
    const done = active ? '' : closed;
    const bring = (req, label, detail, icon) =>
      add(
        'restock',
        label,
        detail,
        req,
        6,
        icon,
        'turn',
        () => {
          a.stock += 2;
          return 'Restocked for two more visitors.';
        },
        a.stock >= 6 ? 'The cupboard is full.' : '',
        'Supplies'
      );
    const plate = (key, kind, item, req, detail) =>
      add(
        key,
        specials[item][0],
        detail,
        req,
        0,
        specials[item][1],
        kind,
        () => {
          useStock(g, id);
          g.give(prepare(g, item));
          return 'Packed ' + specials[item][0] + '.';
        },
        resident || short
      );
    if (people[id].hours) fact('Opening hours', hours(id));
    if (id === 'diner') {
      fact('Kitchen', available + ' servings left');
      plate(
        'soup',
        'stir',
        'bowl',
        { tins: 1 },
        'Exchange tinned sprats for hot chowder to carry. Extra energy and warmth.'
      );
      plate('brew', 'stir', 'flask', { herb: 1 }, 'Bring nettles for a strong brew to go.');
      bring({ water: 1, biscuit: 1 }, 'Stock the kitchen', 'Add two servings for any traveller.', 'biscuit');
      const dest = ['mill', 'net', 'hospital'].find((key) => !posted(g, key));
      if (dest)
        add(
          'report',
          'Ask about the road',
          people[dest].name + ' · Get a bearing to the building.',
          {},
          2,
          'compass',
          null,
          () => {
            report(g, dest);
            return 'Added ' + people[dest].name + ' to the chart.';
          },
          resident,
          'Local knowledge',
          false
        );
      const cost = { wood: 1 };
      add(
        'seat',
        'Sit by the stove',
        'Feed the stove a log and take a break. +18 energy and +20 warmth.',
        cost,
        15,
        'tea',
        'stir',
        () => {
          s.energy = Stock.clamp(s.energy + 18);
          s.heat = Stock.clamp(s.heat + 20);
          return 'A warm seat by the window.';
        },
        resident || (s.energy >= 99 && s.heat >= 99 ? 'Already warm and rested.' : '')
      );
    }
    if (id === 'net') {
      if (wired(g)) {
        const installed = g.hasCell(a);
        const level = Stock.cellPercent({ cellCharge: g.deviceCharge(a) });
        const spare = g.cellSupply(null, a);
        fact('Standby cell', installed ? level + '%' : 'Empty');
        const fit = add(
          'fitStandby',
          installed ? 'Swap standby cell' : 'Fit standby cell',
          spare ? 'Fit a dry cell at ' + Stock.cellPercent(spare) + '%.' : 'Power the local server and relay.',
          {},
          5,
          'cell',
          'turn',
          () => 'Standby cell fitted.',
          spare ? '' : 'Bring a charged dry cell.',
          'Standby supply',
          false
        );
        fit.items = spare ? [spare] : [];
        if (installed)
          add(
            'removeStandby',
            'Remove standby cell · ' + level + '%',
            'The server and mesh relay will go offline for everyone.',
            {},
            5,
            'cell',
            'turn',
            () => 'Standby cell removed. Byte Back is offline.',
            '',
            'Standby supply',
            false
          );
      }
      if (active) {
        fact('Local network', 'Mesh relay · 145 tiles');
        fact('Road survey', mine.downloaded ? 'Saved to the chart' : 'Available at terminal 3');
      }
      add(
        'download',
        'Copy the road survey',
        'Save bearings for all six services without uncovering the terrain. Bring a working laptop or phone.',
        {},
        4,
        'laptop',
        null,
        () => {
          for (const key of ids) report(g, key);
          s.contacts.net.downloaded = true;
          return 'Six bearings saved on your chart. Look under Landmarks.';
        },
        done || (!g.terminal() ? 'Pair a phone or laptop.' : mine.downloaded ? 'Survey already copied.' : ''),
        'Terminal',
        false
      );
      const radio = g.radio();
      const charge = add(
        'charge',
        'Charge the mesh set',
        'Top up your working transceiver at the counter.',
        {},
        8,
        'radio',
        'turn',
        () => {
          radio.battery = 100;
          return 'Radio fully charged.';
        },
        done ||
          (!radio
            ? 'Carry a working radio.'
            : !g.hasCell(radio)
              ? 'Fit a cell in the radio first.'
              : g.deviceCharge(radio) >= 100
                ? 'Already fully charged.'
                : ''),
        'Services',
        false
      );
      // Changing private gear does not bump the shared counter revision.
      charge.version += '.' + (radio?.n || 0) + '.' + g.cellId(radio);
      add(
        'listen',
        'Check the failed uplink',
        'Check the latest harbour readings.',
        {},
        1,
        'wireless',
        null,
        () => {
          s.contacts.net.heard = g.day;
          return 'Harbour readings received.';
        },
        done || (mine.heard === g.day ? 'No newer traffic.' : ''),
        'Terminal',
        false
      );
      if (mine.heard)
        fact(
          'Harbour readings',
          [
            'REYKJAVÍK · High tide. Visibility low in the harbour.',
            'KOBE · All cranes facing inland. No power on the quay.',
            'CAPE TOWN · Tide gauges offline. West pier on battery power.',
          ][(mine.heard + s.seed) % 3]
        );
    }
    if (id === 'mill') {
      const dayStock = Object.keys(timbers)[(g.day + s.seed) % 5];
      fact('Stock on the rack', timbers[dayStock][0]);
      add(
        'swap',
        'Trade for ' + timbers[dayStock][0].toLowerCase(),
        'One selected length from today’s rack. ' + timbers[dayStock][3],
        { scrap: 1, cord: 1 },
        8,
        'wood',
        'saw',
        () => {
          g.give(timber(g.create('wood', 'Rookery Timber', 108, 100, 0, false), dayStock));
          return 'Collected ' + timbers[dayStock][0].toLowerCase() + ' timber.';
        },
        resident
      );
      const types = [
        ...new Set(stock.filter((o) => o.i === 'wood').map((o) => (woodName(o) ? o.species : 'mixed'))),
      ];
      if (!types.length) types.push('mixed');
      for (const type of types) {
        const name = type === 'mixed' ? 'Driftwood' : timbers[type][0];
        const matches = stock.filter((o) => o.i === 'wood' && (woodName(o) ? o.species : 'mixed') === type);
        const source = g.ingredients({ wood: 1 }, null, matches)?.[0];
        const spec = type === 'mixed' ? 'driftwood' : type;
        for (const mode of ['cut', 'season', 'treat']) {
          const req = { wood: 1 };
          if (mode === 'season') req.charcoal = 1;
          if (mode === 'treat') req.resin = 1;
          const label = mode === 'season' ? 'Kiln dry' : mode === 'treat' ? 'Weatherproof' : 'Saw planks';
          const output = mode === 'cut' ? 2 : 1;
          const detail =
            mode === 'cut'
              ? 'Two boards from one length.'
              : mode === 'season'
                ? 'One straight board at a higher grade.'
                : 'One treated board. Saltwater damage reduced by 80%.';
          add(
            mode + type,
            label + ' · ' + name,
            detail,
            req,
            0,
            'plank',
            'saw',
            () => {
              for (let index = 0; index < output; index++) {
                const o = g.create(
                  'plank',
                  'Sawn at Rookery Timber',
                  Math.min(125, source.q + (mode === 'season' ? 20 : 3)),
                  100,
                  0,
                  false
                );
                o.from = Traits.reference(source);
                o.colour = source.colour;
                o.traits = (source.traits || []).filter((k) => Traits.pools.plank.includes(k));
                g.give(timber(o, spec, mode === 'season' ? 'seasoned' : mode === 'treat' ? 'treated' : ''));
              }
              return 'Cut ' + output + ' ' + (output === 1 ? 'board.' : 'boards.');
            },
            done || (!source ? 'Bring timber.' : ''),
            'Saw bench'
          );
          const action = actions.at(-1);
          action.have = { ...counts, wood: matches.length };
          if (action.items) action.items = action.items.map((o) => (o.i === 'wood' ? source : o));
        }
      }
    }
    if (id === 'hospital') {
      fact('Ward stores', available + ' treatments left');
      add(
        'triage',
        'Have a wound dressed',
        'Stop bleeding and regain up to 18 health. The emergency room stays open through outages.',
        { cloth: 1 },
        10,
        'bandage',
        'stitch',
        () => {
          useStock(g, id);
          s.bleed = 0;
          s.hp = Stock.clamp(s.hp + 18);
          return 'Saira has dressed your wounds.';
        },
        short || (s.bleed <= 0 && s.hp >= 100 ? 'No wounds to treat.' : '')
      );
      add(
        'treatment',
        'Take a ward bed',
        'Reduce illness by 55 and recover up to 20 health. Change out of soaked clothing first.',
        { herb: 2 },
        35,
        'pills',
        'stir',
        () => {
          useStock(g, id);
          s.sick = Math.max(0, s.sick - 55);
          s.hp = Stock.clamp(s.hp + 20);
          return 'You wake to the rattle of the tea trolley.';
        },
        done ||
          short ||
          (!s.sick
            ? 'No illness to treat.'
            : Math.max(s.damp, g.wetClothing()) >= 65
              ? 'Dry off or change first.'
              : '')
      );
      if (active)
        plate(
          'dress',
          'stitch',
          'dressing',
          { cloth: 1, water: 1 },
          'Pack a sterile field dressing for your next trip.'
        );
      bring(
        { water: 1, cloth: 1 },
        'Replenish ward stores',
        'Supply two treatments for other survivors.',
        'cloth'
      );
    }
    if (id === 'net' || id === 'power') {
      const network = id === 'net';
      const goods = network ? 'circuit' : 'cable';
      add(
        'bench',
        network ? 'Recover a circuit board' : 'Wind armoured cable',
        network
          ? 'Use the café’s soldering station to recover a precision circuit.'
          : 'Use the winding table to make insulated cable.',
        network ? { wire: 1, parts: 1 } : { wire: 2, rubber: 1 },
        0,
        goods,
        network ? 'weld' : 'turn',
        () => {
          const o = g.create(goods, people[id].name, 110, 100, 0, false);
          o.traits = [network ? 'precise' : 'insulated'];
          g.give(o);
          return 'Made ' + Stock.defs[goods].name + '.';
        },
        done
      );
    }
    if (id === 'power') {
      const district = publicName(g, id);
      fact('Supply district', district);
      fact('When connected', 'Street lights and mains power. Battery banks here gain 2 units an hour.');
      add(
        'wind',
        'Rebuild a dynamo',
        'Salvage the old motor windings for a generator.',
        { coil: 1, bearings: 1 },
        0,
        'dynamo',
        'weld',
        () => {
          g.give(g.create('dynamo', people.power.name, 116, 100, 0, false));
          return 'Rebuilt a dynamo at Trent.';
        },
        done
      );
      if (!posted(g, 'rescue'))
        add(
          'report',
          'Ask about the mountain line',
          'Get a bearing to White Tor Rescue.',
          {},
          2,
          'compass',
          null,
          () => {
            report(g, 'rescue');
            return 'White Tor added to your chart.';
          },
          resident,
          'Local knowledge',
          false
        );
    }
    const supplying = id === 'rescue' && !!s.tasks?.entries?.whiteTor && !ridgeOnline(g);
    if (id === 'rescue') {
      if (supplying) supplyOffers(g, add);
      if (ridgeOnline(g)) fact('Ridge repeater', 'On air · Channel 08 and 6610 kHz');
      if (active) {
        for (const t of [0, 3, 6, 9]) {
          const sky = g.climate(s.t + 60 * t);
          fact(t ? 'In ' + t + ' hours' : 'Weather now', sky.weather + ' · ' + sky.temp + '°C');
        }
      }
      add(
        'routes',
        'Trace the return route',
        'Mark St Aldwyn’s and Trent on your chart without uncovering the intervening ground.',
        {},
        3,
        'compass',
        null,
        () => {
          for (const dest of ['hospital', 'power']) report(g, dest);
          s.contacts.rescue.routes = true;
          return 'Return bearings copied to your chart.';
        },
        mine.routes ? 'Bearings already saved.' : '',
        'Local knowledge',
        false
      );
      if (mine.routes)
        for (const dest of ['hospital', 'power'])
          fact('Return bearing', people[dest].name, g.world.services[dest].anchor);
      fact('Rescue stores', available + ' flares left');
      plate(
        'signal',
        'turn',
        'flare',
        { scrap: 1, oil: 1 },
        'Assemble a longer burning flare for a retreat through wildlife.'
      );
      bring({ cloth: 1, oil: 1 }, 'Restock the signal locker', 'Refill two spaces in the flare box.', 'oil');
      add(
        'dry',
        'Dry off in the hut',
        'Get warm and dry your outer layers. Leave a log for the next person.',
        { wood: 1 },
        20,
        'wood',
        'stir',
        () => {
          s.heat = Stock.clamp(s.heat + 38);
          s.damp = Math.max(0, s.damp - 60);
          for (const o of s.bag) if (g.worn(o) && o.w) o.w = Math.max(0, o.w - 50);
          return 'A warm change for the road down.';
        },
        s.heat >= 99 && Math.max(s.damp, g.wetClothing()) < 4 ? 'Already warm and dry.' : ''
      );
    }
    for (const [part, label, req, icon, kind] of needed(g, id)) {
      if (a.repairs.includes(part)) {
        fact(label, 'Complete');
        continue;
      }
      add(
        part,
        label,
        'Permanent repair for everyone in this world.',
        req,
        0,
        icon,
        kind,
        () => {
          a.repairs.push(part);
          return online(g, id) ? people[id].name + ' is back in service.' : label + ' · Repair complete.';
        },
        '',
        'Restoration'
      );
    }
    const [item, description, request, accepts, rewards] = deliveries[id];
    const supplies = stock.filter((o) => o.i === item && accepts(o));
    // A normal cable is no substitute for an insulated one. Show exactly
    // how many qualifying pieces are accessible and bind the offer to one.
    const offer = paymentFor(id);
    add(
      'delivery',
      'Deliver ' + description,
      request + ' In exchange · ' + offer + '.',
      { [item]: 1 },
      5,
      item,
      'turn',
      () => {
        a.delivery = g.day;
        g.finishTask('order:' + id);
        for (const key of rewards) {
          let reward;
          if (key === 'cable') {
            reward = g.create('cable', people.power.name, 110, 100, 0, false);
            reward.traits = ['insulated'];
          } else
            reward = specials[key] ? prepare(g, key) : g.create(key, people[id].name, 105, 100, 0, false);
          g.give(reward);
        }
        return 'Delivered to ' + people[id].person + ' · Received ' + offer + '.';
      },
      resident ||
        (a.delivery === g.day
          ? 'Delivery already received today.'
          : !supplies.length
            ? 'Bring ' + description + '.'
            : ''),
      'Daily delivery'
    );
    const delivery = actions.at(-1);
    delivery.items = g.ingredients(delivery.req, null, supplies);
    delivery.have = { [item]: supplies.length };
    delivery.material = description;
    if (!mine.gift) {
      const [name, i, description] = specials[id];
      add(
        'gift',
        'Collect ' + name,
        description,
        {},
        0,
        i,
        null,
        () => {
          s.contacts[id].gift = true;
          g.give(prepare(g, id));
          return people[id].person + ' gave you ' + name + '.';
        },
        resident || (familiar < 3 ? 'Earn 3 trust through repairs, supplies or skilled work.' : ''),
        'Personal thank you',
        false
      );
    } else fact('Received', specials[id][0]);
    const person = people[id];
    const status = active
      ? {
          diner: 'Kitchen ready · ' + available + ' servings',
          mill: 'Saw, kiln and treatment bath running',
          power: 'Supplying ' + publicName(g, id) + ' · Lights and battery banks online',
          net: 'Server and mesh repeater online',
          hospital: 'Emergency room and ward open',
          rescue: 'Weather mast online · See local information',
        }[id]
      : id === 'net' && wired(g) && !g.deviceCharge(a)
        ? 'Offline · Fit a charged standby cell'
        : (id === 'hospital' ? 'Emergency care only' : 'Repairs needed') +
          ' · ' +
          a.repairs.length +
          '/' +
          needed(g, id).length +
          ' complete';
    let quote = onShift
      ? familiar >= 2
        ? person.familiar
        : person.hello
      : 'Back at ' + hours(id).split(' – ')[0] + '.';
    if (supplying) quote = 'You heard us! Leave what you can. I’ll keep a tally here until we have the lot.';
    else if (id === 'rescue' && ridgeOnline(g))
      quote = 'Heard both crews check in before the kettle boiled. Listen out for our weather reports on the way down.';
    const priority = (a) => a.key.startsWith('supply-') ? 2 : a.group === 'Restoration' ? 1 : 0;
    actions.sort((a, b) => priority(b) - priority(a));
    return {
      id,
      p,
      name: person.name,
      person: onShift || mine.met ? person.person : 'Counter closed',
      role: person.role,
      online: active,
      present: onShift,
      quote,
      status: id === 'rescue' && ridgeOnline(g)
        ? 'Ridge repeater on air · ' + (active ? 'Weather mast online' : 'Weather mast needs repair')
        : status,
      trust: familiar,
      facts,
      actions,
    };
  }
  function view(g, p) {
    const id = access(g, p);
    if (!id) return null;
    const result = options(g, p, id);
    result.actions = result.actions.map(({ items, run, credit, ...a }) => ({
      ...a,
      parts: items?.map((o) => o.n),
    }));
    return result;
  }
  function perform(g, c) {
    if (c.key === 'addressNote') return annotate(g, c.id, c.value);
    const id = access(g, c.p);
    if (!id || g.s.line) return g.fail('Step up to the counter first.');
    if (c.key === 'meet') return meet(g, id);
    const a = options(g, c.p, id).actions.find((o) => o.key === c.key);
    if (!a || a.version !== c.version) return g.fail('The offer has changed. Check the counter again.');
    if (a.block) return g.fail(a.block);
    if (
      a.items.length &&
      (!Array.isArray(c.parts) ||
        c.parts.length !== a.items.length ||
        a.items.some((o, i) => o.n !== c.parts[i]))
    )
      return g.fail('Supplies changed. Check the offer again.');
    // The counter revision binds the installed cell. The parts check above
    // binds its replacement. Leave both transfers to the device operation.
    if (id === 'net' && ['supply', 'fitStandby', 'removeStandby'].includes(c.key)) {
      const cell = a.items.find((o) => o.i === 'cell') || null;
      if (!g.changeCell(g.s.places.net, cell)) return false;
      a.items = a.items.filter((o) => o !== cell);
    }
    const mine = (g.s.contacts[id] ??= {});
    if (present(g, id)) meet(g, id);
    for (const item of a.items) g.remove(item);
    const result = a.run();
    const earned = a.credit && trust(g, id) < 3;
    if (earned) mine.trust = trust(g, id) + 1;
    g.s.places[id].rev++;
    if (online(g, id)) g.finishTask('repair:' + id);
    if (a.minutes) g.advance(a.minutes);
    g.log(result + (earned ? ' · Trust ' + mine.trust + '/3' : ''), a.kind ? 'craft' : 'discovery');
    return true;
  }
  return {
    ids,
    order,
    delivery,
    ridgeOnline,
    ridgeManifest,
    ridgeCall,
    ridgeReport,
    report,
    entry,
    info,
    init,
    present,
    online,
    lit,
    visit,
    posted,
    hours,
    view,
    perform,
    animated,
    trust,
    species,
    timber,
    itemName,
    detail,
    massFactor,
    wetFactor,
    woodName,
    specials,
    prepare,
  };
})();
