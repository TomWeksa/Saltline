// Deferred until the next simulation pass. Run with node tests/traits.js.
(() => {
  'use strict';
  if (typeof Journey === 'undefined') require('./model');
  const assert = require('node:assert/strict');
  const recipe = (i, input) => Stock.plans.find((r) => r.i === i && (!input || r.req[input]));
  const copy = (i, ...traits) => ({ i, traits });
  const outcome = (i, ...items) => Traits.preview({ i }, items);
  const plain = { traits: [], bonuses: {} };

  // Include secondary recipe lists and powered production. A trait marked
  // on a find must have at least one real use, even if it's another part.
  for (const r of Stock.plans) {
    const kinds = Object.keys(r.req);
    for (const i of kinds) assert(Traits.pools[i]?.length, 'Missing material profile for ' + i);
    assert.deepEqual(
      Traits.preview(
        r,
        kinds.map((i) => ({ i }))
      ),
      plain
    );
    const results = kinds.flatMap((i) => Traits.pools[i].map((k) => Traits.preview(r, [copy(i, k)])));
    assert(
      results.some((result) => result.traits.length),
      'No match for ' + r.i + ' with ' + kinds
    );
    for (const result of results) {
      assert(Object.values(result.bonuses).every((n) => n > 0));
      assert.equal(Traits.describe(result).length, Object.keys(result.bonuses).length);
    }
  }
  for (const [i, traits] of Object.entries(Traits.pools)) {
    assert(Stock.defs[i], i);
    for (const key of traits) {
      const hint = Traits.hints(copy(i, key));
      assert(hint.length && !hint.join('').includes('undefined'), i + ' / ' + key);
    }
  }

  // The same property can have two different uses, or none at all.
  const soft = copy('cloth', 'fluffy');
  assert.equal(outcome('bandage', soft).bonuses.bleed, 8);
  assert.deepEqual(outcome('knife', soft), plain);
  const thread = outcome('wool', soft);
  assert.deepEqual(thread, { traits: ['fluffy'], bonuses: {} });
  assert.equal(outcome('cardigan', thread, thread).bonuses.warm, 6);
  assert.equal(outcome('oilcoat', outcome('fabric', copy('wax', 'waxy')), thread).bonuses.durability, 14);
  assert.equal(outcome('pack', copy('cord', 'strong')).bonuses.litres, 1);
  assert.equal(outcome('radio', outcome('circuit', copy('wire', 'conductive'))).bonuses.efficiency, 15);
  assert.equal(outcome('stew', copy('fish', 'oily')).bonuses.hunger, 6);
  assert.equal(outcome('pendant', outcome('cabochon', copy('seaglass', 'clear'))).bonuses.trade, 1);
  assert.equal(Traits.preview({ k: 'quayside' }, [copy('panel', 'clear')]).bonuses.solarGain, 20);
  assert.equal(Traits.preview({ k: 'quayside' }, [copy('fuse', 'precise')]).bonuses.boardTime, 60);

  let game = new Journey(3);
  const seeded = game.s.random;
  for (let n = 1; n < 512; n++) {
    const a = { i: 'linen', n },
      b = { ...a };
    Traits.discover(3, a);
    Traits.discover(3, b);
    assert.deepEqual(a, b);
    assert((a.traits || []).every((t) => Traits.pools.linen.includes(t)));
    assert.equal(new Set(a.traits).size, a.traits?.length || 0);
  }
  assert.equal(game.s.random, seeded);
  game.s.beasts = [];
  game.s.rules = { peace: true };
  game.s.bag = [];
  game.s.kit = {};
  const give = (i, traits, grade = 100) => {
    const item = game.create(i, 'Test materials', grade, 100, 0, false);
    if (traits) item.traits = traits;
    assert(game.give(item));
    return item;
  };
  const standard = give('linen', null, 71),
    valued = give('linen', ['fluffy'], 112);
  const r = recipe('cloth', 'linen'),
    idx = Stock.plans.indexOf(r);
  assert.equal(game.ingredients(r.req)[0], standard);
  const chest = { k: 'chest', action: 'store', items: [] },
    p = game.s.p + 1;
  game.change(p, chest);
  assert(game.stash(p, valued));
  const ids = [valued.n];
  assert.deepEqual(game.ingredients(r.req, null, game.stock(), ids), [valued]);
  const before = [game.s.t, game.s.serial, game.s.crafted, game.s.random];
  for (const wrong of [[], [standard.n, standard.n], [999999], ['1']]) assert(!game.craft(idx, wrong));
  valued.protected = true;
  assert(!game.craft(idx, ids));
  valued.protected = false;
  chest.lock = true;
  assert(!game.craft(idx, ids));
  chest.lock = false;
  assert.deepEqual([game.s.t, game.s.serial, game.s.crafted, game.s.random], before);
  assert(chest.items.includes(valued) && game.item(standard.n));
  assert(game.craft(idx, ids));
  assert(!chest.items.length && game.item(standard.n));
  const strips = game.s.bag.filter((o) => o.i === 'cloth');
  assert.equal(strips.length, r.n);
  for (const o of strips) {
    assert.deepEqual(o.traits, ['fluffy']);
    assert(o.from.includes('Fluffy') && o.from.includes('#' + valued.n));
  }
  assert.notEqual(strips[0].traits, strips[1].traits);
  const dressing = recipe('bandage', 'cloth');
  const exact = strips[1].n;
  assert(game.craft(Stock.plans.indexOf(dressing), [exact]));
  assert(!game.item(exact));
  const product = game.s.bag.find((o) => o.i === 'bandage');
  assert.equal(product.bonuses.bleed, 8);
  const save = JSON.parse(JSON.stringify(game.snapshot()));
  game = new Journey(save.seed, save);
  assert.deepEqual(game.item(product.n).bonuses, product.bonuses);
  assert.equal(game.item(standard.n).traits, undefined);
  assert.deepEqual(game.item(strips[0].n).traits, ['fluffy']);
  assert(game.craft(idx, [standard.n]));
  assert(
    game.s.bag.filter((o) => o.i === 'cloth' && o.from.includes('#' + standard.n)).every((o) => !o.traits)
  );
  console.log('ok · material profiles, exact ingredients, batches, inherited properties and saves');
})();
