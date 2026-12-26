'use strict';

// Storage codec for the dedicated test slot only. The live journey always
// has ordinary, individually addressable items, even in component pickers.
// Compress only identical adjacent pieces with consecutive serials.
const TestKit = (() => {
  function same(a, b) {
    const keys = Object.keys(b);
    if (keys.length !== Object.keys(a).length) return false;
    for (const key of keys) {
      if (key === 'n' || a[key] === b[key]) continue;
      if (typeof b[key] !== 'object' || JSON.stringify(a[key]) !== JSON.stringify(b[key])) return false;
    }
    return true;
  }
  function pack(items) {
    const packed = [];
    let first,
      count = 0;
    for (const o of items) {
      if (o.testSupply && first?.testSupply && o.n === first.n + count && same(first, o)) {
        if (count === 1) packed[packed.length - 1] = { ...first };
        packed[packed.length - 1].copies = ++count;
      } else {
        packed.push(o);
        first = o;
        count = 1;
      }
    }
    return packed;
  }

  // Walk only the fixture chain, including a locker being dragged or
  // underneath a loose pile. Never mutate the live chest while saving.
  function transform(s, convert) {
    let found = false;
    function fixture(f) {
      if (!f) return f;
      if (f.testStash) {
        if (found || !Array.isArray(f.items)) throw Error('Invalid test locker');
        found = true;
        return { ...f, items: convert(f.items) };
      }
      if (f.under) f = { ...f, under: fixture(f.under) };
      if (f.cargo?.object) f = { ...f, cargo: { ...f.cargo, object: fixture(f.cargo.object) } };
      return f;
    }
    const changes = {};
    for (const [p, f] of Object.entries(s.changes)) changes[p] = fixture(f);
    const result = { ...s, changes };
    if (s.haul) result.haul = { ...s.haul, object: fixture(s.haul.object) };
    return result;
  }

  function unpack(items) {
    const expanded = [];
    // Bound expansion of imported files as well as their on-disk size.
    let remaining = Object.keys(Stock.defs).length * 100;
    let bytes = 12_000_000;
    for (const o of items) {
      if (!o.copies) {
        expanded.push(o);
        continue;
      }
      const { copies, ...sample } = o;
      if (
        !sample.testSupply ||
        !Number.isInteger(copies) ||
        copies < 1 ||
        copies > 100 ||
        (remaining -= copies) < 0 ||
        (bytes -= JSON.stringify(sample).length * copies) < 0 ||
        !Number.isSafeInteger(o.n) ||
        !Number.isSafeInteger(o.n + copies) ||
        !Object.hasOwn(Stock.defs, o.i)
      )
        throw Error('Invalid supply count');
      for (let i = 0; i < copies; i++) {
        const piece = structuredClone(sample);
        piece.n += i;
        expanded.push(piece);
      }
    }
    return expanded;
  }

  return {
    save: (s) => (s.testKit ? transform(s, pack) : s),
    load: (s) => (s.testKit ? transform(s, unpack) : s),
    fresh: () => transform(structuredClone(TestSave), unpack),
  };
})();
