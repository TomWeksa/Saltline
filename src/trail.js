'use strict';

// All approaches share one order, including touch, entry gates and hauling.
// Pausing keeps the arrival action and whether to stand on or beside a tile.
const Trail = (() => {
  let owner,
    order,
    arrival,
    paused,
    impact,
    lastVoice = -Infinity;
  const noticed = new Map();
  function sync() {
    if (owner === G) return;
    owner = G;
    noticed.clear();
    lastVoice = -Infinity;
    cancel();
  }
  function cancel() {
    order = arrival = paused = null;
    impact = S?.impact || 0;
  }
  function identity(p) {
    const beast = G.beast(p);
    if (beast) return 'beast:' + S.beasts.indexOf(beast);
    const f = G.get(p);
    if (f) return 'fixture:' + f.k;
    const c = S.coast;
    if (c.pots[p] || c.posts[p]) return 'gear:' + (c.pots[p] || c.posts[p]).gear.n;
    if (CoastLife.focus(G, p)) return 'coast:' + CoastLife.label(G, p);
    return '';
  }
  function start(p, near = false, single = false) {
    sync();
    cancel();
    order = { p, near, single, falls: S.falls, expected: identity(p) };
  }
  function reached(p) {
    arrival = { p, at: S.p, steps: S.steps, expected: identity(p) };
    order = paused = null;
  }
  function arrived() {
    sync();
    if (!arrival) return null;
    const { p, at, steps, expected } = arrival;
    if (S.p !== at || S.steps !== steps || range(S.p, p) > 1 || !G.visible(p) || expected !== identity(p)) {
      arrival = null;
      return null;
    }
    return CoastLife.focus(G, p) || Paint.interactive(G.get(p)) ? p : null;
  }
  function threats() {
    if (!G.threat) return [];
    return S.beasts
      .filter((b) => G.dangerous(b) && G.visible(b.p))
      .sort((a, b) => range(a.p, S.p) - range(b.p, S.p));
  }
  function voice(b) {
    Sound.play(b.type === 'boar' ? 'boar' : 'hound');
    lastVoice = tick;
  }
  function observe() {
    sync();
    if (paused && paused.order.falls !== S.falls) paused = null;
    for (const [index, angry] of noticed) {
      const b = S.beasts[index];
      if (!b?.hp || b.scared || G.protectedAt() || (!b.anger && (angry || range(S.p, b.p) > 3)))
        noticed.delete(index);
      else if (b.anger) noticed.set(index, true);
    }
    cam.alerts = new Set([...noticed.keys()].map((i) => S.beasts[i]?.p));
    if (tick - lastVoice < 5 || !G.threat) return;
    const b = threats()[0];
    if (b) voice(b);
  }
  function pause(b, message) {
    if (b) {
      noticed.set(S.beasts.indexOf(b), !!b.anger);
      if (tick - lastVoice > 0.2) voice(b);
    }
    paused = order && !order.single ? { order, goal, dropTarget: cam.dropTarget } : null;
    stop();
    note(message, 'warn');
    paintHud();
    return true;
  }
  function interrupt(hit) {
    observe();
    const nearby = threats();
    const next = nearby.find((b) => !noticed.has(S.beasts.indexOf(b)));
    if (!hit && !next) return false;
    return pause(
      next || nearby[0],
      hit ? 'Hit · Walk paused' : 'Danger · ' + (next.type === 'dog' ? 'Hound' : next.type) + ' nearby'
    );
  }
  function changed() {
    return (
      !order ||
      S.falls !== order.falls ||
      !G.visible(order.p) ||
      (order.near && order.expected !== identity(order.p))
    );
  }
  function complete() {
    const target = order,
      action = goal;
    goal = null;
    if (changed()) {
      stop();
      note('The destination has changed. Check the tile again.', 'warn');
      return paintHud();
    }
    order = null;
    if (!target.single && target.expected && target.expected === identity(target.p)) reached(target.p);
    if (typeof action === 'function') return action();
    if (action != null) {
      paintHud();
      return interact(action, true);
    }
    if (arrival) paintHud();
  }
  function repath() {
    if (changed()) return complete();
    const path = G.path(order.p, order.near, true);
    if (!path) return pause(null, 'No open route. Try again when the way is clear.');
    route = path;
    if (!route.length) return complete();
    paintHud();
  }
  function resume() {
    if (!paused || building || route.length) return;
    const job = paused;
    stop();
    paused = null;
    order = job.order;
    goal = job.goal;
    cam.dropTarget = job.dropTarget;
    impact = S.impact || 0;
    repath();
  }
  function blocked(q) {
    const b = G.beast(q);
    if (!b || b.type === 'hare' || noticed.has(S.beasts.indexOf(b))) return repath();
    return pause(b, 'An animal is blocking the path.');
  }
  const button = () =>
    paused && !route.length && !building
      ? btn('resumeWalk', svg('pin') + 'Resume walk', 'pin resume-walk')
      : '';
  return {
    start,
    reached,
    arrived,
    cancel,
    observe,
    interrupt,
    blocked,
    button,
    resume,
    complete,
    repath,
    current: () => order,
    abandon: () => {
      order = null;
    },
    hit: () => (S.impact || 0) !== impact,
  };
})();
