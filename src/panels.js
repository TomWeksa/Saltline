'use strict';

// Let mouse and keyboard follow the same pane as a swipe. A long press
// on an inventory row and the map's own pan/zoom gestures remain local.
(() => {
  let point;
  const remember = (e) => {
    point = e.pointerType === 'touch' ? null : { x: e.clientX, y: e.clientY };
  };
  document.addEventListener('pointermove', remember, { passive: true, capture: true });
  document.addEventListener('pointerdown', remember, { passive: true, capture: true });
  document.addEventListener(
    'pointerout',
    (e) => {
      if (!e.relatedTarget) point = null;
    },
    true
  );
  window.addEventListener('blur', () => {
    point = null;
  });
  function overflows(el, horizontal) {
    const extent = horizontal ? el.scrollWidth - el.clientWidth : el.scrollHeight - el.clientHeight;
    if (extent < 2 || !el.clientWidth || !el.clientHeight) return false;
    const style = getComputedStyle(el);
    return ['auto', 'scroll'].includes(horizontal ? style.overflowX : style.overflowY);
  }
  function find(target, horizontal, allowRail) {
    if (!(target instanceof Element) || target.closest('#world,#atlas,.dragging,[inert]')) return;
    const root = target.closest('dialog[open],main,#viewTools');
    if (!root || root.hidden) return;
    const modal = document.querySelector('dialog[open]');
    if (modal && !modal.contains(target)) return;
    for (let el = target; el; el = el.parentElement) {
      if (overflows(el, horizontal)) return { el, horizontal };
      if (allowRail && !horizontal && overflows(el, true)) return { el, horizontal: true };
      // A pointer on a heading or fixed action should scroll its own column.
      if (el.matches('.right,.left,dialog,.panel')) {
        const candidates = [
          ...el.querySelectorAll('.scroll,.left,.history,.pack-options,.chart-info'),
        ].filter((node) => overflows(node, horizontal));
        if (candidates.length === 1) return { el: candidates[0], horizontal };
        if (el.matches('.right,.left')) break;
      }
      if (el === root) break;
    }
  }
  const size = (el, horizontal) => (horizontal ? el.clientWidth : el.clientHeight);
  function move(pane, delta) {
    if (pane.horizontal) pane.el.scrollLeft += delta;
    else pane.el.scrollTop += delta;
  }
  document.addEventListener(
    'wheel',
    (e) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !e.cancelable) return;
      const sideways = Math.abs(e.deltaX) > Math.abs(e.deltaY);
      const pane = find(e.target, sideways || e.shiftKey, true);
      if (!pane) return;
      // Keep the browser's native precision and inertia in the normal case.
      if (pane.el.contains(e.target) && pane.horizontal === sideways && !e.shiftKey) return;
      const delta = sideways ? e.deltaX : e.deltaY;
      const factor = e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? size(pane.el, pane.horizontal) : 1;
      e.preventDefault();
      move(pane, delta * factor);
    },
    { passive: false }
  );
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
      if (
        !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'].includes(
          e.key
        )
      )
        return;
      if (e.target.closest?.('input,textarea,select,[contenteditable="true"],[role="slider"]')) return;
      const target = point ? document.elementFromPoint(point.x, point.y) : e.target;
      const horizontal = e.key === 'ArrowLeft' || e.key === 'ArrowRight';
      const pane = find(target, horizontal, !horizontal);
      if (!pane) return;
      const length = size(pane.el, pane.horizontal);
      const direction = ['ArrowUp', 'ArrowLeft', 'PageUp', 'Home'].includes(e.key) ? -1 : 1;
      const step = e.key.startsWith('Arrow')
        ? Math.min(48, Math.ceil(length / 2))
        : e.key.startsWith('Page')
          ? Math.max(30, length - 32)
          : Math.max(pane.el.scrollWidth, pane.el.scrollHeight);
      e.preventDefault();
      e.stopPropagation();
      move(pane, direction * step);
    },
    true
  );
})();
