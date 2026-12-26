'use strict';

// A recipe panel owns one preview. The dialog edits a private draft. Only
// serials leave the panel, so the model can check them again before crafting.
const IngredientChoice = (() => {
  let current, manual, batch;
  function reset() {
    current = manual = batch = null;
  }
  function selected(r, stock = G.stock()) {
    return G.ingredients(r.req, null, stock, manual && manual.key === r.k ? manual.ids : null);
  }
  function serials(key) {
    return current && current.recipe.k === key && current.ids ? current.ids.slice() : null;
  }

  // Both the immediate field action and the last frame of a work scene
  // arrive here, after the authoritative survivor snapshot has changed.
  function complete(key, filter) {
    reset();
    if (S.lastCraft?.key === key) batch = S.lastCraft;
    recipeList(false, key, filter, true);
    $('.left .sel')?.scrollIntoView({ block: 'nearest' });
    const detail = $('.right .scroll');
    if (detail) detail.scrollTop = 0;
  }

  const justMade = (key) => !!batch && batch.key === key;
  function output(key) {
    if (!justMade(key)) return [];
    const ids = new Set(batch.ids);
    const made = (o) => o.i === plans[key].i && ids.has(o.n);
    const pieces = S.bag.filter(made).map((o) => ({ o }));
    if (pieces.length < ids.size) {
      for (const p of [S.p, ...Coast.neighbours(S.p)]) {
        const pile = G.openStorage(p);
        if (pile?.k === 'pile') {
          for (const o of pile.items) if (made(o)) pieces.push({ o, p });
        }
      }
    }
    return pieces;
  }

  function controls({ o, p }) {
    const d = defs[o.i],
      action = 'craftresult:' + o.n + ':';
    if (d.use) return supplyControl(o, action + 'use');
    if (p != null) return btn(action + 'pile', 'View pile');
    if (G.isBag(o)) return btn('openbag:' + o.n, 'Open bag');
    if (['radio', 'laptop', 'phone'].includes(o.i)) return btn('radio', 'Open radio');
    if (o.i === 'rod') return btn('shore', 'Fishing');
    if (CoastLife.placing(o.i)) return btn('coastPlace:' + o.n, 'Set ' + d.name.toLowerCase() + '…');
    if (o.i === 'tent') return btn('campmenu:' + o.n, 'Pitch tent…');
    if (o.i === 'trap') return btn('facility:net', 'Build snare');
    if (!d.slot || d.slot === 'tool') return btn('gear:' + o.n, 'Inspect');
    const worn = G.worn(o);
    const equip = btn(action + 'equip', worn ? 'Equipped' : d.slot === 'hand' ? 'Wield' : 'Equip', '', worn);
    if (!d.burn) return equip;
    return (
      equip +
      (o.lit
        ? btn(action + 'extinguish', 'Snuff torch')
        : btn(action + 'ignite', 'Light torch', '', !!G.ignitionError(o)))
    );
  }

  function result(key) {
    const pieces = output(key);
    if (!pieces.length) return '';
    const onGround = pieces.filter(({ p }) => p != null).length;
    const count = [
      pieces.length > onGround && pieces.length - onGround + ' carried',
      onGround && onGround + ' on ground',
    ]
      .filter(Boolean)
      .join(' · ');
    const item = pieces[0].o;
    const finish = Stock.colourRelevant(item) ? picture(item) + colourTag(item) : '';
    return (
      '<div class="craft-result">' + tag('Just made · ' + count) + finish + controls(pieces[0]) + '</div>'
    );
  }

  function act(n, op) {
    const key = current?.recipe.k;
    if (mode !== 'craft' || !justMade(key)) return;
    const redraw = () => {
      if (mode === 'craft' && current?.recipe.k === key) recipeList(false, key, currentTab, true);
    };
    const piece = output(key).find(({ o }) => o.n === n);
    if (!piece) {
      note('That item is no longer here.', 'warn');
      return redraw();
    }
    const { o, p } = piece;
    if (op === 'use') return useSupply(n, false, redraw, 'craftresult:' + n + ':use', p);
    if (op === 'pile' && p != null) return inventory(n, p);
    if (p != null || !['equip', 'ignite', 'extinguish'].includes(op)) return;
    if (Coop.active) return CrewPacking.send({ op, n }, redraw);
    G[op](o);
    if (!finish()) redraw();
  }

  function requirements(r, stock) {
    const rows = Object.entries(r.req).map(([i, need]) => {
      const have = stock.filter((o) => o.i === i && G.available(o, stock)).length;
      const id = projectId(i);
      return (
        (id < 0 || r.k === id
          ? '<div>'
          : '<button type="button" class="material-link" data-a="recipe:' + id + '">') +
        picture(i) +
        '<span>' +
        (Meals.family[i] || defs[i].name) +
        '</span><b class="' +
        (have >= need ? 'good' : 'warn') +
        '">' +
        have +
        ' / ' +
        need +
        '</b>' +
        (id < 0 || r.k === id ? '</div>' : '</button>')
      );
    });
    return (
      '<div class="recipe-materials">' +
      tag('Materials · have / need') +
      '<div class="recipe-counts">' +
      rows.join('') +
      '</div></div>'
    );
  }

  const special = (o) => !!o.traits?.length;
  const labels = (o) => (o.traits || []).map((k) => escapedText(Traits.label(k))).join(' · ');
  const benefits = (o) => Traits.describe(o).map(escapedText).join(' · ');

  function outcome(r, items) {
    if (!items.some(special)) return 'Standard materials';
    const product = Traits.preview(r, items);
    const gain = benefits(product);
    const carry = labels(product);
    if (!gain && !carry) return '<span class="warn">These qualities have no effect here.</span>';
    const unused = [],
      seen = new Set();
    let repeated = false;
    for (const o of items.filter(special)) {
      const single = Traits.preview(r, [o]);
      if (!special(single) && !benefits(single)) unused.push(defs[o.i].name + ' #' + o.n);
      for (const key of single.traits) {
        if (seen.has(key)) repeated = true;
        seen.add(key);
      }
    }
    const note = unused.length
      ? '<span class="warn">No gain from ' + unused.join(', ') + '</span>'
      : repeated
        ? 'Repeated qualities count once'
        : '';
    return [carry, gain, note].filter(Boolean).join(' · ');
  }

  function colourPreview(r, items) {
    const material = Stock.colourPiece(r, items);
    if (!material) {
      const source = Stock.colourSource(r);
      return source
        ? '<span class="dye-preview">Colour comes from ' + defs[source].name.toLowerCase() + '.</span>'
        : '';
    }
    return (
      '<span class="dye-preview">' +
      colourTag(material) +
      ' from ' +
      defs[material.i].name +
      ' #' +
      material.n +
      '</span>'
    );
  }
  function panel(r, stock = G.stock()) {
    if (manual?.key !== r.k) manual = null;
    const parts = selected(r, stock);
    current = { recipe: r, ids: parts?.map((o) => o.n) };
    const pool = stock.filter((o) => r.req[o.i] && G.available(o, stock));
    if (!pool.length) return colourPreview(r, []);
    const picked = parts || G.materials(r.req, null, stock);
    const spare = pool.filter((o) => special(o) && !picked.includes(o)).length;
    const heading = manual ? 'Review selection' : 'Choose components';
    const hint =
      !parts && manual
        ? 'Selection unavailable · choose again'
        : (parts ? '' : 'Partial · ') + outcome(r, picked);
    return btn(
      'ingredients',
      svg('settings') +
        '<span><b>' +
        heading +
        '</b>' +
        (spare
          ? '<small> · ' + spare + ' special ' + (spare === 1 ? 'piece' : 'pieces') + ' available</small>'
          : '') +
        '<span>' +
        hint +
        '</span>' +
        colourPreview(r, parts || picked) +
        '</span>' +
        svg('next'),
      'parts-open'
    );
  }

  function source(o, stores) {
    const [p, f] = stores.get(o) || [];
    const items = f ? f.items : S.bag;
    const place = f
      ? namedContainer(G.fixtureName(f), f) + (containerLabel(f) ? '' : ' · ' + x(p) + ' / ' + y(p))
      : 'Carried';
    return [
      place,
      ...G.parents(o, items)
        .reverse()
        .map((b) => bagName(b, items)),
    ].join(' › ');
  }

  function fit(r, o) {
    if (!special(o)) return '';
    const result = Traits.preview(r, [o]);
    const gain = benefits(result);
    if (gain) return '<span class="good">' + gain + '</span>';
    if (special(result)) return '<span class="good">Passes on ' + labels(result) + '</span>';
    const hint = Traits.hints(o)[0];
    return '<span class="warn">No benefit here' + (hint ? ' · ' + escapedText(hint) : '') + '</span>';
  }

  function piece(r, o, stores) {
    const type = r.req[o.i] === 1 ? 'radio' : 'checkbox';
    return (
      '<label class="parts-copy">' +
      '<input autocomplete="off" type="' +
      type +
      '" name="pick-' +
      o.i +
      '" value="' +
      o.n +
      '">' +
      '<span><b>' +
      (o.dish ? escapedText(o.dish) + ' · ' : '') +
      (labels(o) || 'Standard') +
      colourTag(o) +
      '</b> <small>#' +
      o.n +
      '</small>' +
      '<span>Grade ' +
      o.q +
      ' · ' +
      ItemStatus.condition(o) +
      ' condition' +
      (o.w >= 0.5 ? ' · ' + ItemStatus.moisture(o) : '') +
      '</span>' +
      '<span>' +
      source(o, stores) +
      '</span>' +
      fit(r, o) +
      '</span></label>'
    );
  }

  function open() {
    if (!current) return;
    const preview = current,
      r = preview.recipe,
      stock = G.stock();
    const fallback = G.materials(r.req, null, stock);
    const original = preview.ids && G.ingredients(r.req, null, stock, preview.ids);
    const initial = original || fallback;
    const stores = new Map();
    for (const location of G.stores()) for (const o of location[1].items) stores.set(o, location);
    const pool = stock.filter((o) => r.req[o.i] && G.available(o, stock));
    const copies = new Map(pool.map((o) => [o.n, o]));
    const dialog = document.createElement('dialog');
    dialog.className = 'panel parts-picker';
    dialog.setAttribute('aria-labelledby', 'parts-title');
    const groups = Object.keys(r.req).map((i) => {
      const options = pool
        .filter((o) => o.i === i)
        .sort(
          (a, b) =>
            Number(initial.includes(b)) - Number(initial.includes(a)) ||
            Number(special(b)) - Number(special(a)) ||
            quality(b) - quality(a)
        );
      return (
        '<fieldset data-kind="' +
        i +
        '"><legend>' +
        picture(i) +
        (Meals.family[i] || defs[i].name) +
        '<small></small></legend>' +
        (Stock.colourSource(r) === i ? '<div class="dye-options" hidden></div>' : '') +
        options.map((o) => piece(r, o, stores)).join('') +
        '</fieldset>'
      );
    });
    dialog.innerHTML =
      '<header>' +
      picture(r.icon) +
      '<div>' +
      tag(r.name) +
      '<h2 id="parts-title">Choose components</h2></div>' +
      '<button class="square" aria-label="Cancel">' +
      svg('close') +
      '</button></header>' +
      '<div class="scroll">' +
      groups.join('') +
      '</div>' +
      '<div class="parts-preview" role="status"></div>' +
      '<div class="parts-actions"><button>Ordinary first</button><button class="primary">Apply selection' +
      svg('check') +
      '</button></div>';

    const fields = dialog.querySelectorAll('fieldset');
    const summary = dialog.querySelector('.parts-preview');
    const [cancel, auto, apply] = dialog.querySelectorAll('button');
    const colourPicker = dialog.querySelector('.dye-options');
    const icon = dialog.querySelector('header .pixel');
    let draft, preferred;
    function updateColour() {
      if (!colourPicker) return;
      const sources = draft.filter((o) => o.i === Stock.colourSource(r) && Stock.shade(o));
      const piece = sources.find((o) => o.n === preferred) || sources[0];
      preferred = piece?.n;
      if (piece) {
        // Reorder only like-for-like ingredients. The server derives the
        // colour from a verified input, never from a client-supplied paint.
        const first = draft.indexOf(sources[0]);
        const choice = draft.indexOf(piece);
        [draft[first], draft[choice]] = [piece, sources[0]];
      }
      if (icon) icon.src = Icons.url(r.i, piece?.colour);
      const options = [...new Map(sources.map((o) => [o.colour, o])).values()];
      colourPicker.hidden = options.length < 2;
      if (colourPicker.hidden) return;
      const focused = document.activeElement?.dataset?.pigment;
      colourPicker.innerHTML =
        '<strong>Use colour from</strong>' +
        options
          .map((o) => {
            const on = o.colour === piece.colour;
            const source = on ? piece : o;
            return (
              '<button type="button" data-pigment="' +
              source.n +
              '" aria-pressed="' +
              on +
              '">' +
              colourTag(source) +
              ' #' +
              source.n +
              '</button>'
            );
          })
          .join('');
      if (focused)
        [...colourPicker.children]
          .find((el) => el.dataset.pigment === focused)
          ?.focus({ preventScroll: true });
    }
    if (colourPicker)
      colourPicker.onclick = (event) => {
        const button = event.target.closest('button[data-pigment]');
        if (!button) return;
        preferred = Number(button.dataset.pigment);
        update();
      };
    function update() {
      draft = [];
      let missing = 0;
      for (const field of fields) {
        const need = r.req[field.dataset.kind];
        const inputs = field.querySelectorAll('input');
        const checked = [...inputs].filter((input) => input.checked);
        for (const box of checked) draft.push(copies.get(Number(box.value)));
        missing += need - checked.length;
        const full = checked.length === need;
        const fixed = inputs.length <= need;
        // A single piece is a radio choice. In a batch the player says
        // exactly which one comes out before an alternative can take its place.
        for (const box of inputs) box.disabled = fixed || (full && need > 1 && !box.checked);
        const caption = field.querySelector('legend small');
        caption.textContent =
          (full && !fixed && need > 1 ? 'Untick to swap · ' : '') + checked.length + ' / ' + need;
        caption.className = full ? 'good' : 'warn';
      }
      updateColour();
      apply.disabled = missing !== 0;
      const grade = !missing && r.i ? ' · Grade ' + G.project(plans[r.k], draft).q : '';
      summary.innerHTML =
        tag((missing ? missing + ' still needed' : 'Result') + grade) +
        colourPreview(r, draft) +
        outcome(r, draft);
    }
    function use(items) {
      preferred = Stock.colourPiece(r, items)?.n;
      const ids = new Set(items.map((o) => o.n));
      for (const box of dialog.querySelectorAll('input')) box.checked = ids.has(Number(box.value));
      update();
    }
    auto.onclick = () => use(fallback);
    cancel.onclick = () => dialog.close();
    dialog.addEventListener('keydown', (e) => e.stopPropagation());
    dialog.addEventListener('change', update);
    apply.onclick = () => {
      const ids = draft.map((o) => o.n);
      if (current !== preview || !G.ingredients(r.req, null, G.stock(), ids)) {
        summary.textContent = 'Supplies changed. Close and check the selection again.';
        apply.disabled = true;
        return;
      }
      const automatic =
        ids.every((n) => fallback.some((o) => o.n === n)) && preferred === Stock.colourPiece(r, fallback)?.n;
      manual = automatic ? null : { key: r.k, ids };
      dialog.close('apply');
    };
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (dialog.returnValue === 'apply' && current === preview) recipeList(!r.i, r.k, currentTab, true);
    });
    use(initial);
    document.body.append(dialog);
    dialog.showModal();
  }
  return { reset, selected, serials, panel, open, complete, justMade, result, act, requirements };
})();
