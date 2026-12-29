'use strict';

// Press to inspect, release to hide, double-click or double-tap to act.
// Touch can also select an action from the toolbar without a timed gesture.
const TouchWorld = (() => {
  const tapWindow = 440;
  const slop = 12;
  let finger = null,
    last = null,
    repeat = null;
  let usingTouch = matchMedia('(pointer: coarse)').matches;

  const direct = (e) => e.pointerType === 'touch' || e.pointerType === 'pen' || !!opts.tapMode;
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
      !opts.walkPad || !!building || !!finger || !$('#viewTools').hidden || TileInspector.focused() != null;
    $('#toolbar [data-a="viewTools"]')?.setAttribute('aria-expanded', String(!$('#viewTools').hidden));
  }
  function cancelContact() {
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
    const strand = CoastLife.focus(G, p);
    if (fixture || strand || stove || project) {
      plan.onFoot = p !== S.p && G.autoPass(p);
      if (dist > 1 && !stove) {
        plan.action = 'near';
        plan.label = 'Walk closer';
      } else {
        plan.action = 'use';
        plan.label = G.isHearth(f)
          ? G.fireRemaining(p)
            ? 'Tend fire'
            : 'Light fire'
          : stove
            ? 'Stove'
            : strand
              ? CoastLife.label(G, p) || 'Examine'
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
      if (G.travelHazard(p)) {
        plan.action = 'edge';
        plan.label = dist > 1 ? 'Walk to edge' : 'Check crossing';
      } else {
        plan.action = 'walk';
        plan.label = 'Walk here';
      }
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
    if (!building && ['w', 'm'].includes(a.terrain) && range(S.p, p) <= 1 && CoastLife.ready(G))
      choices.push(btn('cast', 'Fish'));
    if (a.onFoot) choices.push(btn('tileOrder:' + p + ':walk', 'Walk here'));
    if (a.move) choices.push(btn('tileOrder:' + p + ':move', 'Move'));
    if (!a.action && !building && p !== S.p) choices.push(btn('tileOrder:' + p + ':pin', 'Pin bearing'));
    if (building) choices.push(btn('cancel', 'Cancel'));
    if (!choices.length) return '';
    return (
      '<div class="touch-orders">' +
      choices.join('') +
      square('unfocus', 'close', 'Dismiss tile actions') +
      '</div>'
    );
  }
  function commit(p, action) {
    if (mode !== 'play') return;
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
      if (Coop.active) return Coop.send({ op: 'pin', p });
      S.pin = p;
      queueSave();
      return paintHud();
    }
    if (action === 'move') return layoutPanel(p);
    if (action === 'walk' || action === 'near') {
      // A deliberate walk can enter a passable pile or stand on a vehicle.
      // Approaches never auto-search, attack or use an object on arrival.
      const path = G.path(p, action === 'near', true);
      if (!path?.length) return note('No safe route on surveyed ground.', 'warn');
      Trail.start(p, action === 'near');
      route = path;
      return paintHud();
    }
    clickWorld(p);
  }
  function focus(e, p, arm) {
    if (p < 0) return dismiss();
    const touch = direct(e);
    const plan = order(p);
    const prior = last;
    const elapsed = e.timeStamp - (prior?.time ?? 0);
    const double =
      arm &&
      prior &&
      elapsed >= 0 &&
      elapsed <= tapWindow &&
      Math.hypot(e.clientX - prior.x, e.clientY - prior.y) <= 24 &&
      prior.touch === touch &&
      Object.keys(plan).every((k) => prior.plan[k] === plan[k]);
    last = null;
    if (touch) {
      if (double && plan.action && plan.action !== 'attack') return commit(p, plan.action);
      TileInspector.pin(p, e);
      updateTools();
    } else {
      // Keep the placement ghost and keyboard target, with no tooltip.
      TileInspector.point(e, false);
      if (double) return clickWorld(p);
    }
    if (arm) last = { plan, time: e.timeStamp, x: e.clientX, y: e.clientY, touch };
  }
  function start(e) {
    if (mode !== 'play' || e.button !== 0) return;
    if (!e.isPrimary || finger || pinch) {
      dismiss();
      return;
    }
    setInput(direct(e));
    if (route.length || held.length) {
      stop();
      paintHud();
    }
    $('#viewTools').hidden = true;
    const p = cam.coord(e.clientX, e.clientY);
    finger = { id: e.pointerId, x: e.clientX, y: e.clientY, p, t: e.timeStamp, moved: false };
    if (!last || last.plan.p !== p) last = null;
    world.setPointerCapture(e.pointerId);
    TileInspector.point(e);
    updateTools();
  }
  function slide(e) {
    if (finger?.id !== e.pointerId || mode !== 'play') return;
    if (!(e.buttons & 1)) return dismiss();
    if (Math.hypot(e.clientX - finger.x, e.clientY - finger.y) >= slop) {
      finger.moved = true;
      last = null;
    }
    TileInspector.point(e);
  }
  function release(e) {
    if (finger?.id !== e.pointerId) return;
    const down = finger;
    finger = null;
    ignoreReleaseClick();
    if (mode !== 'play' || pinch || document.elementFromPoint(e.clientX, e.clientY) !== world)
      return dismiss();
    TileInspector.clear();
    Sound.unlock();
    const p = cam.coord(e.clientX, e.clientY);
    const tap =
      !down.moved &&
      p === down.p &&
      e.timeStamp - down.t < 400 &&
      Math.hypot(e.clientX - down.x, e.clientY - down.y) < slop;
    focus(e, p, tap);
  }
  function abort(e) {
    if (finger?.id === e.pointerId) dismiss();
  }
  // Step through the ordinary movement loop so hazards, threats, dragging,
  // weather and stamina use the same interruption rules as a walked route.
  function step() {
    if (!repeat || mode !== 'play' || building || document.hidden) return stopPad();
    if (Coop.walking) return;
    const q = S.p + Coast.directions[repeat.dir];
    if (!G.visible(q) || !G.pass(q) || G.beast(q)) {
      stopPad();
      if (G.visible(q) && G.isHearth(G.get(q))) return interact(q);
      if (G.visible(q) && G.needsBoat(q)) G.waterWarning();
      return;
    }
    movingAt = 0;
    Trail.start(q, false, true);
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
      if (TileInspector.focused() === Number(v)) commit(Number(v), u);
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
        if (Coop.active) return Coop.send({ op: 'quiet' });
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
