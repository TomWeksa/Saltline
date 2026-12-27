'use strict';
const { uid, randomSeed, lock, matches, credentials } = require('./identity');
function check(ok, message, status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status });
}
function label(value, max) {
  const name = typeof value === 'string' ? value.trim() : '';
  check(
    name.length && name.length <= max && !/[<>\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(name),
    'Choose a short, plain name.'
  );
  return name;
}
const MINUTE = 3750;
const LIMIT = 8;
const TIMEOUT = 30000;
// One process owns the coastline. Writes and commands are synchronous, so
// two people reaching for a single item cannot both take the old contents.
class Session {
  constructor({ mode, save, stored, World, execute, now = () => performance.now(), name, seed, code }) {
    this.mode = mode;
    this.save = save;
    this.World = World;
    this.execute = execute;
    this.now = now;
    this.clients = new Map();
    this.meta = stored?.meta;
    this.saved = stored?.data;
    this.audit = () => {};
    this.paused = false;
    this.version = 0;
    this.lastSave = 0;
    if (mode === 'dedicated') {
      this.start({ name, seed });
      this.meta.invite = code ? lock(code, this.meta.id) : '';
      this.flush();
    }
  }
  start({ name, seed }) {
    if (!this.meta) {
      if (seed == null) seed = randomSeed();
      check(
        Number.isInteger(seed) && seed >= 0 && seed <= 2147483647,
        'Choose a seed between 0 and 2147483647.'
      );
      this.meta = { id: uid(), name: label(name || 'Home Quay', 48), seed, members: [] };
    }
    this.world = new this.World({ seed: this.meta.seed, saved: this.saved || null });
    this.saved = null;
    this.world.onEvent = (id, kind, msg) => {
      const who = this.clients.get(id);
      if (!who) return;
      if (kind === 'fail') who.busy = 0;
      if (kind === 'fail' || kind === 'hurt') this.endRest('Rest interrupted. Check the crew.');
      if (who.events.length < 30) who.events.push([kind, msg]);
    };
    this.next = this.now() + MINUTE;
    this.changed();
  }
  summary() {
    if (!this.meta) return null;
    const { id, name, seed, invite } = this.meta;
    return { id, name, seed, locked: !!invite, mode: this.mode, count: this.clients.size, limit: LIMIT };
  }
  changed() {
    this.version++;
    this.dirty = true;
  }
  flush() {
    if (!this.world || !this.dirty) return;
    this.save({ meta: this.meta, data: this.world.dump() });
    this.dirty = false;
    this.lastSave = this.now();
    this.savedAt = Date.now();
  }
  join(body, local, proof = null) {
    const name = label(body.name, 24);
    const host = this.mode === 'host' && body.host === true;
    const code = body.code || '';
    check(
      typeof code === 'string' && (!code || (code.length >= 4 && code.length <= 64)),
      'Invite codes use 4 to 64 characters.'
    );
    if (host) {
      check(local, 'Open the host controls on the computer running Saltline.', 403);
      check(!this.world, 'This world is already open.');
    } else check(this.world, 'The host has closed this world.', 410);
    const members = this.meta?.members || [];
    const owner = host && members.find((m) => m.id === this.meta?.owner);
    const same = members.find((m) => m.name.toLowerCase() === name.toLowerCase());
    const secret = typeof body.secret === 'string' ? body.secret : '';
    if (!host && this.meta.invite) check(matches(code, this.meta), 'Check the invite code.', 403);
    if (owner && same && owner !== same) check(false, 'That survivor name belongs to someone else.');
    const member = owner || same;
    const access = proof || credentials(secret);
    if (member && !owner)
      check(
        member.key === access.hash,
        'Use your private survivor key to return to this character, or choose another name.',
        403
      );
    check(this.clients.size < LIMIT || this.clients.has(member?.id), 'Everyone is here. This world is full.');
    check(member || members.length < 128, 'This world has no spare survivor slots.');
    if (host) {
      const resume = !!this.meta;
      this.start({ name: body.worldName, seed: body.seed });
      if (!resume || code) this.meta.invite = code ? lock(code, this.meta.id) : '';
    }
    const id = member?.id || uid();
    check(!this.clients.get(id)?.host, 'The host is already playing.');
    const returning = member && member.key === access.hash;
    const key = returning ? secret : access.key;
    const keyHash = returning ? access.hash : access.keyHash;
    const ticket = uid() + uid();
    this.endRest('Someone joined. Agree on a new rest time.');
    if (!this.clients.has(id)) this.world.join(id);
    if (!member) this.meta.members.push({ id, name, key: keyHash });
    else if (owner) Object.assign(owner, { name, key: keyHash });
    if (host) this.meta.owner = id;
    const client = {
      id,
      name,
      host,
      ticket,
      last: this.now(),
      seq: 0,
      events: [],
      busy: 0,
      rest: null,
      view: new Map(),
    };
    if (!this.clients.size) this.next = this.now() + MINUTE;
    this.clients.set(id, client);
    this.audit(name + ' joined.');
    this.changed();
    this.flush();
    return { ticket, id, host, secret: key, world: this.summary(), ...this.response(client, true) };
  }
  auth(body) {
    const client = this.clients.get(body.id);
    check(client && client.ticket === body.ticket, 'This session has ended. Rejoin from Co-op.', 410);
    return client;
  }
  leave(who) {
    this.endRest('Someone left. Agree on a new rest time.');
    const group = who.host ? [...this.clients.values()] : [who];
    for (const c of group) {
      this.world.leave(c.id);
      this.clients.delete(c.id);
      this.audit(c.name + ' left.');
    }
    this.changed();
    this.flush();
    if (who.host) {
      this.saved = this.world.dump();
      this.world = null;
    }
  }
  roster() {
    return [...this.clients.values()].map((c) =>
      this.world.run(c.id, (g) => ({
        id: c.id,
        name: c.name,
        host: c.host,
        p: g.s.p,
        dir: g.s.dir,
        ride: g.s.restorations?.ride,
        r: this.execute.range?.(g) || 0,
        hand: g.equipped('hand')?.i,
        ...g.appearance(),
        moisture: g.moisture(),
        ill: g.s.sick > 0,
        state: c.rest ? 'Resting' : c.busy > this.now() ? 'Working' : 'Online',
      }))
    );
  }
  response(who, first = false) {
    const patch = {},
      removed = [];
    if (who.version !== this.version) {
      const state = this.world.view(who.id, first);
      for (const [key, value] of Object.entries(state)) {
        if (key === 'seen' && !first) continue;
        const json = JSON.stringify(value);
        if (json === undefined) continue;
        if (who.view.get(key) !== json) {
          patch[key] = value;
          who.view.set(key, json);
        }
      }
      for (const key of who.view.keys())
        if (key !== 'seen' && state[key] === undefined) {
          removed.push(key);
          who.view.delete(key);
        }
      who.version = this.version;
    }
    return {
      patch,
      paused: this.paused,
      removed,
      players: this.roster(),
      events: who.events.splice(0),
      vote: this.vote
        ? { ...this.vote, yes: [...this.clients.values()].filter((c) => c.rest).map((c) => c.id) }
        : null,
      busy: Math.max(0, who.busy - this.now()),
    };
  }
  sync(body) {
    const who = this.auth(body),
      now = this.now();
    who.last = now;
    // Retries of a lost reply receive the same delta, including notices.
    if (body.seq === who.seq && who.reply) return who.reply;
    check(body.seq === who.seq + 1, 'Connection out of sync. Please rejoin.', 409);
    const c = body.command;
    let ok = true;
    if (c) {
      check(typeof c.op === 'string', 'Missing action.');
      if (this.paused) {
        who.events.push(['warn', 'The host has paused the world.']);
        ok = false;
      } else if (c.op === 'wake') {
        if (c.vote === this.vote?.id) this.endRest(who.name + ' ended the rest.');
      } else if (who.busy > now) {
        who.events.push(['warn', 'Finish your current job first.']);
        ok = false;
      } else if (who.rest) {
        who.events.push(['warn', 'Cancel rest before doing that.']);
        ok = false;
      } else {
        ok = this.world.run(who.id, (g) => {
          if (['agree', 'wait', 'sleep'].includes(c.op)) return this.agree(who, g, c);
          if (c.op === 'step' && who.stepAt > now) return false;
          if (c.op === 'step') who.stepAt = now + 65;
          const context =
            c.op === 'radio' || c.op === 'restore' || c.op === 'service'
              ? {
                  sender: { id: who.id, name: who.name },
                  peers: this.roster(),
                  deliver: (id, fn) => this.world.run(id, fn),
                }
              : null;
          let minutes = 0;
          const timed = this.execute.timed?.(c);
          const defer = g.deferTime;
          if (timed)
            g.deferTime = (n) => {
              minutes += n;
            };
          let result;
          try {
            result = this.execute(g, c, context);
          } finally {
            if (timed) g.deferTime = defer;
          }
          if (result !== false) {
            if (c.op === 'step') who.walking = now + MINUTE;
            if (timed && minutes > 0)
              who.busy = now + Math.min(10000, Math.max(2000, 1650 + minutes * 135));
          }
          return result !== false;
        });
        if (!ok && !who.events.length) who.events.push(['warn', 'That action is no longer available.']);
        this.changed();
      }
    }
    who.seq = body.seq;
    return (who.reply = { ok, ...this.response(who) });
  }
  endRest(message) {
    if (!this.vote) return;
    this.vote = null;
    for (const c of this.clients.values()) {
      const survivor = this.world.active.get(c.id);
      if (survivor) survivor.restTarget = null;
      c.rest = null;
      c.tea = null;
      c.night = null;
      c.events.push(['info', message]);
    }
    this.next = this.now() + MINUTE;
    this.changed();
  }
  agree(who, g, c) {
    if (g.threat || g.s.line) return g.fail('Get clear of danger and bring in any fishing line first.');
    let total;
    if (c.op === 'agree') {
      if (!this.vote || c.vote !== this.vote.id) return g.fail('That vote has closed.');
      total = this.vote.total;
    } else {
      if (this.vote) return g.fail('A rest vote is already open.');
      total = c.op === 'wait' ? 15 : 60 * c.hours;
      if (![15, 60, 240, 480].includes(total)) return false;
    }
    const activity = total === 15 ? 'work' : g.restMode();
    if (c.bed != null && (activity !== 'sleep' || g.restBed(c.bed)?.[0] !== c.bed))
      return g.fail('Choose a bunk within reach.');
    if (total > 60 && activity === 'sit') return g.fail('Stand beside a bunk or pitch a tent.');
    if (c.tea != null) {
      if (total !== 480 || !Number.isSafeInteger(c.tea) || !g.bedTeas().some((o) => o.n === c.tea))
        return g.fail('Choose an available drink for an eight-hour sleep.');
      if ([...this.clients.values()].some((member) => member.tea === c.tea))
        return g.fail('Another sleeper chose this drink. Choose another or sleep without tea.');
    }
    this.vote ??= {
      id: uid(), by: who.name, left: total, total, until: this.now() + 120000, fast: false, takenTeas: [],
    };
    g.restTarget = activity === 'sleep' ? g.restBed(c.bed)?.[0] : null;
    who.rest = activity;
    who.tea = c.tea ?? null;
    // Hide the chosen copy in the next player's shared-storage picker.
    // Keep carried selections private and previously sent replies immutable.
    if (who.tea != null && !g.item(who.tea))
      this.vote.takenTeas = [...this.vote.takenTeas, who.tea];
    this.vote.fast = [...this.clients.values()].every((c) => c.rest);
    return true;
  }
  pulse() {
    const now = this.now();
    for (const c of this.clients.values()) if (now - c.last > TIMEOUT) this.leave(c);
    if (!this.world || this.paused || (!this.clients.size && !this.meta?.emptyRuns)) return;
    const clients = [...this.clients.values()];
    if (this.vote && !this.vote.fast && this.vote.until <= now) this.endRest('Rest vote expired.');
    if (
      this.vote &&
      clients.some(
        (c) =>
          c.rest && this.world.run(c.id, (g) => g.threat ||
            (c.rest !== 'work' && g.restMode() !== c.rest) ||
            (c.rest === 'sleep' && g.restBed()?.[0] !== g.restTarget))
      )
    )
      this.endRest('Rest interrupted. Check the surroundings.');
    // Once everyone agrees, advance one shared clock in interruptible batches.
    const fast = this.vote?.fast;
    if (fast && this.vote.left === 480) {
      // A shared cupboard may have changed since the first vote. Recheck
      // all serials before the first sip, including players waiting longest.
      for (const c of clients) {
        c.night = this.world.run(c.id, (g) => g.planNight(c.tea));
        if (!c.night) return this.endRest('Check the beds and drinks, then agree on a new rest time.');
      }
      for (const c of clients) if (c.night.tea) this.world.run(c.id, (g) => g.drinkAtBed(c.night.tea));
    }
    if (fast || now >= this.next) {
      const activities = new Map(
        clients.map((c) => [c.id, fast ? c.rest : c.walking > now ? 'walk' : 'work'])
      );
      const minutes = fast ? Math.min(6, this.vote.left) : 1;
      for (let i = 0; i < minutes; i++) {
        this.world.tick(activities);
        // A collapse can have cancelled the vote during the tick.
        if (fast && !this.vote) break;
        if (fast && --this.vote.left === 0) {
          for (const c of clients) if (c.night) this.world.run(c.id, (g) => g.finishNight(c.night));
          this.endRest('The crew is up.');
          break;
        }
      }
      this.next = now + MINUTE;
      this.changed();
    }
    if (now - this.lastSave >= 10000) this.flush();
  }
}
module.exports = { Session, check, label };
