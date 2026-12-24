// Run with node --test tests/colours.js during a simulation check phase.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Journey, Stock } = require('../server/model');
const { World } = require('../server/world');
const execute = require('../server/commands');

const key = (i) => Stock.plans.findIndex((r) => r.i === i);
const load = (data) => new Journey(data.seed, structuredClone(data));
const fresh = () => {
  const g = new Journey(3);
  g.s.beasts = [];
  return g;
};
function supply(g, i, colour) {
  const piece = g.create(i, 'Wardrobe test', 100, 100, 0, false);
  assert(Stock.shade(piece), i);
  if (colour) piece.colour = colour;
  assert(g.give(piece), i);
  return piece;
}
function make(g, i, materials) {
  assert(
    g.craft(
      key(i),
      materials.map((o) => o.n)
    )
  );
  return Array.from(g.s.lastCraft.ids, (n) => g.item(n));
}

test('All wear and bags vary, and every recipe has a real colour source', () => {
  for (const def of Object.values(Stock.defs)) {
    if (!['Wear', 'Bags'].includes(def.cat)) continue;
    const shades = new Set();
    for (let n = 1; n <= 32; n++) {
      const item = { i: def.i, n };
      Stock.colourItem(17, item);
      const shade = Stock.shade(item);
      assert(shade, def.i);
      assert.equal(shade.tones.length, 5);
      assert(shade.tones.every((v) => /^#[0-9a-f]{6}$/.test(v)));
      shades.add(shade.id);
    }
    assert(shades.size > 1, def.i);
    const recipes = Stock.plans.filter((r) => r.i === def.i);
    assert(recipes.length, def.i);
    for (const r of recipes) {
      const primary = Stock.colourSource(r);
      assert(r.req[primary], def.i);
      const parts = Object.keys(r.req).map((i, n) => {
        const o = { i, n: n + 1 };
        Stock.colourItem(1, o);
        assert(Stock.shade(o), i);
        return o;
      });
      const piece = parts.find((o) => o.i === primary);
      assert.equal(Stock.colourPiece(r, parts.reverse()), piece);
    }
  }
  assert.equal(Stock.shade({ colour: 'url(test)' }), null);
  assert.equal(Stock.shade({ colour: '__proto__' }), null);
});

test('Linen colours every canvas strip in a batch and the resulting jumper', () => {
  const g = fresh();
  const linen = supply(g, 'linen', 'indigo');
  const strips = make(g, 'cloth', [linen]);
  assert.equal(strips.length, 3);
  assert(strips.every((o) => o.colour === 'indigo' && o.colourFrom === linen.n));
  const cord = supply(g, 'cord', 'ochre');
  const [jumper] = make(g, 'jumper', [cord, ...strips]);
  assert.equal(jumper.colour, 'indigo');
  assert.equal(jumper.colourFrom, strips[0].n);
  assert.equal(load(g.snapshot()).item(jumper.n).colour, 'indigo');
});

test('Colour-only selection survives co-op validation, equipment, reload and stripping', () => {
  const world = new World({ seed: 3 });
  world.join('A');
  const g = world.active.get('A');
  const a = supply(g, 'leather', 'claret');
  const b = supply(g, 'leather', 'pine');
  const cord = supply(g, 'cord', 'oat');
  const j = key('boots');
  const plan = Stock.plans[j];
  const first = g.project(plan, [a, b, cord]);
  const second = g.project(plan, [b, a, cord]);
  assert.equal(first.colour, 'claret');
  assert.equal(second.colour, 'pine');
  assert.deepEqual({ ...first, colour: second.colour }, { ...second });
  const request = { op: 'work', task: 'craft', key: j, colour: 'rose' };
  assert(!execute(g, { ...request, parts: [b.n, b.n, cord.n] }));
  assert(execute(g, { ...request, parts: [b.n, a.n, cord.n] }));
  const boots = g.item(g.s.lastCraft.ids[0]);
  assert.equal(boots.colourFrom, b.n);
  assert.equal(boots.colour, second.colour);
  assert(g.equip(boots));
  const next = new World({ saved: world.dump() });
  next.join('A');
  const restored = next.active.get('A');
  assert.equal(restored.appearance().feetColour, 'pine');
  assert(restored.recycle(restored.item(boots.n)));
  assert(restored.s.bag.some((o) => o.i === 'leather' && o.colour === 'pine'));
});

test('An old save receives stable colours without replacing existing ones', () => {
  const g = fresh();
  const bag = g.tool('sling');
  const cloth = supply(g, 'cloth');
  const saved = g.create('boots', 'By the door');
  g.change(g.s.p + 1, { k: 'chest', action: 'store', items: [saved] });
  const original = saved.colour;
  delete saved.colour;
  delete bag.colour;
  cloth.colour = 'rose';
  const data = g.snapshot();
  const a = load(data);
  const b = load(data);
  assert(Stock.shade(a.item(bag.n)));
  assert.equal(a.item(bag.n).colour, b.item(bag.n).colour);
  assert.equal(a.item(cloth.n).colour, 'rose');
  assert.equal(a.get(g.s.p + 1).items[0].colour, original);
});
