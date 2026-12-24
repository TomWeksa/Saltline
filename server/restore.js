'use strict';
const { Restoration, Airwaves } = require('./model');

module.exports = function restore(g, c, context) {
  if (typeof c.action !== 'string') return false;
  if (c.action.startsWith('sw')) return !!Airwaves.perform(g, c.action, c.value, c.expected);
  if (
    c.action === 'rstRide' &&
    !c.park &&
    context?.peers.some((p) => p.id !== context.sender.id && p.ride === c.key)
  )
    return g.fail('Someone else is already riding.');
  return !!Restoration.perform(g, c);
};
