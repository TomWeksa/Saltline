'use strict';

// The server owns the coast. A host can use a local survivor or dedicate
// this tab to the crew. Invited guests use the same commands over WebRTC.
const PeerWorld = (() => {
  const uid = () => PeerLink.encode(crypto.getRandomValues(new Uint8Array(18)));
  const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0] >>> 1;
  async function digest(text) {
    const data = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(data), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  let db,
    server,
    guest,
    invitation,
    listing = false,
    signalStatus = '',
    release,
    wake,
    interval,
    scan,
    epoch = 0,
    lastSave = 0,
    saving,
    temporary = false,
    writeError = false;
  const peers = new Set();
  const keyName = 'home';
  function report(message) {
    const out = $('#peer-info');
    if (out) out.textContent = message;
    else if (message) note(message, 'warn');
  }
  function database() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('saltline-browser-coasts', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('worlds');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  function stored(key = keyName) {
    return new Promise((resolve, reject) => {
      const req = db.transaction('worlds').objectStore('worlds').get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }
  function save(data) {
    if (temporary) {
      saving = Promise.resolve(true);
      return;
    }
    const record = { meta: structuredClone(data.meta), data: data.data };
    const tx = db.transaction('worlds', 'readwrite');
    const store = tx.objectStore('worlds');
    // The previous record and primary are committed together.
    const req = store.get(keyName);
    req.onsuccess = () => {
      if (req.result) store.put(req.result, 'previous');
      store.put(record, keyName);
    };
    saving = new Promise((resolve) => {
      tx.oncomplete = () => {
        lastSave = Date.now();
        writeError = false;
        resolve(true);
      };
      tx.onabort = () => {
        writeError = true;
        report('Storage failed. Download a backup before closing this page.');
        resolve(false);
      };
    });
  }
  function hold() {
    if (!navigator.locks) return Promise.resolve();
    return new Promise((resolve, reject) => {
      navigator.locks
        .request('saltline-host', { ifAvailable: true }, (lock) => {
          if (!lock) {
            reject(Object.assign(Error('Another tab is already hosting this coast.'), { locked: true }));
            return;
          }
          return new Promise((done) => {
            release = done;
            resolve();
          });
        })
        .catch(reject);
    });
  }
  async function keepAwake() {
    if (!server || wake || document.hidden) return;
    try {
      const lease = await navigator.wakeLock?.request('screen');
      if (!lease) return;
      if (!server) return lease.release();
      wake = lease;
      lease.onrelease = () => {
        if (wake === lease) wake = null;
      };
    } catch {}
  }
  function status() {
    if (!server?.world || !$('#peer-stats')) return;
    const players = server.roster();
    const sky = server.world.coast.climate();
    const stats =
      tag('Day ' + day(server.world.time) + ' · ' + sky.name + ' · ' + sky.weather) +
      line('World', server.paused ? 'Paused' : players.length ? 'Running' : 'Waiting for crew') +
      line(
        'Browser save',
        temporary
          ? 'Temporary · download a backup'
          : writeError
            ? 'Failed'
            : lastSave
              ? 'Saved ' + new Date(lastSave).toLocaleTimeString()
              : 'Saving…'
      ) +
      line('Screen', wake ? 'Wake lock active' : 'Keep this tab visible') +
      section(
        'Crew · ' + players.length + ' / 8',
        players
          .map(
            (p) =>
              '<div class="peer-row">' +
              line(escapedText(p.name), escapedText(p.state)) +
              (p.host ? tag('You') : btn('peerKick:' + p.id, 'Disconnect', 'small')) +
              '</div>'
          )
          .join('') || text('No players connected.')
      );
    const panel = $('#peer-stats');
    if (panel._stamp !== stats) {
      panel.innerHTML = stats;
      panel._stamp = stats;
    }
  }
  async function prepareStorage() {
    if (!window.indexedDB) throw Error('This browser cannot save a hosted world.');
    await hold();
    db = await database();
    return stored();
  }
  async function start(asPlayer = false) {
    const generation = epoch;
    const name = $('#peer-name').value.trim() || 'Home Quay';
    const survivorName = $('#peer-host-name').value.trim() || 'Mae';
    if (asPlayer && /[<>]/.test(survivorName)) throw Error('Choose a short, plain survivor name.');
    const file = $('#peer-file').files[0];
    const seed = file ? '' : $('#peer-seed')?.value.trim() || '';
    if (seed && (!/^\d+$/.test(seed) || Number(seed) > 2147483647))
      throw Error('Use a seed from 0 to 2147483647.');
    try {
      let old;
      lastSave = 0;
      writeError = temporary = false;
      try {
        old = await prepareStorage();
      } catch (error) {
        if (error.locked) throw error;
        if (
          !confirm(
            'This browser blocked saved worlds. Start a temporary world instead? It will disappear when you close it. You can download a backup from the host menu.'
          )
        )
          throw Error('Hosting cancelled. Existing saves are unchanged.');
        temporary = true;
        old = null;
      }
      if (epoch !== generation) throw Error('Cancelled.');
      const { Session, World, execute, validate } = browserRuntime({ uid, randomSeed });
      if (file) {
        const record = await PeerSession.restore(file, validate, digest);
        if (
          old &&
          !confirm(
            'Replace your shared save “' +
              old.meta.name +
              '” with “' +
              record.meta.name +
              '” from this backup? Solo saves stay separate.'
          )
        )
          throw Error('Restore cancelled. Your saved world is unchanged.');
        old = record;
      }
      const load = (record) =>
        new Session({
          World,
          execute,
          mode: asPlayer ? 'host' : 'dedicated',
          seed: seed ? Number(seed) : null,
          name,
          save,
          stored: record,
          code: '',
        });
      try {
        server = load(old);
      } catch (err) {
        const fallback = !file && old && (await stored('previous'));
        if (!fallback || !confirm('Cannot open the latest save. Try the previous browser save?')) throw err;
        old = fallback;
        server = load(fallback);
      }
      if (asPlayer) {
        const seat = (guest = { local: true });
        const request = PeerSession.attach(server, seat, () => guest === seat, uid, digest, true);
        seat.request = async (route, data) => {
          const reply = await request(route, data);
          if (route === 'join' || route === 'leave') await saving;
          return reply;
        };
        const secret = old && read('paired.' + old.meta.id + '.' + survivorName.toLowerCase());
        await Coop.join({
          name: survivorName,
          worldName: name,
          seed: seed ? Number(seed) : null,
          host: true,
          secret,
        });
        write('peerHostName', survivorName);
        if (temporary || writeError)
          note('Temporary world · use Crew to download a backup before closing.', 'warn');
      }
      if (!asPlayer && !(await saving)) {
        if (
          !confirm(
            'The browser could not save this world. Host temporarily and download a backup before leaving?'
          )
        )
          throw Error('Hosting cancelled.');
        temporary = true;
        saving = Promise.resolve(true);
      }
      if (epoch !== generation) throw Error('Cancelled.');
      if (!temporary && !writeError) write('peerWorld', server.meta.name);
      let uiTick = 0;
      interval = setInterval(() => {
        try {
          // The host lives in this tab. Only network guests time out.
          const owner = server.clients.get(guest?.survivor?.id);
          if (owner?.host) owner.last = server.now();
          server.pulse();
        } catch (error) {
          server.paused = true;
          report('Hosting paused. Download a backup. ' + error.message);
        }
        if (++uiTick % 10 === 0) status();
      }, 100);
      keepAwake();
      if (!asPlayer) hosted();
    } catch (error) {
      if (guest?.local) guest = null;
      releaseHost();
      throw error;
    }
  }
  function unpair(link) {
    clearTimeout(link.deadline);
    peers.delete(link);
    const auth = link.survivor;
    if (server && auth && server.clients.get(auth.id)?.ticket === auth.ticket)
      server.leave(server.clients.get(auth.id));

    status();
  }
  function releaseHost() {
    clearInterval(interval);
    revoke();
    for (const link of peers) link.close();
    peers.clear();
    server = null;
    wake?.release().catch(() => {});
    wake = null;
    db?.close();
    db = null;
    release?.();
    release = null;
  }
  function disconnect() {
    const link = guest;
    guest = null;
    if (link?.local) {
      if (server?.world && link.survivor) {
        const who = server.clients.get(link.survivor.id);
        if (who?.host) server.leave(who);
      }
      releaseHost();
    } else link?.close();
    stopScan();
    epoch++;
  }
  async function close() {
    if (ui.inert) return;
    stopScan();
    if (guest?.local && Coop.active) return play();
    if (server) {
      if (
        !confirm(
          temporary
            ? 'Stop this temporary world and disconnect everyone? Only downloaded backups will remain.'
            : 'Save the browser world and disconnect everyone?'
        )
      )
        return;
      server.flush();
      if (!(await saving) && !confirm('The save failed. Leave without saving?')) return;
      releaseHost();
    }
    disconnect();
    Lobby.open();
  }
  async function download() {
    const content = await PeerSession.backup({ meta: server.meta, data: server.world.dump() }, digest);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
    a.download = 'saltline-browser-' + server.meta.seed + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  function output(value, label) {
    const qr = SaltlineQR.render(value);
    return (
      '<div class="peer-share">' +
      (qr ? '<div class="peer-qr">' + qr + '</div>' : '') +
      '<label>' +
      tag(label) +
      '<textarea id="peer-out" readonly rows="2">' +
      escapedText(value) +
      '</textarea></label>' +
      row(btn('peerCopy', 'Copy', 'small'), navigator.share ? btn('peerShare', 'Share', 'small') : '') +
      '</div>'
    );
  }
  function input(id, label) {
    return (
      '<label>' +
      tag(label) +
      '<textarea rows="3" id="' +
      id +
      '" placeholder="Paste the invitation link" spellcheck="false"></textarea></label>' +
      (window.BarcodeDetector && navigator.mediaDevices?.getUserMedia
        ? btn('peerScan:' + id, 'Scan QR', 'small')
        : '')
    );
  }
  const notice = '<p id="peer-info" role="status"></p><div id="peer-scan"></div>';
  function open(invite = '', intent = 'both') {
    const previous = read('peerWorld');
    const canPair = !!(window.RTCPeerConnection && window.crypto?.subtle);
    const canHost = canPair && window.structuredClone;
    const official =
      '<a href="https://saltline.cabledknot9.chatgpt.site/" target="_blank" rel="noopener">Open the browser edition</a>';
    const fields =
      '<div class="lobby-fields">' +
      '<label>' +
      tag('World name') +
      '<input id="peer-name" maxlength="48" ' +
      (previous ? 'readonly' : '') +
      '></label>' +
      (previous
        ? ''
        : '<label>' +
          tag('Map seed · optional') +
          '<input id="peer-seed" placeholder="Random" maxlength="10" inputmode="numeric"></label>') +
      '<label>' +
      tag('Your name') +
      '<input id="peer-host-name" maxlength="24" placeholder="Mae" autocomplete="nickname"></label>' +
      '<details><summary>Open a shared world backup</summary>' +
      text(
        'Use your own downloaded JSON file. Its world name and seed take priority. If you have a shared save here, you’ll be asked before replacing it.'
      ) +
      '<input type="file" aria-label="Shared world backup" id="peer-file" accept=".json,application/json">' +
      btn('peerClear', 'Clear selection', 'small') +
      '</details>' +
      btn('peerPlay', 'Host while you play', 'primary') +
      btn('peerStart', 'Host without playing') +
      '</div>';
    const host = section(
      previous ? 'Resume hosting' : 'Start hosting',
      canHost
        ? text('Keep this tab open. Your shared world saves here, separately from your solo worlds.') +
            fields +
            text(
              'While playing, open Crew → Manage & invite to bring in a friend. Hosting without playing leaves all eight spots free.'
            )
        : text('This browser cannot host from this page. Open the HTTPS edition in a browser with WebRTC.') +
            official
    );
    const join = section(
      'Join a browser world',
      canPair
        ? input('peer-offer', 'Invitation link') +
            '<div class="lobby-fields"><label>' +
            tag('Your name') +
            '<input id="peer-survivor" maxlength="24" autocomplete="nickname"></label>' +
            row(btn('peerConnect', 'Join world', 'primary')) +
            '</div>' +
            text(
              'Join only a host you trust. A private link connects you directly to their device using WebRTC. You can enter a survivor key after connecting if needed.'
            )
        : text(
            'This browser needs WebRTC and a secure context for invitations. You can still join a server by address.'
          ) + official
    );
    const single = intent !== 'both';
    const content = single
      ? intent === 'host'
        ? host
        : join
      : '<div class="lobby-grid"><div>' + host + '</div><div>' + join + '</div></div>';
    show(
      'peer',
      heading(
        intent === 'host'
          ? 'Host a world'
          : intent === 'join'
            ? 'Browser invitation'
            : 'Browser hosting &amp; invites',
        'Co-op · Experimental',
        intent === 'host' ? 'tent' : 'radio'
      ) +
        '<div class="scroll">' +
        notice +
        content +
        '</div>',
      'lobby peer-room' + (single ? ' peer-single' : '')
    );
    if ($('#peer-name')) {
      $('#peer-name').value = previous || 'Home Quay';
      $('#peer-host-name').value = read('peerHostName') || read('coopName') || '';
    }
    if ($('#peer-offer')) {
      $('#peer-offer').value = invite;
      $('#peer-survivor').value = read('coopName') || '';
    }
  }
  function hosted() {
    if (!server?.world) return;
    const playing = !!guest?.local;
    show(
      'peer',
      heading(
        escapedText(server.meta.name),
        playing ? 'Host while you play' : 'Host without playing',
        'tent'
      ) +
        '<div class="scroll">' +
        notice +
        '<div class="lobby-grid"><div><div id="peer-stats"></div>' +
        row(
          btn('peerPause', server.paused ? 'Resume world' : 'Pause world'),
          btn('peerBackup', 'Download backup'),
          playing ? btn('close', 'Return to world', 'primary') : btn('close', 'Save and stop', 'warn')
        ) +
        text(
          'Keep this page visible and your screen on. Background tabs may stop the clock and disconnect players.'
        ) +
        '</div><div id="peer-invite"></div></div></div>',
      'lobby peer-room'
    );
    status();
    resetInvite();
  }
  function resetInvite() {
    const panel = $('#peer-invite');
    if (!panel) return;
    const privacy = text(
      'Search shows your world name and player count to people sharing your internet connection. This may include other households. They still need your invite.'
    );
    panel.innerHTML = section(
      'Invite friends',
      invitation
        ? text(
            'Anyone with this link can join while it’s active. Revoke it to stop new arrivals. People already playing stay connected.'
          ) +
            output(invitation.url, 'Shared invite') +
            row(btn('peerRevoke', 'Revoke invite', 'warn')) +
            section(
              'Game search',
              privacy + btn('peerListing', listing ? 'Hide from search' : 'List in search', 'small')
            ) +
            '<p id="peer-signal" role="status"></p>'
        : text(
            'One link works for everyone. Saltline exchanges encrypted connection details online. Play and saves stay on your devices.'
          ) +
            btn('peerInvite', 'Create invite', 'primary') +
            text('Hidden from search until you choose to list this world.')
    );
    renderSignal();
  }
  function renderSignal() {
    const out = $('#peer-signal');
    if (!out) return;
    out.textContent =
      signalStatus === 'retry'
        ? 'Reconnecting to the invitation service…'
        : signalStatus === 'unlisted' && listing
          ? 'Search unavailable for this connection. Your invite still works.'
          : signalStatus === 'updating'
            ? 'Updating listing…'
            : listing
              ? 'Listed in game search.'
              : 'Hidden from search.';
  }
  function revoke() {
    invitation?.close();
    invitation = null;
    listing = false;
    signalStatus = '';
    // Do not allow an unused connection from a revoked invite to join later.
    for (const link of peers) if (!link.survivor) link.close();
  }
  function welcome() {
    if (!invitation || !server?.world || peers.size >= (guest?.local ? 7 : 8)) return null;
    const room = server;
    let request;
    const link = PeerLink.create({
      initiator: false,
      onRequest: (...args) => request(...args),
      onOpen() {
        clearTimeout(link.deadline);
        link.deadline = setTimeout(() => {
          if (!link.survivor) link.close();
        }, 90000);
      },
      onClose: () => unpair(link),
    });
    peers.add(link);
    link.deadline = setTimeout(() => link.close(), 45000);
    request = PeerSession.attach(room, link, () => server === room && peers.has(link), uid, digest);
    return link;
  }
  async function invite() {
    if (!server?.world || invitation) return;
    const room = server;
    report('Creating invite…');
    const active = await SaltlineInvites.host({
      details: () => ({ name: listing ? room.meta.name : '', count: room.clients.size }),
      accept: welcome,
      onStatus(state) {
        if (invitation !== active) return;
        signalStatus = state;
        if (state === 'expired') {
          revoke();
          resetInvite();
          report('Your invite expired. Create another in Manage & invite.');
        } else renderSignal();
      },
    });
    if (room !== server || !room.world) {
      active.close();
      return;
    }
    invitation = active;
    report('');
    resetInvite();
  }
  function connect() {
    const raw = $('#peer-offer').value.trim();
    const name = $('#peer-survivor').value.trim();
    if (!SaltlineInvites.parse(raw)) throw Error('Paste the full invite link from the host.');
    if (!name || /[<>]/.test(name)) throw Error('Enter a short survivor name.');
    stopScan();
    const link = (guest = PeerLink.create({
      initiator: true,
      onOpen: () => joinGuest(link, name),
      onClose() {
        clearTimeout(link.deadline);
        if (guest === link && !Coop.active) failed('Connection closed. Check that the host is online.');
      },
    }));
    function failed(message) {
      if (guest !== link || Coop.active) return;
      disconnect();
      open(raw, 'join');
      $('#peer-survivor').value = name;
      report(message);
    }
    show(
      'peer',
      heading('Joining world', 'Co-op · Browser invitation', 'radio') +
        '<div class="scroll">' +
        notice +
        text('Connecting to the host… Keep this page open.') +
        row(btn('close', 'Cancel')) +
        '</div>',
      'lobby peer-room peer-single'
    );
    link.deadline = setTimeout(
      () => failed('No direct connection. Try the same Wi-Fi or join a reachable server by address.'),
      55000
    );
    SaltlineInvites.connect(raw, link, () => guest === link).catch((err) => failed(err.message));
  }
  async function joinGuest(link, name) {
    clearTimeout(link.deadline);
    try {
      const info = await link.request('info', {});
      if (guest !== link) return;
      link.world = info.world;
      report('Joining ' + info.world.name + '…');
      ui.inert = true;
      await Coop.join({ name, host: false });
      write('coopName', name);
    } catch (err) {
      if (guest !== link) return;
      if (!link.world) {
        disconnect();
        open('', 'join');
        report(err.message);
        return;
      }
      show(
        'peer',
        heading(escapedText(link.world.name), 'Connected · Browser world', 'radio') +
          '<div class="scroll">' +
          notice +
          '<div class="lobby-fields"><label>' +
          tag('Your name') +
          '<input id="peer-survivor" maxlength="24" autocomplete="nickname"></label>' +
          '<label>' +
          tag('Returning survivor key') +
          '<input type="password" id="peer-key" placeholder="Leave empty for a new survivor" autocomplete="off"></label>' +
          btn('peerReturn', 'Use my saved survivor key', 'small') +
          text('Only load your key for a host you trust. Keep a copy from Crew if you change devices.') +
          row(btn('peerJoin', 'Join world', 'primary'), btn('close', 'Leave')) +
          '</div></div>',
        'lobby peer-room peer-single'
      );
      $('#peer-survivor').value = name;
      report(err.message);
    } finally {
      if (guest === link) ui.inert = false;
    }
  }
  function stopScan() {
    if (scan) for (const track of scan.getTracks()) track.stop();
    scan = null;
    if ($('#peer-scan')) $('#peer-scan').replaceChildren();
  }
  async function scanQR(target) {
    stopScan();
    const panel = $('#peer-scan');
    const camera = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
    });
    if (!panel.isConnected) {
      camera.getTracks().forEach((t) => t.stop());
      return;
    }
    scan = camera;
    try {
      const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
      panel.innerHTML = '<video muted playsinline></video>' + btn('peerScanStop', 'Close camera', 'small');
      const video = panel.querySelector('video');
      video.srcObject = camera;
      await video.play();
      async function frame() {
        if (scan !== camera) return;
        if (!panel.isConnected || !$('#' + target)) return stopScan();
        try {
          const hit = (await detector.detect(video)).find((q) => SaltlineInvites.parse(q.rawValue));
          if (hit && scan === camera) {
            $('#' + target).value = hit.rawValue;
            stopScan();
            report('Invitation scanned.');
            return;
          }
          setTimeout(frame, 200);
        } catch {
          stopScan();
          report('Camera unavailable. Paste the text instead.');
        }
      }
      frame();
    } catch (err) {
      stopScan();
      throw err;
    }
  }
  async function action(k, v) {
    const field = $('#peer-out');
    switch (k) {
      case 'peerScan':
        await scanQR(v);
        break;
      case 'peerScanStop':
        stopScan();
        break;
      case 'peerCopy':
        field.select();
        try {
          await navigator.clipboard.writeText(field.value);
          report('Copied.');
        } catch {
          report('Select and copy the invite link.');
        }
        break;
      case 'peerShare':
        await navigator.share({ text: field.value });
        break;
      case 'peerClear':
        $('#peer-file').value = '';
        break;
      case 'peerPlay':
      case 'peerStart':
        await start(k === 'peerPlay');
        break;
      case 'peerPause':
        server.paused = !server.paused;
        server.endRest('Host paused the world.');
        server.flush();
        $('[data-a="peerPause"]').textContent = server.paused ? 'Resume world' : 'Pause world';
        status();
        break;
      case 'peerBackup':
        await download();
        break;
      case 'peerInvite':
        await invite();
        break;
      case 'peerRevoke':
        revoke();
        resetInvite();
        report('Invite revoked. Existing players stay connected.');
        break;
      case 'peerListing':
        listing = !listing;
        signalStatus = 'updating';
        resetInvite();
        await invitation.refresh();
        break;
      case 'peerConnect':
        connect();
        break;
      case 'peerKick': {
        const p = [...peers].find((p) => p.survivor?.id === v);
        if (p && confirm('Disconnect this survivor?')) p.close();
        break;
      }
      case 'peerReturn': {
        const name = $('#peer-survivor').value.trim().toLowerCase();
        const saved = read('paired.' + guest.world.id + '.' + name);
        if (!saved)
          throw Error('No saved key for that name. Check the spelling or enter your private survivor key.');
        $('#peer-key').value = saved;
        report('Key loaded. Confirm this is the host you trust before joining.');
        break;
      }
      case 'peerJoin': {
        const name = $('#peer-survivor').value.trim();
        if (!name) throw Error('Enter a survivor name.');
        await Coop.join({ name, secret: $('#peer-key').value.trim(), host: false });
        write('coopName', name);
        break;
      }
    }
  }
  function handle(k, v) {
    if (!k.startsWith('peer')) return false;
    if (ui.inert) return true;
    report('');
    if (k === 'peerPlay' || k === 'peerStart') report('Opening the coast…');
    ui.inert = true;
    action(k, v)
      .catch((err) => report(err.message))
      .finally(() => {
        ui.inert = false;
      });
    return true;
  }
  function invited() {
    if (!location.hash.startsWith('#' + SaltlineInvites.tag) && !location.hash.startsWith('#' + PeerLink.tag))
      return false;
    const invitation = location.hash.slice(1);
    try {
      history.replaceState(null, '', location.href.split('#')[0]);
    } catch {}
    const ok = SaltlineInvites.parse(invitation);
    open(ok ? invitation : '', 'join');
    if (!ok) report('This link is incomplete or from an older version. Ask the host for a current invite.');
    return true;
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      server?.flush();
      stopScan();
    } else {
      keepAwake();
      invitation?.refresh();
    }
  });
  window.addEventListener('pagehide', () => {
    server?.flush();
    revoke();
    stopScan();
  });
  return {
    open,
    manage: hosted,
    async confirmExit() {
      if (!temporary) {
        server.flush();
        if (await saving) return true;
      }
      return confirm(
        'Leave without saving the latest changes? Download a backup from Manage & invite to keep them.'
      );
    },
    get temporary() {
      return temporary || writeError;
    },
    close,
    handle,
    disconnect,
    invited,
    get connected() {
      return !!guest;
    },
    request: (route, body) => guest.request(route, body),
  };
})();
