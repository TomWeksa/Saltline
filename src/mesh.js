// Local, fictional packet mesh. Gateways originate replies. Repeaters relay
// each packet once up to its hop limit. There is no external network access.
const Exchange = (() => {
  const goods = [
    [
      ['fish', 1, 'water', 2],
      ['bait', 3, 'hook', 2],
      ['wood', 2, 'cord', 3],
      ['herb', 2, 'cell', 1],
      ['scrap', 3, 'wire', 3],
      ['jerky', 1, 'seeds', 4],
      ['coil', 1, 'circuit', 1],
    ],
    [
      ['wood', 2, 'glass', 3],
      ['charcoal', 1, 'hook', 3],
      ['bread', 1, 'oil', 1],
      ['rope', 1, 'pot', 2],
      ['smoked', 1, 'rubber', 2],
      ['ingot', 1, 'lens', 1],
    ],
    [
      ['honey', 1, 'ingot', 2],
      ['smoked', 1, 'bearings', 1],
      ['cloth', 3, 'parts', 2],
      ['charcoal', 3, 'ingot', 1],
      ['leather', 1, 'spring', 2],
      ['cable', 1, 'saw', 1],
    ],
    [
      ['herb', 2, 'bandage', 3],
      ['water', 2, 'pills', 1],
      ['salt', 2, 'tonic', 1],
      ['apple', 1, 'seeds', 3],
      ['potato', 2, 'salve', 2],
      ['bread', 1, 'filter', 2],
    ],
    [
      ['wire', 2, 'hook', 4],
      ['fish', 2, 'rubber', 2],
      ['parts', 1, 'belt', 1],
      ['oil', 1, 'rod', 1],
      ['scrap', 3, 'rope', 1],
      ['smoked', 2, 'creel', 1],
    ],
    [
      ['herb', 2, 'oil', 2],
      ['salve', 1, 'cell', 2],
      ['wheat', 1, 'wax', 1],
      ['tins', 2, 'filter', 1],
      ['cloth', 3, 'resin', 2],
      ['rope', 1, 'tape', 2],
    ],
    [
      ['coil', 1, 'circuit', 2],
      ['smoked', 2, 'cell', 2],
      ['glass', 2, 'fuse', 2],
      ['herb', 3, 'wire', 4],
      ['tonic', 1, 'panel', 1],
      ['ration', 1, 'manual', 1],
    ],
  ];
  const rare = [
    ['fabric', 2, 'raft', 1],
    ['circuit', 1, 'sextant', 1],
    ['ration', 2, 'cleaver', 1],
    ['honey', 2, 'oilcoat', 1],
    ['ingot', 2, 'motor', 1],
    ['wax', 2, 'accumulator', 1],
    ['ration', 2, 'dynamo', 1],
  ];
  const basics = [
    ['wood', 'cord'],
    ['scrap', 'wire'],
    ['cloth', 'bandage'],
    ['berries', 'water'],
    ['fish', 'bait'],
    ['herb', 'biscuit'],
    ['nails', 'scrap'],
    ['charcoal', 'cloth'],
    ['rope', 'tape'],
    ['plank', 'oil'],
    ['glass', 'hook'],
    ['potato', 'seeds'],
  ];
  return { goods, rare, basics };
})();
// The relay's answering service passes on a single location to the crew.
// The cargo itself lives in the world. The record only tracks its serials.
const NorthRun = (() => {
  const loads = [
    ['Solar spares', 'panel', 'circuit', 'cell'],
    ['Workshop kit', 'bearings', 'ingot', 'cable', 'manual'],
    ['Field medicine', 'tonic', 'pills', 'filter', 'salve'],
    ['Turbine parts', 'dynamo', 'rotor', 'cable'],
  ];
  const name = 'Kit Vale · North Run';
  function pending(g) {
    const run = g.s.northRun;
    if (!run) return false;
    // A lost pack can temporarily cover a dispatch box.
    for (let f = g.get(run.p); f; f = f.under)
      if (f.northRun === run.number) return f.items.some((o) => run.serials.includes(o.n));
    return false;
  }
  function spot(g, centre) {
    // Follow the roads from a guaranteed junction. Never place goods on
    // top of a fixture, another parcel, a survivor or a restoration project.
    const road = new Set([centre]);
    for (const p of road) {
      const d = Coast.range(p, centre);
      if (d > 10) continue;
      if (
        d >= 3 &&
        !g.get(p) &&
        !g.beast(p) &&
        !g.s.coast.parcels[p] &&
        p !== g.s.p &&
        !g.otherSurvivorAt?.(p) &&
        !Restoration.occupies(g, p)
      )
        return p;
      for (const q of Coast.neighbours(p)) {
        if (road.has(q) || g.lotAt(q) || !g.autoPass(q, false)) continue;
        if ('rdbc'.includes(g.world.ground[q])) road.add(q);
      }
    }
    return null;
  }
  function dispatch(g, relay) {
    const { s, world } = g;
    if (!relay.baseRelay) return g.fail('Use a repeater on an outer wall.');
    if (pending(g)) return g.fail('Collect the current North Run box first.');
    if (s.northRun?.next > s.t) return g.fail('The next North Run has not left yet.');
    const index = s.northRun?.number || 0;
    const [label, ...cargo] = loads[index % loads.length];
    const band = world.landmarks ? index % 4 : 0;
    const district = world.site(relay.p) >> 2;
    for (let offset = 0; offset < 7; offset++) {
      // Start at the works. Later runs travel into the hills, one belt at
      // a time. Shorter legacy coasts still have seven working junctions.
      const z = (district + (world.landmarks ? Math.floor(index / 4) : index) + offset) % 7;
      const landmark = band && world.landmarks[(band - 1) * 7 + z];
      const centre = landmark ? landmark.p : world.home[4 * z];
      if (Coast.range(centre, relay.p) < 30) continue;
      const p = spot(g, centre);
      if (p == null) continue;
      const place = landmark ? landmark.name : Tales.sites[4 * z][0];
      const number = index + 1;
      const items = cargo.map((i) => g.create(i, 'North Run · ' + place, 115, 100));
      g.change(p, { k: 'pile', items, northRun: number });
      s.northRun = { number, label, place, p, next: s.t + 3 * 1440, serials: items.map((o) => o.n) };
      return s.northRun;
    }
    return g.fail('No clear roadside stop. Try again later.');
  }
  return { name, pending, dispatch };
})();

Object.assign(Journey.prototype, {
  merchant(z) {
    return Tales.sites[z * 4 + 2][1];
  },
  offers(z) {
    const day = this.day,
      pool = Exchange.goods[z],
      s = this.s;
    const cycle = Math.floor((day - 1) / 2);
    const goods = Array.from(
      { length: 4 },
      (_, i) => pool[(cycle + i + ((s.seed + z) % pool.length)) % pool.length]
    );
    if (s.standing[z] >= 4) goods.push(Exchange.rare[z]);
    const market = goods.map(([i, n, a, m], j) => ({
      i,
      n,
      a,
      m,
      left: (j === 4 ? 1 : 2) - ((s.barter[z]?.cycle === cycle ? s.barter[z].count[j] : 0) || 0),
      cycle,
    }));
    // Keep keys stable when the fourth trade unlocks the special offer.
    return [
      ...market.map((o, key) => ({ ...o, key })),
      ...Exchange.basics.map(([i, a], j) => ({
        key: 5 + j,
        basic: true,
        i,
        n: 2,
        a,
        m: 1,
        left: Infinity,
        cycle,
      })),
    ];
  },
  barter(z, j) {
    if (Coast.range(this.s.p, this.world.marks[z * 4 + 2]) > 1) return false;
    const deal = this.offers(z).find((o) => o.key === j),
      s = this.s;
    if (!deal || deal.left <= 0) return false;
    const pay = this.ingredients({ [deal.i]: deal.n });
    if (!pay) return this.fail('Missing trade goods.');
    pay.forEach((o) => this.remove(o));
    if (s.barter[z]?.cycle !== deal.cycle) s.barter[z] = { cycle: deal.cycle, count: [0, 0, 0, 0, 0] };
    if (!deal.basic) s.barter[z].count[j]++;
    s.standing[z]++;
    for (let n = 0; n < deal.m; n++)
      this.give(
        this.create(deal.a, 'Traded with ' + this.merchant(z), Math.min(118, 90 + 2 * s.standing[z]), 100)
      );
    this.advance(10);
    this.log('Traded for ' + Stock.defs[deal.a].name + '.', 'loot');
    return true;
  },
  radio() {
    // Prefer the clipped set while it has power. A charged spare still
    // takes over if its cell runs flat or is removed for charging.
    const clipped = this.equipped('radio');
    if (clipped?.d > 0 && (clipped.battery ?? 100) > 0) {
      clipped.battery ??= 100;
      return clipped;
    }
    const set = this.s.bag
      .filter((o) => o.i === 'radio' && o.d > 0)
      .sort(
        (a, b) =>
          (b.battery ?? 100) - (a.battery ?? 100) ||
          Number(b.special === 'power') - Number(a.special === 'power')
      )[0];
    if (set) set.battery ??= 100;
    return set;
  },
  // Keep read state on each packet so new messages, trimming the log and
  // loading a save never move a cursor over mail that hasn't been opened.
  unread() {
    return this.s.messages.filter((m) => !m.out && m.unread);
  },
  readMessage(msg) {
    if (!msg?.unread || msg.out || !this.s.messages.includes(msg)) return false;
    delete msg.unread;
    return true;
  },
  terminal() {
    const laptop = this.tool('laptop');
    return laptop?.special === 'net' ? laptop : this.tool('phone') || laptop;
  },
  // Older saves have the operator's name but no address.
  operator(m) {
    if (!m || ['farm', 'crew', 'dispatch'].includes(m.channel)) return -1;
    if (Number.isInteger(m.z) && m.z >= 0 && m.z < 7) return m.z;
    return Tales.districts.findIndex((_, z) => this.merchant(z) === m.from);
  },
  remember(n, channel, copy, pin, out = false, parent = null) {
    const s = this.s;
    const m = {
      id: (s.messageSeq = (s.messageSeq || 0) + 1),
      when: s.t,
      from: out ? 'Mae' : n.name,
      to: out ? n.name : 'Mae',
      z: n.z,
      out,
      hop: n.hop,
      channel,
      copy,
      pin,
      parent,
    };
    if (!out) m.unread = true;
    s.messages.unshift(m);
    if (s.messages.length > 40) s.messages.length = 40;
    return m;
  },
  // One local bulletin per six-hour watch. Listening never transmits.
  listen(notify = true) {
    const s = this.s,
      watch = Math.floor(s.t / 360);
    // A relayed rescue call can break into a watch already heard before
    // meeting a seller. Keep it on the air until this survivor catches it.
    const appeal = s.tasks?.entries && !s.tasks.entries.whiteTor &&
      this.world.services?.rescue && !Landmarks.ridgeOnline(this);
    if ((!appeal && s.lastWatch === watch) || !this.radio()?.battery) return false;
    const net = this.links();
    const n = net.filter((a) => a.hop && !a.relay)
      .sort((a, b) => a.hop - b.hop || b.strength - a.strength)[0];
    const ridge = net.find((a) => a.hop && a.service === 'rescue');
    if (!n && !ridge) return false;
    if (appeal && n && this.hearWhiteTor('Mesh')) {
      s.lastWatch = watch;
      const station = { name: 'Kit Moss · White Tor Rescue', hop: n.hop };
      this.remember(station, 'bulletin', Landmarks.ridgeCall(this), this.world.services.rescue.anchor).task = 'whiteTor';
      this.emit('radio', notify ? 'Channel 08 · White Tor needs supplies · Open radio' : '');
      return true;
    }
    if (s.lastWatch === watch) return false;
    s.lastWatch = watch;
    if (ridge && (!n || ridge.hop <= n.hop)) {
      this.remember(ridge, 'bulletin', Landmarks.ridgeReport(this), this.world.services.rescue.anchor);
      this.emit('radio', notify ? 'Channel 08 · White Tor weather · Open radio' : '');
      return true;
    }
    const change = this.climate(s.t + 300);
    const o = this.offers(n.z).find((a) => a.left);
    const market = o
      ? 'We can swap ' + o.m + ' ' + Stock.defs[o.a].name + ' for ' + o.n + ' ' + Stock.defs[o.i].name + '.'
      : 'We’re low on stock. Check again after the next delivery.';
    const tides = CoastLife.forecast(this);
    const local = [
      'Lampwick listening. The post goes out by boat these days.',
      'Glasshaven here. We’ve got the workshop bell working again.',
      'Cinder Ness calling. The old crane has a light on it tonight.',
      'Eel Fen here. Tie a ribbon where you leave the track.',
      'Herringby on eight. The nets are hanging up to dry.',
      'Lye Reach calling. Keep clear of the outfall.',
      'Last Light on watch. Can still see the chimneys from here.',
    ][n.z];
    const detail = [
      tides,
      market,
      'Next five hours look like ' + change.weather + ' and ' + change.temp + '°C.',
      'If you’re coming in, call ahead for the market list.',
    ][(watch + n.z) % 4];
    const ask = this.marketBulletin(n);
    this.remember(n, 'bulletin', [local, detail, ask?.copy].filter(Boolean).join(' '), ask?.p ?? n.p);
    this.emit('radio', notify ? 'Channel 08 · ' + n.name + ' · Open radio to read' : '');
    return true;
  },
  reply(index, body) {
    const original = this.s.messages[index];
    const z = this.operator(original);
    if (z < 0 || original.out) return this.fail('Choose a message from a harbour operator.');
    return this.packet('message', z, body, original.id ?? null);
  },
  recharge(p = null) {
    const portable = p == null,
      set = portable ? this.radio() : this.get(p);
    if (!set || (!portable && (set.k !== 'relay' || Coast.range(p, this.s.p) > 1))) return false;
    if (portable && set.battery >= 100) return this.fail('That handset is charged.');
    if (!portable && set.powerUntil > this.s.t + 9 * 1440) return this.fail('That repeater is charged.');
    if (this.hasCell(set) && this.drawPower(p ?? this.s.p, 6)) {
      if (portable) set.battery = 100;
      else set.powerUntil = this.s.t + 14400;
    } else {
      const next = this.cellSupply(null, set);
      if (!next || Stock.cellCharge(next) <= this.deviceCharge(set))
        return this.fail(this.hasCell(set) ? 'Use a stronger cell, live power or six stored units.' : 'Fit a charged dry cell first.');
      if (!this.changeCell(set, next)) return false;
    }
    this.advance(5);
    this.emit('repair');
    return true;
  },
  // Wall units can refill once from the connected banks. Read-only route
  // previews and the chart never spend a cell or debit stored power.
  backupRelay(p, f, climate) {
    if (!this.hasCell(f) || !this.wallMount(p) || (f.up && Almanac.sunny(climate)) || this.gridLive(p)) return;
    if (Almanac.discharge(this.gridBanks(p), 6)) f.powerUntil = Math.max(this.s.t, f.powerUntil || 0) + 14400;
  },
  radioOn(p) {
    const f = this.get(p);
    return (
      f?.k === 'relay' &&
      (f.powerUntil > this.s.t || (f.up && Almanac.sunny(this.climate())) || this.gridLive(p))
    );
  },
  loss(a, b) {
    const dx = Coast.x(a) - Coast.x(b),
      dy = Coast.y(a) - Coast.y(b);
    const d = Math.hypot(dx, dy);
    let cost = Math.round(d);
    for (let n = 1; n < d; n += 2) {
      const p = Coast.id(Math.round(Coast.x(b) + (dx * n) / d), Math.round(Coast.y(b) + (dy * n) / d));
      cost += this.world.ground[p] === 'h' ? 3 : this.get(p)?.k === 'tree' ? 1 : 0;
    }
    return Math.round(cost * (this.weather === 'storm' ? 1.25 : 1));
  },
  handsetRange() {
    const set = this.radio();
    if (!(set?.battery > 0)) return 0;
    const base = Math.floor(40 + 30 * Stock.quality(set));
    return base + (set.special === 'power' ? 25 : 0) + (this.terminal()?.special === 'net' ? 20 : 0);
  },
  // A handset can finish a route but cannot relay it. Check the final hop
  // against both radios, using the same terrain losses and hop cap as links().
  crewLink(peer, net = this.links()) {
    if (!peer?.r || !net[0].r) return null;
    let best = null;
    for (const n of net) {
      if (n.hop == null || n.hop >= 7 || (n.hop && !n.relay) || (best && n.hop + 1 >= best.hop)) continue;
      const limit = Math.min(n.r, peer.r);
      if (Coast.range(n.p, peer.p) > limit) continue;
      const loss = this.loss(n.p, peer.p);
      if (loss <= limit)
        best = { hop: n.hop + 1, strength: Math.max(1, Math.round((1 - loss / limit) * 100)) };
    }
    return best;
  },
  links() {
    const s = this.s;
    const r = this.handsetRange();
    const nodes = [{ p: s.p, r, hop: 0, parent: null, name: 'Your handset' }];
    const relays = this.structures('relay');
    for (const p of relays) {
      const baseRelay = this.wallMount(p);
      nodes.push({
        p,
        r: this.radioOn(p) ? (this.get(p).up ? 150 : 101) + (this.get(p).bonuses?.relayRange || 0) : 0,
        name: (baseRelay ? 'Wall repeater ' : 'Relay ') + Coast.x(p) + ' / ' + Coast.y(p),
        relay: true,
        baseRelay,
      });
    }
    // The public repeater forwards packets even when the counter is closed.
    // It has no player-owned battery or equipment reporting endpoint.
    if (this.world.services?.net && Landmarks.online(this, 'net'))
      nodes.push({
        p: this.world.services.net.p,
        r: 145,
        name: Landmarks.info('net').name,
        relay: true,
        service: 'net',
      });
    if (this.world.services?.rescue && Landmarks.ridgeOnline(this))
      nodes.push({
        p: this.world.services.rescue.p,
        r: 160,
        name: 'White Tor · Ridge repeater',
        relay: true,
        service: 'rescue',
      });
    const beacon = s.restorations?.sites?.light;
    if (beacon?.parts.length >= 5 && Restoration.lightReserve(beacon) > 0)
      nodes.push({ p: beacon.p, r: 145, name: 'East Pier beacon', relay: true, service: 'pier' });
    for (let z = 0; z < 7; z++) {
      const gain = HistoryBook.gridState(this, z) ? 40 : 0;
      nodes.push({ p: this.world.marks[z * 4 + 2], r: 160 + gain, gain, z, name: this.merchant(z) });
    }
    if (!r) return nodes;
    const queue = [nodes[0]];
    for (const src of queue) {
      if (src.hop >= 7) continue;
      for (const n of nodes) {
        if (n.hop != null || !n.r) continue;
        const limit = Math.min(src.r + (n.gain || 0), n.r);
        if (Coast.range(src.p, n.p) > limit) continue;
        const d = this.loss(src.p, n.p);
        if (d > limit) continue;
        n.hop = src.hop + 1;
        n.parent = src.p;
        n.strength = Math.max(1, Math.round((1 - d / limit) * 100));
        if (n.relay) queue.push(n);
      }
    }
    return nodes;
  },
  spendTransmission(r, terminal, cost) {
    terminal.battery = Math.max(0, this.deviceCharge(terminal) - 1);
    this.wear(terminal, 0.09);
    r.battery = Math.round((r.battery - cost) * 100) / 100;
    this.wear(r, 0.13);
    this.advance(2, 'radio');
  },
  packet(channel, key, body = '', parent = null) {
    const r = this.radio(),
      s = this.s;
    if (!r) return this.fail('Find or build a radio first.');
    const terminal = this.terminal();
    if (!terminal) return this.fail('Receive only. Carry a charged phone or laptop to transmit.');
    if (channel === 'delivery' && this.world.version < 3) return false;
    if (
      !['report', 'trade', 'weather', 'roads', 'delivery', 'farm', 'dispatch', 'message'].includes(channel) ||
      !Number.isInteger(key)
    )
      return false;
    const cost = Stock.chargeCost(r, 4);
    if (r.battery < cost) return this.fail('Recharge your handset.');
    const net = this.links(),
      n =
        channel === 'farm' || channel === 'dispatch'
          ? net.find((a) => a.p === key && a.relay && !a.service)
          : net.find((a) => a.z === key);
    if (!n?.hop) return this.fail('Out of range. Try higher quality gear or install a relay.');
    let outgoing = {
      farm: 'Send the latest equipment readings.',
      dispatch: s.northRun ? 'Ready for the next North Run.' : 'Wall station calling. Anyone running inland?',
      trade: 'What are you trading today?',
      report: 'Any leads on salvage?',
      roads: 'Any wildlife up by the works?',
      delivery: 'Any news of the neighbourhood chest?',
      weather: 'What’s the weather outlook?',
    }[channel];
    const kind = channel;
    if (channel === 'message') {
      outgoing = typeof body === 'string' ? body.trim() : '';
      if (!outgoing || outgoing.length > 160) return this.fail('Write a message of 1 to 160 characters.');
      // Operators listen for a few topics and acknowledge everything else.
      if (/\b(forecast|weather|snow|rain|storm|wind|fog|temperature|tide|tides)\b/i.test(outgoing))
        channel = 'weather';
      else if (/\b(market|trades?|trading|offers?|stock|barter|sell|buy)\b/i.test(outgoing))
        channel = 'trade';
      else if (/\b(roads?|hounds?|dogs?|boars?|predators?|wildlife|inland|danger)\b/i.test(outgoing))
        channel = 'roads';
      else if (this.world.version >= 3 && /\b(delivery|deliveries|neighbours?|neighbors?)\b/i.test(outgoing))
        channel = 'delivery';
      else if (/\b(lockers?|salvage|scrap|loot|supplies|wrecks?|leads?)\b/i.test(outgoing))
        channel = 'report';
    }
    let copy = '',
      pin = n.p;
    if (channel === 'dispatch') {
      const run = NorthRun.dispatch(this, n);
      if (!run) return false;
      pin = run.p;
      copy =
        (run.number === 1
          ? 'Kit here. Heard you through the wall set. You’re on the North Run. '
          : 'Kit here. Box ' + run.number + ' is down. ') +
        run.label + ' at ' + run.place + '. Look for two orange straps. Bearing attached.';
      this.hearTask('dispatch:' + run.number, NorthRun.name, 'Mesh', {
        number: run.number, p: pin, label: run.label, note: 'Collect the whole box at ' + run.place + '. Look for two orange straps.',
      });
    } else if (channel === 'farm') {
      const pieces = s.stations
        .filter(
          (p) =>
            p !== key &&
            (Coast.range(p, key) <= 12 || (n.baseRelay && this.lotAt(p) === this.lotAt(key))) &&
            this.get(p)?.k !== 'fence'
        )
        .map((p) => {
          const f = this.get(p);
          return Stock.structures[f.k][0] + ' ' + this.status(p);
        });
      copy = pieces.join(' · ') || 'No equipment within twelve squares.';
    } else if (channel === 'roads') {
      // Report the last sighting at a familiar junction. Send the junction,
      // never a live animal position or an unvisited building interior.
      const site = key * 4;
      pin = this.world.home[site];
      const pack = s.beasts.filter((b) => b.hp && b.type !== 'hare' && Coast.range(b.p, pin) <= 20);
      const boar = pack.find((b) => b.type === 'boar');
      const sighting = boar
        ? 'ag'.includes(this.world.ground[boar.p])
          ? 'Boar in the scrub. Take the long way round.'
          : 'Boar near the road. Watch your step.'
        : pack.length
          ? 'Hounds on the move. Keep the noise down.'
          : 'No recent sightings here. Check the verges.';
      copy =
        Tales.sites[site][0] +
        ', ' +
        Districts.risk(this.world, pin).toLowerCase() +
        ' risk. ' +
        sighting +
        ' Junction marked.';
    } else if (channel === 'delivery') {
      const site = key * 4 + 1;
      pin = this.world.home[site] + 2 - 2 * Coast.W;
      const f = this.get(pin);
      const update = !f?.relief
        ? 'Someone’s taken the chest. We’ve stopped calling there.'
        : !f.opened || this.canSearchAgain(f)
          ? 'Water and a parcel under the flag. Help yourself.'
          : f.items?.length
            ? 'There’s still something in the box. We only fill an empty one.'
            : 'Next parcel due in about ' + Math.ceil(this.deliveryWait(f) / 60) + ' hours.';
      copy = Tales.sites[site][0] + '. ' + update;
      if (f?.relief && (!f.opened || this.canSearchAgain(f) || f.items?.length))
        this.hearTask('parcel:' + pin, n.name, 'Mesh', { p: pin, site, repeat: true });
    } else if (channel === 'weather') {
      copy =
        [0, 300, 600, 900]
          .map((dt) => {
            const c = this.climate(s.t + dt),
              time = s.t + dt;
            return (
              String(Math.floor(time / 60) % 24).padStart(2, '0') + 'h ' + c.weather + ' ' + c.temp + '°'
            );
          })
          .join(' · ') +
        ' · ' +
        CoastLife.forecast(this);
    } else if (channel === 'trade') {
      const offers = this.offers(key).filter((o) => o.left > 0);
      copy =
        offers
          .map((o) => o.n + ' ' + Stock.defs[o.i].name + ' → ' + o.m + ' ' + Stock.defs[o.a].name)
          .join(' · ') || 'Nothing left until the next market.';
    } else if (channel === 'message') {
      if (/\b(fish|fishing|bait|rod|eel|cod)\b/i.test(outgoing))
        copy = this.night
          ? 'Try for eels while it’s dark. Take a lamp.'
          : 'Carry a sea rod to the bank. First and last light are best.';
      else if (/\b(farm|plot|grow|seeds?|crops?)\b/i.test(outgoing))
        copy =
          this.climate().phase === 1
            ? 'Winter kale will take the cold. Get the other beds under glass.'
            : 'Mix nettles with berries for seed. Save bones for the beds.';
      else if (/\b(snare|traps?|trapping|crabs?)\b/i.test(outgoing))
        copy = 'Bait a snare with worms by the water for crabs. Put carrots out under the trees for hares.';
      else if (/\b(water|thirsty|drink)\b/i.test(outgoing))
        copy = 'There’s a rain barrel on the quay. If it’s empty, boil runoff by a fire.';
      else
        copy = [
          'Got that, Mae. I’ll put it in the book. Josie out.',
          'Read you clear, Mae. I’ll leave the set on in the workshop.',
          'Message received. Good signal here by the crane.',
          'Copied, Mae. Keep to the boards across the fen.',
          'Heard you the first time, Mae. Safe crossing.',
          'Got your message. Back on watch at the change of tide.',
          'All copied at Last Light. Keep a light on the water.',
        ][key];
    } else {
      const sites = this.world.remote.filter((a) => a.s >> 2 === key);
      const fresh = sites.filter((a) => !s.explored.includes(a.n) && !s.messages.some((m) => m.pin === a.p));
      const list = fresh.length ? fresh : sites;
      const a = list[Coast.hash(s.seed + this.day + key) % list.length];
      const lot = this.world.lots[a.n + 200];
      pin = a.p;
      copy =
        this.outName(a.n) +
        (lot.service
          ? '. Ask for ' + Landmarks.info(lot.service).person + ' at the counter. '
          : '. Look for ' + lot.label.toLowerCase() + ' supplies. ') +
        (a.island
          ? 'Bring a boat. '
          : a.n % 3 === 0
            ? 'The locker is open. '
            : 'Take something to pick the lock. ') +
        Districts.risk(this.world, pin) +
        ' risk. Marked on your chart.';
      if (lot.service) {
        const request = this.marketBulletin(n, lot.service);
        if (request) {
          pin = request.p;
          copy += ' ' + request.copy;
        }
      }
    }
    const sent = this.remember(n, kind, outgoing, n.p, true, parent);
    this.spendTransmission(r, terminal, cost);
    const from = channel === 'dispatch' ? { ...n, name: NorthRun.name } : n;
    this.remember(from, channel, copy, pin, false, sent.id);
    this.emit('radio');
    return true;
  },
  status(p) {
    const f = this.get(p);
    if (!f) return '';
    if (f.k === 'charger') {
      const levels = [1, 2].map((n) => {
        const o = f.items.find((a) => a.socket === n);
        return o ? Stock.cellPercent(o) + '%' : 'empty';
      });
      return this.powerInfo(f.k, p, f).label + ' · ' + levels.join(' / ');
    }
    if (f.items?.length) return f.items.length + ' stored';
    if (f.k === 'garden')
      return f.crop
        ? Stock.defs[f.crop].name + ' · ' + Math.floor(f.growth) + '% · water ' + Math.ceil(f.moist) + '%'
        : 'Unsown';
    if (f.k === 'net')
      return f.trap
        ? f.trap.due <= this.s.t
          ? 'Check trap'
          : Math.ceil((f.trap.due - this.s.t) / 60) + ' h left'
        : 'Needs bait';
    if (f.k === 'solar' || f.k === 'windmill') return this.powerInfo(f.k, p, f).label;
    if (f.k === 'battery') return f.charge.toFixed(1) + ' / ' + Almanac.bankCapacity(f) + ' units';
    if (f.k === 'relay') {
      if (f.up && Almanac.sunny(this.climate())) return 'Solar · on';
      if (this.gridLive(p)) return 'Grid · on';
      return f.powerUntil > this.s.t ? Math.ceil((f.powerUntil - this.s.t) / 60) + ' h left' : 'No power';
    }
    if (this.isHearth(f)) {
      const left = this.fireRemaining(p);
      return left ? Math.floor(left / 60) + ' h ' + (left % 60) + ' min of fuel' : 'Cold · add fuel';
    }
    if (f.k === 'heater') return f.on ? (f.active ? 'Warm' : 'No power') : 'Off';
    if (f.k === 'beehive') return Math.floor(f.honey) + '% honey';
    return f.up ? 'Improved' : 'Ready';
  },
});
