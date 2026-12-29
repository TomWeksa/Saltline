'use strict';

// Sources and completed handovers belong to one survivor. The condition of
// a shared roof or machine comes straight from the world, even after rejoin.
Object.assign(Journey.prototype, {
  meetSeller(z) {
    if (!Number.isInteger(z) || z < 0 || z >= Tales.districts.length) return false;
    const p = this.world.marks[z * 4 + 2];
    const f = this.get(p);
    if (Coast.range(this.s.p, p) > 1 || !this.visible(p) || f?.action !== 'trade' || f.s !== z * 4 + 2)
      return false;
    const from = this.merchant(z);
    if (!this.s.tasks?.entries) {
      this.s.tasks = { seller: z, entries: {} };
      for (const id of ['claim', 'roof', 'move']) this.hearTask(id, from, 'Market', {}, true);
      this.log(from + ' · Advice on finding a home added to Journal → Tasks.', 'discovery');
    }
    // A crewmate may have sealed the roof, or this may be the first
    // conversation on an older coast where the survivor already has a home.
    this.giveHousewarming();
    // Only repeat a local lead if the seller actually mentions it.
    if (z === 1) this.hearTask('pendant', from, 'Market');
    if (z === 4) this.hearRepair('cutter', from, 'Market');
    return true;
  },
  housewarming() {
    const task = this.s.tasks?.entries?.roof;
    if (!task) return null;
    if (task.pan) return 'given';
    return Object.values(this.s.bases).some((b) => b.roof) ? 'waiting' : 'promised';
  },
  housewarmingPickup() {
    const { m, v } = Stock.defs.pan;
    return 'Your frying pan is waiting at the market. Leave ' + m / 1000 +
      ' kg of carrying capacity and ' + v / 1000 + ' L in one bag, then speak to any seller.';
  },
  giveHousewarming() {
    if (this.housewarming() !== 'waiting') return false;
    const task = this.s.tasks.entries.roof;
    // Check actual weight and displacement before minting a serial. A
    // seller holds a gift that won't fit, even after a save and reload.
    const sample = { i: 'pan' };
    const room = this.containers().filter((bag) => !this.moveError(sample, bag, [sample]));
    const bag = room.find((o) => !o.protected) || room[0];
    if (!bag) {
      if (!task.waiting) this.log('Housewarming gift · Make room for a frying pan and visit any market.', 'goal');
      task.waiting = true;
      return false;
    }
    const pan = this.create('pan', 'Housewarming gift from ' + task.from, 100, 100, 0, false);
    pan.marking = 'For the first hot meal under your own roof';
    if (!this.moveItem(pan, bag, [pan])) return false;
    task.pan = pan.n;
    delete task.waiting;
    this.log('Housewarming gift · Frying pan received. Cook over a lit fire or stove.', 'goal');
    return true;
  },
  hearTask(key, from, via, data = {}, quiet = false) {
    const entries = this.s.tasks?.entries;
    if (!entries) return false;
    const previous = entries[key];
    if (previous && !(data.repeat && previous.done && previous.done < this.day)) return false;
    entries[key] = { from, via, day: this.day, times: previous?.times || 0, ...data };
    if (!quiet) this.log('New task from ' + from + ' · Journal → Tasks', 'discovery');
    return true;
  },
  finishTask(key) {
    const task = this.s.tasks?.entries[key];
    if (!task || task.done) return;
    task.done = this.day;
    task.times = (task.times || 0) + 1;
    this.log('Task complete · ' + task.from, 'goal');
  },
  hearRepair(key, from, via) {
    const site = this.s.restorations?.sites[key];
    if (site && !Restoration.ready(site)) this.hearTask(key, from, via, { p: site.p });
  },
  hearOrder(id, from, via) {
    if (!this.s.tasks || !this.world.services?.[id] || this.s.places[id].delivery === this.day) return false;
    return this.hearTask('order:' + id, from, via, { repeat: true, p: this.world.services[id].anchor });
  },
  hearWhiteTor(via) {
    const hut = this.world.services?.rescue;
    if (!hut || !this.s.tasks?.entries || Landmarks.ridgeOnline(this)) return false;
    if (!this.hearTask('whiteTor', Landmarks.info('rescue').person, via, { p: hut.anchor })) return false;
    Landmarks.report(this, 'rescue');
    return true;
  },
  hearCounter(id) {
    if (!this.s.tasks) return;
    const person = Landmarks.info(id).person;
    this.hearOrder(id, person, 'In person');
    const entry = Landmarks.entry(this, id);
    if (entry?.repairs.length) this.hearTask('repair:' + id, person, 'In person', {
      p: this.world.services[id].anchor,
    });
  },
  // One actionable request per received bulletin. The operator gives a
  // bearing, never a sight mask, service access or an address-book signature.
  marketBulletin(operator, requested = null) {
    if (!this.s.tasks) return null;
    // A local project gets one chance to lead a watch. Explicit requests
    // about a particular counter always keep their original destination.
    if (!requested) {
      const { z, name } = operator;
      const project = z === 0 ? 'cycle' : z === 4 ? 'cutter' : null;
      const site = project && this.s.restorations?.sites[project];
      if (site && !Restoration.ready(site) && this.hearTask(project, name, 'Mesh', { p: site.p }))
        return {
          p: site.p,
          copy: project === 'cycle'
            ? 'The post bicycle at Ropewalk needs a chain and tyre patches. Bearing attached.'
            : 'The red dinghy at Breakers Quay needs repairs before she can sail. Bearing attached.',
        };
      if (z === 1 && this.hearTask('pendant', name, 'Mesh'))
        return { p: operator.p, copy: 'Len at Mill Wharf offers a cell and oil for a sea-glass pendant. Try the polisher at Jubilee Row.' };
    }
    if (!this.world.services) return null;
    const here = operator.p;
    const distance = (id) => Coast.range(here, this.world.services[id].anchor);
    const ids = Landmarks.ids.filter((id) => (!requested || requested === id) && Landmarks.present(this, id));
    ids.sort((a, b) => distance(a) - distance(b));
    for (const id of ids) {
      if (!this.hearOrder(id, operator.name, 'Mesh')) continue;
      const dest = this.world.services[id];
      const { person, name } = Landmarks.info(id);
      const order = Landmarks.delivery(id);
      Landmarks.report(this, id);
      return {
        p: dest.anchor,
        copy: person + ' at ' + name + ' needs ' + order.description + '. Offering ' + order.reward + '. Bearing attached.',
      };
    }
    return null;
  },
  taskRows() {
    const s = this.s;
    if (!s.tasks?.entries) return [];
    const bases = Object.values(s.bases);
    const first = bases[0];
    const rows = [];
    for (const [key, task] of Object.entries(s.tasks.entries)) {
      if (!task || typeof task !== 'object') continue;
      const [kind, id] = key.split(':');
      const add = (icon, title, description, complete = task.done, p = task.p, reward = '') =>
        rows.push({ ...task, key, icon, title, description, complete: !!complete, p, reward });
      switch (kind) {
        case 'claim':
          add('log', 'Find a place of your own',
            'Step inside an unoccupied building. Open Base and choose Claim building. An occupied room belongs to its resident.',
            first, first?.p);
          break;
        case 'roof': {
          const dry = bases.find((b) => b.roof);
          const gift = this.housewarming();
          add(dry ? 'pan' : 'sheet', 'Keep the rain out',
            'In a claimed building, choose Seal the roof in Base. ' + this.roofLead(),
            dry, (dry || first)?.p, gift === 'given'
              ? 'Housewarming frying pan received. Use it over a lit fire or stove.'
              : gift === 'waiting'
                ? this.housewarmingPickup()
                : 'A frying pan for your first hot meal at home.');
          break;
        }
        case 'move': {
          const home = bases.find((b) => b.movedIn);
          add('wood', 'Move a piece of furniture in',
            'Choose Move furniture, drag a piece from an unoccupied space and set it down inside your base. Each step costs an extra point of energy. Put it down to rest.',
            home, (home || first)?.p);
          break;
        }
        case 'whiteTor': {
          const hut = this.world.services?.rescue;
          if (!hut) break;
          const online = Landmarks.ridgeOnline(this);
          const cargo = Landmarks.ridgeManifest(this);
          const ready = cargo.every((a) => a.carried + a.delivered >= a.need);
          rows.push({
            ...task, key, title: 'The night watch · White Tor', icon: 'radio', p: hut.anchor,
            complete: online, done: s.places.rescue.ridgeDay, cargo,
            description: online
              ? 'Both ridge crews have checked in. White Tor now relays mesh traffic and broadcasts weather on Channel 08.'
              : 'Find Kit Moss at White Tor Rescue, across the runway from the hangar at the northern airstrip. Take supplies to the counter in your bags. You can split the load between trips or crew members.',
            ready: !online && ready,
            reward: online ? '' : 'A public ridge repeater and weather reports. The last courier gets two White Tor flares.',
          });
          break;
        }
        case 'repair':
        case 'order': {
          if (!Landmarks.ids.includes(id) || !this.world.services?.[id]) break;
          const place = Landmarks.info(id);
          if (kind === 'repair') {
            const work = Landmarks.entry(this, id)?.repairs;
            if (!work) break;
            const complete = task.done || !work.length;
            add(place.icon, 'Restore ' + place.name, !complete
              ? work.map((a) => a.label + ' · ' + Object.entries(a.req).map(([i, n]) =>
                  n + ' × ' + Stock.defs[i].name).join(', ')).join(' / ')
              : 'You got the equipment working again.', complete);
          } else {
            const order = Landmarks.delivery(id);
            const wait = !task.done && s.places[id].delivery === this.day;
            add(order.item, 'Deliver ' + order.description,
              order.request + ' Take it to ' + place.person + ' at ' + place.name + '. ' +
              (wait ? 'The crew filled today’s order. Try tomorrow.' : Landmarks.hours(id)),
              task.done, task.p, order.reward);
          }
          break;
        }
        case 'pendant':
          add('pendant', 'A pendant for Len',
            'Polish sea glass at Jubilee Row and wrap a pendant. At Mill Wharf, open Projects → Barrel polisher → Len’s counter to make the exchange.',
            task.done, this.world.marks[6], 'Oil and a dry cell');
          break;
        case 'cycle':
        case 'cutter': {
          const a = s.restorations.sites[kind];
          const cycle = kind === 'cycle';
          add(cycle ? 'chain' : 'raft', cycle ? 'Repair the post bicycle' : 'Refit the dinghy',
            cycle ? 'Find the roadster at Ropewalk. Free the chain and patch both tubes.'
              : 'Find the red dinghy at Breakers Quay. Repair the hull and fit the gear to get afloat.',
            Restoration.ready(a));
          break;
        }
        case 'parcel':
          if (!Number.isInteger(task.site) || !Tales.sites[task.site]) break;
          add('pack', 'Check the relief chest at ' + Tales.sites[task.site][0],
            'The operator reported supplies under the flag. Open the neighbourhood chest to see what is left.',
            task.done || !this.get(task.p)?.relief);
          break;
        case 'dispatch':
          add('pack', 'North Run · ' + task.label, task.note,
            s.northRun?.number !== task.number || !NorthRun.pending(this));
          break;
      }
    }
    // Keep the outstanding radio appeal visible when opening its packet.
    return rows.sort((a, b) => Number(a.complete) - Number(b.complete) ||
      (!a.complete && Number(b.key === 'whiteTor') - Number(a.key === 'whiteTor')) || b.day - a.day);
  },
});
