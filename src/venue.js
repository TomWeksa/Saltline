'use strict';

// The counter shows one offer sheet at a time. A shared world can change
// while it is open, so send the version the player actually read.
const Venue = (() => {
  const offersShown = new WeakMap();
  const emblems = {
    diner: 'stew',
    net: 'laptop',
    mill: 'saw',
    power: 'dynamo',
    hospital: 'firstaid',
    rescue: 'compass',
  };
  function resident(v) {
    const bars = [1, 2, 3].map((n) => (n <= v.trust ? '<i class="filled"></i>' : '<i></i>')).join('');
    return (
      '<div class="venue-profile"><canvas width="48" height="48" aria-hidden="true"></canvas><div>' +
      tag(escapedText(v.role)) +
      '<h3>' +
      escapedText(v.person) +
      '</h3>' +
      '<span class="venue-duty' +
      (v.present ? ' good">On duty' : '">Away') +
      '</span>' +
      '<div class="venue-trust">Trust ' +
      escapedText(v.trust) +
      '/3 ' +
      bars +
      '</div></div></div>' +
      (v.quote ? '<blockquote>' + escapedText(v.quote) + '</blockquote>' : '') +
      '<div class="venue-status' +
      (v.online ? ' good' : '') +
      '">' +
      escapedText(v.status) +
      '</div>'
    );
  }

  function report(facts, expanded) {
    if (!facts.length) return '';
    return (
      '<details' +
      (expanded ? ' open' : '') +
      '><summary>Local information · ' +
      facts.length +
      '</summary>' +
      facts
        .map(
          ({ label, value, p }) =>
            '<div class="venue-fact"><div>' +
            tag(escapedText(label)) +
            escapedText(value) +
            '</div>' +
            (Number.isInteger(p) ? btn('point:' + p, svg('pin') + 'Chart') : '') +
            '</div>'
        )
        .join('') +
      '</details>'
    );
  }

  function offer(p, a) {
    const cost = Object.entries(a.req)
      .map(([id, need]) => {
        const have = a.have[id] || 0;
        return (
          '<span class="' +
          (have < need ? 'warn' : 'good') +
          '">' +
          picture(id) +
          escapedText(a.material || (id === 'wood' ? 'Timber' : defs[id]?.name || id)) +
          ' <b>' +
          have +
          '/' +
          need +
          '</b></span>'
        );
      })
      .join('');
    return btn(
      'venueDo:' + p + ':' + a.key + '~' + a.version,
      picture(a.icon) +
        '<span class="venue-copy"><span class="venue-title"><strong>' +
        escapedText(a.label) +
        '</strong>' +
        (a.minutes ? '<small>' + svg('clock') + a.minutes + ' min</small>' : '') +
        '</span>' +
        escapedText(a.detail) +
        (cost ? '<span class="venue-cost">' + cost + '</span>' : '') +
        (a.block ? '<span class="venue-block">' + escapedText(a.block) + '</span>' : '') +
        '</span>' +
        svg('next'),
      'venue-offer' + (a.key === 'post' ? ' venue-post' : ''),
      !!a.block
    );
  }

  function board(v, post) {
    const notes = v.notes
      .map(
        ({ author, text, t }) =>
          '<li><div>' +
          escapedText(author) +
          '<time>Day ' +
          day(t) +
          ' · ' +
          when(t) +
          '</time></div>' +
          escapedText(text) +
          '</li>'
      )
      .join('');
    return (
      '<section class="venue-board"><h3>Public board</h3>' +
      (post
        ? '<label for="venue-message">Public message<output></output></label>' +
          '<input id="venue-message" maxlength="100" autocomplete="off" enterkeyhint="send"' +
          ' placeholder="Leave a note for other survivors">' +
          offer(v.p, post)
        : '') +
      (notes ? '<ul>' + notes + '</ul>' : '<p>No messages yet.</p>') +
      '</section>'
    );
  }

  function offers(v) {
    const groups = new Map();
    for (const a of v.actions) {
      if (a.key === 'post') continue;
      if (!groups.has(a.group)) groups.set(a.group, []);
      groups.get(a.group).push(offer(v.p, a));
    }
    let html = '';
    for (const [name, items] of groups) html += section(escapedText(name || 'Services'), items.join(''));
    if (Array.isArray(v.notes))
      html += board(
        v,
        v.actions.find((a) => a.key === 'post')
      );
    return html;
  }

  function compose(field, draft) {
    const send = $('.venue-post');
    const blocked = send.disabled;
    const counter = $('.venue-board output');
    field.value = draft;
    const update = () => {
      counter.textContent = field.value.length + ' / ' + field.maxLength;
      send.disabled = blocked || !field.value.trim();
    };
    update();
    field.addEventListener('input', update);
    field.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing && !e.repeat) {
        e.preventDefault();
        send.click();
      }
    });
  }

  function open(p, retain = false) {
    const v = Landmarks.view(G, p);
    if (!v) return play();
    if (v.present && !S.contacts[v.id]?.met) {
      const cmd = { op: 'service', key: 'meet', p };
      if (Coop.active) Coop.send(cmd);
      else if (Landmarks.perform(G, cmd)) queueSave();
    }
    const same = retain && mode === 'venue' && $('.venue-panel')?.dataset.p === String(p);
    const draft = same ? $('#venue-message')?.value : '';
    const expanded =
      (same ? $('.venue-panel details')?.open : null) ??
      matchMedia('(min-width: 720px) and (min-height: 540px)').matches;
    const costs = v.actions.some((a) => Object.keys(a.req).length);
    show(
      'venue',
      heading(escapedText(v.name), 'Day ' + day(S.t) + ' · ' + when(S.t), emblems[v.id]) +
        '<div class="scroll"><div class="venue-sheet"><aside>' +
        resident(v) +
        report(v.facts, expanded) +
        '</aside><div class="venue-list">' +
        offers(v) +
        '</div></div></div><div class="venue-foot">' +
        btn('play', svg('back') + 'Back') +
        (costs ? tag('Have / Need') : '') +
        (Coop.active ? btn('venueRefresh:' + p, 'Refresh', 'venue-refresh') : '') +
        '</div>',
      'venue-panel venue-' + v.id,
      same
    );
    $('.venue-panel').dataset.p = p;
    offersShown.set($('.venue-panel'), v.actions);
    Locals.portrait($('.venue-profile canvas'), v.id, v.present, v.online);
    const field = $('#venue-message');
    if (field) compose(field, draft || '');
  }

  function act(k, p, packed) {
    const panel = $('.venue-panel');
    if (mode !== 'venue' || panel?.dataset.p !== String(p) || panel.hasAttribute('aria-busy')) return;
    if (k === 'venueRefresh') return open(p, true);
    if (k !== 'venueDo' || !packed) return;
    const [key, version] = packed.split('~');
    const v = Landmarks.view(G, p);
    if (!v) return play();
    const a = v.actions.find((action) => action.key === key);
    const shown = offersShown.get(panel)?.find((o) => o.key === key);
    if (!a || !shown || a.block || version !== String(a.version) || String(a.parts) !== String(shown.parts)) {
      open(p, true);
      return note(a?.block || 'The offer has changed. Check the new terms.', 'warn');
    }
    const cmd = { op: 'service', p, key, parts: a.parts, version: a.version };
    if (key === 'post') {
      cmd.value = $('#venue-message')?.value.trim();
      if (!cmd.value) return;
    }
    const job = a.kind
      ? {
          p,
          site: v.name,
          name: a.label,
          icon: a.icon,
          kind: a.kind,
          craft: true,
          at: a.kind === 'saw' ? 'Mill' : undefined,
        }
      : null;
    const back = () => {
      if (mode !== 'venue' || !panel.isConnected) return;
      if (key === 'post') $('#venue-message').value = '';
      open(p, true);
      // A recovered packet or a route report can otherwise land above the
      // visible actions inside a folded section on a phone.
      const report = $('.venue-panel details');
      if (report && ['listen', 'routes'].includes(key)) {
        report.open = true;
        report.scrollIntoView({ block: 'nearest' });
      }
    };
    if (!Coop.active) return Work.custom(job, () => Landmarks.perform(G, cmd), back);

    // Keep the exit available while waiting. A late reply must never open
    // the old counter over a different menu or play a job in a new room.
    panel.setAttribute('aria-busy', 'true');
    panel.querySelector('.venue-list').inert = true;
    const refresh = panel.querySelector('.venue-refresh');
    refresh.disabled = true;
    refresh.textContent = 'Waiting…';
    Coop.send(cmd, (ok, reply) => {
      if (mode !== 'venue' || !panel.isConnected) return;
      if (!ok) return open(p, true);
      if (!job) return back();
      Work.custom(job, () => true, back, null, reply.busy);
    });
  }
  return { open, act };
})();
