'use strict';

// Each recipe may have several ingredient sets. Keep the exact plan index
// and item serials for the server, but show one entry per finished product.
const Meals = (() => {
  const fish = ['fish', 'perch', 'eel', 'cod', 'crab'];
  const catchFood = [...fish, 'meat', 'tins'];
  const drinks = {
    herb: ['Nettle tea', 'warmth'],
    kelp: ['Kelp broth', 'warmth'],
    onion: ['Onion broth', 'warmth'],
    apple: ['Hot apple juice', 'energy'],
    honey: ['Honey infusion', 'energy'],
    berries: ['Bramble tea', 'supplies'],
    mushroom: ['Field cap broth', 'supplies'],
    carrot: ['Carrot broth', 'supplies'],
    kale: ['Kale broth', 'warmth'],
    oats: ['Oat drink', 'energy'],
    wheat: ['Roasted grain tea', 'energy'],
    milk: ['Hot milk', 'warmth'],
    potato: ['Potato broth', 'energy'],
    beans: ['Bean broth', 'energy'],
  };
  const bonuses = {
    fishing: ['Angler', '+15 points to bite chance, +2 reeling distance'],
    beach: ['Beachcomber', '35% chance of an extra quality find on the strand'],
    combat: ['Fighter', '+4 damage on a hit'],
    warmth: ['Warmth', 'Extra insulation in cold weather'],
    energy: ['Endurance', '25% less walking effort'],
    supplies: ['Keen eye', '30% chance of extra supplies on first searches'],
  };
  const mealName = {
    fish: 'Mullet',
    perch: 'Perch',
    eel: 'Eel',
    cod: 'Cod',
    crab: 'Crab',
    meat: 'Game',
    tins: 'Sprat',
  };
  const { defs, plans } = Stock;
  defs.supper = {
    ...defs.stew,
    i: 'supper',
    name: 'Cooked catch or game',
    desc: 'A hot serving of fresh fish, crab or game. Use a frying pan or pot over a fire.',
    m: 340,
    v: 425,
    hours: 40,
    hunger: 43,
    water: 0,
    hp: 7,
    energy: 10,
  };
  const family = { tea: 'Tea & broth', smoked: 'Smoked fish', stew: 'Stew', supper: 'Cooked catch or game' };
  function add(i, req, time, n = 1) {
    if (
      !plans.some(
        (r) =>
          r.i === i &&
          Object.keys(r.req).length === Object.keys(req).length &&
          Object.keys(req).every((k) => r.req[k] === req[k])
      )
    )
      plans.push({ i, req, time, at: 'Fire', n });
  }
  for (const i of Object.keys(drinks)) add('tea', { water: 1, [i]: 1 }, 10);
  for (const i of catchFood) {
    if (i !== 'tins') add('supper', { [i]: 1 }, 14, i === 'cod' ? 2 : 1);
    // All catches accept the same vegetables, including the old chowder
    // combinations. Never silently spend a different vegetable on commit.
    for (const veg of ['mushroom', 'kelp', 'carrot', 'potato', 'onion', 'kale'])
      add('stew', { [i]: 1, [veg]: 1, water: 1 }, 22, 2);
  }
  function vessel(g, stock = g.stock()) {
    const cookware = stock.filter(
      (o) => o.d > 0 && (o.i === 'pot' || o.i === 'pan') && !g.reserved(o, stock)
    );
    return cookware.find((o) => o.i === 'pan') || cookware[0];
  }
  const needs = (r) => ['stew', 'supper', 'porridge'].includes(r.i);
  function recipe(r) {
    const keys = Object.keys(r.req),
      i = keys.find((k) => catchFood.includes(k));
    if (r.i === 'tea') return drinks[keys.find((k) => drinks[k])];
    if (r.i === 'porridge') return ['Porridge', 'energy'];
    if (r.i === 'jerky') return ['Dried game', 'combat'];
    if (!['stew', 'supper', 'smoked', 'saltfish'].includes(r.i)) return null;
    if (!i) return ['Vegetable stew', 'warmth'];
    const name = mealName[i],
      kind = i === 'meat' ? 'combat' : i === 'crab' ? 'beach' : 'fishing';
    const prefix =
      r.i === 'saltfish' ? 'Salt-cured ' : r.i === 'smoked' ? 'Smoked ' : r.i === 'supper' ? 'Cooked ' : '';
    return [r.i === 'stew' ? name + ' stew' : prefix + name.toLowerCase(), kind];
  }
  function finish(o, r) {
    const serving = recipe(r);
    if (!serving) return;
    o.meal = serving[1];
    o.dish = serving[0];
  }
  function serving(o) {
    if (!o?.d) return '';
    if (Object.hasOwn(bonuses, o.meal)) return o.meal;
    if (o.i === 'mug' && o.liquid === 'tea') return 'warmth';
    return (
      {
        tea: 'warmth',
        porridge: 'energy',
        smoked: 'fishing',
        saltfish: 'fishing',
        jerky: 'combat',
        stew: 'fishing',
      }[o.i] || ''
    );
  }
  function active(g, id) {
    return g.s.meal === id;
  }
  function eat(g, o) {
    grant(g, serving(o));
  }
  function grant(g, key) {
    if (!Object.hasOwn(bonuses, key)) return;
    g.s.meal = key;
    g.log(describe(key), 'discovery');
  }
  function describe(id, prior = '') {
    if (!Object.hasOwn(bonuses, id)) return '';
    const [name, desc] = bonuses[id];
    return (
      name +
      ' until sleep · ' +
      desc +
      (prior !== id && Object.hasOwn(bonuses, prior) ? ' · Replaces ' + bonuses[prior][0] : '')
    );
  }
  return { family, active, needs, vessel, recipe, finish, serving, eat, grant, describe, bonuses };
})();
