'use strict';

// A lobby link opens the other server's front door. Names, codes and
// character tokens always stay on the server origin where they were entered.
const Lobby = (() => {
  const launcher = 'http://127.0.0.1:8731/';
  const lastName = 'coopName';

  function address(value) {
    const raw = String(value || '').trim();
    if (!/^(?:https?:\/\/)?(?:[a-z\d.-]+|\[[a-f\d:.]+\])(?::\d{1,5})?\/?$/i.test(raw)) return '';
    try {
      const url = new URL(raw.includes('://') ? raw : 'http://' + raw);
      return url.port === '0' ? '' : url.href;
    } catch {
      return '';
    }
  }

  const setup = () => `
    <h3>Host or find a game</h3>
    <p>On a computer with Node.js, download and extract the
      <a href="https://github.com/TomWeksa/Saltline/archive/refs/heads/main.zip" target="_blank" rel="noopener noreferrer">Saltline source</a>. Open a terminal in that folder and run</p>
    <code>node server/start.js host</code>
    <p>Keep it running to host your own world or see other worlds on your Wi-Fi.</p>
    <a class="lobby-launch" href="${launcher}">Open local lobby ${svg('next')}</a>
    <small>${launcher}</small>
    <details><summary>Keep a world online</summary>
      <p>Run a dedicated server instead so others can play while you’re away.
        Share the address and join code printed in the terminal.</p>
      <code>node server/start.js dedicated --world harbour --name "Harbour"</code>
    </details>`;

  const direct = () => `
    <h3>Join by address</h3>
    <div class="lobby-fields">
      <div class="lobby-pair">
        <input id="lobby-address" aria-label="Server address" placeholder="192.168.1.8:8731" type="url"
          maxlength="280" spellcheck="false" autocomplete="off" autocapitalize="none" enterkeyhint="go">
        ${btn('lobbyOpen', 'Open')}
      </div>
      <p class="warn" id="lobby-link-error" role="alert"></p>
    </div>
    <p>Open a trusted host’s link to choose a name and join their world.</p>`;

  function openAddress() {
    const input = $('#lobby-address');
    const url = address(input.value);
    if (url) location.assign(url);
    else {
      $('#lobby-link-error').textContent = 'Enter a server address without a path, password or query.';
      input.focus();
    }
  }

  function worldSummary(w) {
    const type = w.mode === 'dedicated' ? 'Dedicated' : 'Hosted';
    const count = Number(w.count) + ' / ' + Number(w.limit);
    const access = w.locked ? 'Code required' : 'Open';
    return `<div><strong>${escapedText(w.name)}</strong>${tag(type + ' · ' + count + ' · ' + access)}</div>`;
  }

  function nearby(info) {
    if (!info.local) return text('Open the local launcher on your computer to discover other worlds.');
    const list = [];
    for (const w of info.lan) {
      const url = address(w.url);
      if (!url || w.id === info.world?.id) continue;
      list.push(`<a class="lobby-world" href="${url}" rel="noreferrer">
        ${picture(w.mode === 'host' ? 'tent' : 'chart')}
        <div>${worldSummary(w)}<small>${escapedText(new URL(url).host)}</small></div>
        ${svg('next')}</a>`);
    }
    return (
      list.join('') || text('No other worlds in sight. Keep this open to find games, or ask for an address.')
    );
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
  function browse(root) {
    const port = $('#lobby-port');
    const games = $('#lobby-games');
    let previous, lastGames;
    async function update() {
      if (!root.isConnected) return;
      if (!document.hidden && !ui.inert) {
        try {
          const info = await Coop.info();
          if (!root.isConnected) return;
          const w = info.world;
          const host = !!(info.local && info.mode === 'host' && !info.running);
          const key = JSON.stringify([host, info.running, w?.id, w?.locked]);
          if (previous !== key) {
            const name = $('#lobby-name')?.value ?? read(lastName);
            port.innerHTML = entry(host, w, info.running);
            if (name && $('#lobby-name')) $('#lobby-name').value = name;
            previous = key;
          } else if (w && $('#lobby-world')) $('#lobby-world').innerHTML = worldSummary(w);
          const next = nearby(info);
          if (lastGames !== next) {
            games.innerHTML = next;
            const jump = $('#lobby-wifi');
            const count = games.querySelectorAll('a').length;
            jump.hidden = !count;
            jump.textContent = 'On this Wi-Fi · ' + count + (count === 1 ? ' world' : ' worlds');
          }
          lastGames = next;
          $('#lobby-status').textContent = '';
        } catch {
          if (!root.isConnected) return;
          $('#lobby-status').textContent = 'Can’t reach this server. Retrying…';
          if (!previous) port.innerHTML = setup();
          games.replaceChildren();
          $('#lobby-wifi').hidden = true;
          lastGames = null;
        }
      }
      setTimeout(update, 3500);
    }
    update();
  }

  function open() {
    const online = Coop.available;
    const primary = online
      ? '<button data-a="lobbyWifi" id="lobby-wifi" hidden></button><div id="lobby-port">Contacting server…</div>'
      : setup();
    const games = online ? '<h3>On this Wi-Fi</h3><div id="lobby-games">Looking for worlds…</div>' : '';
    show(
      'coop',
      heading('Play together', 'Saltline / Co-op', 'radio') +
        `
      <div class="scroll">
        <p id="lobby-status" class="warn" role="status"></p>
        <div class="lobby-grid"><div>${primary}</div><div>${games}${direct()}</div></div>
        ${Coop.help()}
      </div>`,
      'lobby'
    );
    const root = $('.lobby');
    root.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.isComposing || !e.target.matches('input')) return;
      e.preventDefault();
      e.target.closest('.lobby-fields').querySelector('button').click();
    });
    if (online) browse(root);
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
        ${btn('lobbyCopy:' + i, 'Copy')}</div>`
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

  function crew() {
    if (!Coop.active) return open();
    show(
      'crew',
      heading('Crew', Coop.host ? 'Co-op / Hosting' : 'Co-op / Connected', 'radio') +
        `
      <div class="scroll">
        <div class="lobby-grid">
          <div><div id="lobby-crew-world"></div><div id="lobby-players"></div>
            <p>The world keeps moving while this menu is open.</p></div>
          <div id="lobby-invites">Looking up invite addresses…</div>
        </div>
        ${Coop.help()}
        <p>${
          Coop.host
            ? 'Ending the session saves the world and disconnects everyone.'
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
      case 'lobbyWifi':
        $('#lobby-games a')?.focus();
        break;
      case 'lobbyOpen':
        openAddress();
        break;
      case 'lobbyJoin':
        join();
        break;
      case 'lobbyCopy':
        copy(v);
        break;
      case 'lobbyEnd':
        $('#lobby-exit').innerHTML =
          btn('lobbyLeave', 'Save and disconnect everyone', 'warn') + btn('crew', 'Cancel');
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
