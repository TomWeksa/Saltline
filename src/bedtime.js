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
    const p = tent ? S.p : G.near('bed', 1)[0];
    const base = G.baseAt(p);
    const air = HomeLife.air(G, p);
    const lamp = air?.light || G.nearby(tent ? 1 : 4, p).some(([q, f]) =>
      G.lotAt(q) === G.lotAt(p) && (f.k === 'lamp' ||
        f.items?.some((o) => o.displaySlot && o.i === 'handlamp' && o.d && o.lanternUntil > S.t))
    );
    const cup = serial != null && G.bedTeas(true).find((o) => o.n === serial);
    return {
      hours, tent, lamp, tea: cup ? name(cup) : '',
      blanket: G.get(p)?.items?.some((o) => o.i === 'blanket' && o.displaySlot),
      fire: G.fireMinutes(p, 2, S.t, false) > 0,
      stove: base?.heatUntil > S.t,
      heater: G.heaterAt(p),
      curtains: !!air?.curtain,
      outside: !G.lotAt(p),
      night: G.night, weather: G.weather,
      cloth: Stock.shade(G.equipped('body'))?.tones,
    };
  }
  function start(view) {
    if (!view || scene) return;
    stop();
    TileInspector.clear();
    mode = 'sleeping';
    document.body.dataset.mode = mode;
    ui.hidden = hud.hidden = true;
    panel.hidden = false;
    panel.innerHTML = '<canvas width="240" height="136" aria-hidden="true"></canvas>' +
      '<div class="night-caption"><div>' +
      tag((view.tent ? 'Under canvas' : 'In the bunk') + ' · ' + view.hours + ' h') +
      '<strong>' + (view.tea ? escapedText(view.tea) : 'Turning in') + '</strong></div>' +
      btn('skipnight', 'Skip', 'small', false, 'Skip bedtime animation') + '</div>';
    const c = panel.querySelector('canvas').getContext('2d');
    scene = { view, c, start: performance.now() / 1000, frame: -1, reduced: opts.reduce };
    panel.querySelector('button').focus({ preventScroll: true });
    update(scene.start);
  }
  function cancel() {
    if (!scene) return;
    scene = null;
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
  function update(now) {
    if (!scene) return;
    const { reduced, view, c } = scene;
    const t = Math.max(0, now - scene.start);
    if (t >= (reduced ? 1.25 : 4.7)) return end();
    const next = reduced ? 0 : Math.floor(t * 24);
    if (scene.frame === next) return;
    scene.frame = next;
    panel.style.opacity = reduced ? 1 : Math.min(1, 0.35 + 3 * t);
    draw(c, view, reduced ? (view.tea ? 0.55 : 2.15) : t);
  }

  // A 240 by 136 pixel cutaway. Integer spans keep the folds, silhouettes
  // and reflected light sharp when the canvas is scaled to the window.
  function draw(c, v, t) {
    const ink = '#101821', shadow = '#19232c', timber = '#633f35', brass = '#db9251';
    const { sin, cos, floor, round, PI } = Math;
    const ease = (a, b) => {
      const k = Math.max(0, Math.min(1, (t - a) / (b - a)));
      return k * k * (3 - 2 * k);
    };
    function box(x, y, w, h, colour) {
      c.fillStyle = colour;
      c.fillRect(round(x), round(y), round(w), round(h));
    }
    function line(x, y, a, b, colour, size = 1) {
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(x - a), Math.abs(y - b))));
      for (let j = 0; j <= n; ++j) box(x + (a - x) * j / n, y + (b - y) * j / n, size, size, colour);
    }
    function glow(x, y, radius, centre, edge = '#e4550c00') {
      const g = c.createRadialGradient(x, y, 0, x, y, radius);
      g.addColorStop(0, centre);
      g.addColorStop(1, edge);
      box(x - radius, y - radius, radius * 2, radius * 2, g);
    }
    function disc(x, y, radius, colour) {
      for (let j = -radius; j <= radius; ++j) {
        const width = floor(Math.sqrt(radius * radius - j * j));
        box(x - width, y + j, width * 2 + 1, 1, colour);
      }
    }
    const tent = v.tent, field = v.outside || tent;
    const wet = ['storm', 'rain', 'snow'].includes(v.weather);
    const dark = v.night || wet;
    const sky = c.createLinearGradient(0, 0, 0, 75);
    sky.addColorStop(0, dark ? '#0c182e' : '#35577a');
    sky.addColorStop(1, dark ? '#537284' : '#eca97e');
    box(0, 0, 240, 136, sky);
    if (!wet) {
      for (let j = 0; j < 37; j++)
        box((j * 37) % 237, j * j % 37 + 2, 1, 1, j % 3 ? '#b4d9df' : '#f5efc2');
      glow(137, 29, 29, '#fff6c54a', '#efeab700');
      disc(137, 29, 7, '#f4e7bb');
      box(123, 32, 30, 1, '#88a7b9a6');
    }
    for (let j = 0; j < 240; j++) {
      const h = round(47 + sin(j / 17) * 5 + cos(j / 10) * 2 + sin(j / 2));
      box(j, h, 1, 32, '#263f54');
    }
    box(0, 51, 240, 38, '#284956');
    for (let j = 0; j < 70; j++) {
      const y = 51 + j * 7 % 29;
      const x = (37 * j + 2 * sin(j + t * 1.8)) % 235;
      box(x, y, 2 + j % 8, 1, Math.abs(x - 134) < 9 ? '#c2c5ad' : '#527888');
    }
    for (const x of [14, 39, 67, 87, 174, 189, 210, 228]) {
      const height = 39 + (x % 7) * 5;
      for (let j = 0; j < height; ++j) {
        const n = floor(j / 4) - (7 - j % 8) * 0.4;
        if (n > 0) box(x - n, 82 - height + j, n * 2, 1, '#122a32');
      }
    }
    if (wet) {
      const snow = v.weather === 'snow';
      for (let j = 0; j < 145; ++j) {
        const x = (j * 23 + (snow ? sin(t + j) * 3 : -t * 18) + 240) % 240;
        const y = (j * 19 + t * (snow ? 12 : 65) * (1 + j % 3 / 4)) % 86;
        if (snow) box(x, y, 1, 1, '#f5f2d9');
        else line(x, y, x - 1, y + 4, '#b9d2d54f');
      }
    }

    if (!field) {
      // Stained pine wall, recessed sash, faded curtains and a book shelf.
      for (let j = 0; j <= 90; j += 9) {
        for (const [x, w] of j >= 18 && j < 63 ? [[0, 96], [164, 76]] : [[0, 240]]) {
          box(x, j, w, 9, shadow);
          box(x, j + 1, w, 8, j % 2 ? '#413537' : '#44383a');
          box(x, j + 1, w, 1, '#60433b');
          for (let d = x + 5; d < x + w - 13; d += 23) box(d, j + 3 + (d + j) % 4, 8, 1, '#312b32');
        }
      }
      for (const x of [7, 87, 164, 226]) {
        box(x, 0, 9, 91, '#261f28');
        box(x + 2, 0, 2, 91, '#694b3c');
      }
      box(92, 12, 77, 6, ink);
      box(96, 18, 68, 3, '#172735');
      box(119, 18, 3, 45, shadow);
      box(150, 18, 3, 45, shadow);
      box(96, 41, 68, 2, shadow);
      box(90, 62, 82, 6, '#281f29');
      box(90, 62, 82, 2, '#b3734b');
      if (v.curtains) for (let j = 0; j < 49; j++) {
        const w = 10 + round(Math.abs(j - 32) / 4);
        for (const x of [93, 168 - w]) {
          box(x, 15 + j, w, 1, '#683a33');
          box(x + 3, 15 + j, 3, 1, '#9a5843');
          if (j === 32) box(x, 15 + j, w, 2, brass);
        }
      }
      box(46, 34, 36, 4, '#1e2029');
      box(46, 33, 36, 1, '#ae734d');
      for (let j = 0; j < 5; ++j) {
        const h = 8 + j * 7 % 6;
        box(49 + j * 4, 33 - h, 3, h, ['#895345', '#537176', '#a27b55'][j % 3]);
        box(49 + j * 4, 32 - h + 4, 3, 1, '#d39961');
      }
    }
    box(0, 86, 240, 50, field ? '#142328' : '#241e27');
    for (let j = 86; j < 134; j += 7) {
      box(0, j, 240, 1, field ? '#263238' : '#5d3e34');
      for (let k = 0; k < 8; ++k) box((j * 13 + k * 37) % 237, j + k % 5 + 1, 14, 1, '#101922');
    }
    if (tent) {
      for (let j = 0; j < 104; ++j) {
        const left = 124 - floor(j * 0.7), right = 119 + floor(j * 0.93);
        box(0, j, left, 1, '#2b3937');
        box(right, j, 240 - right, 1, '#37413a');
        for (const edge of [left - 7, right]) {
          box(edge, j, 7, 1, '#a35a33');
          box(edge + 3, j, 2, 1, '#d18d47');
        }
      }
      for (let j = 0; j < 4; j++) {
        line(120, 0, -90 + j * 32, 99, '#4b5341', 3);
        line(120, 0, 234 + j * 31, 96, '#202f32', 3);
      }
      line(119, 0, 38, 112, ink, 2);
      line(119, 0, 221, 109, ink, 2);
    }
    const warm = v.fire || v.stove || v.heater || v.lamp;
    if (warm) glow(v.lamp ? 38 : 177, 74, 135, '#ff872146');
    glow(132, 33, 64, '#93b9d729', '#83c9fd00');

    // Headboard, striped mattress and a plump pillow.
    box(33, 108, 136, 6, '#0b121b');
    if (!tent) {
      for (const [x, h] of [[38, 50], [158, 35]]) {
        box(x, 113 - h, 8, h, ink);
        box(x + 1, 113 - h, 6, h - 2, timber);
        box(x + 1, 113 - h, 2, h - 3, '#ad7047');
        box(x - 1, 111 - h, 10, 2, brass);
      }
      box(46, 93, 113, 12, timber);
      box(46, 94, 112, 2, '#b8784f');
      box(46, 103, 112, 3, ink);
    }
    const drop = tent ? 9 : 0;
    c.save();
    c.translate(0, drop);
    box(42, 88, 117, 9, '#827163');
    box(42, 86, 117, 6, '#c0b294');
    for (let x = 45; x < 158; x += 6) box(x, 88, 1, 7, '#705551');
    box(45, 75, 31, 12, '#b89d80');
    box(48, 73, 26, 9, '#ead2a9');
    box(51, 72, 13, 2, '#f4e0bc');
    box(49, 82, 25, 2, '#d2b995');

    // The hips stay under the covers as the torso pivots onto the pillow.
    const sip = v.tea ? ease(0.05, 0.52) * (1 - ease(0.84, 1.2)) : 0;
    const down = v.tea ? ease(1.48, 2.36) : ease(0.5, 1.7);
    const angle = down * 1.29;
    const headX = 88 - 31 * sin(angle), headY = 80 - 31 * cos(angle);
    const cloth = v.cloth || ['#743829', '#9f442b', '#c06434', '#e7873c', '#efb654'];
    const breath = sin(t * 3) * 0.7;
    const sx = 88 - 16 * sin(angle), sy = 82 - 16 * cos(angle) + breath;
    line(sx - 9, sy - 6, 81, 77, ink, 16);
    line(sx - 8, sy - 5, 82, 78, cloth[1], 14);
    line(sx - 6, sy - 6, 84, 78, cloth[2], 10);
    disc(headX - 3, headY - 1, 11, '#291f26');
    disc(headX + 1, headY, 9, '#bc6947');
    disc(headX + 3, headY - 1, 8, '#efad76');
    disc(headX - 5, headY - 6, 7, '#492a29');
    disc(headX - 11, headY - 4, 5, '#36242c');
    box(headX - 10, headY - 9, 8, 2, '#834838');
    box(headX - 6, headY - 10, 15, 5, '#512f2c');
    box(headX - 2, headY - 10, 9, 1, '#a0603c');
    box(headX - 5, headY - 6, 5, 8, '#492a29');
    box(headX + 9, headY, 3, 2, '#efad76');
    box(headX + 5, headY - 2, down > 0.45 || sip > 0.85 ? 4 : 2, down > 0.45 || sip > 0.85 ? 1 : 3, ink);
    box(headX + 6, headY + 4, 3, 1, '#9a4a38');
    box(headX - 3, headY, 3, 3, '#e39861');
    const set = ease(1.05, 1.7);
    const mx = 107 - 6 * sip + 9 * set, my = 63 - 11 * sip + 31 * set;
    const hx = v.tea && t < 1.73 ? mx - 5 : sx + 11, hy = v.tea && t < 1.73 ? my + 4 : sy + 4;
    line(sx - 5, sy - 3, sx + 4, sy + 5, cloth[1], 7);
    line(sx + 4, sy + 5, hx - 3, hy - 2, cloth[3], 6);
    box(hx - 1, hy - 1, 5, 4, '#e8a471');
    const tuck = 86 - 19 * down;
    for (let j = 0; j < 29; j++) {
      const x = round(tuck + Math.sin(j * 0.25) * 2);
      const w = 156 - x;
      const y = 74 + j + round(breath * (1 - j / 30));
      const tone = v.blanket ? ['#b44c36', '#7a3431', '#512933'] : ['#467074', '#30505c', '#233946'];
      box(x, y, w, 1, tone[j < 5 ? 0 : j < 18 ? 1 : 2]);
      box(x, y, 5, 1, v.blanket ? '#d47c4b' : '#729388');
      box(x + 6, y, 2, 1, v.blanket ? '#ecc38a' : '#9fb8a0');
      if (j === 5 || j === 21) box(x + 8, y, w - 8, 1, '#161c274a');
    }
    if (v.blanket) {
      box(87, 74, 22, 29, '#e7c895');
      box(89, 74, 18, 29, '#1c4152');
      const cream = '#fae7b1';
      box(97, 82, 2, 14, cream);
      box(94, 86, 8, 1, cream);
      disc(98, 82, 2, cream);
      box(98, 82, 1, 1, ink);
      for (const s of [-1, 1]) {
        line(97, 95, 97 + s * 6, 91, cream, 2);
        box(97 + s * 6, 90, 2, 3, cream);
      }
    }
    if (v.tea) {
      // The mug lands on a low wooden box. Steam curls up through the glow.
      box(108, 102, 24, 12, ink);
      box(109, 102, 22, 10, timber);
      box(107, 101, 26, 2, brass);
      box(117, 105, 6, 3, '#372b2c');
      box(mx + 4, my + 1, 4, 5, '#d2baa0');
      box(mx + 4, my + 2, 3, 3, shadow);
      box(mx - 4, my, 9, 7, '#f1debd');
      box(mx - 4, my + 1, 2, 6, '#86a7a6');
      box(mx - 5, my - 1, 11, 2, '#32516d');
      box(mx - 3, my - 1, 7, 1, '#b06436');
      for (let j = 0; j < 11; ++j) {
        c.globalAlpha = (11 - j) / 17;
        box(mx + sin(t * 6 + j * 0.59) * (1 + j / 7), my - 3 - j, 2, 1, '#fffae0');
      }
      c.globalAlpha = 1;
    }
    c.restore();

    // Keep the sources on a separate light pass. The room darkens first,
    // then the last ember lingers for just over a second before it fades.
    if (v.stove) {
      box(195, 0, 10, 72, ink);
      box(197, 0, 2, 70, '#42424a');
      box(183, 65, 34, 39, ink);
      box(180, 63, 40, 3, '#5d5350');
      box(187, 69, 26, 30, '#572e28');
      for (const x of [186, 210]) box(x, 98, 4, 11, ink);
    }
    if (v.heater) {
      const x = v.stove || v.fire ? 19 : 187;
      box(x, 86, 23, 22, ink);
      box(x + 1, 87, 21, 17, '#594241');
      box(x + 3, 88, 3, 2, '#7ca291');
    }
    if (v.lamp) {
      line(31, 0, 31, 41, ink, 2);
      box(26, 40, 12, 19, '#422e29');
      box(23, 41, 18, 3, ink);
      box(24, 58, 16, 3, ink);
    }
    if (v.fire) {
      for (let j = 0; j < 11; j++) {
        const a = j * PI * 2 / 11;
        disc(187 + cos(a) * 17, 108 + sin(a) * 4, 3, '#555250');
      }
      line(173, 103, 197, 109, '#472729', 4);
      line(178, 108, 196, 103, timber, 4);
    }
    function dim(amount) {
      c.globalAlpha = amount;
      box(0, 0, 240, 136, '#060d16');
      c.globalAlpha = 1;
    }
    dim(0.94 * ease(2.03, 3.0));
    const light = 1 - ease(3.65, 4.58);
    const flicker = sin(13 * t) + 0.6 * sin(21 * t);
    c.globalAlpha = light;
    if (v.lamp) {
      glow(32, 50, 56, '#ffd65bb3');
      glow(32, 51, 26, '#ffb62b9c');
      box(25, 43, 14, 1, '#ffc363');
      box(27, 45, 10, 12, '#ffab34');
      box(29, 46, 6, 10, '#ffefad');
      box(26, 57, 12, 1, brass);
      box(39, 64, 1, 22, '#a15b3b');
    }
    if (v.heater) {
      const x = v.stove || v.fire ? 19 : 187;
      glow(x + 12, 97, 40, '#ff5523ad');
      for (let j = 0; j < 6; ++j) box(x + 3 + j * 3, 92, 1, 10, '#ff914a');
    }
    function flame(x, y, height) {
      glow(x, y - 6, 63 + flicker * 3, '#ff7d16ad');
      glow(x, y - 6, 22, '#ffb02abd');
      for (let j = -10; j <= 10; j++) {
        const h = round((height - Math.abs(j)) * (0.75 + 0.22 * sin(9 * t + j * 0.78)));
        if (h < 1) continue;
        box(x + j, y - h, 1, h, '#fb5e1d');
        box(x + j, y - h * 0.65, 1, h * 0.65, '#ffbc36');
        if (Math.abs(j) < 6) box(x + j, y - h * 0.28, 1, h * 0.28, '#fff3a2');
      }
      for (let j = 0; j < 6; j++) {
        const a = (t * 22 + j * 12) % (height + 5);
        box(x + 9 * sin(j * 12 + a / 9), y - 6 - a, 1, 1, '#ffd063');
      }
    }
    if (v.stove) {
      flame(200, 95, 19);
      for (let x = 192; x < 211; x += 4) box(x, 74, 1, 22, '#35272a');
    }
    if (v.fire) flame(187, 106, 23);
    c.globalAlpha = 1;
    const shade = c.createRadialGradient(120, 74, 65, 120, 70, 129);
    shade.addColorStop(0, '#060d1600');
    shade.addColorStop(1, '#060d16d8');
    box(0, 0, 240, 136, shade);
    dim(ease(4.1, 4.65));
  }

  return { controls, selected, picker, updateTea, refresh, capture, start, update, cancel, end };
})();
