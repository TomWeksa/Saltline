'use strict';

// Remember the room before the clock advances. A lantern can run flat or
// the stove can go out during the night, after the survivor falls asleep.
const Bedtime = (() => {
  const panel = document.querySelector('#nightfall');
  let scene;

  function windowLabel() {
    const time = G.timeSource() === 'estimate' ? 'Late evening' : '21:00–23:00';
    return tag('Bedtime · ' + time) + (G.bedtime() ? '<b class="good">Bedtime now</b>' : '');
  }
  function name(o) {
    return o.i === 'mug' ? 'Tea in enamel mug' : o.dish || defs[o.i].name;
  }
  // Keep the colour after the simulation consumes the selected serving.
  function brewColour(o) {
    switch (o.dish) {
      case 'Bramble tea': return '#b64451';
      case 'Hot milk':
      case 'Oat drink': return '#fff1bd';
      case 'Kelp broth':
      case 'Kale broth':
      case 'Nettle tea': return '#91983b';
      case 'Honey infusion':
      case 'Hot apple juice': return '#ec9c32';
      default: return '#bf6231';
    }
  }
  // One row per drink and location. Use the most perishable copy first.
  function picker(id, selected = null, taken = []) {
    const carrying = new Set(S.bag);
    const groups = new Map();
    for (const o of G.bedTeas(true)) {
      if (taken.includes(o.n)) continue;
      const label = name(o) + (carrying.has(o) ? ' · Pack' : ' · Storage');
      const group = groups.get(label) || { item: o, count: 0 };
      group.count++;
      if (o.n === selected || (group.item.n !== selected && o.d < group.item.d)) group.item = o;
      groups.set(label, group);
    }
    if (!groups.size) return '';
    let options = '<option value="">No bedtime tea</option>';
    for (const [label, { item, count }] of groups) {
      const effect = Meals.bonuses[Meals.serving(item)][0];
      options += '<option value="' + item.n + '"' + (item.n === selected ? ' selected' : '') + '>' +
        escapedText(label) + (count > 1 ? ' ×' + count : '') + ' · ' + effect + '</option>';
    }
    return '<select id="' + id + '" aria-label="Bedtime drink for eight hours of sleep">' + options + '</select>';
  }
  function selected(id = 'bedTea') {
    return Number(document.getElementById(id)?.value) || null;
  }
  function controls(tea) {
    if (G.restMode() === 'sit') return '';
    const list = picker('bedTea', tea);
    return (
      '<section class="bed-plan">' +
      '<div class="bed-window">' + windowLabel() + '</div>' +
      '<div>Start 8 hours of sleep at bedtime for <b>15% less walking effort</b> until your next sleep.</div>' +
      '<div class="bed-drink"><span class="bed-mug" aria-hidden="true">' +
      picture('mug') + '<i></i><i></i><i></i></span>' +
      (list || '<span>Bring tea or brew a drink for an 8-hour sleep.</span>' + btn('ammo:tea', 'Brew', 'small')) +
      '</div><div class="bed-hint" aria-live="polite"></div></section>'
    );
  }
  function updateTea() {
    const hint = $('.bed-hint');
    if (!hint || !$('#bedTea')) return;
    const tea = G.bedTeas(true).find((o) => o.n === selected());
    const row = $('.bed-drink');
    row.classList.toggle('steaming', !!tea);
    if (tea) row.style.setProperty('--brew', brewColour(tea));
    hint.textContent = tea
      ? 'After 8 hours · ' + Meals.describe(Meals.serving(tea))
      : 'Optional · Drink at bedtime and wake with its bonus after 8 hours.';
  }
  function refresh() {
    const plan = $('.bed-window');
    if (!plan) return;
    plan.innerHTML = windowLabel();
    const header = $('.sleep-panel header .tag');
    if (header) header.textContent = 'Day ' + G.day + ' · ' + when(S.t);
    $('.sleepchoices [data-a="sleep:8"]')?.classList.toggle('on-time', G.bedtime());
  }
  document.addEventListener('change', (e) => {
    if (mode !== 'rest' || e.target.id !== 'bedTea') return;
    updateTea();
    $('.sleepchoices [data-a="sleep:8"]').outerHTML = sleepOption(8);
    const vote = $('#voteTea');
    if (vote) vote.value = e.target.value;
  });

  function capture(hours, serial) {
    const activity = G.restMode();
    if (activity === 'sit') return null;
    const tent = activity === 'bivvy';
    const p = tent ? S.p : G.restBed()[0];
    const cup = serial != null && G.bedTeas(true).find((o) => o.n === serial);
    const lights = new Map();
    const lot = G.lotAt(p);
    const panes = new Map();
    if (lot) {
      // Light in a sash belongs to the evening, even when the last cell
      // or log will be spent by the time the morning snapshot arrives.
      for (const q of lot.tiles) {
        if (lot.windows?.includes(q) || (Coast.y(q) === lot.Y && (Coast.x(q) - lot.X) % 3 === 2))
          panes.set(q, HomeLife.windowLight(G, q));
      }
    }
    // Operating a device during sleep can consume its last fuel or switch
    // it off. Preserve just the local emitters, never a second game world.
    for (const [q, f] of G.nearby(5, p)) {
      const lantern = f.items?.some((o) => o.displaySlot && o.i === 'handlamp' && o.lanternUntil > S.t);
      if (lantern || f.active || f.fireUntil > S.t)
        lights.set(q, { ...f, items: lantern ? f.items.map((o) => ({ ...o })) : f.items });
    }
    const bed = lights.get(p) || G.get(p);
    // The animated cover takes the place of the folded display sprite.
    const bedding = { ...bed, quilt: false, items: bed.items?.filter((o) => o.i !== 'blanket') };
    return {
      bedding,
      p, from: S.p, hours, tent, tea: cup ? name(cup) : '', brew: cup ? brewColour(cup) : '',
      blanket: bed.items?.find((o) => o.i === 'blanket' && o.displaySlot),
      quilt: bed.quilt,
      minute: S.t, climate: G.climate(), lights, panes,
      room: lot && {
        dx: (lot.X - Coast.x(p)) * 32 - 16, dy: (lot.Y - Coast.y(p)) * 32 - 16,
        width: lot.width * 32, height: lot.height * 32,
      },
      outfit: G.appearance(),
    };
  }
  function start(view) {
    if (!view || scene) return;
    // A vote can remain open while another survivor rearranges a room.
    if (Coop.active) {
      const p = G.campAt()?.roll.d ? S.p : G.restBed(view.p)?.[0];
      if (view.from !== S.p || p !== view.p) return;
    }
    stop();
    TileInspector.clear();
    mode = 'sleeping';
    document.body.dataset.mode = mode;
    ui.hidden = hud.hidden = true;
    panel.hidden = false;
    panel.innerHTML = '<div class="night-caption"><div>' +
      tag((view.tent ? 'Under canvas' : 'In the bunk') + ' · ' + view.hours + ' h') +
      '<strong>' + (view.tea ? escapedText(view.tea) : 'Turning in') + '</strong></div>' +
      btn('skipnight', 'Skip', 'small', false, 'Skip bedtime animation') + '</div>';
    scene = cam.night = { view, start: performance.now() / 1000, frame: -1, reduced: opts.reduce };
    cam.resize();
    panel.querySelector('button').focus({ preventScroll: true });
    update(scene.start);
  }
  function cancel() {
    if (!scene) return;
    scene = cam.night = null;
    cam.resize();
    ui.hidden = false;
    panel.hidden = true;
    panel.replaceChildren();
  }
  function end() {
    if (!scene) return;
    const { hours } = scene.view;
    cancel();
    play();
    if (hours === 8 && !Coop.active) {
      const gains = [S.wellRested && 'Well rested · 15% less walking effort', Meals.bonuses[S.meal]?.[0]];
      if (gains.some(Boolean)) note(gains.filter(Boolean).join(' · '), 'good');
    }
  }
  function ease(t, a, b) {
    const k = Math.max(0, Math.min(1, (t - a) / (b - a)));
    return k * k * (3 - 2 * k);
  }
  function update(now) {
    if (!scene) return;
    const { reduced, view } = scene;
    const elapsed = Math.max(0, now - scene.start);
    // The choreography runs at half speed. Flames, weather, and the shared
    // clock keep their usual pace. Reduced motion still uses a brief still.
    const delay = view.tea ? 2.46 : 0;
    const dawn = 4.12 + delay;
    const phase = elapsed / 2;
    if (reduced ? elapsed >= 1.25 : phase >= dawn + 0.95) return end();
    const next = reduced ? 0 : Math.floor(elapsed * 36);
    if (scene.frame === next) return;
    scene.frame = next;
    const previous = scene.t || 0;
    const t = scene.t = reduced ? (view.tea ? 2.24 : 2.04) : phase;
    scene.focus = ease(t, 0, 1.12) * (1 - ease(t, dawn, dawn + 0.95));
    scene.down = ease(t, 1.06 + delay, 1.99 + delay);
    scene.cup = view.tea ? {
      lift: ease(t, 1.22, 1.91) * (1 - ease(t, 2.56, 3.12)),
      tip: ease(t, 1.88, 2.18) * (1 - ease(t, 2.37, 2.61)),
      set: ease(t, 2.97, 3.52),
    } : null;
    if (scene.cup) {
      // Crossing the cue once also handles dropped frames and a resize.
      if (previous < 2 && t >= 2 && t < 2.61) Sound.play('drink');
      if (previous < 3.52 && t >= 3.52 && t < 3.84) Sound.play('mug-down');
    }
    scene.dim = ease(t, dawn - 2.28, dawn - 0.72);
    scene.black = ease(t, dawn - 0.68, dawn - 0.04) * (1 - ease(t, dawn + 0.04, dawn + 0.91));
    scene.waking = t >= dawn;
    cam.draw(now, false, [], reduced);
  }

  // The room, fixture and occupant use the same world pixel grid.
  function occupant(c, n, u, v, seed, occupied) {
    const { t, view } = n;
    if (!occupied) {
      const dx = Coast.x(view.from) - Coast.x(view.p);
      const dy = Coast.y(view.from) - Coast.y(view.p);
      const step = ease(t, 0.09, 0.69);
      const facing = step > 0.84 ? 2 : dx ? (dx < 0 ? 1 : 3) : dy > 0 ? 0 : 2;
      Actors.player(c, u + dx * 32 * (1 - step), v + dy * 32 * (1 - step) + 3 * step,
        facing, t, step > 0 && step < 0.85, '', false, false, view.outfit);
      return;
    }
    Actors.bedtime(c, u, v, n, seed);
  }

  // Cut pools of light out of a blue wash. Keeping this separate from
  // the world preserves the actual pixels of a flame, lit pane or shade
  // as the furniture around it disappears. Reuse one small canvas.
  function nightWash(c, n, w, h, x, y, lights, windows, dark) {
    if (!n.wash) {
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 640 / Math.max(c.canvas.width, c.canvas.height));
      canvas.width = Math.ceil(c.canvas.width * scale);
      canvas.height = Math.ceil(c.canvas.height * scale);
      n.wash = canvas.getContext('2d');
    }
    const m = n.wash;
    const { room } = n.view;
    const exterior = dark * n.focus;
    m.setTransform(m.canvas.width / w, 0, 0, m.canvas.height / h, 0, 0);
    m.clearRect(0, 0, w, h);
    m.globalCompositeOperation = 'source-over';
    m.globalAlpha = 0.72 * exterior;
    m.fillStyle = '#04112a';
    m.fillRect(0, 0, w, h);

    function pool(u, v, radius, strength) {
      if (u < -radius || v < -radius || u > w + radius || v > h + radius) return;
      const falloff = m.createRadialGradient(u, v, 0, u, v, radius);
      falloff.addColorStop(0, '#000');
      falloff.addColorStop(0.24, '#000e');
      falloff.addColorStop(0.63, '#0005');
      falloff.addColorStop(1, '#0000');
      m.globalAlpha = strength;
      m.fillStyle = falloff;
      m.fillRect(u - radius, v - radius, radius * 2, radius * 2);
    }
    if (exterior) {
      m.globalCompositeOperation = 'destination-out';
      if (room) {
        // Keep the threshold at the inside edge of the exterior walls.
        m.globalAlpha = 0.49;
        m.fillRect(x + room.dx + 10, y + room.dy + 10, room.width - 20, room.height - 27);
      }
      pool(x, y - 8, n.view.tent ? 42 : 64, room ? 0.62 : 0.66);
    }
    if (n.dim) {
      m.globalCompositeOperation = 'source-over';
      m.globalAlpha = 0.98 * n.dim;
      m.fillStyle = '#040915';
      m.fillRect(0, 0, w, h);
    }
    if (dark) {
      m.globalCompositeOperation = 'destination-out';
      for (const [u, v, fire] of lights) {
        const pulse = fire && !n.reduced ? Math.sin(14 * n.t) + 0.5 * Math.sin(23 * n.t) : 0;
        const radius = (fire ? 78 + 3 * pulse : 64) * (1 - 0.5 * n.dim);
        pool(u, v, radius, dark * (0.98 - 0.14 * n.dim));
      }
      for (const [u, v, side, strength] of windows)
        pool(u - (side ? 9 : 0), v - (side ? 0 : 9), 43 - 17 * n.dim, dark * strength * 0.74);
    }
    c.drawImage(m.canvas, 0, 0, w, h);
  }

  function shade(c, n, w, h, x, y, lights, windows, dark) {
    c.save();
    if (n.focus) {
      const r = Math.min(w, h);
      const vignette = c.createRadialGradient(x, y - 6, 0.25 * r, x, y - 6, 0.91 * r);
      vignette.addColorStop(0, '#060c1800');
      vignette.addColorStop(1, '#050c1780');
      c.globalAlpha = n.focus;
      c.fillStyle = vignette;
      c.fillRect(0, 0, w, h);
      c.globalAlpha = 1;
    }
    if (!n.waking && (dark || n.dim)) nightWash(c, n, w, h, x, y, lights, windows, dark);
    // Change the clock, weather, and fuel state only behind the blackout.
    if (n.black) {
      c.globalAlpha = n.black;
      c.fillStyle = '#040915';
      c.fillRect(0, 0, w, h);
    }
    c.restore();
  }

  return { controls, selected, picker, updateTea, refresh, capture, start, update, cancel, end, occupant, shade };
})();
