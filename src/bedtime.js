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
      '<div class="bed-drink">' + picture('mug') +
      (list || '<span>Bring tea or brew a drink for an 8-hour sleep.</span>' + btn('ammo:tea', 'Brew', 'small')) +
      '</div><div class="bed-hint" aria-live="polite"></div></section>'
    );
  }
  function updateTea() {
    const hint = $('.bed-hint');
    if (!hint || !$('#bedTea')) return;
    const tea = G.bedTeas(true).find((o) => o.n === selected());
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
      p, from: S.p, hours, tent, tea: cup ? name(cup) : '',
      blanket: bed.items?.find((o) => o.i === 'blanket' && o.displaySlot),
      quilt: bed.quilt,
      minute: S.t, climate: G.climate(), lights,
      outfit: G.appearance(), cloth: Stock.shade(G.equipped('body'))?.tones,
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
    const delay = view.tea ? 1.05 : 0;
    const dawn = 4.12 + delay;
    if (elapsed >= (reduced ? 1.25 : dawn + 0.95)) return end();
    const next = reduced ? 0 : Math.floor(elapsed * 48);
    if (scene.frame === next) return;
    scene.frame = next;
    const t = scene.t = reduced ? (view.tea ? 1.54 : 2.04) : elapsed;
    scene.focus = ease(t, 0, 1.12) * (1 - ease(t, dawn, dawn + 0.95));
    scene.down = ease(t, 1.06 + delay, 1.99 + delay);
    scene.dim = ease(t, dawn - 2.14, dawn - 1.22);
    scene.black = ease(t, dawn - 0.62, dawn - 0.04) * (1 - ease(t, dawn + 0.06, dawn + 0.88));
    scene.waking = t >= dawn;
    cam.draw(now, false, [], reduced);
  }

  // The fixture is already in the world draw list. Its frame, pillow,
  // tent fly and lantern stay in place as Mae gets under the covers.
  function occupant(c, n, u, v, seed, occupied) {
    const { t, view, down } = n;
    const { tent, tea, blanket, quilt } = view;
    const { round, sin } = Math;
    if (!occupied) {
      const dx = Coast.x(view.from) - Coast.x(view.p);
      const dy = Coast.y(view.from) - Coast.y(view.p);
      const step = ease(t, 0.09, 0.69);
      const facing = step > 0.84 ? 2 : dx ? (dx < 0 ? 1 : 3) : dy > 0 ? 0 : 2;
      Actors.player(c, u + dx * 32 * (1 - step), v + dy * 32 * (1 - step) + 3 * step,
        facing, t, step > 0 && step < 0.85, '', false, false, view.outfit);
      return;
    }
    c.save();
    c.translate(u, v);
    if (tent) {
      // Sit behind the rolled flaps. The storm lantern hangs outside.
      c.beginPath();
      c.moveTo(-4, -11);
      c.lineTo(0, -11);
      c.lineTo(6, 1);
      c.lineTo(6, 9);
      c.lineTo(-10, 9);
      c.lineTo(-10, 1);
      c.closePath();
      c.clip();
      c.translate(-2, 6.25);
      c.scale(0.73, 0.73);
    }
    // At close range, four drawing pixels fit into one world pixel.
    c.scale(0.25, 0.25);
    function box(x, y, w, h, colour) {
      c.fillStyle = colour;
      c.fillRect(round(x), round(y), w, h);
    }
    function line(x, y, a, b, width, colour) {
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(a - x), Math.abs(b - y))));
      const d = width >> 1;
      for (let i = 0; i <= steps; i++)
        box(x - d + (a - x) * i / steps, y - d + (b - y) * i / steps, width, width, colour);
    }
    const ink = '#121922', skin = '#eea066', cream = '#f9e8bd';
    const cloth = view.cloth || ['#47252a', '#89332b', '#c95831', '#ef8839', '#ffc067'];
    const sip = tea ? ease(t, 0.97, 1.45) * (1 - ease(t, 1.65, 1.92)) : 0;
    const settle = ease(t, 0.67, 0.98);
    const breath = round(sin(3.25 * t) * (1.6 - down * 0.6));
    const headY = round((tent ? -62 : -89 + 9 * settle) * (1 - down) - 51 * down + 3 * sip) + breath;
    const shoulders = headY + 19;
    const hem = round(-10 - 19 * down + breath);
    // The collar follows the neck as the shoulders settle into the pillow.
    box(-23, shoulders - 3, 46, 4 - shoulders, ink);
    box(-20, shoulders - 3, 40, 3 - shoulders, cloth[1]);
    box(-16, shoulders, 32, 2 - shoulders, cloth[2]);
    box(-1, shoulders, 3, 2 - shoulders, cloth[3]);
    for (const s of [-1, 1]) {
      line(s * 14, shoulders - 2, s * 3, shoulders + 7, 5, cloth[3]);
      line(s * 14, shoulders - 4, s * 3, shoulders + 5, 2, cloth[4]);
    }
    c.save();
    c.translate(round(4 * down), headY);
    c.scale(3.1 - 0.42 * down, 3.1 - 0.56 * down);
    Actors.restingFace(c, 0, 0, down > 0.42 || sip > 0.84);
    c.restore();

    const set = ease(t, 1.85, 2.24);
    const mx = round(11 - 10 * sip + (tent ? 21 : 41) * set);
    const my = round((headY + 34 - 17 * sip) * (1 - set) + (tent ? 6 : 10) * set);
    const hold = tea ? 1 - ease(t, 2.22, 2.45) : 0;
    for (const s of [-1, 1]) {
      const grip = s > 0 ? hold : 0;
      const x = round((s * (11 + 11 * down)) * (1 - grip) + (mx + 10) * grip);
      const y = round((hem - 2) * (1 - grip) + (my + 3) * grip);
      const elbow = Math.max(25, x - 11);
      line(s * 21, shoulders + 4, s * elbow, shoulders + 17, 12, cloth[1]);
      line(s * elbow, shoulders + 16, x, y, 11, cloth[2]);
      line(s * elbow, shoulders + 13, x, y - 3, 3, cloth[3]);
      box(x - 5, y - 3, 10, 8, '#ab573c');
      box(x - 4, y - 4, 9, 6, skin);
      box(x - 3, y - 4, 5, 2, '#ffd18e');
    }

    // A moving folded edge above the bedding already fitted to this tile.
    const tones = [
      ['#24504d', '#3b7669', '#67a089', '#a6c69c'],
      ['#354259', '#526279', '#6f89a1', '#a8c2c6'],
      ['#873a32', '#bc4e35', '#ea7940', '#ffc078'],
    ];
    const base = blanket ? ['#a89277', '#cfb599', '#f6e8c7', '#fff2d0']
      : quilt ? ['#803f34', '#b35d48', '#d9ac70', '#efdcb2'] : tones[tent ? 0 : (seed & 3) % 3];
    const w = tent ? 39 : 38;
    for (let i = -w; i < w; i++) {
      const y = hem + round(3 * sin(i * 0.12 + 1.5) + 2 * Math.abs(i) / w);
      box(i, y, 1, 17 - y, base[1]);
      box(i, y, 1, 2, base[0]);
      box(i, y + 2, 1, 8, base[2]);
      box(i, y + 3, 1, 2, base[3]);
      box(i, y + 10, 1, 2, base[0]);
      if (Math.abs(i) > w - 7 || (i + 1) % 21 === 0) box(i, y + 12, 1, 5 - y, base[0]);
    }
    if (blanket) {
      const y = round(0.58 * hem + 10);
      box(-w, y - 11, w * 2, 26, '#e4bd85');
      box(-w, y - 9, w * 2, 22, '#214366');
      box(-3, y - 7, 6, 5, '#ffcb65');
      box(-1, y - 6, 2, 2, '#214366');
      box(-1, y - 3, 2, 12, cream);
      box(-6, y, 12, 2, cream);
      for (const s of [-1, 1]) {
        line(0, y + 9, s * 8, y + 4, 2, cream);
        box(s * 8 - 1, y + 3, 3, 4, cream);
      }
    } else if (quilt) {
      for (let j = 0; j < 2; j++) for (let i = -2; i <= 2; i++) {
        const y = hem + 13 + j * 13;
        if (y > 12) continue;
        box(i * 15 - 7, y, 14, Math.min(12, 17 - y), (i + j) % 2 ? base[1] : base[2]);
        box(i * 15 - 2, y + 2, 5, 3, cream);
      }
    }
    if (tea) {
      const x = mx, y = my;
      box(x - 9, y + 5, 19, 4, '#15202799');
      box(x + 6, y - 4, 9, 10, cream);
      box(x + 8, y - 2, 5, 6, ink);
      box(x - 8, y - 5, 16, 12, '#a8c6bd');
      box(x - 5, y - 5, 13, 11, '#efe1bf');
      box(x - 9, y - 6, 18, 3, '#294568');
      box(x - 6, y - 5, 12, 1, '#b56334');
      for (let j = 0; j < 17; j++) {
        const sway = sin(t * 5 + j * 0.46) * (1 + j * 0.21);
        box(x + sway, y - 8 - j, 3, 1, j < 8 ? '#fffcebb0' : '#fffceb60');
      }
    }
    c.restore();
  }

  // Let the room fall away before the actual stove, lamp and fire pixels.
  // The switch to the new world time happens underneath the blackout.
  function shade(c, n, w, h, x, y, lights) {
    const { focus, dim, black, waking, t } = n;
    c.save();
    const radius = Math.min(w, h);
    const vignette = c.createRadialGradient(x, y - 6, 0.21 * radius, x, y - 6, 0.79 * radius);
    vignette.addColorStop(0, '#060c1800');
    vignette.addColorStop(1, '#050c17e0');
    c.globalAlpha = focus;
    c.fillStyle = vignette;
    c.fillRect(0, 0, w, h);
    if (!waking && dim) {
      c.globalAlpha = 0.92 * dim;
      c.fillStyle = '#040915';
      c.fillRect(0, 0, w, h);
      for (const [u, v, fire] of lights) {
        if (u < -35 || v < -35 || u > w + 35 || v > h + 35) continue;
        const pulse = fire ? Math.sin(14 * t) + 0.5 * Math.sin(23 * t) : 0;
        const halo = c.createRadialGradient(u, v, 0, u, v, 35 + 2 * pulse);
        halo.addColorStop(0, '#fff5bc');
        halo.addColorStop(0.09, fire ? '#ffb13ada' : '#ffda7ad9');
        halo.addColorStop(0.37, fire ? '#e7602082' : '#e894385f');
        halo.addColorStop(1, '#bb471200');
        c.globalAlpha = dim * (0.84 + pulse * 0.08);
        c.fillStyle = halo;
        c.fillRect(u - 40, v - 40, 80, 80);
      }
    }
    if (black) {
      c.globalAlpha = black;
      c.fillStyle = '#040915';
      c.fillRect(0, 0, w, h);
    }
    c.restore();
  }

  return { controls, selected, picker, updateTea, refresh, capture, start, update, cancel, end, occupant, shade };
})();
