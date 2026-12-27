'use strict';

// One action commits the whole order. The visual work scene has no game
// clock of its own, and skipping it never changes a job’s result.
const Work = (() => {
  const panel = document.getElementById('work');
  const rhythms = {
    hammer: [0.72, 'Hammering', 'Fastening'],
    saw: [0.82, 'Sawing', 'Trimming'],
    stitch: [0.85, 'Stitching', 'Binding'],
    stir: [1.05, 'Cooking', 'Simmering'],
    dig: [1.04, 'Digging', 'Sifting'],
    weld: [0.93, 'Joining', 'Finishing'],
    turn: [0.76, 'Fitting', 'Tightening'],
  };
  let current = null;
  let pending = null;

  function delayMessage(kind, message) {
    // Keep completion sounds in sync with the last frame. Warnings, injuries
    // and inventory overflow still surface immediately.
    if (!pending || !['craft', 'goal', 'repair', 'loot'].includes(kind)) return false;
    pending.push([kind, message]);
    return true;
  }
  function shared(job, command, back) {
    if (current || pending) return;
    const screen = mode;
    Coop.send(command, (ok, reply) => {
      if (mode !== screen) return;
      if (!ok) {
        if (screen === 'craft' && command.task === 'craft')
          recipeList(false, selected, currentTab, true, false, null, selected === command.key ? command.count : 1);
        return;
      }
      run(job, () => true, back, null, reply.busy);
    });
  }
  function run(job, action, back, command = null, duration = null) {
    if (command && Coop.active) return shared(job, command, back);
    if (current || pending) return;
    const before = S.t;
    const messages = [];
    let ok;
    if (job) pending = messages;
    try {
      ok = action();
    } finally {
      pending = null;
    }
    if (!ok) return;
    if (building) {
      building = '';
      buildingLot = null;
      cam.build = '';
      cam.buildTiles = [];
    }
    if (finish()) return;
    if (!job) return back();

    // Match the animation to the actual batch, including the host's
    // choice in co-op and items set down when the inventory is full.
    if (job.craft) {
      const ids = S.lastCraft?.ids || [];
      if (ids.length > 1) job.name += ' × ' + ids.length;
      const id = ids[0];
      let made = G.item(id);
      if (!made && id) {
        for (const p of [S.p, ...Coast.neighbours(S.p)]) {
          const f = G.get(p);
          if (f?.k === 'pile') made = f.items.find((o) => o.n === id);
          if (made) break;
        }
      }
      if (made?.i === job.icon) job.colour = made.colour;
    }
    stop();
    TileInspector.clear();
    const minutes = S.t - before;
    // Only genuinely timed activities (e.g. running a generator) can
    // occupy a crew member after the server has accepted the action.
    const skippable = !duration;
    let seconds = 2;
    if (duration) seconds = max(2, duration / 1000);
    else if (minutes && !opts.reduce) seconds = min(10, max(2, 1.65 + minutes * 0.135));
    const elapsed = duration ? ceil(seconds) + ' sec' : minutes ? minutes + ' min' : '';
    const side = x(S.p) > x(job.p) ? -1 : 1;
    const left = job.p - side,
      right = job.p + side;
    if (G.pass(right, false) && !G.pass(left, false)) job.side = -side;
    else job.side = side;
    const cycles = max(2, round((0.78 * seconds) / rhythms[job.kind][0]));
    current = {
      ...job,
      back,
      skippable,
      seconds,
      cycles,
      messages,
      previous: mode,
      started: performance.now() / 1000,
      progress: 0,
      phase: 0,
      struck: -1,
      stage: -1,
    };
    mode = 'work';
    document.body.dataset.mode = mode;
    hud.hidden = ui.hidden = true;
    panel.innerHTML =
      '<div class="work-caption">' +
      picture(job.colour ? { i: job.icon, colour: job.colour } : job.icon) +
      '<div class="work-detail"><div class="work-note">' +
      '<span>' +
      escapedText(job.site) +
      '</span>' +
      (elapsed ? '<span>' + elapsed + '</span>' : '') +
      '</div>' +
      '<h2>' +
      escapedText(job.name) +
      '</h2></div>' +
      (skippable ? btn('skipwork', 'Skip' + key('Esc'), 'small') : '') +
      '<div class="work-track"><span></span></div>' +
      '<div class="work-stage" aria-live="polite"></div></div>';
    panel.hidden = false;
    current.meter = panel.querySelector('.work-track span');
    current.caption = panel.querySelector('.work-stage');
    panel.querySelector('button')?.focus({ preventScroll: true });
    cam.work = current;
    cam.resize();
    update(current.started);
  }

  function end() {
    const old = current;
    if (!old) return;
    current = cam.work = null;
    panel.hidden = true;
    panel.replaceChildren();
    ui.hidden = false;
    mode = old.previous;
    document.body.dataset.mode = mode;
    cam.resize();
    cam.draw(tick, false, [], opts.reduce);
    old.back();
    for (const [kind, message] of old.messages) effect(kind, message);
  }
  function update(time) {
    const j = current;
    if (!j) return;
    const t = max(0, (time - j.started) / j.seconds);
    if (t >= 1) return end();
    if (j.painted && time - j.painted < 1 / (opts.reduce ? 10 : 40)) return;
    j.painted = time;
    const stroke = min(1, max(0, (t - 0.08) / 0.8)) * j.cycles;
    j.phase = opts.reduce ? 0.56 : stroke % 1;
    j.progress = t;
    j.meter.style.transform = 'scaleX(' + t + ')';
    const stage = t < 0.09 ? 0 : t < 0.62 ? 1 : t < 0.9 ? 2 : 3;
    if (stage !== j.stage) {
      j.stage = stage;
      j.caption.textContent = stage === 0 ? 'Preparing' : stage === 3 ? 'Complete' : rhythms[j.kind][stage];
    }
    const struck = floor(stroke - 0.5);
    if (struck > j.struck) {
      if (!opts.reduce) Sound.play('work-' + j.kind);
      j.struck = struck;
    }
    cam.draw(time, false, [], opts.reduce);
  }

  function technique(id, at) {
    if (at === 'Fire') return 'stir';
    if (at === 'Mill' || id === 'plank') return 'saw';
    const d = defs[id];
    if (
      at === 'Loom' ||
      d?.cat === 'Bags' ||
      d?.cat === 'Wear' ||
      ['cord', 'rope', 'cloth', 'tape', 'line', 'lure', 'tent', 'net', 'bed', 'loom'].includes(id)
    )
      return 'stitch';
    if (
      [
        'radio',
        'laptop',
        'phone',
        'circuit',
        'cell',
        'charger',
        'battery',
        'solar',
        'relay',
        'heater',
        'machinery',
        'coil',
        'panel',
        'dynamo',
        'accumulator',
        'cable',
        'wire',
      ].includes(id)
    )
      return 'weld';
    if (
      ['Still', 'Dryer'].includes(at) ||
      ['motor', 'parts', 'rotor', 'windmill', 'mill', 'pump', 'trap'].includes(id)
    )
      return 'turn';
    if (['staff', 'handle', 'bow', 'spear', 'club', 'bat', 'fence', 'table', 'chair'].includes(id))
      return 'saw';
    if (id === 'garden') return 'dig';
    return 'hammer';
  }
  function craft(n, serials = null, count = 1) {
    const recipe = plans[n];
    if (!recipe) return;
    const { i, at } = recipe;
    const free = at === 'Hand' && (defs[i].use || ['Aid', 'Food'].includes(defs[i].cat));
    let job = null;
    if (!free) {
      const station = G.stationTile(at, count);
      // A hand project can use a work surface without making it a requirement.
      const surface =
        station == null
          ? G.nearby(3).find(
              ([q, f]) => (f.k === 'table' || f.action === 'bench') && G.lotAt(q) === G.lotAt()
            )?.[0]
          : null;
      const p = station ?? surface ?? S.p;
      const site =
        station == null && surface == null
          ? at === 'Bench'
            ? 'Tool roll'
            : 'Field craft'
          : G.lotAt(p)?.flue === p && at === 'Fire'
            ? 'Flue stove'
            : Paint.here(G, p);
      job = {
        p,
        site,
        name: Meals.recipe(recipe)?.[0] || defs[i].name,
        icon: i,
        kind: technique(i, at),
        vessel: Meals.needs(recipe) ? Meals.vessel(G)?.i : null,

        at,
        craft: true,
        field: station == null && surface == null,
      };
    }
    // The whole order owns one animation, even when each run makes several items.
    const filter = currentTab;
    run(
      job,
      () => G.craft(n, serials, count),
      () => IngredientChoice.complete(n, filter),
      { op: 'work', task: 'craft', key: n, parts: serials, count }
    );
  }
  function build(k, p, lot, serials = null) {
    const [name, icon] = structures[k];
    const job = {
      p,
      site: 'Build · ' + (G.lotAt(p)?.label || 'Outdoors'),
      name,
      icon,
      kind: technique(k),
      assemble: true,
    };
    run(job, () => G.build(k, p, lot, serials), play, {
      op: 'work',
      task: 'build',
      key: k,
      p,
      indoor: !!lot,
      parts: serials,
    });
  }
  function base(op, back) {
    const lot = G.lotAt();
    const task = G.basePlans(lot)[op];
    if (!lot || !task) return;
    const nearest = (tiles) => tiles.sort((a, b) => range(S.p, a) - range(S.p, b))[0];
    const gaps = lot.tiles.filter((q) => G.roofGap(q));
    const gap = nearest(gaps.filter((q) => !G.get(q))) ?? nearest(gaps);
    const wall = nearest(lot.tiles.filter((q) => G.world.ground[q] === 'h'));
    const p = { roof: gap, shutters: nearest([...lot.gates]), insulation: wall, stove: lot.flue }[op] ?? S.p;
    const job = ['claim', 'stoke'].includes(op)
      ? null
      : {
          p,
          site: lot.label,
          name: task.name,
          icon: task.icon,
          shell: op,
          kind: op === 'stove' ? 'turn' : op === 'clear' ? 'dig' : op === 'insulation' ? 'stitch' : 'hammer',
        };
    run(job, () => G.fitBase(op), back, { op: 'work', task: 'base', key: op });
  }
  function improve(p, back) {
    const f = G.get(p);
    const k = G.fittingKind(f);
    const next = Stock.improvements[k];
    if (!next) return;
    run(
      { p, site: 'Upgrade', name: next[0], icon: structures[k][1], kind: technique(k), upgrade: true },
      () => G.improve(p),
      back,
      { op: 'work', task: 'improve', p }
    );
  }
  function generator(p, repair) {
    run(
      {
        p,
        site: 'Generator',
        name: repair ? 'Repair generator' : 'Charge battery bank',
        icon: repair ? 'parts' : 'charcoal',
        kind: repair ? 'weld' : 'turn',
        upgrade: true,
      },
      () => (repair ? G.repairGenerator(p) : G.runGenerator(p)),
      () => (G.get(p) ? passage(p) : play()),
      { op: 'work', task: 'generator', p, repair }
    );
  }
  function dig() {
    run(
      { p: S.p, site: Coast.labels[G.ground] || 'Shore', name: 'Dig for bait', icon: 'bait', kind: 'dig' },
      () => G.dig(),
      shore,
      { op: 'work', task: 'dig' }
    );
  }

  // Draw in the same 32 pixel coordinate system as the rest of the coast.
  // Points along the near edge of the worktop meet the tool on the downstroke.
  function paint(c, job, u, v, time, fixture) {
    const { kind, phase, side } = job;
    const t = opts.reduce ? 0.94 : job.progress;
    const f = G.get(job.p);
    const built = min(1, max(0, (t - 0.07) / 0.8));
    const stage = min(1, floor(built * 8) / 8);
    const soil = kind === 'dig',
      hot = kind === 'stir' || job.at === 'Forge' || job.at === 'Kiln';
    const height = soil ? 4 : job.field ? 0 : job.at === 'Fire' ? -6 : job.craft ? -7 : -3;
    const metal = kind === 'weld' || job.at === 'Forge' || kind === 'turn';
    const impact = (phase + 0.5) % 1;
    const striking = !opts.reduce && t > 0.08 && t < 0.88;
    const ink = '#101a1d',
      gold = '#ffbf68',
      steel = '#9cad9f',
      pine = '#c1844e';
    const px = (x, y, w = 1, h = 1, col = ink) => {
      c.fillStyle = col;
      c.fillRect(round(x), round(y), w, h);
    };
    function rod(x, y, X, Y, col, width = 1) {
      const steps = max(1, abs(X - x), abs(Y - y));
      for (let i = 0; i <= steps; i++)
        px(x + ((X - x) * i) / steps, y + ((Y - y) * i) / steps, width, width, col);
    }
    const { sin, cos, PI, abs } = Math;
    function glow(x, y, r, col) {
      const g = c.createRadialGradient(x, y, 1, x, y, r);
      g.addColorStop(0, col);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      px(x - r, y - r, r * 2, r * 2, g);
    }
    function plank(x, y, w) {
      px(x, y, w, 5);
      px(x + 1, y + 1, w - 2, 3, '#905637');
      px(x + 1, y + 1, w - 2, 1, '#ecba72');
      px(x + 4, y + 2, max(1, floor(w * 0.45)), 1, pine);
      px(x + 2, y + 2, 1, 1, ink);
      px(x + w - 3, y + 2, 1, 1, ink);
    }

    c.save();
    c.translate(u, v);
    // Keep the rest of the room visible at the edge of the task light.
    const shade = c.createRadialGradient(-side * 12, -6, 19, -side * 12, -6, 96);
    shade.addColorStop(0, '#0712150a');
    shade.addColorStop(0.6, '#0c1a20a0');
    shade.addColorStop(1, '#061116ce');
    px(-u, -v, c.canvas.width, c.canvas.height, shade);
    glow(-4 * side, -5, 41, hot ? '#ff972c67' : '#ffeab62b');
    if (job.assemble && f) {
      const rise = f.k === 'windmill' ? 70 : 42;
      if (built < 1) {
        // Runners, diagonal braces, cross members, fasteners, then cladding.
        plank(-15, 3, 31);
        if (!soil) {
          for (const dx of [-11, 10]) {
            const h = 6 + round(min(1, stage * 3) * 17);
            px(dx, 5 - h, 4, h);
            px(dx + 1, 6 - h, 2, h - 1, metal ? steel : pine);
          }
          if (stage >= 0.125) rod(-10, 2, 10, -15, metal ? '#5c726e' : '#965a35', 3);
          if (stage >= 0.25) plank(-13, -15, 27);
        }
      }
      c.save();
      if (built < 1) {
        c.beginPath();
        c.rect(-34, 12 - round(rise * built), 68, rise + 15);
        c.clip();
      }
      fixture(c, f, 0, 0, Coast.hash(job.p), time, S.t);
      c.restore();
    }
    c.scale(side, 1);
    if (job.shell === 'roof') {
      // The tarpaulin is pulled over the split, one batten at a time.
      px(-14, -14, 30, 24);
      px(-13, -13, 28, 21, '#2f4445');
      for (let i = 0; i < 7; i++) {
        const dx = i * 4 - 13;
        px(dx, -13, 1, 21, '#819286');
        if (i / 7 < built) {
          px(dx, -13, 4, 21, '#3a6966');
          px(dx, -13, 1, 21, '#7faa92');
          px(dx + 1, 5, 2, 1, gold);
        } else if (i > 1 && i < 6) {
          px(dx, -10 + (i % 3), 4, 11 + (i % 2), '#08161d');
          px(dx, -6, 2, 3, '#49819c');
        }
      }
      plank(-15, -14, 32);
      plank(-15, 4, 32);
    } else if (['insulation', 'shutters'].includes(job.shell)) {
      px(-15, -20, 32, 25);
      for (let i = 0; i < 5; i++) {
        if (i / 5 < built) plank(-14, 1 - i * 5, 30);
        else px(-14, 1 - i * 5, 30, 4, '#3b4d4c');
      }
      if (stage > 0.5) rod(-10, 2, 12, -16, '#f2b173', 2);
    } else if (soil && built < 1) {
      const w = 5 + round(7 * built);
      px(-w, 0, w * 2, 8, '#5b3b27');
      px(1 - w, -2, w * 2 - 3, 8, '#332421');
      px(3 - w, 0, w * 2 - 6, 4, '#181c19');
      for (let i = 0; i < 6 + built * 10; i++) {
        const a = Coast.hash(99 + i);
        px(w + (a % 6) - 2, 6 - ((a >> 4) & 7), 3, 2, i % 2 ? '#b98353' : '#8d5832');
      }
    } else if (job.field) {
      px(-14, -7, 31, 18);
      px(-13, -6, 29, 16, '#435652');
      px(-12, -5, 26, 1, '#91a78c');
      for (let a = 0; a < 3; a++) plank(-10, 6 - 4 * a, 22);
    }
    c.translate(0, height);
    if (kind === 'stir') {
      for (let i = 0; i < 6; i++) {
        const h = round(3 + 2 * sin(time * 13 + i * 8));
        px(i * 3 - 10, 7 - h, 3, h, i % 2 ? gold : '#e36f24');
      }
      if (job.vessel === 'pan') {
        // Iron skillet, long handle and brass ferrule above the coals.
        px(7, -3, 13, 3, ink);
        px(11, -4, 11, 3, '#753f2c');
        px(11, -4, 9, 1, '#d79653');
        px(10, -4, 2, 4, gold);
        px(-11, -3, 22, 5, ink);
        px(-9, 2, 18, 2, ink);
        px(-10, -3, 20, 2, steel);
        px(-9, -2, 18, 2, '#603c2d');
        px(-8, 0, 16, 1, '#546162');
        for (let i = 0; i < 4; i++) {
          px(i * 4 - 8, -3 - round(sin(time * 5 + i)), 3, 2, i % 2 ? '#f4c279' : '#b46436');
          px(i * 4 - 8, -7 - round(3 * sin(time * 4 + i)), 1, 1, '#ffeab1');
        }
      } else {
        px(-10, -3, 18, 8);
        px(-8, 4, 14, 2);
        px(-13, -2, 24, 2, ink);
        px(-9, -1, 16, 4, '#405257');
        px(-9, -1, 3, 3, '#718183');
        px(-10, -4, 18, 2, steel);
        px(-8, -4, 14, 2, '#b9692e');
        for (let i = 0; i < 5; i++)
          px(i * 3 - 8, -4 - round(sin(time * 6 + i)), 2, 1, i % 2 ? '#ecac61' : '#9fbe77');
      }
    } else if (job.craft && built < 1) {
      if (kind === 'saw') {
        const travel = round(12 * built);
        plank(-14 + travel, -1, 33);
        px(1, -1, 1, 4);
        if (job.at === 'Mill') {
          for (let i = 0; i < 14; i++) {
            const a = time * 9 + (i * PI) / 7;
            px(7 + 6 * cos(a), 6 * sin(a) - 3, 2, 2, steel);
          }
          for (let d = -5; d <= 5; d++) {
            const w = round(Math.sqrt(30 - d * d));
            px(8 - w, d - 2, w * 2, 1, '#546976');
          }
          px(7, -3, 3, 3, gold);
        }
      } else if (kind === 'stitch') {
        px(-11, -2, 24, 8);
        const cloth = Stock.shade(job.colour)?.tones;
        px(-10, -1, 22, 6, cloth?.[2] || '#527568');
        px(-10, -1, 22, 2, cloth?.[3] || '#86a98d');
        for (let i = 0; i < 9 * built; i++) px(-9 + i * 2, 3, 1, 1, '#f6d595');
        px(10, -5, 5, 7, '#713e2c');
        px(11, -5, 3, 5, gold);
      } else {
        px(-9, -2, 19, 6);
        px(-8, -1, 17, 3, metal ? '#50716e' : '#86674d');
        for (let i = 0; i < 4; i++) {
          px(-7 + i * 4, 0, 2, 1, i / 4 < built ? gold : ink);
          if (i / 4 < built) px(-7 + i * 4, -3, 3, 2, steel);
        }
      }
    }
    // Set the new item on the surface for the finished pose.
    if (job.craft && t > 0.75) {
      const size = round(8 + 12 * min(1, (t - 0.75) / 0.13));
      px(-6, 1, 16, 2, '#0a1517ac');
      c.save();
      c.scale(side, 1);
      Icons.draw(c, job.icon, 2 * side - floor(size / 2), 3 - size, size / 32, job.colour);
      c.restore();
    }
    if (job.upgrade) {
      px(-10, 2, 21, 5);
      px(-9, 3, 19, 2, '#556363');
      for (let n = 0; n < 5; n++) px(-8 + 4 * n, 3, 2, 2, n / 5 < built ? '#9ae6bf' : '#815434');
    }
    c.restore();
    const working = opts.reduce || (t > 0.06 && t < 0.9);
    const outfit = G.appearance();
    if (working) Actors.work(c, u - side * 23, v + height + 3, side > 0 ? 1 : 3, kind, phase, t, outfit);
    else Actors.player(c, u - side * 25, v + 4, side > 0 ? 1 : 3, time, false, '', false, false, outfit);
    c.save();
    c.translate(u, v + height);
    c.scale(side, 1);
    if (hot) {
      for (let i = 0; i < 8; i++) {
        const age = (time * 0.58 + i * 0.127) % 1;
        const dx = -6 + (i % 4) * 3 + sin(age * 7 + i) * 2 + age * 6;
        c.globalAlpha = 0.8 * (1 - age);
        px(dx, -6 - age * 22, 2 + round(3 * age), 2, '#f5edde');
        px(dx + 2, -8 - age * 22, 2, 2, '#e4ece7');
      }
      c.globalAlpha = 1;
    }
    if (striking && impact < 0.48 && !['stir', 'stitch'].includes(kind)) {
      const a = impact / 0.48;
      if (metal && a < 0.32)
        glow(-3, -1, kind === 'weld' ? 17 : 9, kind === 'weld' ? '#89e7ff9a' : '#ffce6699');
      // Ejected chips follow short ballistic arcs. Tool phase never samples
      // the world RNG, so skipping the animation cannot change the next roll.
      for (let i = 0; i < (metal ? 12 : 7); i++) {
        const seed = Coast.hash(i + job.p + job.struck * 79);
        const dx = -3 + a * ((seed % 32) - 9),
          dy = -1 - a * (10 + ((seed >>> 5) % 32)) + a * a * 32;
        const col = metal
          ? i % 2
            ? '#fff6c1'
            : '#ff9b43'
          : soil
            ? i % 2
              ? '#d89555'
              : '#785033'
            : '#ffd496';
        if (dy < 8) px(dx, dy, metal ? 1 : 2, 1, col);
      }
    }
    c.restore();
  }

  return {
    get skippable() {
      return !!current?.skippable;
    },
    shared,
    custom: run,
    craft,
    build,
    base,
    improve,
    generator,
    dig,
    update,
    paint,
    end,
    delayMessage,
  };
})();
