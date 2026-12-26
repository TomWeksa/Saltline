'use strict';
const { CoastLife, HistoryBook } = require('./model');

module.exports = function tides(g, c) {
  const { task, n, item, text } = c;
  if (task === 'coastWrite' || task === 'writeHere') {
    if (typeof text !== 'string' || !text.trim() || text.length > (task === 'coastWrite' ? 164 : 420))
      return false;
  } else if (!Number.isSafeInteger(n) || n < 0) return false;
  switch (task) {
    case 'coastRig': {
      const o = g.item(n);
      if (n && (!o || !['leger', 'floatrig'].includes(o.i) || !g.available(o))) return false;
      g.s.coast.rig = n;
      g.emit('pack');
      return true;
    }
    case 'coastWrite': {
      const reading = g.timeReading();
      const hh = Math.floor(reading.minutes / 60) % 24;
      const pad = (x) => String(x).padStart(2, '0');
      const phase =
        reading.source === 'estimate' ? '≈ ' + reading.phase : pad(hh) + ':' + pad(reading.minutes % 60);
      g.s.coast.notes.unshift({ p: g.s.p, t: g.s.t, phase, copy: text.trim() });
      return true;
    }
    case 'coastOpen':
    case 'coastComb':
      return CoastLife.comb(g, n, task === 'coastOpen');
    case 'coastFit':
      return (
        ['tidepost', 'creel', 'buoyreader'].includes(item) &&
        !g.otherSurvivorAt?.(n) &&
        CoastLife.install(g, n, item, c.parts)
      );
    case 'coastLift':
    case 'coastTake':
      return CoastLife.haul(g, n, task === 'coastLift', c.serial);
    case 'coastFeed':
    case 'coastObserve':
      return CoastLife.watch(g, n, task === 'coastFeed');
    case 'adrift': {
      const o = g.item(n);
      return !!o && !o.virtual && CoastLife.castOff(g, o);
    }
    default:
      return HistoryBook.action(g, c);
  }
};
