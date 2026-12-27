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
    // Finish the camera move before the first lift. Only the presentation
    // takes longer. Sleep and the serving are handled by the simulation.
    const delay = view.tea ? 2.46 : 0;
    const dawn = 4.12 + delay;
    if (elapsed >= (reduced ? 1.25 : dawn + 0.95)) return end();
    const next = reduced ? 0 : Math.floor(elapsed * 48);
    if (scene.frame === next) return;
    scene.frame = next;
    const previous = scene.t || 0;
    const t = scene.t = reduced ? (view.tea ? 2.24 : 2.04) : elapsed;
    scene.focus = ease(t, 0, 1.12) * (1 - ease(t, dawn, dawn + 0.95));
    scene.down = ease(t, 1.06 + delay, 1.99 + delay);
    pose(scene);
    if (scene.cup) {
      // Crossing the cue once also handles dropped frames and a resize.
      if (previous < 2 && t >= 2 && t < 2.61) Sound.play('drink');
      if (previous < 3.52 && t >= 3.52 && t < 3.84) Sound.play('mug-down');
    }
    scene.dim = ease(t, dawn - 2.14, dawn - 1.22);
    scene.black = ease(t, dawn - 0.62, dawn - 0.04) * (1 - ease(t, dawn + 0.06, dawn + 0.88));
    scene.waking = t >= dawn;
    cam.draw(now, false, [], reduced);
  }

  // The rim anchors both hands and the steam. Keep the lip still against
  // the mouth while the base swings up, then reach out past the quilt.
  function pose(n) {
    const { t, down, view } = n;
    const { tent, tea } = view;
    const lift = tea ? ease(t, 1.22, 1.91) * (1 - ease(t, 2.56, 3.12)) : 0;
    const tip = tea ? ease(t, 1.88, 2.18) * (1 - ease(t, 2.37, 2.61)) : 0;
    const upright = tent ? -62 : -89 + 9 * ease(t, 0.67, 0.98);
    const breath = Math.round(Math.sin(3.25 * t) * (1.6 - down * 0.6));
    n.headY = Math.round(upright * (1 - down) - 51 * down + 4 * lift - 3 * tip) + breath;
    n.hem = Math.round(-10 - 19 * down + breath);
    n.cup = null;
    if (!tea) return;
    const set = ease(t, 2.97, 3.52);
    const lap = tent ? 34 : 44;
    const x = Math.round(5 * (1 - lift) * (1 - set) + (tent ? 22 : 49) * set);
    const y = Math.round((n.headY + lap - (lap - 14) * lift) * (1 - set) +
      (tent ? -10 : -7) * set - 6 * Math.sin(Math.PI * set));
    n.cup = { lift, tip, set, x, y };
  }

  // Project the enamel mug toward the viewer. As the back lip reaches
  // Mae's mouth we lose sight of the liquid and see the blue foot instead.
  function drawMug(c, n, box, line) {
    const { t, cup, view } = n;
    const { x, y, lift, tip, set } = cup;
    const { round, sin } = Math;
    const blue = '#234563', edge = '#111e2c', salt = '#fff3ce';
    const rise = round(8 * tip);
    const bottom = y + 18 - rise;
    const foot = x + round(4 * tip);
    const depth = round(3 * (1 - tip));
    const empty = t >= 2.3;
    if (set) {
      const w = round(7 + 7 * set);
      box(x - w, view.tent ? 9 : 12, 2 * w + 2, 3, '#0e141ca6');
    }
    // Rounded handle with an open centre. The wrist follows its outside edge.
    const handle = y + 4 - round(tip * 2);
    for (const [size, tint] of [[6, edge], [3, '#b2d4d0']]) {
      line(x + 11, handle, x + 18, handle, size, tint);
      line(x + 18, handle, x + 18, bottom - 4, size, tint);
      line(x + 18, bottom - 4, foot + 10, bottom - 4, size, tint);
    }
    // Shift each scanline rather than rotating the pixel grid.
    for (let j = y; j <= bottom; j++) {
      const mid = x + round((foot - x) * (j - y) / (bottom - y));
      const w = j >= bottom - 1 ? 11 : 12;
      box(mid - w, j, w * 2, 1, edge);
      box(mid - w + 1, j, w * 2 - 2, 1, '#89afba');
      box(mid - 8, j, 16, 1, '#edd6a9');
      box(mid - 7, j, 10, 1, salt);
      if (j > y + 4 && j < bottom - 3) box(mid - 6, j, 2, 1, '#fffdf1');
    }
    const base = round(5 * tip);
    box(foot - 10, bottom - base, 20, 2 + base * 2, blue);
    box(foot - 7, bottom - base - 1, 14, 4 + base * 2, blue);
    if (base > 0) {
      box(foot - 8, bottom - base + 1, 16, base * 2, '#5c828e');
      box(foot - 6, bottom - base + 1, 12, base * 2 - 1, '#a7c3bf');
      box(foot - 5, bottom - base + 1, 8, 1, salt);
    }
    box(x - 13, y - 1, 26, 4, edge);
    box(x - 12, y - depth - 1, 24, depth * 2 + 4, blue);
    if (depth) {
      box(x - 10, y - depth, 20, depth * 2 + 1, '#8aaabd');
      box(x - 8, y - depth + 1, 16, depth * 2 - 1, empty ? '#556f78' : view.brew);
      if (!empty) box(x - 5 + round(lift * 3), y + depth - 1, 6, 1, '#ffcf78');
    }
    box(x - 9, y + depth + 1, 7, 1, '#92d2dc');
    // Thumbs turn around the cup as the palms move behind it.
    if (t < 3.01) {
      box(foot - 12, bottom - 6, 6, 5, '#c77549');
      box(foot - 11, bottom - 7, 6, 4, '#ffd18e');
    }
    if (t < 3.58) {
      box(x + 14, handle + 2, 6, 5, '#c77549');
      box(x + 13, handle + 1, 6, 4, '#ffd18e');
    }

    // Small staggered curls peel away to either side of her face. The last
    // wisps disperse as she lowers the empty mug.
    const warmth = 1 - ease(t, 2.35, 3.12);
    if (!warmth) return;
    c.save();
    for (let i = 0; i < 3; i++) {
      const side = i === 1 ? 1 : -1;
      for (let j = 0; j < 21; j++) {
        const phase = i * 2.1 + j * 0.36 - 5.6 * t;
        const drift = side * (4 + 0.13 * j + lift * (4 + j * 0.52)) + (i === 2 ? 4 : 0);
        const px = x + drift + (1.3 + j * 0.12) * sin(phase);
        c.globalAlpha = warmth * (1 - j / 21) * (0.52 + 0.35 * sin(phase * 1.5));
        box(px, y - depth - 2 - j, j < 13 ? 2 : 3, 1, '#fff9d9');
      }
    }
    c.restore();
  }

  // The fixture is already in the world draw list. Its frame, pillow,
  // tent fly and lantern stay in place as Mae gets under the covers.
  function occupant(c, n, u, v, seed, occupied) {
    const { t, view, down, cup, headY, hem } = n;
    const { tent, blanket, quilt } = view;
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
    const sip = cup?.lift || 0;
    const shoulders = headY + 19;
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

    for (const s of [-1, 1]) {
      // One palm cradles the base, the other holds the handle until the
      // mug lands. Each hand returns to its own side of the blanket.
      let x = s * (11 + 11 * down), y = hem - 2;
      if (cup) {
        const grip = 1 - (s < 0 ? ease(t, 2.92, 3.26) : ease(t, 3.52, 3.89));
        x += (cup.x + (s < 0 ? -12 + 4 * cup.tip : 17) - x) * grip;
        y += (cup.y + (s < 0 ? 15 - 8 * cup.tip : 8 - 3 * cup.tip) - y) * grip;
      }
      const elbow = Math.max(25 + 4 * sip, x - 14);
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
    if (cup) drawMug(c, n, box, line);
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
