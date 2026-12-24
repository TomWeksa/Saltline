'use strict';

const { Coast, Stock, Wardrobe, HomeLife } = require('./model');

const serial = (n) => Number.isSafeInteger(n) && n > 0;
const onMap = (p) => Number.isInteger(p) && p >= 0 && p < Coast.N;
const reachable = (g, p) => onMap(p) && Coast.range(g.s.p, p) <= 1 && g.visible(p);
const clean = (value, limit) =>
  typeof value === 'string' &&
  value.length <= limit &&
  !/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/.test(value);

// A player can only use their own pack (-1) or a searched, adjacent
// container. A stale inventory pane never grants access to its old items.
function storage(g, p) {
  if (!reachable(g, p)) return;
  const f = g.get(p);
  if (!f || f.lock || f.cargo || f.k === 'clothesRack' || !Array.isArray(f.items)) return;
  if (f.pool && !f.opened) return;
  if (
    f.action === 'store' ||
    f.pool ||
    ['pile', 'corpse', 'bag'].includes(f.k) ||
    f.built ||
    f.action === 'offline' ||
    HomeLife.capacity(f) ||
    g.harvestWait(f) != null
  )
    return f;
}

function localItem(g, p, n) {
  if (!serial(n)) return;
  return p === -1 ? g.item(n) : storage(g, p)?.items.find((o) => o.n === n);
}

function transfer(g, { from, to, n, dest }) {
  if (!serial(n) || !Number.isSafeInteger(dest) || (from !== to && from !== -1 && to !== -1)) return false;
  const p = from === -1 ? to : from;
  const f = p === -1 ? null : storage(g, p);
  if (p !== -1 && !f) return g.fail('Storage is no longer in reach.');
  const source = from === -1 ? g.s.bag : f.items;
  const target = to === -1 ? g.s.bag : f.items;
  const o = source.find((a) => a.n === n);
  const bag = dest === 0 ? null : g.container(dest, target);
  if (!o || (dest !== 0 && !g.isBag(bag))) return g.fail('An item or container has moved.');
  if (from !== to) return from === -1 ? g.stash(p, o, bag) : g.take(p, n, bag);
  if ((o.bagId || 0) === dest) return false;
  if (f) g.freshen(f);
  if (!g.moveItem(o, bag, source, target)) return false;
  if (f) g.change(p, f);
  g.emit('pack');
  return true;
}

function rename(g, { n, p, value }) {
  if (!Number.isSafeInteger(n) || !clean(value, 24)) return false;
  let f;
  if (p !== -1) {
    if (!onMap(p)) return false;
    // A rack in the player's claimed building has wardrobe-wide reach.
    f = n === 0 && g.get(p)?.k === 'clothesRack' ? new Wardrobe(g).stores.get(p) : storage(g, p);
    if (!f) return g.fail('The container is no longer in reach.');
  }
  const o = n === 0 ? f : p === -1 ? g.item(n) : f.items.find((a) => a.n === n);
  if (!o || (o !== f && !g.isBag(o))) return g.fail('This container has moved.');
  const target = o.virtual ? (g.s.slotNames ??= {}) : o;
  const key = o.virtual ? n : 'nickname';
  const name = value.trim().replace(/\s+/g, ' ');
  if (name) target[key] = name;
  else delete target[key];
  if (f) g.change(p, f);
  return true;
}

function wear(g, { outfit, destination }) {
  if (!outfit || typeof outfit !== 'object' || !Number.isInteger(destination)) return false;
  const wardrobe = new Wardrobe(g);
  const pieces = {};
  for (const slot of Wardrobe.slots) {
    const n = outfit[slot];
    if (n !== 0 && !serial(n)) return false;
    const item = wardrobe.pieces.get(n)?.o;
    if (n && (!item || Stock.defs[item.i].slot !== slot)) return g.fail('A selected piece has moved.');
    pieces[slot] = Wardrobe.ref(item);
  }
  return wardrobe.wear(pieces, destination);
}

function display(g, { op, p, n, slot }) {
  if (!reachable(g, p) || !serial(n)) return false;
  const f = g.get(p);
  if (
    !f ||
    f.cargo ||
    f.lock ||
    !g.canAlter(p) ||
    !HomeLife.capacity(f) ||
    (f.pool && (!f.opened || g.canSearchAgain(f)))
  )
    return false;
  if (op === 'hmput') return serial(slot) && HomeLife.place(g, p, n, slot);
  if (!f.items?.some((o) => o.n === n && o.displaySlot)) return g.fail('The display has changed.');
  if (op !== 'hmtake') return HomeLife.operateLamp(g, p, n, op === 'hmcharge');
  if (!g.take(p, n)) return false;
  g.advance(1);
  return true;
}

// The command carries serials and choices only. The host resolves every
// item, checks access, and derives effects from the current Journey.
module.exports = function packing(g, c) {
  const { op, n, p } = c;
  switch (op) {
    case 'transfer':
      return transfer(g, c);
    case 'rename':
      return rename(g, c);
    case 'rack':
      if (!serial(n) || !onMap(p) || typeof c.hang !== 'boolean') return false;
      return new Wardrobe(g).transfer(n, p, c.hang);
    case 'wear':
      return wear(g, c);
    case 'protect':
    case 'writeOn': {
      const o = localItem(g, p, n);
      if (!o) return g.fail('That item is no longer here.');
      if (op === 'protect' && typeof c.value === 'boolean') o.protected = c.value;
      else if (op === 'writeOn' && clean(c.value, 90)) o.personal = c.value.trim();
      else return false;
      if (p !== -1) g.change(p, g.get(p));
      return true;
    }
    case 'hmput':
    case 'hmtake':
    case 'hmlight':
    case 'hmcharge':
      return display(g, c);
    case 'hmfill':
    case 'hmheat':
    case 'hmbrew':
    case 'hmsip':
    case 'hmempty':
      return serial(n) && HomeLife.useMug(g, g.item(n), op.slice(2));
    case 'study':
    case 'use':
    case 'equip':
    case 'ignite':
    case 'extinguish':
    case 'repair':
    case 'treat':
    case 'drop':
    case 'recycle': {
      const o = serial(n) && g.item(n);
      if (!o) return g.fail('That item is no longer in your pack.');
      if (op === 'repair' && !Stock.defs[o.i].slot) return false;
      if (op !== 'study') return g[op](o);
      if (o.i !== 'manual' || o.studied) return false;
      o.studied = true;
      g.gain('craft', 22);
      g.advance(90);
      g.log('Studied the service notes. +22 fabrication.', 'discovery');
      return true;
    }
  }
};
