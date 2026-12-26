'use strict';

// Generate the initial solo save from the same catalogues as the game.
// No turns, crafting, travel or simulated time are needed to serialize it.
const { Journey, Stock, Coast, Almanac, Meals, Landmarks, Tales } = require('../server/model');

// Furnish a fresh playtest journey once. The resulting cottage, fittings and
// supplies use the same save records as any other claimed building.
const TestHome = {
  prepare(g) {
    const { s, world } = g;
    const lot = world.lots[9]; // Home Quay cottage, with west and south entrances.
    if (lot?.kind !== 'house' || lot.owner || lot.width !== 9 || lot.height !== 8 || s.bases[lot.key])
      throw new Error('The Home Quay cottage is unavailable for the test save.');

    const at = (x, y) => Coast.id(lot.X + x, lot.Y + y);
    s.p = s.home = g.lastFoot = at(4, 4);
    s.dir = 0;
    s.bases[lot.key] = {
      since: s.t,
      p: s.p,
      shutters: true,
      roof: true,
      insulation: true,
      stove: true,
      heatUntil: s.t + 12 * 60,
    };
    g.restoreBase(lot);

    // Use change and service so storage, fire, lighting and power all have
    // their normal indexes before the first save as well as after a reload.
    function place(x, y, k, options = {}) {
      const p = at(x, y);
      const f = { k, action: k, built: true, items: [], ...options };
      g.change(p, f);
      g.service(p, f);
      s.built++;
      return p;
    }

    // Refit the kitchen as a workshop. Leave the flue clear, keep the
    // sitting area and retain a straight walk to either door from the centre.
    place(1, 1, 'kiln');
    place(2, 1, 'forge');
    place(3, 1, 'mill');
    place(5, 1, 'loom');
    place(6, 1, 'dryer');
    place(7, 1, 'still');
    place(1, 3, 'fire', { fireUntil: s.t + 6 * 60 });
    place(1, 5, 'bench');
    const bank = g.get(place(1, 6, 'battery', { up: true, expanded: true }));
    bank.charge = Almanac.bankCapacity(bank);
    place(7, 3, 'heater', { active: true });
    s.homeBunk = place(5, 5, 'bed');
    const stash = place(4, 3, 'chest', {
      action: 'store',
      nickname: 'Test supplies',
      testStash: true,
      up: true,
    });

    // Both two-way transfers can be tried beside the locker without spending
    // the recipe samples or taking anything from a stack of test supplies.
    const pegs = g.get(place(3, 3, 'clothesRack'));
    pegs.items.push(g.create('cardigan', 'Workshop clothes rack', 100, 100, 0, false));
    place(5, 3, 'charger');

    const walls = lot.tiles.filter((p) => g.wallMount(p) && !g.get(p));
    const mount = walls.find((p) =>
      Coast.neighbours(p).some((q) => g.lotAt(q) === lot && g.pass(q, false))
    ) ?? walls[0];
    if (mount == null) throw new Error('Missing workshop wall for solar power.');
    place(Coast.x(mount) - lot.X, Coast.y(mount) - lot.Y, 'solar');
    g.reveal();
    return stash;
  },
};

function sample(g, i, r) {
  const o = g.create(i, r ? 'Crafted at Home Quay' : 'Home Quay workshop', 100, 100, 0, !r);
  if (r) Meals.finish(o, r);
  if (i === 'cabochon' || i === 'pendant') {
    o.colour = 'Bottle green';
    o.marking = 'Rounded by the tide';
  }
  if (i === 'pennant') o.marking = Tales.sites[2][0];
  if (i === 'cutkey') {
    o.lock = [...g.numberedLocks.values()].flat().find((p) => g.get(p)?.lock);
    if (o.lock != null) o.marking = 'No. ' + o.lock;
  }
  return o;
}

function equip(g) {
  const { s } = g;
  s.bag = [];
  s.kit = {};
  const outputs = new Map();
  for (const r of Stock.plans) {
    // Vegetable permutations can give the same stew. Different finished
    // dishes and drinks each deserve their own serving and actual effect.
    const key = r.i + '/' + (Meals.recipe(r)?.[0] || '');
    if (!outputs.has(key)) outputs.set(key, r);
  }
  for (const r of outputs.values()) s.bag.push(sample(g, r.i, r));

  // Include polisher products and non-recipe consumables, plus the tools
  // and clothes Mae normally starts with, without duplicating recipes.
  for (const [i, d] of Object.entries(Stock.defs)) {
    if (!d.use && !['cabochon', 'pendant', 'knife', 'coat', 'pan', 'watch'].includes(i)) continue;
    if (!s.bag.some((o) => o.i === i)) s.bag.push(sample(g, i));
  }
  for (const [key, [, i]] of Object.entries(Landmarks.specials))
    if (Stock.defs[i].use) s.bag.push(Landmarks.prepare(g, key));

  for (let i = 0; i < 2; i++) {
    const cell = g.create('cell', 'Workshop charger test', 100, 100, 0, false);
    cell.cellCharge = 0;
    s.bag.push(cell);
  }

  // The extra carrier leaves the ordinary expedition frame free to test.
  const frame = g.create('frame', 'Test storage', 100, 100, 0, false);
  frame.nickname = 'Workshop';
  frame.bonuses = { litres: 500 - Stock.defs.frame.stats.litres };
  s.bag.unshift(frame);
  s.kit.bag = frame.n;
  for (const o of s.bag) {
    if (o === frame) continue;
    // Test-only bag samples are inert cargo, never extra capacity.
    if (g.isBag(o)) o.folded = true;
    if (o.i === 'coat') s.kit.body = o.n;
    else o.bagId = frame.n;
    if (o.i === 'mug') Object.assign(o, { liquid: 'tea', waterMl: 350, hotUntil: s.t + 75 });
  }
}

function workshop() {
  const g = new Journey(3);
  const { s } = g;
  s.testKit = true;
  s.rules = { live: false, peace: false, slow: false, keep: false };
  s.journal = [];
  const f = g.get(TestHome.prepare(g));
  equip(g);
  // Run-length encoding is on disk only. Allocate all serials here, so
  // loading this save never generates items or advances the random stream.
  for (const i of Object.keys(Stock.defs)) {
    const o = sample(
      g,
      i,
      Stock.plans.find((r) => r.i === i && Meals.recipe(r))
    );
    f.items.push({ ...o, testSupply: true, copies: 100 });
    s.serial += 99;
  }
  g.log('Home Quay workshop · Test supplies are in the cold locker just north of your starting spot.');
  return g.snapshot();
}

const save = workshop();
const stash = Object.values(save.changes).find((f) => f?.testStash);
console.error(
  'Workshop save · ' + save.bag.length + ' carried · ' + stash.items.length + ' kinds × 100 in storage'
);
process.stdout.write(
  '// Generated by build.py from launch/test-save.cjs.\nconst TestSave = ' + JSON.stringify(save) + ';\n'
);
