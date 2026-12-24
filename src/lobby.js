'use strict';

// A lobby link opens the other server's front door. Names, codes and
// character tokens always stay on the server origin where they were entered.
const Lobby = (() => {
  const launcher = 'http://127.0.0.1:8731/';
  const lastName = 'coopName';

  function address(value) {
    const raw = String(value || '').trim();
    // A damaged or outdated invite can resemble a DNS name. Never navigate
    // to it or put it in the address book when invite parsing fails.
    if (/^(?:https?:\/\/)?saltline\d+\.[a-z\d_-]{16,}\/?$/i.test(raw)) return '';
    const parts = /^(https?:\/\/)?([a-z\d.-]+|\[[a-f\d:.]+\])(?::(\d{1,5}))?\/?$/i.exec(raw);
    if (!parts || raw.length > 280) return '';
    try {
      // Bare IPs and home DNS names use Saltline’s default port. Full URLs
      // preserve normal HTTP and HTTPS defaults, including reverse proxies.
      const port = !parts[1] && !parts[3] ? ':8731' : '';
      const url = new URL((parts[1] || 'http://') + parts[2] + (parts[3] ? ':' + parts[3] : port));
      return url.port === '0' ? '' : url.href;
    } catch {
      return '';
    }
  }

  // This address book stays in the current browser origin. Never probe the
  // saved list or include invite codes or survivor keys in its entries.
  const savedKey = 'favouriteServers';
  function saved() {
    const list = read(savedKey);
    if (!Array.isArray(list)) return [];
    return list
      .filter((a) => a && typeof a.url === 'string' && typeof a.name === 'string' && address(a.url))
      .map((a) => ({ url: address(a.url), name: a.name.slice(0, 48) }));
  }

  function favourites() {
    const list = saved();
    if (!list.length) return '';
    return section(
      'Home servers',
      '<div class="lobby-saved-list">' +
        list
          .map(
            ({ url, name }, i) => `<div class="lobby-pair">
        <a href="${url}" class="lobby-world" rel="noreferrer">
          <div><strong>${escapedText(name || new URL(url).host)}</strong>
          ${name ? '<small>' + escapedText(url) + '</small>' : ''}</div>
        </a>
        ${btn('lobbyEdit:' + i, 'Edit', 'small')}
      </div>`
          )
          .join('') +
        '</div>'
    );
  }

  function editFavourite(i) {
    const item = saved()[i];
    const input = $('#lobby-address');
    input.dataset.saved = item?.url || '';
    input.value = item?.url || '';
    $('#lobby-label').value = item?.name || '';
    $('#lobby-link-error').textContent = '';
    $('#lobby-feedback').textContent = '';
    $('#lobby-actions').innerHTML = item
      ? btn('lobbySave', 'Save changes') +
        btn('lobbyRemove', 'Remove', 'small warn') +
        btn('lobbyCancel', 'Cancel', 'small')
      : directActions();
    if (item) input.focus();
  }

  function storeAddress(url, name, previous = '') {
    const list = saved().filter((a) => a.url !== previous && a.url !== url);
    if (url) list.unshift({ url, name: name.trim().slice(0, 48) });
    if (!write(savedKey, list)) {
      $('#lobby-link-error').textContent = 'This browser could not save the address. Check local storage.';
      return;
    }
    $('#lobby-saved').innerHTML = favourites();
    editFavourite();
    $('#lobby-feedback').textContent = url ? 'Saved in this lobby.' : 'Removed from this lobby.';
  }

  const setup = () => `
    <details><summary>Dedicated server &amp; Wi-Fi discovery</summary>
      <p>For an always-on server or automatic discovery on Wi-Fi, install Node.js 22 or newer on the host computer. Download and extract the
        <a href="https://github.com/TomWeksa/Saltline/archive/refs/heads/main.zip" target="_blank" rel="noopener noreferrer">Saltline source</a>.</p>
      <h3>Dedicated server</h3>
      <p>Run <strong>Saltline-Dedicated</strong> in the extracted folder. Choose .cmd on Windows, .command on macOS or .sh on Linux. You can also start it from a terminal.</p>
      <code>node server/start.js dedicated --world harbour --launch</code>
      <h3>Local lobby</h3>
      <p>Run this command from the source folder to host while playing or find other worlds on Wi-Fi.</p>
      <code>node server/start.js host</code>
      <a class="lobby-launch" href="${launcher}">Open local lobby</a>
      <small>${launcher}</small>
    </details>`;

  const browser = () => `
    <h3>Browser hosting &amp; invites</h3>
    <p>Play with friends or host without a survivor. Keep this page open and your device awake for guests to stay connected.</p>
    <div class="stack">
      ${mainBtn('browserHost:host', 'Host a world')}
      ${btn('browserHost:join', 'Join a browser world')}
    </div>
    ${setup()}`;

  const directActions = () => mainBtn('lobbyOpen', 'Open') + btn('lobbySave', 'Save address');
  const direct = (quick) => `
    <h3>${quick ? 'Server or browser invitation' : 'Join by address'}</h3>
    <div class="lobby-fields">
      <input id="lobby-address" aria-label="Server address or browser invitation" placeholder="Paste address or invitation"
        maxlength="66000" spellcheck="false" autocomplete="off" autocapitalize="none" enterkeyhint="go">
      <input id="lobby-label" aria-label="Server name (optional)" placeholder="Server name (optional)"
        maxlength="48" autocomplete="off" enterkeyhint="done">
      <div class="row" id="lobby-actions">${directActions()}</div>
      <p class="warn" id="lobby-link-error" role="alert"></p>
      <p class="good" id="lobby-feedback" role="status"></p>
    </div>
    <p>Enter a server address such as 192.168.2.50 or paste a private invitation from your host. Server addresses default to port 8731.</p>
    <div id="lobby-saved">${favourites()}</div>`;

  function openAddress(save) {
    const input = $('#lobby-address');
    const raw = input.value.trim();
    if (SaltlineInvites.parse(raw)) {
      if (!save) return PeerWorld.open(raw, 'join');
      $('#lobby-feedback').textContent = '';
      $('#lobby-link-error').textContent =
        'Only server addresses can be saved. Choose Open to join by invite.';
      return;
    }
    const url = address(raw);
    if (url) {
      if (save) storeAddress(url, $('#lobby-label').value, input.dataset.saved);
      else location.assign(url);
    } else {
      $('#lobby-feedback').textContent = '';
      $('#lobby-link-error').textContent =
        'Paste the full invitation or enter a server address without a path, password or query.';
      input.focus();
    }
  }

  function worldSummary(w) {
    const type = w.mode === 'dedicated' ? 'Dedicated' : 'Hosted';
    const count = Number(w.count) + ' / ' + Number(w.limit);
    const access = w.locked ? 'Code required' : 'Open';
    return `<div><strong><bdi>${escapedText(w.name)}</bdi></strong>${tag(type + ' · ' + count + ' · ' + access)}</div>`;
  }

  function nearby(info) {
    if (!info?.local) return [];
    return info.lan
      .filter((w) => w.id !== info.world?.id)
      .map((w) => ({ ...w, url: address(w.url) }))
      .filter((w) => w.url);
  }

  function lanCard(w, i) {
    return `<div class="lobby-pair"><a id="lobby-near-${i}" class="lobby-world" href="${w.url}" rel="noreferrer">
        ${picture(w.mode === 'host' ? 'tent' : 'chart')}
        <div>${worldSummary(w)}<small>${escapedText(new URL(w.url).host)}</small></div>
        </a>${btn('lobbyBookmark:' + i, 'Save', 'small')}</div>`;
  }

  // Browser listings are public hints only. No address, identifier or invite
  // from a listing can turn into a link or be used to start a connection.
  function browserCard(w, i) {
    return `<div class="lobby-pair">
      <div class="lobby-world" id="browser-game-${i}"><div><strong><bdi>${escapedText(w.name)}</bdi></strong>
        ${tag(Number(w.count) + ' / ' + Number(w.limit) + ' · Invite required')}</div></div>
      <button class="small" aria-describedby="browser-game-${i}">Enter invite</button>
    </div>`;
  }

  const searchPanel = (online) => `
    <div class="lobby-top">
      <button id="lobby-search" aria-controls="lobby-results" aria-expanded="false" aria-describedby="lobby-scope">${svg('radio')}Search for games</button>
      <span id="lobby-scope">Browser search uses Saltline’s online directory.</span>
      ${online ? btn('browserHost', 'Browser hosting &amp; invites') : ''}
      <a id="lobby-admin" href="/admin" hidden>Manage server</a>
    </div>
    <section id="lobby-results" aria-label="Game search" hidden>
      <div class="lobby-filters">
        <input id="lobby-filter" aria-label="Filter by world name" type="search" placeholder="Filter by world name"
          maxlength="80" spellcheck="false" autocomplete="off">
        <button id="lobby-refresh">Refresh</button>
        <span id="lobby-count" class="tag" role="status"></span>
      </div>
      <div id="lobby-listings" ${online ? 'class="lobby-grid"' : ''}>
        <div>
          <h3>Browser worlds · same internet connection</h3>
          <p>May include other networks sharing this connection. You still need the host’s invite.</p>
          <div id="lobby-browser-games"></div>
        </div>
      </div>
    </section>`;

  function discovery(root) {
    const toggle = $('#lobby-search');
    const panel = $('#lobby-results');
    const filter = $('#lobby-filter');
    const refresh = $('#lobby-refresh');
    const browserGames = $('#lobby-browser-games');
    const wifi = $('#lobby-network');
    const home = wifi?.parentNode;
    const games = $('#lobby-games');
    let lan = [],
      worlds = [],
      lastLan,
      lastBrowser,
      timer,
      generation = 0;
    let lanStatus = 'Looking for worlds…';
    let browserStatus;

    function render() {
      const query = panel.hidden ? '' : filter.value.trim().toLowerCase();
      const matches = (w) => w.name.toLowerCase().includes(query);
      const local = lan.filter(matches);
      if (wifi) {
        const cards =
          local.map(lanCard).join('') || text(lan.length ? 'No matching Wi-Fi worlds.' : lanStatus);
        if (lastLan !== cards) games.innerHTML = lastLan = cards;
        const jump = $('#lobby-wifi');
        jump.hidden = !panel.hidden || !lan.length;
        jump.textContent = 'On this Wi-Fi · ' + lan.length + (lan.length === 1 ? ' world' : ' worlds');
      }
      if (panel.hidden) return;
      const visible = worlds.filter(matches);
      const cards =
        visible.map(browserCard).join('') ||
        text(worlds.length ? 'No matching browser worlds.' : browserStatus);
      if (lastBrowser !== cards) browserGames.innerHTML = lastBrowser = cards;
      const count = local.length + visible.length;
      const total = lan.length + worlds.length;
      const summary = (query ? count + ' of ' : '') + total + (total === 1 ? ' game' : ' games');
      if ($('#lobby-count').textContent !== summary) $('#lobby-count').textContent = summary;
    }

    function setLan(info) {
      lan = nearby(info);
      lanStatus = !info
        ? 'Wi-Fi listings unavailable.'
        : info.local
          ? 'No other worlds in sight. Keep this open to find games, or ask for an address.'
          : 'Open the local launcher on your computer to discover other worlds.';
      render();
    }

    // Poll only after an explicit search. Ignore a late response if this
    // lobby was closed or a new search has since started.
    async function update() {
      if (!root.isConnected || panel.hidden) return;
      clearTimeout(timer);
      if (!document.hidden && !ui.inert) {
        const request = generation;
        refresh.disabled = true;
        let found;
        try {
          found = await SaltlineInvites.search();
        } catch {
          found = null;
        }
        if (request !== generation || !root.isConnected) return;
        worlds = Array.isArray(found)
          ? found.filter(
              (w) => typeof w?.name === 'string' && Number.isInteger(w.count) && Number.isInteger(w.limit)
            )
          : [];
        browserStatus = Array.isArray(found)
          ? 'No browser worlds listed. You can still join with an invite.'
          : 'Browser search unavailable. Try again or ask the host for an invite.';
        refresh.disabled = false;
        render();
      }
      timer = setTimeout(update, 12000);
    }

    function toggleSearch() {
      panel.hidden = !panel.hidden;
      toggle.setAttribute('aria-expanded', String(!panel.hidden));
      toggle.innerHTML = panel.hidden ? svg('radio') + 'Search for games' : svg('close') + 'Stop search';
      if (wifi) (panel.hidden ? home : $('#lobby-listings')).append(wifi);
      clearTimeout(timer);
      generation++;
      worlds = [];
      filter.value = '';
      browserStatus = 'Searching for browser worlds…';
      render();
      if (panel.hidden) {
        browserGames.replaceChildren();
        lastBrowser = null;
      } else update();
    }

    const refreshLan = wifi && browse(root, setLan);
    toggle.addEventListener('click', toggleSearch);
    filter.addEventListener('input', render);
    refresh.addEventListener('click', () => {
      refreshLan?.();
      update();
    });
    browserGames.addEventListener('click', (e) => {
      if (!e.target.closest('button')) return;
      toggleSearch();
      const input = $('#lobby-address');
      if (input.dataset.saved) editFavourite();
      input.focus();
      input.select();
    });
  }

  const field = (id, label, hint, attrs) => `<label>${tag(label)}
    <input id="lobby-${id}" placeholder="${hint}" ${attrs}></label>`;

  function entry(host, w, running) {
    if (!host && (!running || !w))
      return section('Waiting for the host', text('You can join here as soon as the host opens the world.'));
    const title = host ? (w ? 'Host saved world' : 'Host a world') : 'Join world';
    const settings = host && !w;
    const code = host || w.locked;
    return `<h3>${title}</h3>
      ${w ? '<div id="lobby-world">' + worldSummary(w) + '</div>' : ''}
      ${host ? text('Friends can play while you’re here. Leaving saves the world and ends the session for everyone.') : ''}
      <div class="lobby-fields" id="lobby-entry" data-host="${host}">
        ${field('name', 'Your name', 'Choose a unique name', 'maxlength="24" autocomplete="nickname"')}
        ${
          settings
            ? field('world-name', 'World name', 'Home Quay', 'maxlength="48"') +
              field('seed', 'Map seed', 'Random', 'inputmode="numeric" maxlength="10"')
            : ''
        }
        ${
          code
            ? field(
                'code',
                host && w ? 'Change join code' : 'Join code',
                host && w
                  ? 'Leave blank to keep current setting'
                  : settings
                    ? 'Optional · 4–64 characters'
                    : 'Ask the host',
                'type="password" autocomplete="off" maxlength="64"'
              )
            : ''
        }
        ${
          host
            ? ''
            : '<details><summary>Returning on a different device?</summary>' +
              field(
                'key',
                'Private survivor key',
                'From your Crew menu',
                'type="password" autocomplete="off" maxlength="48"'
              ) +
              '</details>'
        }
        <p id="lobby-join-error" class="warn" role="alert"></p>
        ${mainBtn('lobbyJoin', host ? (w ? 'Resume hosting' : 'Start hosting') : 'Join world')}
      </div>
      <p>Use this browser and the same address to return to your character.</p>`;
  }

  // Preserve input, scroll position and keyboard focus across discovery updates.
  function browse(root, setLan) {
    const port = $('#lobby-port');
    let previous,
      timer,
      pending = false;
    async function update() {
      if (!root.isConnected || pending) return;
      clearTimeout(timer);
      if (!document.hidden && !ui.inert) {
        pending = true;
        try {
          const info = await Coop.info();
          if (!root.isConnected) return;
          const w = info.world;
          $('#lobby-admin').hidden = !(info.mode === 'dedicated' && info.local && info.admin);
          const host = !!(info.local && info.mode === 'host' && !info.running);
          const key = JSON.stringify([host, info.running, w?.id, w?.locked]);
          if (previous !== key) {
            const name = $('#lobby-name')?.value ?? read(lastName);
            port.innerHTML = entry(host, w, info.running);
            if (name && $('#lobby-name')) $('#lobby-name').value = name;
            previous = key;
          } else if (w && $('#lobby-world')) $('#lobby-world').innerHTML = worldSummary(w);
          setLan(info);
          $('#lobby-status').textContent = '';
        } catch {
          if (!root.isConnected) return;
          $('#lobby-status').textContent = 'Can’t reach this server. Retrying…';
          if (!previous && !port.querySelector('details')) port.innerHTML = setup();
          $('#lobby-admin').hidden = true;
          setLan(null);
        } finally {
          pending = false;
        }
      }
      timer = setTimeout(update, 3500);
    }
    update();
    return update;
  }

  function open(quick = false) {
    const online = Coop.available;
    const primary = online
      ? '<button data-a="lobbyWifi" id="lobby-wifi" hidden></button><div id="lobby-port">Contacting server…</div>'
      : browser();
    const games = online
      ? '<div id="lobby-network"><h3>On this Wi-Fi</h3><div id="lobby-games">Looking for worlds…</div></div>'
      : '';
    const joinPanel = direct(quick) + games;
    const columns = online && !quick ? [primary, joinPanel] : [joinPanel, primary];
    show(
      'coop',
      heading(quick ? 'Join by address' : 'Play together', 'Saltline / Co-op', 'radio') +
        `
      <div class="scroll">
        ${searchPanel(online)}
        <p id="lobby-status" class="warn" role="status"></p>
        <div class="lobby-grid"><div>${columns[0]}</div><div>${columns[1]}</div></div>
        ${Coop.help()}
      </div>`,
      'lobby'
    );
    const root = $('.lobby');
    if (quick && matchMedia('(pointer: fine)').matches) $('#lobby-address').focus({ preventScroll: true });
    root.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.isComposing || !e.target.matches('input')) return;
      e.preventDefault();
      if (e.target.id === 'lobby-filter') return;
      if (e.target.id === 'lobby-label') openAddress(true);
      else e.target.closest('.lobby-fields').querySelector('button').click();
    });
    discovery(root);
  }

  async function join() {
    const host = $('#lobby-entry').dataset.host === 'true';
    const name = $('#lobby-name').value.trim();
    const code = $('#lobby-code')?.value || '';
    const seed = $('#lobby-seed')?.value.trim();
    const worldName = $('#lobby-world-name')?.value.trim() || 'Home Quay';
    const message = $('#lobby-join-error');
    if (!name) return (message.textContent = 'Choose a name for your character.');
    if (seed && (!/^\d+$/.test(seed) || +seed > 2147483647))
      return (message.textContent = 'Enter a seed from 0 to 2147483647 or leave it blank.');
    if ((code || (!host && $('#lobby-code'))) && code.length < 4)
      return (message.textContent = 'Enter a join code of at least four characters.');
    ui.inert = true;
    message.textContent = 'Connecting…';
    try {
      await Coop.join({
        name,
        code,
        host,
        worldName,
        secret: $('#lobby-key')?.value.trim(),
        seed: seed ? Number(seed) : null,
      });
      write(lastName, name);
    } catch (error) {
      message.textContent = error.message;
    } finally {
      ui.inert = false;
    }
  }

  function invites(info) {
    const urls = [...new Set([location.origin, ...info.urls].map(address))].filter(
      (url) => url && !/^(localhost|127\..*|\[::1\])$/i.test(new URL(url).hostname)
    );
    if (!urls.length) return text('No Wi-Fi address available. Check your network and reopen this panel.');
    return section(
      'Invite a friend',
      text(
        'Share an address they can reach.' + (info.world?.locked ? ' Send the join code separately.' : '')
      ) +
        urls
          .map(
            (url, i) => `<div class="lobby-pair">
        <input id="lobby-invite-${i}" readonly value="${url}" aria-label="Invite address ${i + 1}">
        ${btn('lobbyCopy:' + i, 'Copy')}</div>
        <details class="lobby-qr"><summary>Show QR for ${new URL(url).host}</summary>
        ${SaltlineQR.render(url)}</details>`
          )
          .join('') +
        '<p id="lobby-copy" class="good" role="status"></p>'
    );
  }

  async function copy(i) {
    const input = $('#lobby-invite-' + i);
    const feedback = $('#lobby-copy');
    input.focus();
    input.select();
    try {
      await navigator.clipboard.writeText(input.value);
      feedback.textContent = 'Address copied.';
    } catch {
      // Most Wi-Fi pages use HTTP, where the Clipboard API is unavailable.
      let copied = false;
      try {
        copied = document.execCommand('copy');
      } catch {}
      feedback.textContent = copied ? 'Address copied.' : 'Select and copy the address above.';
    }
  }

  const temporaryHost = () => Coop.peer && Coop.host && PeerWorld.temporary;
  function crew() {
    if (!Coop.active) return open();
    const hostAdvice = temporaryHost()
      ? 'This session may not be saved. Download a backup from Manage &amp; invite before disconnecting everyone.'
      : 'Ending the session saves the world and disconnects everyone.';
    show(
      'crew',
      heading('Crew', Coop.host ? 'Co-op / Hosting' : 'Co-op / Connected', 'radio') +
        `
      <div class="scroll">
        <div class="${Coop.peer ? '' : 'lobby-grid'}">
          <div><div id="lobby-crew-world"></div><div id="lobby-players"></div>
            <p>The world keeps moving while this menu is open.</p></div>
          ${Coop.peer ? '' : '<div id="lobby-invites">Looking up invite addresses…</div>'}
        </div>
        ${Coop.host && Coop.peer ? btn('browserHost:manage', svg('radio') + 'Manage &amp; invite') : ''}
        ${Coop.help()}
        <p>${
          Coop.host
            ? hostAdvice
            : Coop.peer
              ? 'Use the host’s invite and the same survivor name to return.'
              : 'Return to this address in the same browser to pick up where you left off.'
        }</p>
        <details><summary>Private survivor key</summary>
          <p>Save this key before changing device or server address. Enter it with your survivor name to return. Keep it private.</p>
          <input readonly aria-label="Private survivor key" value="${escapedText(Coop.secret)}">
        </details>
        <div class="row" id="lobby-exit">
          ${mainBtn('close', 'Resume')}${btn('guide', 'Field guide')}${btn('settings', 'Settings')}
          ${Coop.host ? btn('lobbyEnd', 'End session') : btn('lobbyLeave', 'Leave world')}
        </div>
      </div>`,
      'lobby'
    );
    const members = $('#lobby-players');
    let previous;
    function list() {
      if (!members.isConnected) return;
      const roster = section(
        'Online · ' + Coop.players.length,
        Coop.players
          .map(({ id, name, host }) =>
            line(escapedText(name), id === Coop.id ? (Coop.host ? 'You · Host' : 'You') : host ? 'Host' : '')
          )
          .join('')
      );
      if (roster !== previous) members.innerHTML = roster;
      previous = roster;
      setTimeout(list, 1600);
    }
    list();
    if (Coop.peer) return;
    const panel = $('#lobby-invites');
    Coop.info()
      .then((info) => {
        if (!panel.isConnected) return;
        if (info.world) $('#lobby-crew-world').innerHTML = tag(escapedText(info.world.name));
        panel.innerHTML = invites(info);
      })
      .catch(() => {
        panel.textContent = 'Couldn’t load invites. Reopen this panel to try again.';
      });
  }

  async function leave() {
    ui.inert = true;
    try {
      await Coop.leave();
    } catch (error) {
      note(error.message, 'warn');
    } finally {
      ui.inert = false;
    }
  }

  function handle(k, v) {
    switch (k) {
      case 'lobbyAddress':
        open(true);
        break;
      case 'lobbyWifi':
        $('#lobby-games a')?.focus();
        break;
      case 'lobbyBookmark': {
        const server = $('#lobby-near-' + Number(v));
        const url = server && address(server.href);
        if (url) storeAddress(url, server.querySelector('strong').textContent);
        break;
      }
      case 'lobbyEdit':
        editFavourite(Number(v));
        break;
      case 'lobbyCancel':
        editFavourite();
        break;
      case 'lobbyRemove':
        storeAddress('', '', $('#lobby-address').dataset.saved);
        break;
      case 'lobbyOpen':
      case 'lobbySave':
        openAddress(k === 'lobbySave');
        break;
      case 'lobbyJoin':
        join();
        break;
      case 'lobbyCopy':
        copy(v);
        break;
      case 'lobbyEnd':
        $('#lobby-exit').innerHTML =
          btn(
            'lobbyLeave',
            temporaryHost() ? 'Disconnect everyone' : 'Save and disconnect everyone',
            'warn'
          ) + btn('crew', 'Cancel');
        break;
      case 'lobbyLeave':
        leave();
        break;
      default:
        return false;
    }
    return true;
  }

  return { open, crew, handle };
})();
