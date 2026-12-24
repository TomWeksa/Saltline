'use strict';

// This page uses only the local administrator endpoint. In particular,
// opening or refreshing it never creates a survivor or casts a rest vote.
(() => {
  const el = (id) => document.getElementById(id);
  const pad = (n) => String(n).padStart(2, '0');
  const timeOfDay = (min) => pad(Math.floor(min / 60) % 24) + ':' + pad(Math.floor(min) % 60);
  const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const timeFormat = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const stamp = (t) => dateFormat.format(t) + ' · ' + timeFormat.format(t);
  const settings = el('settings'),
    config = el('config'),
    question = el('confirm');
  let state,
    schedule,
    polling,
    active = false,
    stopped = false,
    hideNotice;
  let originalSettings;
  const text = (id, value) => {
    const node = el(id);
    if (node.textContent !== String(value)) node.textContent = value;
  };
  function message(id, value) {
    text(id, value || '');
    el(id).hidden = !value;
  }
  function node(tag, label) {
    const item = document.createElement(tag);
    item.textContent = label || '';
    return item;
  }
  function bytes(n) {
    if (n < 1024) return n + ' B';
    if (n < 1048576) return Math.ceil(n / 1024) + ' KB';
    return (n / 1048576).toFixed(2) + ' MB';
  }
  function duration(seconds) {
    const minutes = Math.floor(seconds / 60);
    return (
      (minutes >= 1440 ? Math.floor(minutes / 1440) + 'd ' : '') +
      timeOfDay(minutes) +
      ':' +
      pad(seconds % 60)
    );
  }
  function notify(copy, error = false) {
    clearTimeout(hideNotice);
    el('notice').classList.toggle('error', error);
    message('notice', copy);
    hideNotice = setTimeout(() => (el('notice').hidden = true), error ? 7000 : 3000);
  }
  function confirmAction(heading, description, action) {
    text('confirmHeading', heading);
    text('description', description);
    text('accept', action);
    question.returnValue = '';
    question.showModal();
    return new Promise((resolve) =>
      question.addEventListener('close', () => resolve(question.returnValue === 'accept'), { once: true })
    );
  }
  function button(copy, context, run) {
    const control = node('button', copy);
    control.type = 'button';
    control.setAttribute('aria-label', copy + ' ' + context);
    control.onclick = run;
    return control;
  }

  // A status poll should leave stable rows, selected addresses and editable
  // fields alone. Log and backup panes can be scrolled independently.
  const rendered = new Map();
  function rows(id, data, build) {
    const signature = JSON.stringify(data);
    if (signature === rendered.get(id)) return;
    const area = el(id),
      focus = area.contains(document.activeElement)
        ? document.activeElement.getAttribute('aria-label')
        : null;
    const offset = area.scrollTop;
    area.replaceChildren(...data.map(build));
    if (focus)
      Array.from(area.querySelectorAll('button'))
        .find((b) => b.getAttribute('aria-label') === focus)
        ?.focus({ preventScroll: true });
    area.scrollTop = offset;
    rendered.set(id, signature);
  }
  function playerRow(player) {
    const row = node('li'),
      info = node('div');
    info.append(
      node('strong', player.name),
      node('small', [player.state, player.place].filter(Boolean).join(' · '))
    );
    row.append(
      info,
      button('Disconnect', player.name, async () => {
        if (
          await confirmAction(
            'Disconnect ' + player.name + '?',
            'Their survivor stays saved. They can rejoin with the current invite.',
            'Disconnect'
          )
        )
          run({ op: 'kick', id: player.id }, 'Survivor disconnected.');
      })
    );
    return row;
  }
  function backupRow({ id, time, size }) {
    const row = node('li'),
      info = node('div'),
      label = stamp(time);
    const type = id.includes('-auto-') ? 'Automatic' : 'Manual';
    info.append(node('strong', label), node('small', type + ' · ' + bytes(size)));
    row.append(
      info,
      button('Download', label, () => run({ op: 'download', id })),
      button('Restore', label, async () => {
        if (
          await confirmAction(
            'Restore backup?',
            'Return to ' +
              label +
              '? Everyone will be disconnected. The server will back up the current world first.',
            'Restore world'
          )
        )
          run({ op: 'restore', id }, 'World restored. Players can rejoin.');
      })
    );
    return row;
  }
  function logRow(entry) {
    const row = node('li'),
      t = node('time', timeFormat.format(entry.time));
    t.dateTime = new Date(entry.time).toISOString();
    t.title = stamp(entry.time);
    row.append(t, node('span', entry.text));
    return row;
  }
  function setVisible(input, toggle, visible) {
    el(input).type = visible ? 'text' : 'password';
    text(toggle, visible ? 'Hide' : 'Show');
    el(toggle).setAttribute('aria-pressed', String(visible));
  }

  // The QR and shared link only contain the chosen server address.
  function ticket() {
    const address = el('address').value;
    if (el('scan').open) el('scan').close();
    const qr = el('qr');
    qr.innerHTML = address && typeof SaltlineQR !== 'undefined' ? SaltlineQR.render(address) : '';
    qr.hidden = !qr.firstElementChild;
    qr.parentElement.classList.toggle('plain', qr.hidden);
    text(
      'instructions',
      !qr.hidden ? 'Scan to join. Tap the QR code to enlarge it.' : 'Open the link in a browser.'
    );
    if (state.world.locked) el('instructions').append(' Send the code separately.');
  }
  function invitation(data) {
    const options = el('address');
    const urls = Array.from(new Set([data.preferred, ...data.urls].filter(Boolean)));
    const signature = JSON.stringify([urls, data.preferred, data.world.locked]);
    if (signature !== rendered.get('addresses')) {
      const selection = options.value;
      options.replaceChildren(...urls.map((url) => new Option(url, url)));
      if (data.preferred !== rendered.get('preferred') && data.preferred) options.value = data.preferred;
      else if (urls.includes(selection)) options.value = selection;
      rendered.set('addresses', signature);
      rendered.set('preferred', data.preferred);
      el('joinOptions').hidden = !urls.length;
      el('noAddress').hidden = !!urls.length;
      ticket();
    }
    el('protected').hidden = !data.world.locked;
    el('open').hidden = data.world.locked;
    if (el('code').value !== data.code) {
      setVisible('code', 'reveal', false);
      el('code').value = data.code;
    }
  }
  async function copy(value, success) {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // The system clipboard may be unavailable in older browser profiles.
      const field = node('input');
      field.value = value;
      field.readOnly = true;
      document.body.append(field);
      field.focus({ preventScroll: true });
      field.select();
      let copied = false;
      try {
        copied = document.execCommand('copy');
      } catch {}
      field.remove();
      if (!copied) {
        window.prompt('Select and copy this value', value);
        return;
      }
    }
    notify(success);
  }

  function render(data) {
    state = data;
    const { world, players, vote, log, backups, paused, emptyRuns } = state;
    const count = players.length;
    document.title = world.name + ' · Saltline server';
    text('worldName', world.name);
    text(
      'conditions',
      ['Day ' + (Math.floor(data.time / 1440) + 1), timeOfDay(data.time), data.season, data.weather]
        .filter(Boolean)
        .join(' · ')
    );
    text(
      'clock',
      paused
        ? 'World paused by administrator'
        : vote?.fast
          ? 'Resting together'
          : !count && !emptyRuns
            ? 'Clock paused until someone joins'
            : 'Clock running'
    );
    text('uptime', duration(data.uptime));
    text('lastSave', data.lastSave ? timeFormat.format(data.lastSave) : 'Pending');
    el('lastSave').title = data.lastSave ? stamp(data.lastSave) : '';
    text('size', bytes(data.size));
    text('seed', world.seed);
    text('count', count + ' / ' + world.limit);
    text('pause', paused ? 'Resume world' : 'Pause world');
    text(
      'policy',
      emptyRuns ? 'Time keeps moving when the world is empty.' : 'Time pauses when the last survivor leaves.'
    );
    message(
      'vote',
      vote &&
        (vote.fast
          ? 'Shared rest · ' + vote.left + ' min left'
          : 'Rest vote · ' + vote.yes.length + ' of ' + count + ' ready')
    );
    message('recovery', data.recovery);
    el('empty').hidden = !!count;
    el('noBackups').hidden = !!backups.length;
    el('noLog').hidden = !!log.length;
    rows('players', players, playerRow);
    rows('backups', backups, backupRow);
    rows('events', log, logRow);
    invitation(data);
    text('connection', 'Online');
    el('connection').className = 'connection online';
    el('outage').hidden = true;
    el('dashboard').hidden = false;
  }

  function download(blob, id) {
    const url = URL.createObjectURL(blob),
      a = node('a');
    a.href = url;
    a.download = 'Saltline-' + (id || Date.now()) + '.json';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  function failed(copy) {
    text('connection', stopped ? 'Stopped' : 'Offline');
    el('connection').className = 'connection offline';
    text('outageText', copy);
    el('outage').hidden = false;
    el('dashboard').hidden = true;
    text('retry', stopped ? 'Reconnect' : 'Retry now');
  }
  async function request(body, controller) {
    const limit = setTimeout(() => controller.abort(), body.op === 'status' ? 8000 : 30000);
    try {
      const response = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
        cache: 'no-store',
      });
      if (response.ok && body.op === 'download') return await response.blob();
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not complete this action.');
      return data;
    } finally {
      clearTimeout(limit);
    }
  }

  // A button press takes priority over a pending poll. Never retry a
  // write on a lost response, especially a restore or shutdown.
  function refreshLater() {
    clearTimeout(schedule);
    if (!stopped && !document.hidden) schedule = setTimeout(refresh, 3000);
  }
  async function refresh() {
    if (active || polling || stopped) return;
    clearTimeout(schedule);
    const controller = (polling = new AbortController());
    try {
      const data = await request({ op: 'status' }, controller);
      if (polling === controller) render(data);
    } catch (error) {
      if (polling === controller)
        failed(
          error instanceof TypeError || controller.signal.aborted
            ? 'Cannot reach the server. Check the launcher on this computer.'
            : error.message
        );
    } finally {
      if (polling === controller) {
        polling = null;
        refreshLater();
      }
    }
  }
  async function run(body, success) {
    if (active || stopped) return;
    clearTimeout(schedule);
    active = true;
    polling?.abort();
    polling = null;
    const commands = [...document.querySelectorAll('button:enabled')];
    for (const control of commands) control.disabled = true;
    try {
      const result = await request(body, new AbortController());
      if (body.op === 'download') return download(result, body.id);
      if (body.op === 'stop') {
        stopped = true;
        failed('World saved and server stopped. Start the dedicated server again to reopen it.');
        return;
      }
      if (body.op === 'settings') settings.close();
      render(result);
      if (success) notify(success);
    } catch (error) {
      const reason =
        error.name === 'AbortError' || error instanceof TypeError
          ? 'Connection lost. Check the server before trying again.'
          : error.message;
      if (settings.open) message('problem', reason);
      else notify(reason, true);
    } finally {
      active = false;
      for (const control of commands) control.disabled = false;
      refreshLater();
    }
  }

  function fingerprint(data) {
    return JSON.stringify([data.world.name, data.preferred, data.emptyRuns, data.code, data.codeFixed]);
  }
  function edit(network = false) {
    originalSettings = fingerprint(state);
    message('problem', '');
    el('name').value = state.world.name;
    el('preferred').value = state.preferred;
    el('advance').checked = state.emptyRuns;
    el('joinCode').value = state.code;
    el('joinCode').disabled = state.codeFixed;
    setVisible('joinCode', 'showEdit', false);
    text(
      'codeHint',
      state.codeFixed
        ? 'The launch settings control this code.'
        : 'Use 4–64 characters. Leave blank to allow anyone who can reach the server to join.'
    );
    settings.showModal();
    if (network) el('preferred').focus();
  }
  config.onsubmit = async (e) => {
    e.preventDefault();
    if (active) return;
    if (fingerprint(state) !== originalSettings)
      return message('problem', 'The server settings changed. Reopen this panel to see the latest values.');
    const name = el('name').value.trim(),
      code = el('joinCode').value;
    if (!name) return message('problem', 'Enter a world name.');
    if (
      !code &&
      state.world.locked &&
      !(await confirmAction(
        'Remove the join code?',
        'Anyone able to reach this address will be able to join.',
        'Remove code'
      ))
    )
      return;
    run(
      {
        op: 'settings',
        name,
        code,
        emptyRuns: el('advance').checked,
        preferred: el('preferred').value.trim(),
      },
      'Settings saved.'
    );
  };
  el('edit').onclick = () => edit();
  el('network').onclick = () => edit(true);
  el('cancel').onclick = () => settings.close();
  el('showEdit').onclick = () => setVisible('joinCode', 'showEdit', el('joinCode').type === 'password');
  el('reveal').onclick = () => setVisible('code', 'reveal', el('code').type === 'password');
  el('address').onchange = ticket;
  el('qr').onclick = () => {
    el('largeQR').replaceChildren(el('qr').firstElementChild.cloneNode(true));
    text('scanAddress', el('address').value);
    el('scan').showModal();
  };
  el('copyCode').onclick = () => copy(state.code, 'Join code copied.');
  el('copyLink').onclick = () => copy(el('address').value, 'Join address copied.');
  el('pause').onclick = () => run({ op: 'pause', value: !state.paused });
  el('backup').onclick = () => run({ op: 'backup' }, 'Backup created.');
  el('download').onclick = () => run({ op: 'download' });
  el('save').onclick = () => run({ op: 'save' }, 'World saved.');
  el('stop').onclick = async () => {
    if (
      await confirmAction(
        'Shut down the server?',
        'Save the current world and disconnect everyone. Players can return when you restart the server.',
        'Save and shut down'
      )
    )
      run({ op: 'stop' });
  };
  el('retry').onclick = () => {
    stopped = false;
    refresh();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      clearTimeout(schedule);
      setVisible('code', 'reveal', false);
    } else refresh();
  });
  refresh();
})();
