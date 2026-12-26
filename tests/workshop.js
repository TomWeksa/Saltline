// Run with node tests/workshop.js for the original v2 coast, or add --modern
// for the v3 districts. Both routes use the same starter kit and seed 47 on
// standard survival rules. The player knows the locations of supplies but
// must travel, search, carry and consume them using the usual actions.
(function workshop() {
  'use strict';
  if (typeof Journey === 'undefined') require('./model');
  const assert = require('node:assert/strict');
  const { range, dist } = Coast;
  const modern = typeof process !== 'undefined' && process.argv.includes('--modern');
  let g = new Journey(47, undefined, undefined, modern ? 3 : 2),
    s = g.s;
  const home = g.world.start;
  const checkpoint = (stage) => {
    console.log(
      stage,
      '·',
      s.steps,
      'steps ·',
      s.t - 450,
      'min ·',
      Math.floor(s.hp),
      'health ·',
      Math.floor(s.water),
      'water ·',
      Math.floor(s.hunger),
      'food ·',
      g.load().kg.toFixed(1),
      'kg'
    );
    assert(!s.falls && !s.rules?.peace && !s.rules?.slow);
  };
  function walk(p, near = true) {
    for (let tries = 0; tries < 10; tries++) {
      if (range(s.p, p) <= Number(near)) return;
      const route = g.path(p, near);
      assert(route?.length, 'Route from ' + s.p + ' to ' + p);
      for (const q of route) {
        for (const b of s.beasts) {
          while (b.hp && b.type !== 'hare' && range(s.p, b.p) <= 1) assert(g.attack(b));
        }
        if (s.bleed && g.tool('bandage')) assert(g.use(g.tool('bandage')));
        if (g.beast(q)) break;
        assert(dist(s.p, q) === 1 && g.step(q) && s.p === q && !s.falls, 'Step to ' + q);
      }
    }
    throw new Error('Blocked at ' + s.p + ' approaching ' + p);
  }
  function gather(q, ...wanted) {
    walk(q);
    const f = g.get(q);
    assert(f.pool ? f.opened || g.search(q) : g.harvest(q), 'Search ' + q);
    for (const id of wanted) {
      const o = g.get(q).items.find((a) => a.i === id);
      assert(o && g.take(q, o.n), 'Cannot take ' + id + ' at ' + q + ' carrying ' + g.load().kg);
    }
  }
  function craft(id) {
    assert(g.craft(Stock.plans.findIndex((a) => a.i === id)) && g.tool(id), 'Cannot craft or carry ' + id);
  }
  function eat(i) {
    assert(g.tool(i) && g.use(g.tool(i)), 'Cannot use ' + i);
  }
  function reload() {
    const data = JSON.parse(JSON.stringify(g.snapshot()));
    g = new Journey(data.seed, data);
    s = g.s;
  }
  function northernWorks() {
    // The district layout puts spare parts in the northern works. Carry
    // timber from the quay and use the toolkit found inside the generator.
    gather(143466, 'wood');
    gather(127450, 'scrap');
    gather(75732, 'scrap', 'scrap', 'oil', 'wire', 'parts', 'belt');
    checkpoint('Northern stores');
    eat('water');
    gather(69934, 'wire');
    gather(57530, 'cable', 'firstaid');
    gather(48804, 'cell');
    gather(50258, 'parts');
    eat('biscuit');
    checkpoint('Salvage yard');
    gather(31340, 'toolkit', 'wire');
    if (s.bleed || s.hp < 65) eat('firstaid');
    craft('accumulator');
    // Leave spare parts in the casing through the move and
    // check their serials again after restoring power and reloading.
    const cargo = g.get(31340).items.map((o) => o.n);
    assert(cargo.length, 'The generator should still be carrying supplies');
    assert(g.haulFixture(31340));
    reload();
    walk(29152, false);
    assert(g.setDown(28424));
    assert(g.fitBase('claim'));
    assert(g.build('battery', 29151));
    assert(g.build('mill', 29153));
    assert(!g.powered('Mill'));
    checkpoint('Northern workshop');
    reload();
    powerMill(31340, 28424, 29151);
    assert.deepEqual(
      g.get(28424).items.map((o) => o.n),
      cargo
    );
  }
  function playRoute() {
    // Pack the essentials and turn a salvaged lamp into cell and wire.
    gather(143459, 'cloth', 'cord', 'leather');
    craft('pack');
    gather(143459, 'scrap', 'wire', 'wood', 'nails');
    walk(home, false);
    craft('saw');
    gather(143466, 'wood', 'wood');
    walk(home, false);
    craft('charcoal');
    gather(141266, 'scrap', 'wood');
    gather(modern ? 142707 : 149282, 'scrap');
    if (modern) gather(144164, 'wood');
    walk(home, false);
    craft('bar');
    assert(g.equip(g.tool('bar')));
    walk(142730);
    assert(g.salvage(142730));
    checkpoint('Home Quay');
    if (modern) return northernWorks();
    // The machine shop, stores and southern salvage supply most of the mill.
    gather(150725, 'wire', 'wood');
    gather(152941, 'parts');
    gather(166754, 'belt', 'cell');
    gather(168942, 'oil', 'scrap');
    walk(home, false);
    craft('accumulator');
    checkpoint('Machinery supplies');
    eat('water');
    // Retrieve the last cable and wire, then use the final log from the felled tree.
    gather(123805, 'wire');
    gather(101226, 'cable');
    gather(125248, 'scrap');
    gather(143466, 'wood');
    gather(141261, 'scrap');
    checkpoint('Return from the north');
    eat('biscuit');
    walk(139100, false);
    assert(g.fitBase('claim'));
    assert(g.build('battery', 139099));
    assert(g.build('mill', 139101));
    assert(!g.powered('Mill'));
    checkpoint('Cottage workshop');
    reload();
    // Return for the damaged generator. Empty its casing before hauling.
    walk(163832);
    assert(g.search(163832));
    for (const id of ['fuse', 'parts', 'nails']) {
      const o = g.get(163832).items.find((a) => a.i === id);
      assert(g.take(163832, o.n));
    }
    assert(g.haulFixture(163832));
    reload();
    walk(139100, false);
    const gen = 138372;
    assert(g.setDown(gen));
    powerMill(163832, gen, 139099);
  }
  function powerMill(source, gen, bank) {
    assert(g.repairGenerator(gen));
    assert(g.runGenerator(gen));
    assert(g.powered('Mill') && g.get(bank).charge === 6);
    craft('plank');
    reload();
    assert.equal(g.get(bank).charge, 2);
    assert(!g.powered('Mill') && !g.get(source) && g.get(gen).built && g.baseAt());
    assert.equal(s.bag.filter((o) => o.i === 'plank').length, 4);
  }
  try {
    playRoute();
    checkpoint('PASS · Four planks');
    console.log(
      s.searches,
      'searches ·',
      s.crafted,
      'items crafted ·',
      s.built,
      'structures built ·',
      s.falls,
      'collapses ·',
      s.kills,
      'kills'
    );
  } catch (e) {
    checkpoint('Failed at ' + s.p);
    console.error(
      s.bag.map((o) => o.i),
      s.journal.slice(0, 2)
    );
    throw e;
  }
})();
