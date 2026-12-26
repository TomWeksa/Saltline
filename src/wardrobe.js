'use strict';

Stock.addHomeRecipes();

// The preview holds references to actual clothes, including things airing
// on a rack. Nothing moves or persists until the player confirms a change.
class Wardrobe {
  static slots = ['body', 'feet', 'head', 'face'];
  static ref(o) {
    return o ? { n: o.n, i: o.i } : null;
  }
  static same(a, b) {
    return !!a && !!b && Wardrobe.slots.every((k) => a[k]?.n === b[k]?.n);
  }
  constructor(g, open = -1) {
    this.g = g;
    this.open = open;
    this.stores = new Map();
    this.pieces = new Map();
    const add = (o, p = -1) => {
      if (!o.displaySlot && Wardrobe.slots.includes(Stock.defs[o.i].slot)) this.pieces.set(o.n, { o, p });
    };
    for (const o of g.s.bag) add(o);
    // Personal storage can be shared throughout one claimed building. An
    // unclaimed cupboard must already be searched and within arm's reach.
    const places = g.baseAt() ? g.lotAt().tiles : [];
    const accessible = [...new Set([...places, ...g.nearby(1).map(([p]) => p)])].sort(
      (a, b) => Coast.dist(a, g.s.p) - Coast.dist(b, g.s.p)
    );
    for (const p of accessible) {
      const f = g.get(p);
      if (!f || f.lock || f.cargo || f.relief || !g.visible(p) || !g.canAlter(p)) continue;
      if (
        f.k !== 'clothesRack' &&
        f.action !== 'store' &&
        !(f.opened && f.pool && Stock.cabinets.includes(f.k))
      )
        continue;
      if (f.items?.length) g.freshen(f);
      this.stores.set(p, f);
      for (const o of f.items || []) add(o, p);
    }
  }
  current() {
    return Object.fromEntries(Wardrobe.slots.map((k) => [k, Wardrobe.ref(this.g.equipped(k))]));
  }
  racks() {
    return [...this.stores].filter(([, f]) => f.k === 'clothesRack');
  }
  // Hanging or packing a single item is independent of changing clothes.
  // Use ordinary transfer rules, including nested capacity and carry mass.
  transfer(n, rack, hang) {
    const g = this.g,
      fresh = new Wardrobe(g),
      piece = fresh.pieces.get(n);
    const f = fresh.stores.get(rack);
    if (!piece || f?.k !== 'clothesRack' || hang === (piece.p === rack))
      return g.fail('These clothes are out of reach.');
    const { o, p } = piece,
      source = fresh.stores.get(p);
    const from = source ? source.items : g.s.bag;
    if (hang && f.items.length >= Stock.rackCapacity) return g.fail('The rack is full.');
    if (!hang && !g.fits(o, from)) return g.fail('Over the carry limit.');
    const bag = hang ? null : g.roomFor(o, from);
    if (!hang && !bag) return g.fail('No space in your bags, pockets or hands.');
    if (!g.moveItem(o, bag, from, hang ? f.items : g.s.bag)) return false;
    delete o.deposited;
    if (source) g.change(p, source);
    if (hang) g.change(rack, f);
    g.emit('pack');
    return true;
  }
  // Bind both sides of a rack exchange to the pieces the player saw.
  // A missing garment or a different layer on the player cancels the swap.
  exchange(n, rack, expected) {
    const g = this.g,
      fresh = new Wardrobe(g, rack);
    const piece = fresh.pieces.get(n);
    if (fresh.stores.get(rack)?.k !== 'clothesRack' || piece?.p !== rack)
      return g.fail('That garment is no longer on this rack.');
    const slot = Stock.defs[piece.o.i].slot;
    if ((g.equipped(slot)?.n ?? 0) !== expected)
      return g.fail('Your clothes have changed. Check the swap again.');
    return fresh.wear({ ...fresh.current(), [slot]: Wardrobe.ref(piece.o) }, rack);
  }
  destination(set) {
    if (this.stores.has(this.open)) return this.open;
    for (const k of Wardrobe.slots) {
      const p = this.pieces.get(set?.[k]?.n)?.p;
      if (this.stores.has(p)) return p;
    }
    return -1;
  }
  // Test the final packing, including space freed by dressing. A smaller
  // piece can use a pocket if a larger one needs the last space in a bag.
  pack(incoming, outgoing) {
    const g = this.g,
      bags = g.containers();
    const free = new Map(
      bags.map((b) => {
        const { used, capacity } = g.bagLoad(b);
        return [b, capacity - used];
      })
    );
    for (const { o, p } of incoming)
      if (p === -1) for (const b of g.parents(o)) free.set(b, free.get(b) + Stock.volumeOf(o));
    // A hand holding a bag can accept pieces inside that bag. The hand
    // itself can only take a new item if its current one is being worn.
    const dressing = new Set(incoming.map(({ o }) => o.n));
    const occupied = new Set(bags.filter((b) => b.hand && g.contents(b).some((o) => !dressing.has(o.n))));
    const paths = bags.map((b) => [b, ...g.parents(b)]);
    const sorted = [...outgoing].sort((a, b) => Stock.volumeOf(b) - Stock.volumeOf(a));
    const destinations = new Map();
    function fit(index) {
      if (index === sorted.length) return true;
      const o = sorted[index],
        size = Stock.volumeOf(o);
      for (const path of paths) {
        if (occupied.has(path[0]) || path.some((b) => free.get(b) < size)) continue;
        if (path[0].hand) occupied.add(path[0]);
        for (const b of path) free.set(b, free.get(b) - size);
        if (fit(index + 1)) {
          destinations.set(o.n, path[0]);
          return true;
        }
        occupied.delete(path[0]);
        for (const b of path) free.set(b, free.get(b) + size);
      }
      return false;
    }
    return fit(0) ? destinations : null;
  }
  plan(set, destination = this.destination(set)) {
    const g = this.g;
    const result = {
      incoming: [],
      outgoing: [],
      bags: null,
      hanging: null,
      destination,
      grams: g.grams(g.s.bag),
      limit: g.maxKg * 1000,
      error: '',
    };
    const fail = (error) => ({ ...result, error });
    if (!set || !Wardrobe.slots.every((k) => Object.hasOwn(set, k)))
      return fail('Check your clothing choices.');
    if (destination !== -1 && !this.stores.has(destination)) return fail('Choose storage within reach.');
    for (const k of Wardrobe.slots) {
      const prev = g.equipped(k),
        ref = set[k];
      if (!ref && !prev) continue;
      const piece = this.pieces.get(ref?.n);
      if (ref) {
        if (!piece || piece.o.i !== ref.i || Stock.defs[piece.o.i].slot !== k)
          return fail(
            (Stock.defs[ref.i]?.name || 'A selected piece') + ' is out of reach. Choose a replacement.'
          );
        if (piece.o === prev) continue;
        if (piece.o.d <= 0) return fail('Repair the ' + Stock.defs[ref.i].name + ' or choose another piece.');
        result.incoming.push(piece);
        if (piece.p !== -1) result.grams += Stock.mass(piece.o);
      }
      if (prev) {
        result.outgoing.push(prev);
        if (destination !== -1) result.grams -= Stock.mass(prev);
      }
    }
    const storage = this.stores.get(destination);
    const fromRack = result.incoming.filter((piece) => this.stores.get(piece.p)?.k === 'clothesRack');
    if (storage?.k === 'clothesRack' || fromRack.length) {
      const layers = new Set(
        [...result.outgoing, ...result.incoming.map((piece) => piece.o)].map((o) => Stock.defs[o.i].slot)
      );
      if (layers.size > 1 || fromRack.some((piece) => piece.p !== destination))
        return fail('Swap one garment at a time on the rack.');
    }
    if (storage?.k === 'clothesRack') {
      const removed = result.incoming.filter((piece) => piece.p === destination).length;
      result.hanging = storage.items.length - removed + result.outgoing.length;
      if (result.hanging > Stock.rackCapacity)
        return fail('The rack is full. Choose another place for the clothes coming off.');
    }
    if (result.grams > Math.max(result.limit, g.grams(g.s.bag)))
      return fail('Too heavy. Leave clothes in storage or lighten your pack.');
    if (destination === -1) {
      result.bags = this.pack(result.incoming, result.outgoing);
      if (!result.bags) return fail('No room for the clothes coming off. Choose storage or free some space.');
    }
    return result;
  }
  wear(set, destination) {
    // Rebuild reachability at commit time. A hauled cupboard or a lost
    // pack cannot supply anything, even if it was in an earlier preview.
    const g = this.g,
      fresh = new Wardrobe(g, this.open);
    const plan = fresh.plan(set, destination);
    if (plan.error) return g.fail(plan.error);
    if (!plan.incoming.length && !plan.outgoing.length) return false;
    const changed = new Set();
    const storage = fresh.stores.get(plan.destination);
    if (storage) g.freshen(storage);
    const peg =
      storage?.k === 'clothesRack' && plan.incoming[0]?.p === plan.destination
        ? storage.items.indexOf(plan.incoming[0].o)
        : -1;
    for (const o of plan.outgoing) {
      delete g.s.kit[Stock.defs[o.i].slot];
      if (storage) {
        g.s.bag.splice(g.s.bag.indexOf(o), 1);
        delete o.bagId;
        if (storage.pool) o.deposited = true;
        if (peg >= 0) storage.items.splice(peg, 0, o);
        else storage.items.push(o);
        changed.add(plan.destination);
      } else o.bagId = plan.bags.get(o.n).n;
    }
    for (const { o, p } of plan.incoming) {
      if (p !== -1) {
        const f = fresh.stores.get(p);
        f.items.splice(f.items.indexOf(o), 1);
        if (o.testSupply) delete o.testSupply;
        delete o.deposited;
        g.s.bag.push(o);
        changed.add(p);
      }
      delete o.bagId;
      g.s.kit[Stock.defs[o.i].slot] = o.n;
    }
    for (const p of changed) g.change(p, fresh.stores.get(p));
    g.emit('pack');
    return true;
  }
}
