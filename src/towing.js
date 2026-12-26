'use strict';

// A short press inspects the piece. An intentional drag lifts one object
// and enters the same placement mode as G. A failed drop leaves it in tow.
const FurnitureDrag = (() => {
  let grab = null;
  function cancel() {
    if (!grab) return;
    if (grab.active) {
      ignoreReleaseClick();
      TileInspector.clear();
    }
    const { id, active } = grab;
    grab = null;
    if (active && world.hasPointerCapture(id)) world.releasePointerCapture(id);
  }
  function start(e) {
    if (!e.isPrimary) return cancel();
    if (mode !== 'play' || building || e.button !== 0 || route.length) return;
    const q = cam.coord(e.clientX, e.clientY);
    if (q < 0 || !G.visible(q)) return;
    // A first swipe is a free inspection. Select the fixture, then drag
    // it or choose Move. A piece already in tow is ready to drag.
    if (TouchWorld.direct(e) && !S.haul && TileInspector.focused() !== q) return;
    if (S.haul ? q !== S.p && q !== S.haul.trail : G.moveBlock(q)) return;
    grab = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      q,
      start: e.timeStamp,
      active: false,
      load: S.haul,
    };
  }
  function movePointer(e) {
    if (!grab || grab.id !== e.pointerId) return;
    if (mode !== 'play' || !e.buttons || pinch) return cancel();
    if (!grab.active) {
      // A settled press belongs to inspection, even over movable furniture.
      if (e.timeStamp - grab.start >= 400) return cancel();
      if (Math.hypot(e.clientX - grab.x, e.clientY - grab.y) < (TouchWorld.direct(e) ? 16 : 10)) return;
      if (building || grab.load !== S.haul) return cancel();
      if (Coop.active && !S.haul) {
        grab.active = true;
        const drag = grab;
        world.setPointerCapture(e.pointerId);
        Coop.send({ op: 'haul', p: drag.q }, (ok) => {
          if (!ok || !S.haul || mode !== 'play') return cancel();
          unload();
          if (drag.destination != null) placeFixture(drag.destination);
        });
        return;
      }
      if (!S.haul && (!G.haulFixture(grab.q) || finish())) return cancel();
      if (!S.haul) return cancel();
      grab.active = true;
      world.setPointerCapture(e.pointerId);
      unload();
    }
    if (Coop.active && grab.active && !S.haul) return;
    if (building !== 'relocate') return cancel();
    e.preventDefault();
    TileInspector.point(e);
  }
  function release(e) {
    if (!grab || grab.id !== e.pointerId) return;
    if (Coop.active && grab.active && !S.haul && document.elementFromPoint(e.clientX, e.clientY) === world)
      grab.destination = cam.coord(e.clientX, e.clientY);
    const drop = grab.active && mode === 'play' && building === 'relocate';
    const p = drop && cam.coord(e.clientX, e.clientY);
    cancel();
    if (!drop) return;
    e.preventDefault();
    if (document.elementFromPoint(e.clientX, e.clientY) === world) placeFixture(p);
  }
  function install() {
    world.addEventListener('pointerdown', start);
    world.addEventListener('pointermove', movePointer);
    world.addEventListener('pointerup', release);
    world.addEventListener('pointercancel', cancel);
    world.addEventListener('lostpointercapture', cancel);
    world.addEventListener('pointerleave', () => {
      if (grab && !grab.active) cancel();
    });
    window.addEventListener('blur', cancel);
  }
  return { install, cancel };
})();

// Walk the real route first. A blocked route, a threat or an explicit stop
// interrupts the order. Revalidate the site after travelling before unloading.
function carryTo(p) {
  if (!S.haul || !cam.canPlace(p))
    return note('Choose clear explored ground. Keep doors and exits open.', 'warn');
  const path = G.path(p, true, true);
  if (!path?.length) return note('No safe route to that spot.', 'warn');
  const load = S.haul;
  building = '';
  play();
  cam.dropTarget = p;
  Trail.start(p, true);
  route = path;
  goal = () => {
    cam.dropTarget = null;
    if (Coop.active) {
      if (S.haul?.source !== load.source) return;
      return Coop.send({ op: 'setDown', p }, (ok) => (ok ? play() : unload()));
    }
    if (S.haul !== load) return;
    if (G.setDown(p)) {
      if (!finish()) play();
    } else unload();
  };
  paintHud();
}
