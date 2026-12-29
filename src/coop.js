'use strict';

// One request in flight per survivor. If Wi-Fi drops, retry the identical
// sequence number so a lost reply cannot cause a second craft or transfer.
const Coop = (() => {
  let live = null;
  const available = document.documentElement.hasAttribute('data-coop');
  async function post(route, data = {}, quiet = false) {
    if (PeerWorld.connected) return PeerWorld.request(route, data);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), route === 'join' ? 30000 : 7000);
    try {
      const res = await fetch('/api/' + route, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        signal: controller.signal,
        keepalive: quiet,
      });
      const reply = await res.json();
      if (!res.ok)
        throw Object.assign(new Error(reply.error || 'Could not join this server.'), { status: res.status });
      return reply;
    } finally {
      clearTimeout(timer);
    }
  }
  const info = () => post('info');
  const identity = (world, name) =>
    (PeerWorld.connected ? 'paired.' : 'crew.') + world.id + '.' + name.toLowerCase();
  async function join(options) {
    if (live) return;
    const { world: host } = await info();
    // A WebRTC invitation identifies one particular host. Only share a
    // returning survivor key that the guest has explicitly supplied.
    const secret = options.secret || (!PeerWorld.connected && host && read(identity(host, options.name)));
    const reply = await post('join', { ...options, secret });
    const { ticket, id, players, world, patch } = reply;
    const saved = write(identity(world, options.name), reply.secret);
    const link = (live = {
      auth: { ticket, id },
      secret: reply.secret,
      host: reply.host,
      peer: PeerWorld.connected,
      players,
      name: options.name,
      world,
      queue: [],
      seq: 0,
      retries: 0,
    });
    try {
      enter(slot, patch);
      G.otherSurvivorAt = (p) => link.players.some((a) => a.id !== id && a.p === p);
      note((link.host ? 'Hosting ' : 'Joined ') + world.name + ' · Crew menu for invites');
      if (!saved) note('Browser storage is disabled. Save your private survivor key from Crew.', 'warn');
      poll(link);
    } catch (error) {
      await leave(true);
      throw error;
    }
  }
  function reset(link, message) {
    if (live !== link) return;
    clearTimeout(link.timer);
    if (mode === 'work') Work.end();
    for (const dialog of document.querySelectorAll('dialog[open]')) dialog.remove();
    $('#restVote').hidden = true;
    // Discard the network view while the offline save guard is still active.
    stop();
    clearTimeout(lazy);
    G = S = cam = null;
    live = null;
    if (link.peer) PeerWorld.disconnect();
    title();
    if (message) {
      Lobby.open();
      note(message, 'warn');
    }
  }
  async function leave(cleanup = false) {
    const link = live;
    if (!link) return;
    if (!cleanup && link.peer && link.host && !(await PeerWorld.confirmExit())) return;
    link.exiting = true;
    try {
      await post('leave', link.auth, true);
    } catch (error) {
      if (error.status !== 410) note('Connection lost. The server will close your session shortly.', 'warn');
    } finally {
      reset(link);
    }
  }
  window.addEventListener('pagehide', () => {
    if (live && !live.exiting) post('leave', live.auth, true).catch(() => {});
  });
  function votePanel(link, vote) {
    link.vote = vote;
    const box = $('#restVote');
    if (!vote) {
      box.hidden = true;
      box.replaceChildren();
      return;
    }
    const ready = vote.yes.includes(link.auth.id);
    const duration = vote.total === 15 ? 'Wait 15 min' : 'Rest ' + vote.total / 60 + ' h';
    const state = vote.fast
      ? 'Resting together · ' + vote.left + ' min left'
      : escapedText(vote.by) +
        ' · ' +
        duration +
        ' · ' +
        vote.yes.length +
        '/' +
        link.players.length +
        ' ready';
    const key = JSON.stringify([state, ready, vote.id, vote.takenTeas]);
    if (box.dataset.key === key && !box.hidden) return;
    if (ready) stop();
    box.dataset.key = key;
    box.hidden = false;
    box.innerHTML =
      '<span>' +
      state +
      '</span>' +
      (!ready && vote.total === 480
        ? Bedtime.picker('voteTea', Bedtime.selected('voteTea') || Bedtime.selected(), vote.takenTeas)
        : '') +
      (ready ? '' : btn('agree:' + vote.id, 'Agree', 'small primary')) +
      btn('wake:' + vote.id, vote.fast ? 'Wake everyone' : ready ? 'Cancel' : 'Decline', 'small');
  }
  function apply(link, reply, entry) {
    const { players, events, patch, removed, vote } = reply;
    const old = link.players;
    // The remaining minutes refer to the state before applying this reply.
    const wakeAt = link.vote?.fast ? S.t + link.vote.left : null;
    const newVote = vote && vote.id !== link.vote?.id;
    const moved =
      players.some((a) => old.find((b) => a.id === b.id)?.p !== a.p) || old.length !== players.length;
    if (moved) {
      cam.scene = null;
      for (const a of players) if (!old.some((b) => b.id === a.id)) note(a.name + ' joined.');
      for (const b of old) if (!players.some((a) => a.id === b.id)) note(b.name + ' left.');
    }
    link.players = players;
    const changed = removed.length || Object.keys(patch).length;
    if (patch.beasts) {
      // Preserve render interpolation and avoid accumulating detached sprites.
      patch.beasts = patch.beasts.map((b, i) =>
        S.beasts[i] && S.beasts[i].type === b.type ? Object.assign(S.beasts[i], b) : b
      );
      if (cam.ai.size > patch.beasts.length * 2) cam.ai.clear();
    }
    if (changed) G.applySnapshot(patch, removed);
    votePanel(link, vote);
    if (reply.paused) {
      const box = $('#restVote');
      box.hidden = false;
      box.textContent = 'World paused by the host';
      box.dataset.key = '';
      stop();
    }
    link.paused = reply.paused;
    for (const [kind, msg] of events) effect(kind, msg);
    if (flashFall) link.walking = false;
    if (flashFall && mode === 'work') Work.end();
    const collapsed = (changed || events.length || moved) && finish();
    if (!collapsed && entry?.done) entry.done(reply.ok, reply);
    // Natural completion can precede the local fade. Let it finish without
    // holding up the crew, but always give control back on interruption.
    if (mode === 'sleeping' && (newVote || (!vote && wakeAt != null && S.t < wakeAt) ||
        events.some(([kind]) => kind === 'hurt') || (!vote && G.threat))) Bedtime.end();
    if (!vote) {
      link.night = null;
    } else if (vote.fast && vote.left < vote.total && link.night) {
      if (!collapsed && mode === 'play') Bedtime.start(link.night);
      link.night = null;
    }
    if (mode === 'rest' && patch.t != null) Bedtime.refresh();
    if (mode === 'book' && tab === 'tasks' && (patch.bases || patch.tasks || patch.places || patch.bag || patch.kit ||
        patch.northRun || patch.changes || patch.restorations || patch.t % 1440 === 0)) syncJournalTasks();
    if (!entry && (patch.changes || patch.bag || patch.kit)) CrewPacking.sync();
    if (!entry && mode === 'clothes') Clothes.sync();
    if (!entry && mode === 'charger' && (patch.t || patch.changes || patch.bag || patch.kit)) refreshCharger();
    if (!entry && mode === 'fire' && (patch.t || patch.changes || patch.bag)) refreshFirePanel();
    if (mode === 'base' && (patch.bases || patch.changes)) syncBuildingList();
    if (mode === 'radio') CrewRadio.refresh();
  }
  async function poll(link) {
    if (link !== live || link.running || link.exiting) return;
    clearTimeout(link.timer);
    link.running = true;
    const entry = link.queue.shift();
    const request = { ...link.auth, seq: ++link.seq, command: entry?.command };
    let reply;
    while (link === live && !link.exiting) {
      try {
        reply = await post('sync', request);
        break;
      } catch (error) {
        if (error.status || ++link.retries >= 4) {
          reset(link, error.status ? error.message : 'Lost the server. Rejoin to continue.');
          return;
        }
        stop();
        note('Connection interrupted. Reconnecting…', 'warn');
        await new Promise((resolve) => setTimeout(resolve, 500 * link.retries));
      }
    }
    if (link !== live || link.exiting) return;
    link.retries = 0;
    try {
      apply(link, reply, entry);
    } catch (error) {
      console.error(error);
      post('leave', link.auth, true).catch(() => {});
      reset(link, 'Could not update the coast. Rejoin to continue.');
      return;
    }
    link.running = false;
    link.timer = setTimeout(() => poll(link), link.queue.length ? 0 : link.vote?.fast ? 100 : 240);
  }
  function send(command, done) {
    const link = live;
    if (!link || link.exiting) return false;
    if (link.queue.length >= 8) {
      note('Waiting for the server.', 'warn');
      done?.(false);
      return true;
    }
    link.queue.push({ command, done });
    poll(link);
    return true;
  }
  function step(p, done, order) {
    const link = live;
    link.walking = true;
    const request = { op: 'step', p };
    if (order) {
      request.impact = S.impact || 0;
      request.automatic = !order.single;
    }
    send(request, (ok) => {
      link.walking = false;
      if (mode === 'play') done(ok && S.p === p);
    });
  }
  function open(p) {
    return send({ op: 'open', p }, (ok) => {
      if (ok && mode === 'play' && G.get(p)?.items) inventory(0, p);
    });
  }
  function handle(k, v, u) {
    if (!live) return false;
    if (k === 'wake') return send({ op: k, vote: v });
    if (k === 'sleep' || k === 'agree') {
      const hours = k === 'sleep' ? Number(v) : live.vote?.total / 60;
      const tea = hours === 8 ? Bedtime.selected(k === 'agree' ? 'voteTea' : 'bedTea') : null;
      const view = hours >= 1 ? Bedtime.capture(hours, tea) : null;
      const command = k === 'agree' ? { op: k, vote: v, tea } : { op: k, hours, tea };
      if (view && !view.tent) command.bed = view.p;
      return send(command, (ok) => {
        if (!ok) return;
        live.night = view;
        play();
      });
    }
    if (k === 'crew' || k === 'pause') {
      Lobby.crew();
      return true;
    }
    if (k === 'title') {
      leave();
      return true;
    }
    if (
      CrewPacking.handle(k, v, u) ||
      CrewRadio.handle(k, v, u) ||
      CrewRestore.handle(k, v, u) ||
      CrewCoast.handle(k, v, u)
    )
      return true;
    const n = Number(v);
    const back = (ok) => {
      if (ok) play();
    };
    switch (k) {
      case 'wait':
        return send({ op: k, hours: n }, back);
      case 'pin':
      case 'unpin':
      case 'go': {
        const p = k === 'unpin' ? null : mapSpot;
        return send({ op: 'pin', p }, (ok) => {
          if (!ok) return;
          if (p == null && mode === 'map') return map(S.p);
          play();
          if (k === 'go') beginWalk(p);
        });
      }
      case 'home':
        return send({ op: k, bed: G.restBed()?.[0] }, back);
      case 'quiet':
      case 'fill':
        return send({ op: k }, back);
      case 'pitch':
        return send({ op: k, n }, back);
      case 'packtent':
        return send({ op: k, n, roll: Number(u) }, back);
      case 'haul':
      case 'salvage':
      case 'remove':
        return send({ op: k, p: n }, back);
      case 'deal':
        return send({ op: k, n, offer: Number(u) }, () => trade(n));
      case 'cast':
      case 'reel':
        return send({ op: k, key: v }, linePanel);
      case 'sow':
      case 'irrigate':
      case 'feed':
      case 'reap':
      case 'bait':
      case 'checktrap':
      case 'heater':
      case 'honey':
        return send({ op: k, p: n, key: u }, () => {
          const f = G.get(n);
          if (f?.items?.length) inventory(0, n);
          else if (f?.built) passage(n);
          else play();
        });
      case 'hmroom':
        return send({ op: 'work', task: 'room', key: v }, () => HomeLife.handle('homelife'));
      default:
        return false;
    }
  }
  const help = () =>
    '<details><summary>How shared worlds work</summary>' +
    text(
      'Up to eight people can share a coast. Each survivor keeps their own kit, health and discoveries. Leave tools in storage for others. The server saves the world, including buildings and supplies.'
    ) +
    text(
      'Menus leave the clock running. Rest or wait proposes a group vote. Everyone must agree. Long sleeps need a bunk or tent for each survivor. Anyone can wake the crew.'
    ) +
    text(
      'An empty dedicated world pauses by default. A hosted world closes when its host leaves. Use the same name, browser and address to return.'
    ) +
    '</details>';
  return {
    available,
    get peer() {
      return !!live?.peer;
    },
    get active() {
      return !!live;
    },
    get host() {
      return !!live?.host;
    },
    get id() {
      return live?.auth.id;
    },
    get name() {
      return live?.name;
    },
    get secret() {
      return live?.secret;
    },
    get players() {
      return live?.players || [];
    },
    get sharedRest() {
      // Joining a vote doesn't start recovery. Waiting 15 minutes never sleeps.
      return !!(live?.vote?.fast && live.vote.total > 15);
    },
    get resting() {
      return !!(live?.paused || live?.vote?.yes.includes(live.auth.id));
    },
    get walking() {
      return this.resting || !!live?.walking;
    },
    info,
    join,
    leave,
    send,
    step,
    open,
    handle,
    help,
  };
})();
