'use strict';

// A browser host owns its own world with no local Journey in the player UI.
// Only the paired data channels can send requests to this session.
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
    pending,
    release,
    wake,
    interval,
    scan,
    epoch = 0,
    lastSave = 0,
    saving,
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
            reject(Error('Another tab is already hosting this coast.'));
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
    if (!server || !$('#peer-stats')) return;
    const players = server.roster();
    const sky = server.world.coast.climate();
    const stats =
      tag('Day ' + day(server.world.time) + ' · ' + sky.name + ' · ' + sky.weather) +
      line('World', server.paused ? 'Paused' : players.length ? 'Running' : 'Waiting for crew') +
      line(
        'Browser save',
        writeError ? 'Failed' : lastSave ? 'Saved ' + new Date(lastSave).toLocaleTimeString() : 'Saving…'
      ) +
      line('Screen', wake ? 'Wake lock active' : 'Keep this tab visible') +
      section(
        'Crew · ' + players.length + ' / 8',
        players
          .map(
            (p) =>
              '<div class="peer-row">' +
              line(escapedText(p.name), escapedText(p.state)) +
              btn('peerKick:' + p.id, 'Disconnect', 'small') +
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
  async function start() {
    const generation = epoch;
    const name = $('#peer-name').value.trim() || 'Home Quay';
    const seed = $('#peer-seed').value.trim();
    if (seed && (!/^\d+$/.test(seed) || Number(seed) > 2147483647))
      throw Error('Use a seed from 0 to 2147483647.');
    try {
      await hold();
      db = await database();
      const old = await stored();
      if (epoch !== generation) throw Error('Cancelled.');
      const { Session, World, execute } = browserRuntime({ uid, randomSeed });
      const load = (record) =>
        new Session({
          World,
          execute,
          mode: 'dedicated',
          seed: seed ? Number(seed) : null,
          name,
          save,
          stored: record,
          code: '',
        });
      try {
        server = load(old);
      } catch (err) {
        const fallback = old && (await stored('previous'));
        if (!fallback || !confirm('Cannot open the latest save. Try the previous browser save?')) throw err;
        server = load(fallback);
      }
      if (!(await saving)) throw Error('Allow this site to save data before hosting.');
      if (epoch !== generation) throw Error('Cancelled.');
      write('peerWorld', server.meta.name);
      let uiTick = 0;
      interval = setInterval(() => {
        try {
          server.pulse();
        } catch (error) {
          server.paused = true;
          report('Hosting paused. Download a backup. ' + error.message);
        }
        if (++uiTick % 10 === 0) status();
      }, 100);
      keepAwake();
      hosted();
    } catch (error) {
      releaseHost();
      throw error;
    }
  }
  function bind(link) {
    let survivor = null,
      joins = 0;
    // The host pairs each guest explicitly. Only the host creates identities
    // and a channel cannot submit actions as a different guest.
    return async (route, body) => {
      if (!server || !peers.has(link) || !body || typeof body !== 'object') throw Error('Session closed.');
      if (route === 'info')
        return { mode: 'dedicated', local: false, running: true, world: server.summary(), urls: [], lan: [] };
      if (route === 'join' && !survivor && ++joins <= 12) {
        const key = uid() + uid();
        const proof = {
          key,
          keyHash: await digest(key),
          hash: await digest(typeof body.secret === 'string' ? body.secret : ''),
        };
        if (!server || !peers.has(link)) throw Error('Session closed.');
        const reply = server.join({ ...body, host: false, code: '' }, false, proof);
        survivor = { id: reply.id, ticket: reply.ticket };
        link.survivor = survivor;
        clearTimeout(link.deadline);
        status();
        return reply;
      }
      if (!survivor || body.id !== survivor.id || body.ticket !== survivor.ticket)
        throw Object.assign(Error('Rejoin with a new invitation.'), { status: 410 });
      if (route === 'sync') return server.sync(body);
      if (route === 'leave') {
        server.leave(server.auth(body));
        survivor = null;
        link.survivor = null;
        setTimeout(() => link.close(), 500);
        return { ok: true };
      }
      throw Error('Unknown request.');
    };
  }
  function unpair(link) {
    clearTimeout(link.deadline);
    peers.delete(link);
    const auth = link.survivor;
    if (server && auth && server.clients.get(auth.id)?.ticket === auth.ticket)
      server.leave(server.clients.get(auth.id));
    if (pending === link) pending = null;
    if (!pending) resetInvite();
    status();
  }
  function releaseHost() {
    clearInterval(interval);
    pending?.close();
    pending = null;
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
    link?.close();
    stopScan();
    epoch++;
  }
  async function close() {
    if (ui.inert) return;
    if (server) {
      if (!confirm('Save the browser world and disconnect everyone?')) return;
      server.flush();
      if (!(await saving) && !confirm('The save failed. Leave without saving?')) return;
      releaseHost();
    }
    disconnect();
    Lobby.open();
  }
  function download(data = { meta: server.meta, data: server.world.dump() }) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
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
      '" placeholder="Paste pairing text" spellcheck="false"></textarea></label>' +
      (window.BarcodeDetector && navigator.mediaDevices?.getUserMedia
        ? btn('peerScan:' + id, 'Scan QR', 'small')
        : '')
    );
  }
  const notice = '<p id="peer-info" role="status"></p><div id="peer-scan"></div>';
  function open(invite = '') {
    const supported = window.isSecureContext && window.RTCPeerConnection && window.crypto?.subtle;
    const previous = read('peerWorld');
    show(
      'peer',
      heading('Browser hosting', 'Experimental · Direct pairing', 'radio') +
        '<div class="scroll">' +
        notice +
        (supported
          ? '<div class="lobby-grid"><div>' +
            section(
              'Host without playing',
              text(
                'Keep this page open and your device awake. Guests need a separate invitation each. The world saves in this browser. '
              ) +
                '<div class="lobby-fields"><label>' +
                tag('World name') +
                '<input id="peer-name" maxlength="48" value="' +
                escapedText(previous || 'Home Quay') +
                '" ' +
                (previous ? 'readonly' : '') +
                '></label>' +
                '<label ' +
                (previous ? 'hidden' : '') +
                '>' +
                tag('Map seed') +
                '<input id="peer-seed" placeholder="Random" inputmode="numeric"></label>' +
                btn('peerStart', previous ? 'Resume hosting' : 'Start hosting', 'primary') +
                '</div>'
            ) +
            '</div><div>' +
            section(
              'Join a browser world',
              text(
                'Paste a private invitation from someone you trust. Pairing shares connection details with that person.'
              ) +
                input('peer-offer', 'Invitation') +
                row(btn('peerAnswer', 'Create reply', 'primary'))
            ) +
            '</div></div>' +
            text(
              'Use the same local network. A guest network or separate subnet can block pairing. For a permanent or routed world, use the dedicated launcher.'
            )
          : text(
              'Browser hosting needs WebRTC and a secure browser page. Open the HTTPS edition or the local lobby.'
            ) + '<a href="https://saltline.cabledknot9.chatgpt.site/">Open Saltline</a>') +
        '</div>',
      'lobby peer-room'
    );
    if ($('#peer-offer') && invite) {
      $('#peer-offer').value = invite;
      $('#peer-offer').scrollIntoView({ block: 'center' });
    }
  }
  function hosted() {
    show(
      'peer',
      heading(escapedText(server.meta.name), 'Browser host · No survivor', 'tent') +
        '<div class="scroll">' +
        notice +
        '<div class="lobby-grid"><div><div id="peer-stats"></div>' +
        row(
          btn('peerPause', 'Pause world'),
          btn('peerBackup', 'Download backup'),
          btn('close', 'Save and stop', 'warn')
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
    if (panel)
      panel.innerHTML = section(
        'Invite one person',
        text('They open your invitation and send back their reply. Accept only replies from your friends.') +
          btn('peerInvite', 'New invitation', 'primary', peers.size >= 8)
      );
  }
  async function invite() {
    if (!server || pending || peers.size >= 8) return;
    let request;
    const link = (pending = PeerLink.create({
      onRequest: (...args) => request(...args),
      onOpen() {
        peers.add(link);
        link.deadline = setTimeout(() => {
          if (!link.survivor) link.close();
        }, 180000);
        pending = null;
        report('Paired. Waiting for your guest to join.');
        resetInvite();
      },
      onClose() {
        unpair(link);
      },
    }));
    request = bind(link);
    try {
      const offer = await link.offer();
      // A phone opening a laptop's loopback link would call itself. For a
      // local file or local launcher, share the pairing text alone.
      const url =
        location.protocol !== 'https:' || ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
          ? offer
          : location.href.split('#')[0] + '#' + offer;
      if (pending !== link) return;
      $('#peer-invite').innerHTML =
        section('1 · Share your invite', output(url, 'Private invitation')) +
        section(
          '2 · Accept their reply',
          input('peer-reply', 'Reply') +
            row(btn('peerAccept', 'Accept reply', 'primary'), btn('peerCancel', 'Cancel'))
        );
    } catch (err) {
      link.close();
      throw err;
    }
  }
  async function answer() {
    const invitation = $('#peer-offer').value;
    if (!invitation.trim()) throw Error('Paste the invitation first.');
    const link = (guest = PeerLink.create({
      onOpen: () => joinForm(link),
      onClose: () => {
        if (guest === link && !Coop.active) {
          guest = null;
          open();
          report('Connection closed. Ask for another invitation.');
        }
      },
    }));
    try {
      const reply = await link.answer(invitation);
      if (link !== guest || link.open) return;
      show(
        'peer',
        heading('Send your reply', 'Pairing · Waiting for host', 'radio') +
          '<div class="scroll">' +
          notice +
          text(
            'Send this reply to the host or let them scan it here. Keep this page open until they accept.'
          ) +
          output(reply, 'Your reply') +
          row(btn('close', 'Cancel pairing')) +
          '</div>',
        'lobby peer-room'
      );
    } catch (err) {
      disconnect();
      throw err;
    }
  }
  async function joinForm(link) {
    try {
      const info = await link.request('info', {});
      if (link !== guest) return;
      show(
        'peer',
        heading(escapedText(info.world.name), 'Paired · Browser world', 'radio') +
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
        'lobby peer-room'
      );
      $('#peer-survivor').value = read('coopName') || '';
      link.world = info.world;
    } catch (err) {
      link.close();
      report(err.message);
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
          const hit = (await detector.detect(video)).find((q) => q.rawValue.includes(PeerLink.tag));
          if (hit && scan === camera) {
            $('#' + target).value = hit.rawValue;
            stopScan();
            report('Pairing text scanned.');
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
          report('Select and copy the pairing text.');
        }
        break;
      case 'peerShare':
        await navigator.share({ text: field.value });
        break;
      case 'peerStart':
        await start();
        break;
      case 'peerPause':
        server.paused = !server.paused;
        server.endRest('Host paused the world.');
        server.flush();
        $('[data-a="peerPause"]').textContent = server.paused ? 'Resume world' : 'Pause world';
        status();
        break;
      case 'peerBackup':
        download();
        break;
      case 'peerInvite':
        await invite();
        break;
      case 'peerCancel':
        stopScan();
        pending?.close();
        break;
      case 'peerAccept':
        stopScan();
        await pending.accept($('#peer-reply').value);
        report('Connecting… If the network blocks pairing, cancel and try the laptop server.');
        break;
      case 'peerAnswer':
        stopScan();
        await answer();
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
    ui.inert = true;
    action(k, v)
      .catch((err) => report(err.message))
      .finally(() => {
        ui.inert = false;
      });
    return true;
  }
  function invited() {
    if (!location.hash.startsWith('#' + PeerLink.tag)) return false;
    const invitation = location.hash.slice(1);
    history.replaceState(null, '', location.href.split('#')[0]);
    open(invitation);
    return true;
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      server?.flush();
      stopScan();
    } else keepAwake();
  });
  window.addEventListener('pagehide', () => {
    server?.flush();
    stopScan();
  });
  return {
    open,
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
