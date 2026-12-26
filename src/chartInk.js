'use strict';

// Personal ink lives in map coordinates. Only explicit edits reach the save.
// Neither a stroke nor a bearing needs to inspect the terrain beneath it.
const ChartInk = (() => {
  const colors = ['#ffd06d', '#ff837a', '#80e6ac', '#80d9ff', '#f5efdd'];
  const names = ['Amber', 'Coral', 'Mint', 'Sky', 'Chalk'];
  const symbols = [
    ['Return', 'M4 5Q10 10 19 20M20 4Q13 12 5 19'],
    ['Shelter', 'M2 11 12 3 22 11M5 9v11h5v-6h4v6h5V9'],
    ['Supplies', 'M3 7h18v13H3zM3 7l4-4h10l4 4M12 3v8M3 11h18M9 15h6'],
    ['Fishing', 'M7 12C11 5 18 7 22 12Q16 21 7 12ZM7 12 2 7v10zM16 11h.3'],
    ['Danger', 'M12 3 22 20H2zM12 9v4M12 16.5v.2'],
    ['Campfire', 'M6 15Q4 10 10 7L11 2Q18 8 17 12L19 10Q20 13 17 15M4 21l16-5M4 16l16 5'],
  ];
  const paths = symbols.map(([, d]) => new Path2D(d));
  const at = (p) => S.chartInk.marks.find((m) => m.p === p);
  const name = (m) => m.label || symbols[m.icon][0];
  const glyph = (i) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + symbols[i][1] + '"/></svg>';
  const ink = (i) => 'style="--ink:' + colors[i] + '"';
  function button(key, content, label, extra = '') {
    return (
      '<button type="button" data-ink="' +
      key +
      '" title="' +
      label +
      '" aria-label="' +
      label +
      '" ' +
      extra +
      '>' +
      content +
      '</button>'
    );
  }
  function swatches(active) {
    return (
      '<div class="ink-colors" role="group" aria-label="Ink colour">' +
      colors
        .map(
          (_, i) =>
            '<button type="button" data-color="' +
            i +
            '" ' +
            ink(i) +
            ' aria-pressed="' +
            (active === i) +
            '" title="' +
            names[i] +
            '" aria-label="' +
            names[i] +
            '"><i></i></button>'
        )
        .join('') +
      '</div>'
    );
  }
  function compact(ctx, copy, limit) {
    if (ctx.measureText(copy).width <= limit) return copy;
    const chars = Array.from(copy);
    while (chars.length && ctx.measureText(chars.join('') + '…').width > limit) chars.pop();
    return chars.join('') + '…';
  }
  // Symbols stay legible at survey scale. Only add non-overlapping labels
  // when there is room, giving the selected place first choice.
  function markers(ctx, X, Y, scale, width, height) {
    const marks = S.chartInk.marks;
    if (!marks.length) return;
    const r = Math.min(12, Math.max(5, 5 + scale * 1.35));
    const visible = [];
    for (const m of marks) {
      const u = X(m.p),
        v = Y(m.p);
      if (u < -r || v < -r || u > width + r || v > height + r) continue;
      const a = { m, u, v };
      if (m.p === mapSpot) visible.unshift(a);
      else visible.push(a);
    }
    ctx.save();
    ctx.font = '16px Barlow, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = ctx.lineCap = 'round';
    const labels = [];
    for (const { m, u, v } of visible) {
      if ((scale < 3 && m.p !== mapSpot) || (!m.label && m.p !== mapSpot)) continue;
      const txt = compact(ctx, name(m), Math.min(180, width * 0.46));
      const w = ctx.measureText(txt).width + 14;
      const a = Math.max(2, Math.min(width - w - 2, u - w / 2));
      const pad = m.p === mapSpot ? Math.max(20, scale * 0.53 + 5) : r + 5;
      for (const b of [v - pad - 23, v + pad]) {
        if (b < 1 || b + 23 >= height) continue;
        if (labels.some((l) => b < l.b + 25 && b + 25 > l.b && a < l.a + l.w + 3 && a + w + 3 > l.a))
          continue;
        if (visible.some((o) => o.u + r > a && o.u - r < a + w && o.v + r > b && o.v - r < b + 23)) continue;
        labels.push({ a, b, w });
        ctx.fillStyle = '#102023f0';
        ctx.fillRect(a, b, w, 23);
        ctx.fillStyle = colors[m.color];
        ctx.fillText(txt, a + 7, b + 12);
        break;
      }
    }
    for (let i = visible.length - 1; i >= 0; --i) {
      const { m, u, v } = visible[i];
      ctx.save();
      ctx.translate(u, v);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, 2 * Math.PI);
      ctx.fillStyle = '#122325';
      ctx.fill();
      ctx.strokeStyle = colors[m.color];
      ctx.lineWidth = 1.8;
      ctx.stroke();
      if (r < 7) {
        ctx.beginPath();
        ctx.arc(0, 0, 2, 0, 2 * Math.PI);
        ctx.fillStyle = colors[m.color];
        ctx.fill();
      } else {
        ctx.scale(r / 14, r / 14);
        ctx.translate(-12, -12);
        ctx.lineWidth = 2.7;
        ctx.stroke(paths[m.icon]);
      }
      ctx.restore();
    }
    ctx.restore();
  }
  function nearest(pos, scale) {
    let best,
      distance = Math.max(scale * 0.49, Math.min(14, 7 + scale));
    for (const m of S.chartInk.marks) {
      const d = Math.hypot(x(m.p) + 0.5 - pos.x, y(m.p) + 0.5 - pos.y) * scale;
      if (d < distance) {
        best = m;
        distance = d;
      }
    }
    return best;
  }

  // Store a compact line with small bends intact, even for a long gesture.
  function simplify(points) {
    if (points.length <= 512) return points;
    const out = [];
    for (let i = 0; i < 256; ++i) {
      const n = 2 * Math.round((i * (points.length / 2 - 1)) / 255);
      out.push(points[n], points[n + 1]);
    }
    return out;
  }
  function strokePath(points) {
    const path = new Path2D();
    path.moveTo(points[0], points[1]);
    for (let i = 2; i + 3 < points.length; i += 2) {
      const a = points[i],
        b = points[i + 1];
      path.quadraticCurveTo(a, b, (a + points[i + 2]) / 2, (b + points[i + 3]) / 2);
    }
    // A single tap leaves an ink dot.
    path.lineTo(points.at(-2) + (points.length === 2 ? 0.001 : 0), points.at(-1));
    return path;
  }
  const pathsByStroke = new WeakMap();
  function geometry(line) {
    let shape = pathsByStroke.get(line);
    if (!shape) {
      const { points } = line;
      let x0 = Infinity,
        y0 = Infinity,
        x1 = 0,
        y1 = 0;
      for (let i = 0; i < points.length; i += 2) {
        x0 = Math.min(x0, points[i]);
        y0 = Math.min(y0, points[i + 1]);
        x1 = Math.max(x1, points[i]);
        y1 = Math.max(y1, points[i + 1]);
      }
      shape = { path: strokePath(points), x0, y0, x1, y1 };
      pathsByStroke.set(line, shape);
    }
    return shape;
  }
  function attach(atlas, repaint, jump) {
    const tools = $('.ink-tools'),
      dialog = $('#ink-dialog');
    const ctx = atlas.getContext('2d');
    let mode = 'pan',
      color = 0,
      draft = null,
      erased = null,
      restoreLine = null,
      writing = false;
    const waiting = new Set();
    const drawing = () => mode !== 'pan';
    function toolbar() {
      atlas.classList.toggle('inking', mode === 'draw');
      atlas.classList.toggle('erasing', mode === 'erase');
      tools.classList.toggle('drawing', drawing());
      if (!drawing()) {
        const m = at(mapSpot);
        tools.innerHTML =
          button(
            'mark',
            (m ? glyph(m.icon) : svg('pin')) + (m ? 'Edit mark' : 'Mark'),
            m ? 'Edit mark' : 'Mark selected tile',
            ink(m?.color ?? color)
          ) +
          button('draw', svg('pencil') + 'Draw', 'Draw on map') +
          button('list', svg('book') + 'My marks <b>' + S.chartInk.marks.length + '</b>', 'My marks') +
          '<span class="ink-location"></span>' +
          button(
            'here',
            '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7"/><path d="M2 12h5M17 12h5M12 2v5M12 17v5M12 11v2"/></svg>',
            'Centre on me'
          );
        $('.ink-location').textContent = x(mapSpot) + ' / ' + y(mapSpot);
      } else {
        tools.innerHTML =
          swatches(color) +
          button(
            'erase',
            '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 14 14 3l7 7-11 11H8zM7 10l7 7M10 21h12"/></svg><span>Erase</span>',
            'Erase a line',
            'aria-pressed="' + (mode === 'erase') + '"'
          ) +
          button(
            'undo',
            svg('back') + '<span>Undo</span>',
            restoreLine ? 'Restore erased line' : 'Undo last line',
            waiting.size || (!restoreLine && !S.chartInk.strokes.length) ? 'disabled' : ''
          ) +
          '<span class="ink-helper">' +
          (mode === 'erase' ? 'Tap a line to erase it' : 'Drag to draw') +
          '</span>' +
          button('done', svg('check') + 'Done', 'Done');
      }
    }
    function commit(edit, done) {
      const command = { op: 'chart', ...edit };
      const complete = (ok) => {
        if (!atlas.isConnected) return;
        if (!ok) note('Map unchanged. Check the mark and available space.', 'warn');
        done(ok);
      };
      if (Coop.active) {
        if (!Coop.send(command, complete)) complete(false);
      } else {
        const ok = G.chartEdit(command);
        if (ok) queueSave();
        complete(ok);
      }
    }
    function refresh() {
      toolbar();
      $('#destination').innerHTML = chartDestination(mapSpot);
      repaint();
    }
    function openEditor() {
      const p = mapSpot,
        current = at(p);
      let icon = current?.icon ?? 0,
        choice = current?.color ?? color;
      dialog.innerHTML =
        '<form class="ink-form">' +
        '<div class="ink-title"><div>' +
        tag('Chart · ' + x(p) + ' / ' + y(p) + ' · ' + chartBearing(p)) +
        '<h2 id="ink-heading">' +
        (current ? 'Edit mark' : 'Mark this spot') +
        '</h2></div>' +
        button('cancel', svg('close'), 'Cancel') +
        '</div>' +
        '<label for="ink-label">Name</label><input id="ink-label" autocomplete="off" maxlength="44" placeholder="e.g. Spare tools" autofocus>' +
        '<div class="ink-symbols" role="group" aria-label="Symbol">' +
        symbols
          .map(
            ([title], i) =>
              '<button type="button" data-icon="' +
              i +
              '" title="' +
              title +
              '" aria-label="' +
              title +
              '" aria-pressed="' +
              (i === icon) +
              '">' +
              glyph(i) +
              '</button>'
          )
          .join('') +
        '</div>' +
        swatches(choice) +
        '<div class="ink-bottom">' +
        (current ? button('remove', 'Remove', 'Remove mark') : '') +
        '<button class="primary" type="submit">' +
        svg('check') +
        'Save mark</button></div>' +
        '<output role="status"></output></form>';
      const field = $('#ink-label');
      field.value = current?.label ?? '';
      dialog.style.setProperty('--picked', colors[choice]);
      const write = (edit) => {
        if (writing) return;
        writing = true;
        dialog.querySelector('output').textContent = 'Saving…';
        commit(edit, (ok) => {
          writing = false;
          if (!ok) {
            dialog.querySelector('output').textContent = 'Could not save. Check the name or remove a mark.';
            return;
          }
          color = choice;
          dialog.close();
          refresh();
        });
      };
      dialog.onclick = (e) => {
        const el = e.target.closest('button');
        if (!el || writing) return;
        const d = el.dataset;
        if (d.ink === 'cancel') return dialog.close();
        if (d.ink === 'remove') {
          el.dataset.ink = 'confirm';
          el.textContent = 'Remove mark?';
          el.setAttribute('aria-label', 'Confirm removal');
          return;
        }
        if (d.ink === 'confirm') return write({ task: 'remove', p });
        if (d.icon != null || d.color != null) {
          if (d.icon != null) icon = Number(d.icon);
          else choice = Number(d.color);
          dialog.style.setProperty('--picked', colors[choice]);
          for (const b of dialog.querySelectorAll('[data-icon]'))
            b.setAttribute('aria-pressed', +b.dataset.icon === icon);
          for (const b of dialog.querySelectorAll('[data-color]'))
            b.setAttribute('aria-pressed', +b.dataset.color === choice);
        }
      };
      dialog.querySelector('form').onsubmit = (e) => {
        e.preventDefault();
        write({ task: 'mark', p, label: field.value.trim(), icon, color: choice });
      };
      dialog.showModal();
      field.select();
    }
    function openList() {
      const list = [...S.chartInk.marks].sort((a, b) => Coast.dist(a.p, S.p) - Coast.dist(b.p, S.p));
      dialog.innerHTML =
        '<div class="ink-title"><div>' +
        tag('Nearest first · ' + list.length) +
        '<h2 id="ink-heading">My marks</h2></div>' +
        button('cancel', svg('close'), 'Close list') +
        '</div>' +
        (list.length > 6
          ? '<input type="search" aria-label="Find a mark" placeholder="Find a mark" autocomplete="off">'
          : '') +
        '<div class="ink-list scroll">' +
        list
          .map(
            (m) =>
              '<button type="button" data-jump="' +
              m.p +
              '" ' +
              ink(m.color) +
              '>' +
              glyph(m.icon) +
              '<span>' +
              escapedText(name(m)) +
              tag(chartBearing(m.p) + ' · ' + x(m.p) + ' / ' + y(m.p)) +
              '</span>' +
              svg('next') +
              '</button>'
          )
          .join('') +
        (list.length ? '' : '<p>Select a place on the chart, then choose <b>Mark</b> to save it here.</p>') +
        '</div><p class="ink-empty" hidden>No matching marks.</p>';
      const filter = dialog.querySelector('input');
      if (filter)
        filter.oninput = () => {
          let count = 0;
          for (const el of dialog.querySelectorAll('[data-jump]')) {
            el.hidden = !el.textContent.toLowerCase().includes(filter.value.trim().toLowerCase());
            if (!el.hidden) count++;
          }
          dialog.querySelector('.ink-empty').hidden = !!count;
        };
      dialog.onclick = (e) => {
        const el = e.target.closest('button');
        if (!el) return;
        dialog.close();
        if (el.dataset.jump != null) jump(Number(el.dataset.jump));
      };
      dialog.showModal();
    }
    dialog.addEventListener('keydown', (e) => e.stopPropagation());
    dialog.addEventListener('cancel', (e) => {
      if (writing) e.preventDefault();
    });
    dialog.addEventListener('close', () => {
      if (atlas.isConnected) atlas.focus({ preventScroll: true });
    });
    function cancel() {
      draft = null;
      erased = null;
    }
    function undo() {
      if (waiting.size) return;
      if (restoreLine) return addLine(restoreLine);
      const last = S.chartInk.strokes.at(-1);
      if (last) removeLine(last, false);
    }
    function removeLine(line, allowRestore = true) {
      if (waiting.size) return;
      waiting.add(line);
      commit({ task: 'erase', id: line.id }, (ok) => {
        if (ok) restoreLine = allowRestore ? { color: line.color, points: line.points } : null;
        waiting.delete(line);
        toolbar();
        repaint();
      });
    }
    function addLine(line) {
      waiting.add(line);
      commit({ task: 'draw', ...line }, (ok) => {
        if (ok) restoreLine = null;
        waiting.delete(line);
        toolbar();
        repaint();
      });
    }
    tools.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      cancel();
      if (b.dataset.color != null) {
        mode = 'draw';
        color = Number(b.dataset.color);
      } else
        switch (b.dataset.ink) {
          case 'mark':
            return openEditor();
          case 'list':
            return openList();
          case 'here':
            return jump(S.p);
          case 'draw':
            mode = 'draw';
            break;
          case 'erase':
            mode = mode === 'erase' ? 'draw' : 'erase';
            break;
          case 'undo':
            undo();
            break;
          case 'done':
            mode = 'pan';
            break;
        }
      toolbar();
      repaint();
      atlas.focus({ preventScroll: true });
    };

    function lines(left, top, scale, x0, y0, x1, y1) {
      ctx.save();
      ctx.translate(left, top);
      ctx.scale(scale, scale);
      ctx.lineCap = ctx.lineJoin = 'round';
      const stroke = (line, path) => {
        ctx.strokeStyle = '#102528bf';
        ctx.lineWidth = 4.4 / scale;
        ctx.stroke(path);
        ctx.strokeStyle = colors[line.color];
        ctx.lineWidth = 2.4 / scale;
        ctx.stroke(path);
      };
      const pad = 3 / scale;
      for (const line of S.chartInk.strokes) {
        const shape = geometry(line);
        if (shape.x0 > x1 + pad || shape.x1 < x0 - pad || shape.y0 > y1 + pad || shape.y1 < y0 - pad)
          continue;
        stroke(line, shape.path);
      }
      for (const line of waiting) if (!line.id) stroke(line, geometry(line).path);
      if (draft?.points.length) stroke(draft, strokePath(draft.points));
      ctx.restore();
    }
    function extend(pos, scale) {
      if (!draft) return;
      const a = Math.round(16 * Math.max(0, Math.min(W, pos.x))) / 16;
      const b = Math.round(16 * Math.max(0, Math.min(G.world.height, pos.y))) / 16;
      const points = draft.points;
      if (points.length && Math.hypot(a - points.at(-2), b - points.at(-1)) * scale < 1.7) return;
      points.push(a, b);
    }
    function begin(pos, scale) {
      cancel();
      if (pos.x < 0 || pos.x >= W || pos.y < 0 || pos.y >= G.world.height) return;
      if (mode === 'draw') {
        draft = { color, points: [] };
        extend(pos, scale);
      }
      if (mode === 'erase') {
        ctx.save();
        ctx.resetTransform();
        ctx.lineWidth = 20 / scale;
        ctx.lineJoin = ctx.lineCap = 'round';
        erased = S.chartInk.strokes.findLast((line) =>
          ctx.isPointInStroke(geometry(line).path, pos.x, pos.y)
        );
        ctx.restore();
      }
    }
    function release(pos, scale) {
      if (draft) {
        extend(pos, scale);
        const line = { color: draft.color, points: simplify(draft.points) };
        draft = null;
        addLine(line);
      } else if (erased) removeLine(erased);
      cancel();
      repaint();
    }
    function exit() {
      if (!drawing()) return false;
      cancel();
      mode = 'pan';
      toolbar();
      repaint();
      return true;
    }
    toolbar();
    return { drawing, begin, extend, release, cancel, lines, toolbar, undo, exit };
  }
  return { colors, at, name, nearest, markers, attach };
})();
