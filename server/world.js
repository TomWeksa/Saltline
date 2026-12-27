'use strict';

const { Journey, Coast, Stock, HomeLife, CoastLife, Restoration, HistoryBook } = require('./model');

const FORMAT = 'saltline-coop-1';

// These fields have exactly one owner, including scalar counters and arrays
// which a Journey method may replace wholesale (e.g. after moving a heater).
const sharedKeys = [
  'seed',
  'worldVersion',
  'traitVersion',
  'rules',
  'serial',
  'random',
  'changes',
  'stations',
  'piles',
  'northRun',
  'bases',
  'places',
  'beasts',
];

// Keep the physical installation, fish stocks and discoveries in the world,
// with separate notebooks, receiver settings and fishing rigs per person.
const groups = {
  coast: ['parcels', 'pressure', 'visitors', 'pots', 'posts', 'spots', 'escaped', 'wrecks', 'round'],
  archive: ['found', 'grid', 'installed'],
  restorations: ['sites'],
};

function link(target, source, keys) {
  for (const key of keys) {
    Object.defineProperty(target, key, {
      enumerable: true,
      get: () => source[key],
      set: (value) => {
        source[key] = value;
      },
    });
  }
}

function select(source, keys) {
  return Object.fromEntries(keys.map((key) => [key, source[key]]));
}

function packSight(g) {
  const revision = g.sight().revision;
  if (g.packedRevision === revision) return;
  g.snapshot();
  g.packedRevision = revision;
}

function personalState(g) {
  packSight(g);
  const own = { ...g.s };
  for (const key of sharedKeys) delete own[key];
  for (const [group, keys] of Object.entries(groups)) {
    own[group] = { ...g.s[group] };
    for (const key of keys) delete own[group][key];
  }
  delete own.t;
  return own;
}

class World {
  constructor({ seed, saved = null }) {
    if (saved && saved.format !== FORMAT) throw new Error('Unrecognised Saltline world save.');
    const { shared, players } = saved ? structuredClone(saved) : { players: {} };
    this.active = new Map();
    this.away = new Map(Object.entries(players));
    // Disconnected players can be saved again without ever rejoining.
    for (const s of this.away.values()) {
      Journey.clearLegacyNotes(s);
      HistoryBook.migrate(s);
    }
    this.onEvent = () => {};
    this.coast = new Journey(shared?.seed ?? seed, shared, undefined, Coast.generator, true);
    this.coast.s.rules ??= { peace: false, slow: false, keep: false, live: false };
    this.coast.s.rules.coop = true;
    this.coast.emit = (kind, text) => {
      for (const g of this.active.values()) {
        if (text) g.log(text, kind);
        else g.emit(kind);
      }
    };
  }

  get time() {
    return this.coast.s.t;
  }

  join(id) {
    if (this.active.has(id)) return;
    const coast = this.coast;
    const saved = this.away.get(id);
    // Each survivor has a view of the same Journey. Terrain, objects and all
    // the spatial indices stay on that Journey. No second seeded map is built.
    const g = Object.create(coast);
    const s = (g.s = saved || Journey.playerState(coast.world.start));
    // Derive lost-pack ownership from the authenticated survivor, never
    // from the command or a display name that could change on reconnect.
    s.survivorId = id;
    s.contacts ??= {};
    delete s.skills;
    delete s.talents;
    link(s, coast.s, sharedKeys);
    for (const [group, keys] of Object.entries(groups)) {
      s[group] ??= {};
      for (const [key, value] of Object.entries(coast.s[group])) {
        if (!keys.includes(key)) s[group][key] ??= structuredClone(value);
      }
      link(s[group], coast.s[group], keys);
    }
    s.houseBook ??= [];
    s.t = this.time;
    g.emit = (kind, text) => this.onEvent(id, kind, text);
    g.walkMinutes = 0;
    g.deferTime = (minutes, activity) => {
      if (activity === 'walk') g.walkMinutes = Math.max(g.walkMinutes, minutes);
    };
    g.homeSight = null;
    g.otherSurvivorAt = (p) => {
      for (const member of this.active.values()) if (member !== g && member.s.p === p) return true;
      return false;
    };
    // Keep arrivals close enough to share the quay, leaving the walking
    // path open even in a crowded building. Resume a saved position exactly.
    if (!saved && g.otherSurvivorAt(s.p)) {
      const near = new Set([s.p]);
      for (const p of near) {
        if (!g.otherSurvivorAt(p)) {
          s.p = p;
          break;
        }
        for (const q of Coast.neighbours(p)) {
          if (g.pass(q, false) && !g.beast(q)) near.add(q);
        }
      }
    }
    // A parked vehicle may have been moved by a friend while its rider
    // was away. Preserve their seat only if it is still there and free.
    const ride = s.restorations.ride;
    if (
      ride &&
      (s.restorations.sites[ride]?.p !== s.p ||
        [...this.active.values()].some((member) => member.s.restorations.ride === ride))
    ) {
      Restoration.park(g);
      if (g.needsBoat(s.p)) {
        const near = new Set([s.p]);
        for (const p of near) {
          if (g.pass(p, false) && !g.beast(p)) {
            s.p = p;
            break;
          }
          for (const q of Coast.neighbours(p)) near.add(q);
        }
        g.log('Your boat moved while you were away. You returned to the nearest shore.');
      }
    }
    g.restoreSight();
    g.initSurvey();
    if (!saved) g.provision();
    else {
      // An absent survivor is suspended. Do not charge a storm's worth of
      // damage to the returning player based on the weather at login.
      for (const o of [...s.bag, ...(s.haul?.object?.items || [])]) {
        Stock.colourItem(s.seed, o);
        o.t = s.t;
      }
    }
    g.assignCarry();
    g.reveal();
    this.away.delete(id);
    this.active.set(id, g);
  }

  leave(id) {
    const g = this.active.get(id);
    if (!g) return;
    this.away.set(id, personalState(g));
    this.active.delete(id);
  }

  run(id, action) {
    const g = this.active.get(id);
    if (!g) throw new Error('Survivor is not connected.');
    const result = action(g);
    if (g.s.hp <= 0) g.rescue();
    return result;
  }

  tick(activities = new Map()) {
    const g = this.coast;
    const previous = this.time;
    const sky = g.climate(previous);
    g.tickBase(1, sky);
    g.dryStores(1);
    const resting = new Set();
    for (const [id, player] of this.active) {
      const activity = activities.get(id) || (player.walkMinutes > 0 ? 'walk' : 'work');
      if (player.walkMinutes > 0) player.walkMinutes--;
      if (['sit', 'sleep', 'bivvy'].includes(activity)) resting.add(player);
      player.advance(1, activity, false, true);
    }
    g.s.t = previous + 1;
    HomeLife.advance(g, previous, sky);
    if (g.camps.size) g.ageCamps(sky, [...this.active.values()]);
    Restoration.advance(g, previous);
    HistoryBook.advance(g, previous);
    CoastLife.advance(g, previous, this.active.values());
    this.wildlife(previous, resting);
  }

  wildlife(previous, resting) {
    // Choose targets before moving anything so an animal that crosses
    // between survivors can never resolve a second movement or attack.
    const crew = [...this.active.values()];
    if (!crew.length) return this.coast.animals(previous, true);
    const targets = new Map();
    const positions = new Set(crew.map((g) => g.s.p));
    for (const beast of this.coast.s.beasts) {
      const from = beast.hp ? beast.p : beast.home;
      let nearest = Infinity;
      for (const g of crew) {
        const distance = Coast.range(from, g.s.p);
        if (distance < nearest) {
          nearest = distance;
          targets.set(beast, g);
        }
      }
    }
    for (const g of crew) {
      g.animals(previous, resting.has(g), { positions, targets });
      if (g.s.hp <= 0) g.rescue();
    }
  }

  view(id, withSight = true) {
    return this.run(id, (g) => {
      if (withSight) packSight(g);
      const state = { ...g.s };
      if (!withSight) delete state.seen;
      return structuredClone(state);
    });
  }

  dump() {
    const shared = select(this.coast.s, [...sharedKeys, 't', ...Object.keys(groups)]);
    const players = new Map(this.away);
    for (const [id, g] of this.active) players.set(id, personalState(g));
    return structuredClone({ format: FORMAT, shared, players: Object.fromEntries(players) });
  }
}

module.exports = { World };
