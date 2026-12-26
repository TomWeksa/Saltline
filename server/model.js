'use strict';

// The offline build loads these as classic scripts, in order. Keep their
// lexical bindings together without putting them on the Node global object.
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { createContext, runInContext } = require('node:vm');

const model = createContext({ structuredClone });
// Resolve the context's own Math object once. World generation makes millions
// of noise and distance calculations across the VM's global proxy otherwise.
runInContext('const { Math } = globalThis;', model);
for (const name of [
  'stock',
  'effects',
  'coast',
  'tales',
  'interiors',
  'districts',
  'blueprints',
  'north',
  'journey',
  'survival',
  'mesh',
  'base',
  'sight',
  'tides',
  'home',
  'airwaves',
  'restoration',
  'history',
  'wardrobe',
  'fittings',
  'traits',
  'landmarks',
  'meals',
]) {
  const filename = join(__dirname, '..', 'src', name + '.js');
  runInContext(readFileSync(filename, 'utf8'), model, { filename });
}

module.exports = runInContext(
  `({ Journey, Coast, North, Stock, Almanac, CarrySlots, ItemEffects, Exchange, CoastLife,
      HomeLife, Restoration, HistoryBook, Wardrobe, Traits, FittingQualities, Airwaves, Landmarks, Meals,
      Tales, Districts, Interiors, ignitionBlock })`,
  model
);
