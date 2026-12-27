// Load exactly the classic script bindings used by the offline game. Node's
// CommonJS wrapper would otherwise give each script its own private scope.
'use strict';
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInThisContext } = require('node:vm');
for (const script of [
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
  'tasks',
]) {
  const filename = join(__dirname, '..', 'src', script + '.js');
  runInThisContext(readFileSync(filename, 'utf8'), { filename });
}
