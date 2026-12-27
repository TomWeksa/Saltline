'use strict';
const { Coast, Stock, Almanac, HomeLife, Landmarks } = require('./model');
const packing = require('./packing');
const radio = require('./radio');
const restore = require('./restore');
const tides = require('./tides');

const tile = (g, p) => Number.isInteger(p) && p >= 0 && p < g.world.ground.length;
const owns = (o, key) => typeof key === 'string' && Object.hasOwn(o, key);
const nearby = (g, p) => tile(g, p) && Coast.range(g.s.p, p) <= 1 && g.visible(p);

// Only accept intent and identifiers. The active Journey selects and charges
// all ingredients, checks capacity, rolls outcomes, and owns the clock.
function work(g, c) {
  const { p, key, parts } = c;
  if (parts != null && (!Array.isArray(parts) || parts.length > 128 || !parts.every(Number.isInteger)))
    return false;
  switch (c.task) {
    case 'craft':
      return Number.isInteger(key) && g.craft(key, parts, c.count);
    case 'build':
      return (
        nearby(g, p) &&
        owns(Stock.structures, key) &&
        (!c.indoor || !!g.lotAt()) &&
        g.build(key, p, c.indoor ? g.lotAt() : null, parts)
      );
    case 'improve':
      return nearby(g, p) && g.improve(p);
    case 'base':
      return !!g.lotAt() && owns(g.basePlans(g.lotAt()), key) && g.fitBase(key);
    case 'generator':
      return (
        nearby(g, p) && g.get(p)?.k === 'machinery' && (c.repair ? g.repairGenerator(p) : g.runGenerator(p))
      );
    case 'dig':
      return g.dig();
    case 'room':
      return (
        typeof key === 'string' &&
        /^[a-zA-Z]+$/.test(key) &&
        !Object.hasOwn(Object.prototype, key) &&
        HomeLife.homeAction(g, key)
      );
    default:
      return false;
  }
}
function execute(g, c, context) {
  const { op, p, n, key } = c,
    s = g.s;
  if (s.line && op !== 'reel') return g.fail('Bring in the line first.');
  switch (op) {
    case 'service':
      return Landmarks.perform(g, c);
    case 'restore':
      return restore(g, c, context);
    case 'coast':
      return tides(g, c);
    case 'radio':
      return radio(g, c, context);
    case 'step':
      // Recheck live terrain before any movement, wear or hauling costs.
      // A direct pad step also guards against a stale hit or animal, but
      // may deliberately cross dangerous ground just like a keyboard step.
      if (!tile(g, p)) return false;
      if ((c.automatic || c.impact != null) && (c.impact !== (s.impact || 0) || g.beast(p))) return false;
      if (c.automatic && (!g.visible(p) || !g.autoPass(p))) return false;
      return g.step(p);
    case 'attack':
      return tile(g, p) && g.visible(p) && g.attack(g.beast(p));
    case 'work':
      return work(g, c);
    case 'home': {
      const bed = g.near('bed', 1);
      if (!bed) return g.fail('Stand next to a bunk.');
      if (!g.canAlter(s.p) || !g.canAlter(bed[0])) return g.fail('This building is occupied.');
      s.home = s.p;
      s.homeBunk = bed[0];
      g.log('Home moved here.', 'goal');
      return true;
    }
    case 'hmnote': {
      const entry = g.s.houseBook.find((o) => o.n === n);
      if (!entry || typeof c.value !== 'string' || c.value.length > 160) return false;
      if (c.value) entry.note = c.value;
      else delete entry.note;
      return true;
    }
    case 'quiet':
      s.stealth = !s.stealth;
      g.emit('info', s.stealth ? 'Moving quietly' : 'Walking normally');
      return true;
    case 'chart':
      return g.chartEdit(c);
    case 'pin':
      if (p !== null && !tile(g, p)) return false;
      s.pin = p;
      return true;
    case 'cast':
      return g.cast(key);
    case 'reel':
      return ['cut', 'reel', 'hold', 'ease'].includes(key) && g.reel(key);
    case 'pitch':
      return Number.isInteger(n) && g.item(n)?.i === 'tent' && g.pitchTent(g.item(n));
    case 'packtent':
      return (
        Number.isInteger(n) &&
        (Number.isSafeInteger(c.roll) || (c.roll == null && Number.isSafeInteger(c.dest))) &&
        g.packTent(n, c.dest, c.roll)
      );
    case 'fill':
      return g.fill();
    case 'deal':
      return Number.isInteger(n) && n >= 0 && n < 7 && Number.isInteger(c.offer) && g.barter(n, c.offer);
    case 'deviceCell':
      return g.deviceCell(p, n, c.expected, c.replacement);
    case 'chargeSocket':
      return g.chargeSocket(p, c.socket, n, c.insert);
    case 'open':
    case 'recover':
    case 'haul':
    case 'salvage':
    case 'remove':
    case 'setDown':
    case 'sow':
    case 'irrigate':
    case 'feed':
    case 'reap':
    case 'bait':
    case 'checktrap':
    case 'honey':
    case 'heater':
    case 'stoke':
      break;
    default:
      return packing(g, c) ?? false;
  }
  if (!nearby(g, p)) return g.fail('Move closer.');
  const f = g.get(p);
  if (op === 'setDown') return g.setDown(p);
  if (!f) return g.fail('Someone has moved that.');
  switch (op) {
    case 'open':
      if (f.k === 'charger') return false;
      if (f.action === 'store' || (f.items?.length && !f.lock)) {
        g.freshen(f);
        g.change(p, f);
        return true;
      }
      if (f.pool || ['pile', 'corpse', 'bag'].includes(f.k)) return g.search(p);
      return g.harvest(p);
    case 'recover':
      return !!f.cargo && g.recoverCart(p);
    case 'haul':
      return g.haulFixture(p);
    case 'salvage':
      return g.salvage(p);
    case 'remove':
      return owns(Stock.structures, f.k) && g.canAlter(p) && g.dismantle(p);
    case 'sow':
      return owns(Almanac.crops, key) && g.farm(p, 'plant', key);
    case 'irrigate':
      return g.farm(p, 'water');
    case 'feed':
    case 'reap':
      return g.farm(p, op);
    case 'bait':
      return g.setTrap(p, key);
    case 'checktrap':
      return f.k === 'net' && g.checkTrap(p);
    case 'stoke':
      return Number.isInteger(c.n) && g.stokeFire(p, c.n);
    case 'heater':
      if (f.k !== 'heater') return false;
      f.on = !f.on;
      if (!f.on) f.active = false;
      g.change(p, f);
      return true;
    case 'honey':
      if (f.k !== 'beehive' || !(f.honey >= 100) || f.items.length) return false;
      f.honey = 0;
      f.items = ['honey', 'honey', 'wax', 'wax'].map((i) => g.create(i, 'Home apiary', 100, 100));
      g.change(p, f);
      return true;
    default:
      return false;
  }
}
execute.animated = (c) => {
  if (c.op === 'service') return Landmarks.animated(c.key);
  if (c.op === 'restore')
    return ['rstFix', 'rstGlass', 'rstWire', 'rstStrip', 'rstHull', 'rstFill', 'swInstall'].includes(
      c.action
    );
  if (c.op === 'coast') return ['coastOpen', 'coastComb', 'coastFit', 'powerQuay', 'piano'].includes(c.task);
  if (c.op !== 'work') return ['hmheat', 'hmbrew'].includes(c.op);
  if (c.task === 'base') return !['claim', 'stoke'].includes(c.key);
  if (c.task === 'room') return ['curtain', 'rug', 'screen', 'quilt', 'pendant'].includes(c.key);
  if (c.task !== 'craft') return true;
  const plan = Number.isInteger(c.key) && Stock.plans[c.key];
  if (!plan) return false;
  const item = Stock.defs[plan.i];
  return plan.at !== 'Hand' || !(item.use || ['Aid', 'Food'].includes(item.cat));
};
execute.range = radio.range;
module.exports = execute;
