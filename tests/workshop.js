// Run with node tests/workshop.js. A repeatable route through seed 47 on
// standard survival rules. The player knows the locations of supplies but
// must travel, search, carry and consume them using the usual actions.
(function workshop() {
  'use strict';
  if (typeof Journey === 'undefined') require('./model');
  const assert = require('node:assert/strict');
  const { range, dist } = Coast;
  // This recorded supply route belongs to the second coast generator.
  let g = new Journey(47, undefined, undefined, 2),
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
    assert(f.pool ? g.search(q) : g.harvest(q), 'Search ' + q);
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
  function playRoute() {
    // Pack the essentials and turn a salvaged lamp into cell and wire.
    gather(143459, 'cloth', 'cord', 'leather', 'scrap', 'wire', 'wood', 'nails');
    craft('pack');
    walk(home, false);
    craft('saw');
    gather(143466, 'wood', 'wood');
    walk(home, false);
    craft('charcoal');
    gather(141266, 'scrap', 'wood');
    gather(149282, 'scrap');
    walk(home, false);
    craft('bar');
    assert(g.equip(g.tool('bar')));
    walk(142730);
    assert(g.salvage(142730));
    checkpoint('Home Quay');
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
    assert(g.repairGenerator(gen));
    assert(g.runGenerator(gen));
    assert(g.powered('Mill') && g.get(139099).charge === 6);
    craft('plank');
    reload();
    assert.equal(g.get(139099).charge, 2);
    assert(!g.powered('Mill') && !g.get(163832) && g.get(gen).built && g.baseAt());
    assert.equal(s.bag.filter((o) => o.i === 'plank').length, 4);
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
  }
  try {
    playRoute();
  } catch (e) {
    checkpoint('Failed at ' + s.p);
    console.error(
      s.bag.map((o) => o.i),
      s.journal.slice(0, 2)
    );
    throw e;
  }
})();
