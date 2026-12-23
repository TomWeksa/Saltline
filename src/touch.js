'use strict';

// Keep the map tile (not the finger coordinates) focused until the player
// dismisses it. Native mouse clicks still use the normal world handler.
const TouchWorld = (() => {
  const tapWindow = 440;
  const slop = 12;
  let finger = null,
    last = null,
    repeat = null;
  let usingTouch = matchMedia('(pointer: coarse)').matches;

  const direct = (e) => e.pointerType === 'touch' || e.pointerType === 'pen' || !!opts.tapMode;
  // Older touch engines report a compatibility click as a MouseEvent.
  const synthetic = (e) => direct(e) || e.sourceCapabilities?.firesTouchEvents;
  const active = () => usingTouch || !!opts.tapMode;
  function setInput(touch) {
    const was = active();
    usingTouch = touch;
    document.body.classList.toggle('touch-play', active());
    if (was !== active() && mode === 'play') {
      reset();
      TileInspector.clear();
      paintHud();
    }
  }

  function extendToolbar(icons, workshop) {
    if (!active()) return;
    // Reserve a place for Base, so entering a house doesn't move the shortcuts.
    if (!workshop || workshop.owner) icons.splice(4, 0, ['unload', null, 'G', S.haul ? 'Place' : 'Move']);
    icons.splice(icons.length - 1, 0, ['viewTools', null, '', 'View']);
  }
  function updateTools() {
    if (!active()) {
      $('#walkPad').hidden = true;
      return;
    }
    const zoom = $('#touchZoom');
    zoom.textContent = pct(100 * opts.zoom);
    $('#zoomLess').disabled = opts.zoom <= worldScales[0];
    $('#zoomMore').disabled = opts.zoom >= worldScales.at(-1);
    for (const [id, value] of [
      ['viewMarks', opts.markers],
      ['viewPad', opts.walkPad],
      ['viewQuiet', S.stealth],
    ]) {
      $('#' + id).setAttribute('aria-pressed', String(!!value));
    }
    $('#walkPad').hidden =
      !opts.walkPad || !!building || !$('#viewTools').hidden || TileInspector.focused() != null;
    $('#toolbar [data-a="viewTools"]')?.setAttribute('aria-expanded', String(!$('#viewTools').hidden));
  }
  function cancelContact() {
    clearTimeout(finger?.timer);
    finger = null;
    last = null;
  }
  function stopPad() {
    if (repeat) repeat.el.classList.remove('pressed');
    repeat = null;
  }
  function reset() {
    cancelContact();
    stopPad();
    $('#viewTools').hidden = true;
  }
  function dismiss() {
    cancelContact();
    TileInspector.clear();
    updateTools();
  }

  // Matching two taps requires the same square, the same target and the same
  // verb. A change of tide or an animal stepping in cancels the old intent.
  function order(p) {
    const live = G.visible(p);
    const plan = { p, live, building, action: '', label: '', onFoot: false };
    if (!live) {
      if (!building && G.entrance(p) != null) {
        plan.action = 'enter';
        plan.label = 'Walk to door';
      }
      return plan;
    }
    const dist = range(S.p, p),
      f = G.get(p),
      b = G.beast(p);
    Object.assign(plan, { f, b, terrain: G.groundAt(p) });
    if (building) {
      if (cam.canPlace(p)) {
        plan.action = 'place';
        plan.label = building === 'relocate' ? 'Place here' : 'Build here';
      }
      return plan;
    }
    if (b) {
      const near = dist <= max(1, G.stat('reach'));
      return { ...plan, action: near ? 'attack' : 'near', label: near ? 'Attack' : 'Walk closer' };
    }
    const fixture = Paint.interactive(f);
    const project =
      Restoration.occupies(G, p) &&
      !f &&
      !(S.restorations.ride && S.restorations.sites[S.restorations.ride].p === p);
    const stove = G.lotAt()?.flue === p && G.baseAt()?.stove;
    const strand = dist <= 1 && CoastLife.context(G, p);
    if (fixture || strand || stove || project) {
      plan.onFoot = p !== S.p && G.pass(p);
      if (dist > 1 && !stove) {
        plan.action = 'near';
        plan.label = 'Walk closer';
      } else {
        plan.action = 'use';
        plan.label = stove
          ? 'Stove'
          : strand
            ? 'Examine'
            : project
              ? 'Project'
              : f.pool && !f.items
                ? 'Search'
                : f.items
                  ? 'Open'
                  : f.decor
                    ? 'Examine'
                    : 'Use';
      }
      if (dist <= 1 && !S.haul && G.movable(f) && G.canAlter(p)) plan.move = true;
    } else if (p !== S.p && G.pass(p)) {
      plan.action = 'walk';
      plan.label = 'Walk here';
    } else if (G.needsBoat(p)) {
      plan.action = 'shore';
      plan.label = dist > 1 ? 'Approach shore' : 'Check crossing';
    }
    return plan;
  }
  function buttons(p) {
    const a = order(p);
    const choices = [];
    if (a.action) choices.push(btn('tileOrder:' + p + ':' + a.action, a.label, 'touch-primary'));
    if (a.onFoot) choices.push(btn('tileOrder:' + p + ':walk', 'Walk here'));
    if (a.move) choices.push(btn('tileOrder:' + p + ':move', 'Move'));
    if (!a.action && !building && p !== S.p) choices.push(btn('tileOrder:' + p + ':pin', 'Pin bearing'));
    if (building) choices.push(btn('cancel', 'Cancel'));
    return (
      '<div class="touch-orders">' +
      choices.join('') +
      square('unfocus', 'close', 'Dismiss inspection') +
      '</div>'
    );
  }
  function commit(p, action) {
    if (mode !== 'play' || TileInspector.focused() !== p) return;
    const now = order(p);
    if (
      !action ||
      !(
        action === now.action ||
        (action === 'walk' && now.onFoot) ||
        (action === 'move' && now.move) ||
        (action === 'pin' && !building && !now.action)
      )
    )
      return;
    dismiss();
    stop();
    if (action === 'pin') {
      S.pin = p;
      queueSave();
      return paintHud();
    }
    if (action === 'move') return layoutPanel(p);
    if (action === 'walk' || action === 'near') {
      // A deliberate walk can enter a passable pile or stand on a vehicle.
      // Approaches never auto-search, attack or use an object on arrival.
      const path = G.path(p, action === 'near', true);
      if (!path?.length) return note('No open route on surveyed ground.', 'warn');
      route = path;
      return paintHud();
    }
    clickWorld(p);
  }
  function focus(e, p, arm) {
    if (p < 0) return dismiss();
    const plan = order(p);
    const prior = last;
    const elapsed = e.timeStamp - (prior?.time ?? 0);
    const double =
      arm &&
      prior &&
      elapsed >= 0 &&
      elapsed <= tapWindow &&
      Math.hypot(e.clientX - prior.x, e.clientY - prior.y) <= 24 &&
      TileInspector.focused() === p &&
      Object.keys(plan).every((k) => prior.plan[k] === plan[k]);
    last = null;
    if (double && plan.action && plan.action !== 'attack') return commit(p, plan.action);
    TileInspector.pin(p, e);
    updateTools();
    if (arm) last = { plan, time: e.timeStamp, x: e.clientX, y: e.clientY };
  }
  function start(e) {
    if (mode !== 'play' || e.button !== 0) return;
    if (!direct(e)) {
      setInput(false);
      return;
    }
    if (!e.isPrimary || finger || pinch) {
      dismiss();
      return;
    }
    setInput(true);
    if (route.length || held.length) {
      stop();
      paintHud();
    }
    $('#viewTools').hidden = true;
    updateTools();
    const p = cam.coord(e.clientX, e.clientY);
    finger = { id: e.pointerId, x: e.clientX, y: e.clientY, p, t: e.timeStamp, timer: 0, preview: false };
    if (!last || last.plan.p !== p) last = null;
    finger.timer = setTimeout(() => {
      if (!finger || mode !== 'play' || pinch) return;
      finger.preview = true;
      last = null;
      TileInspector.point(e);
    }, 400);
    world.setPointerCapture(e.pointerId);
  }
  function slide(e) {
    if (finger?.id !== e.pointerId || mode !== 'play') return;
    if (!finger.preview && Math.hypot(e.clientX - finger.x, e.clientY - finger.y) < slop) return;
    clearTimeout(finger.timer);
    finger.preview = true;
    last = null;
    TileInspector.point(e);
  }
  function release(e) {
    if (finger?.id !== e.pointerId) return;
    const down = finger;
    clearTimeout(down.timer);
    finger = null;
    ignoreReleaseClick();
    if (mode !== 'play' || pinch) return dismiss();
    Sound.unlock();
    const tap =
      !down.preview &&
      e.timeStamp - down.t < 400 &&
      Math.hypot(e.clientX - down.x, e.clientY - down.y) < slop;
    focus(e, tap ? down.p : cam.coord(e.clientX, e.clientY), tap);
  }
  function abort(e) {
    if (finger?.id === e.pointerId) dismiss();
  }
  // Step through the ordinary movement loop so hazards, threats, dragging,
  // weather and stamina use the same interruption rules as a walked route.
  function step() {
    if (!repeat || mode !== 'play' || building || document.hidden) return stopPad();
    const q = S.p + Coast.directions[repeat.dir];
    if (!G.visible(q) || !G.pass(q) || G.beast(q)) {
      stopPad();
      if (G.visible(q) && G.needsBoat(q)) G.waterWarning();
      return;
    }
    movingAt = 0;
    route = [q];
    move(tick);
  }
  function padDown(e) {
    const el = e.target.closest('[data-step]');
    if (!el || e.button !== 0 || !e.isPrimary || mode !== 'play' || building || repeat) return;
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    stop();
    dismiss();
    Sound.unlock();
    repeat = { id: e.pointerId, dir: Number(el.dataset.step), el, at: tick + 0.36 };
    el.classList.add('pressed');
    step();
  }
  function padUp(e) {
    if (e.pointerId === repeat?.id) stopPad();
  }
  function pulse() {
    if (repeat && tick >= repeat.at) {
      repeat.at = tick + (Restoration.riding(G) ? 0.12 : 0.165);
      step();
    }
  }
  function handle(k, v, u) {
    if (mode !== 'play') return false;
    if (k === 'tileOrder') {
      commit(Number(v), u);
      return true;
    }
    if (k === 'unfocus') {
      dismiss();
      return true;
    }
    if (k === 'viewTools') {
      stop();
      dismiss();
      $('#viewTools').hidden = !$('#viewTools').hidden;
      paintHud();
      return true;
    }
    if (k === 'viewZoom') {
      last = null;
      setWorldScale(nextWorldScale(Number(v)));
      updateTools();
      return true;
    }
    if (k === 'viewToggle') {
      if (v === 'quiet') {
        S.stealth = !S.stealth;
        queueSave();
      } else if (['markers', 'walkPad'].includes(v)) {
        opts[v] = !opts[v];
        write('options', opts);
        if (v === 'walkPad') $('#viewTools').hidden = true;
      }
      paintHud();
      return true;
    }
    if (TileInspector.focused() != null || !$('#viewTools').hidden) {
      reset();
      dismiss();
    }
    return false;
  }
  function install() {
    setInput(usingTouch);
    document.addEventListener(
      'pointerdown',
      (e) => {
        if (mode !== 'play' && (e.pointerType === 'touch' || e.pointerType === 'pen')) setInput(true);
      },
      true
    );
    world.addEventListener('pointerdown', start);
    world.addEventListener('pointermove', slide);
    world.addEventListener('pointerup', release);
    world.addEventListener('pointercancel', abort);
    world.addEventListener('lostpointercapture', abort);
    world.addEventListener('contextmenu', (e) => {
      if (finger || active()) e.preventDefault();
    });
    const pad = $('#walkPad');
    pad.addEventListener('pointerdown', padDown);
    for (const event of ['pointercancel', 'pointerup', 'lostpointercapture'])
      pad.addEventListener(event, padUp);
    pad.addEventListener('pointermove', (e) => {
      if (repeat?.id === e.pointerId && !repeat.el.contains(document.elementFromPoint(e.clientX, e.clientY)))
        stopPad();
    });
    window.addEventListener('blur', reset);
    window.addEventListener('resize', () => {
      last = null;
      stopPad();
    });
    window.addEventListener('focus', () => {
      if (mode === 'play') updateTools();
    });
  }
  return {
    install,
    active,
    direct,
    synthetic,
    buttons,
    extendToolbar,
    updateTools,
    handle,
    reset,
    dismiss,
    stopPad,
    pulse,
    setInput,
  };
})();
