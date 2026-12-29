// The transceiver has a screen and two scroll keys. A separate device supplies
// the keyboard. The simulation enforces the same rule for every transmission.
let mailCursor = 0;
let writing = null;

function pairingHelp() {
  return (
    '<div class="pairing">' +
    '<strong>Receive only</strong>' +
    text(
      'Carry a charged phone or laptop to send and reply. Check cars and substations or use a work bench.'
    ) +
    row(
      ...['phone', 'laptop'].map((i) =>
        btn('recipe:' + projectId(i), picture(i) + (i === 'phone' ? 'Phone' : 'Laptop') + ' recipe', 'small')
      )
    ) +
    '</div>'
  );
}

function operatorAvailable(z, net) {
  return z >= 0 && !!net.find((n) => n.z === z && n.hop);
}
function meshScreen(net, radio, device) {
  const active = radio.battery > 0,
    log = S.messages;
  const msg = log[mailCursor],
    z = G.operator(msg);
  const n = log.length,
    peer = msg?.out ? msg.to : msg?.from;
  const unread = new Set(G.unread());
  const crew = CrewRadio.contacts(net);
  const signals = net.concat(crew.filter((p) => p.link).map((p) => p.link));
  const live = signals.some((n) => n.hop);
  const bars =
    '<span class="aerial" aria-hidden="true">' +
    [1, 2, 3, 4]
      .map(
        (i) =>
          '<b style="height:' +
          3 * i +
          'px;opacity:' +
          (signals.some((n) => n.hop && n.strength >= (i - 1) * 25) ? 1 : 0.22) +
          '"></b>'
      )
      .join('') +
    '</span>';
  const parent = msg?.parent ? log.find((m) => m.id === msg.parent) : null;
  const board =
    '<div class="receiver">' +
    '<div class="case-top"><i></i>SHORE &nbsp; / &nbsp; 08 <span></span><i></i></div>' +
    '<div id="lcd" role="region" aria-label="Transceiver display" aria-live="polite">' +
    '<div class="lcd-top">' +
    bars +
    (live ? 'LINKED' : 'OFFLINE') +
    '<time>NOW ' +
    when(S.t) +
    '</time>' +
    '<b>' +
    devicePowerLabel(radio) +
    '</b></div>' +
    (msg
      ? '<div class="call">' +
        (msg.out ? 'TO &nbsp;' : 'FROM &nbsp;') +
        escapedText(peer) +
        '</div>' +
        '<div class="meta">D' +
        day(msg.when) +
        ' &nbsp; ' +
        when(msg.when) +
        ' &nbsp; ' +
        msg.hop +
        ' HOP' +
        (msg.hop === 1 ? '' : 'S') +
        (msg.out
          ? ' · SENT'
          : msg.channel === 'bulletin'
            ? ' · BROADCAST'
            : msg.channel === 'farm'
              ? ' · TELEMETRY'
              : ' · RECEIVED') +
        '</div>' +
        '<div class="transcript" dir="auto">' +
        escapedText(msg.copy) +
        '</div>'
      : '<div class="call">Listening…</div><div class="transcript">Move within range of a harbour or a powered repeater to pick up the next broadcast.</div>') +
    '</div>' +
    '<div class="scrollkeys">' +
    btn('older', svg('back') + 'Older', 'small', mailCursor + 1 >= n) +
    tag((n ? n - mailCursor : 0) + ' / ' + n) +
    btn('newer', 'Newer' + svg('next'), 'small', mailCursor === 0) +
    '</div></div>';
  const friend = msg?.channel === 'crew';
  const inRange = friend ? !!crew.find((p) => p.id === msg.peer)?.link : operatorAvailable(z, net);
  const canSend = device && active && radio.battery >= Stock.chargeCost(radio, 4) && inRange;
  const actions = row(
    device && friend
      ? mainBtn('crewReply', msg.out ? 'Write again' : 'Reply', !canSend)
      : device && z >= 0
        ? msg.out
          ? mainBtn('compose:' + z, 'Write again', !canSend)
          : mainBtn('reply', 'Reply', !canSend)
        : '',
    msg && Number.isInteger(msg.pin) ? btn('point:' + msg.pin, 'Map pin') : '',
    msg?.channel === 'dispatch' ? btn('radioTab:run', 'North Run') : '',
    msg?.task === 'whiteTor' && S.tasks?.entries?.whiteTor ? btn('tab:tasks', 'Journal · Tasks') : '',
    parent ? btn('readPacket:' + log.indexOf(parent), msg.out ? 'Original' : 'In reply to') : ''
  );
  const history = log
    .map((m, i) =>
      btn(
        'readPacket:' + i,
        '<span class="direction ' +
          (m.out ? 'tx' : 'rx') +
          '">' +
          (m.out ? 'TX' : 'RX') +
          '</span><span>' +
          escapedText(m.out ? m.to : m.from) +
          tag(
            'D' +
              day(m.when) +
              ' · ' +
              when(m.when) +
              ' · ' +
              (m.out ? 'Sent' : m.channel === 'bulletin' ? 'Broadcast' : 'Received')
          ) +
          '<span class="sample">' +
          escapedText(m.copy) +
          '</span></span>' +
          (unread.has(m) ? '<strong>Unread</strong>' : ''),
        'entry packet' + (mailCursor === i ? ' sel' : '') + (unread.has(m) ? ' unread' : '')
      )
    )
    .join('');
  return (
    '<div class="messenger"><section class="receiver-side">' +
    board +
    actions +
    (device && (z >= 0 || friend) && !canSend
      ? text(
          !inRange
            ? friend
              ? 'Crew handset offline or out of range.'
              : 'Outside coverage. Your messages are saved.'
            : 'Recharge to transmit.'
        )
      : '') +
    '</section><section class="mail-side">' +
    (device
      ? '<div class="paired">' +
        picture(device.i) +
        '<span>' +
        defs[device.i].name +
        tag('Paired') +
        '</span>' +
        btn('radioTab:links', 'New message', 'small') +
        '</div>'
      : pairingHelp()) +
    '<div class="mail-title">' +
    tag('Message log') +
    (unread.size
      ? btn(
          'nextUnread',
          unread.size + ' unread' + svg('next'),
          'small next-unread',
          false,
          'Read next unread message · ' + unread.size + ' left'
        )
      : tag('0 unread')) +
    tag(n + ' / 40') +
    '</div>' +
    '<div class="history">' +
    (history || text('Received and sent messages appear here.')) +
    '</div></section></div>'
  );
}

function meshRoute(net, target) {
  const labels = [];
  for (let n = target; n; n = net.find((a) => a.hop === n.hop - 1 && a.p === n.parent)) {
    labels.unshift(n.name);
    if (!n.hop) break;
  }
  return line(target.hop === 1 ? '1 hop' : target.hop + ' hops', labels.join(' → '));
}

function northRunScreen(net, radio, device) {
  const run = S.northRun;
  const active = NorthRun.pending(G);
  const wait = run ? Math.max(0, Math.ceil((run.next - S.t) / 60)) : 0;
  const walls = net.filter((n) => n.baseRelay);
  const link = walls.filter((n) => n.hop).sort((a, b) => a.hop - b.hop || b.strength - a.strength)[0];
  const cost = Stock.chargeCost(radio, 4);
  let body =
    '<div class="paired">' +
    picture(run ? 'dynamo' : 'radio') +
    '<span>' +
    (run ? NorthRun.name : 'North Run · Unanswered call') +
    tag(run ? 'Dispatch channel open' : 'Wall repeaters only') +
    '</span></div>';
  if (active) {
    body +=
      section(
        'Box ' + Number(run.number) + ' · ' + escapedText(run.label),
        text('“Look for the two orange straps. Leave the box empty and I’ll know it reached you.”') +
          line(escapedText(run.place), 'X ' + x(run.p) + ' · Y ' + y(run.p)) +
          row(mainBtn('point:' + Number(run.p), 'Show bearing'))
      ) + (CrewRadio.active() ? text('This delivery is shared by the whole crew.') : '');
  } else if (run) {
    body += text('“Box collected. Keep the wall set on. Our next lorry is heading inland.”');
  } else {
    body += text(
      '“Anyone still keeping a station on the coast? We’re running freight inland. Check in through a wall set and we’ll put your name down.”'
    );
  }
  if (wait) body += line('Next departure', 'In ' + wait + ' h');
  if (link) {
    body += meshRoute(net, link);
    if (!active && !wait) {
      if (!device) body += pairingHelp();
      else if (radio.battery < cost) body += text('Recharge your handset to check in.');
      else
        body += row(
          mainBtn('send:dispatch:' + link.p, (run ? 'Request delivery' : 'Check in') + ' · ' + cost + '%')
        );
    }
  } else if (walls.length) {
    body += text(
      walls.some((n) => n.r)
        ? 'Move closer to a wall repeater or bridge the gap with another relay.'
        : 'Wall repeater offline. Restore power or recharge it at the wall.'
    );
  } else {
    body += text(
      'Mount a mesh repeater on the outer wall of an unowned building. Bring a phone or laptop to answer.'
    );
  }
  body += text('Each run leaves one box inland. Collect it and allow three days between departures.');
  return '<div class="scroll">' + body + '</div>';
}

function meshRequests(chosen, radio, device, ready) {
  if (chosen.service) return '';
  if (!device) return pairingHelp();
  if (!ready) return text('Recharge your handset to transmit.');
  const queries = chosen.relay
    ? (chosen.baseRelay ? btn('radioTab:run', 'North Run' + svg('next'), 'entry') : '') +
      btn('send:farm:' + chosen.p, 'Check equipment', 'entry')
    : ['trade', 'report', 'weather', 'roads', ...(G.world.version >= 3 ? ['delivery'] : [])]
        .map((k, i) =>
          btn(
            'send:' + k + ':' + chosen.z,
            [
              'Current offers',
              'Salvage report',
              'Weather outlook',
              'Wildlife near the works',
              'Neighbourhood chest',
            ][i] + svg('next'),
            'entry'
          )
        )
        .join('');
  return (
    section('Quick requests', queries) +
    text(
      'Each transmission costs ' +
        Stock.chargeCost(radio, 4) +
        (CrewRadio.active() ? '% charge.' : '% charge and 2 minutes.')
    )
  );
}

function meshStations(net, radio, device, target) {
  const stations = net
    .slice(1)
    .sort((a, b) => Number(!!b.hop) - Number(!!a.hop) || Coast.dist(S.p, a.p) - Coast.dist(S.p, b.p));
  const chosen = stations.find((a) => a.p === target) || stations[0];
  const items = stations
    .map((a) =>
      btn(
        'node:' + a.p,
        picture(a.service === 'pier' ? 'lens' : a.service === 'net' ? 'laptop' : a.service || !a.relay ? 'radio' : 'dynamo') +
          '<span>' +
          a.name +
          tag(
            (a.service ? 'Public repeater' : a.baseRelay ? 'North Run' : a.relay ? 'Repeater' : Tales.districts[a.z]) +
              ' · ' +
              (a.hop ? a.hop + ' hop' + (a.hop > 1 ? 's' : '') : !a.r ? 'Offline' : 'Out of range')
          ) +
          '</span>' +
          (a.hop ? svg('check') : ''),
        'entry' + (chosen === a ? ' sel' : '')
      )
    )
    .join('');
  const ready = radio.battery >= Stock.chargeCost(radio, 4);
  const crew = CrewRadio.contacts(net);
  const contacts = crew
    .map((p) =>
      btn(
        'crewWrite:' + p.id,
        picture('radio') +
          '<span>' +
          escapedText(p.name) +
          tag(
            !p.r
              ? 'Radio off'
              : !p.link
                ? 'Out of range'
                : !device
                  ? 'Receive only'
                  : 'Write · ' + p.link.hop + (p.link.hop === 1 ? ' hop' : ' hops')
          ) +
          '</span>' +
          (p.link ? svg('next') : ''),
        'entry',
        !device || !p.link || !ready
      )
    )
    .join('');
  return split(
    (contacts ? section('Crew', contacts) + '<h3>Stations</h3>' : '') + items,
    '<div class="scroll">' +
      tag('Handset range · ' + net[0].r + ' tiles') +
      (radio.special === 'power' ? line(Landmarks.itemName(radio), '+25 tiles') : '') +
      (device?.special === 'net' ? line(Landmarks.itemName(device), '+20 tiles') : '') +
      '<h3>' +
      chosen.name +
      '</h3>' +
      (chosen.service
        ? line('Public repeater', chosen.r + ' tiles') +
          text(chosen.service === 'rescue'
            ? 'Forwards messages and sends a six-hour weather forecast to radios within reach.'
            : chosen.service === 'pier'
              ? 'Forwards Channel 08 messages while East Pier light has power.'
              : 'Forwards messages automatically, even when the counter is closed.')
        : '') +
      line('Direct distance', round(Math.hypot(x(S.p) - x(chosen.p), y(S.p) - y(chosen.p))) + ' tiles') +
      (chosen.hop
        ? line('Last link margin', pct(chosen.strength)) +
          meshRoute(net, chosen) +
          meshRequests(chosen, radio, device, ready)
        : text(
            'Move closer or build a repeater between you and the destination. Trees, masonry and storms weaken links.'
          )) +
      '</div><div class="foot">' +
      row(
        device && !chosen.relay ? mainBtn('compose:' + chosen.z, 'Write message', !chosen.hop || !ready) : '',
        btn('point:' + chosen.p, 'Map pin')
      ) +
      '</div>'
  );
}

function mesh(page = 'mail', target = null) {
  const radio = G.radio(),
    device = G.terminal();
  const header = heading(
    'Shore mesh',
    'Channel 08 · ' +
      (radio ? devicePowerLabel(radio) : 'No handset') +
      (radio?.battery > 0 && page !== 'mail' ? ' · ' + when(S.t) : ''),
    'radio'
  );
  if (!radio)
    return show(
      'radio',
      header +
        text(
          'Find a transceiver in a substation or build one at a work bench. Its screen shows received and sent messages. Pair a phone or laptop to transmit.'
        ) +
        needs(plans[projectId('radio')].req) +
        row(
          mainBtn('recipe:' + projectId('radio'), 'Radio recipe'),
          btn('relay', 'Build relay')
        ),
      'compact'
    );
  if (!radio.battery)
    return show(
      'radio',
      header +
        text(
          'The display is dark. Fit a charged cell or use power to refill the one inside. Your messages are saved.'
        ) +
        deviceCellControls(radio, -1, 'mesh') +
        row(G.hasCell(radio) ? mainBtn('charge', 'Recharge') : ''),
      'compact'
    );
  if (!S.stationDirectory && !CrewRadio.active()) {
    S.stationDirectory = true;
    queueSave();
  }
  const tabs = tabList(
    [
      ['mail', 'Display'],
      ['links', 'Stations'],
      ['run', 'North Run'],
      ['manual', 'Guide'],
    ],
    'radioTab',
    page
  );
  const footer = row(
    btn('charge', 'Recharge', '', radio.battery >= 100),
    btn('deviceCell:-1:' + radio.n + '/' + G.cellId(radio) + '/0/mesh', 'Remove cell'),
    btn('relay', 'Build relay'),
    btn('map', 'Coverage map')
  );
  const scroll = $('.history')?.scrollTop || 0;
  const net = G.links();
  let content;
  if (page === 'links') content = meshStations(net, radio, device, target);
  else if (page === 'run') content = northRunScreen(net, radio, device);
  else if (page === 'mail') {
    mailCursor = Math.max(0, Math.min(S.messages.length - 1, target ?? 0));
    // A preview or a visit to the station list never acknowledges a packet.
    const current = S.messages[mailCursor];
    if (current?.unread) {
      if (CrewRadio.active()) Coop.send({ op: 'radio', action: 'read', id: current.id });
      else if (G.readMessage(current)) queueSave();
    }
    content = meshScreen(net, radio, device);
  } else
    content =
      '<div class="scroll">' +
      section(
        'Receive on the handset',
        text(
          'Keep a charged transceiver in your pack. Within coverage, a harbour sends a bulletin every six hours. Read the last 40 incoming and outgoing messages on the display, even after leaving coverage. Tap the unread count to read the newest waiting message. A preview on the small display leaves the message unread.'
        )
      ) +
      section(
        'Send from a phone or laptop',
        text(
          'Carry either device in working order to pair automatically. Find phones in vehicles and remote inns, laptops in control rooms and substations, or build one at a work bench. Select a station to write to its operator or reply to an incoming message.'
        )
      ) +
      (CrewRadio.active()
        ? section(
            'Crew messages',
            text(
              'Open Stations and select a crew member to write to them. Both players need a powered radio within range, directly or through repeaters. Carry a working phone or laptop to send or reply.'
            )
          )
        : '') +
      section(
        'Harbour operators',
        text(
          'Ask about trade, weather or salvage. Ask about roads for wildlife sightings near the works, or deliveries to locate the neighbourhood chest. Operators also recognise fishing, water, traps and crops. Other messages get a short acknowledgement. This is a simulated network inside the game.'
        )
      ) +
      section(
        'Relay messages',
        text(
          'Place repeaters along your route. Messages can travel up to seven hops. Both ends must be in range. A basic relay covers up to 101 tiles. Forests, buildings and storms reduce range.'
        )
      ) +
      section(
        'North Run',
        text(
          'A repeater on an outer wall opens the freight channel. Check in from the North Run tab using a phone or laptop to get a delivery bearing. Watch for two orange straps beside the road. Each run heads further inland before looping back.'
        )
      ) +
      section(
        'Watch your base',
        text(
          'Request an equipment report from your repeater. It covers twelve tiles and the whole building on its wall.'
        )
      ) +
      section(
        'Maintain power',
        text(
          'A transmission costs ' +
            Stock.chargeCost(radio, 4) +
            (CrewRadio.active() ? '% charge.' : '% charge and two minutes.') +
            ' Recharge with a dry cell, a live power supply or six stored units. One charge lasts ten days. Wall units refill from connected banks when the reserve runs out. High-gain units also run in direct sunshine.'
        )
      ) +
      '</div>';
  if (CrewRadio.active()) CrewRadio.track(page, target, net);
  show('radio', header + tabs + content + footer, 'wide', page === 'links' && mode === 'radio');
  if (page === 'mail') {
    const history = $('.history'),
      item = $('.history .sel');
    if (item) {
      history.scrollTop = scroll;
      // Scroll only the log. The handset itself may sit above it on a small phone.
      const row = item.getBoundingClientRect(),
        box = history.getBoundingClientRect();
      if (row.top < box.top) history.scrollTop += row.top - box.top;
      else if (row.bottom > box.bottom) history.scrollTop += row.bottom - box.bottom;
    }
  }
}

function composeMessage(z, index = null, peer = null) {
  const device = G.terminal(),
    original = index === null ? null : S.messages[index];
  if (!device || !G.radio() || !(peer ? peer.link : operatorAvailable(z, G.links()))) return mesh();
  writing = {
    z,
    parent: original?.id,
    to: peer?.id,
    // Incoming packets prepend to the log while the keyboard is open.
    get index() {
      return original?.id ? S.messages.findIndex((m) => m.id === original.id) : index;
    },
  };
  show(
    'compose',
    heading(original ? 'Reply' : 'New message', defs[device.i].name + ' · Channel 08', device.i) +
      line('To', peer ? escapedText(peer.name) + ' · Crew' : G.merchant(z) + ' · ' + Tales.districts[z]) +
      (original ? '<div class="quoted" dir="auto">' + escapedText(original.copy) + '</div>' : '') +
      '<label for="meshText">Message</label><textarea id="meshText" maxlength="160" rows="4" placeholder="' +
      (peer ? 'Send a message to your crew…' : 'Ask about weather, trade or salvage…') +
      '" dir="auto"></textarea>' +
      '<div class="sub">' +
      tag(Stock.chargeCost(G.radio(), 4) + (CrewRadio.active() ? '% charge' : '% charge · 2 min')) +
      '<span id="length" class="tag">0 / 160</span></div>' +
      row(mainBtn('transmit', 'Send message', true), btn('close', 'Cancel')),
    'compact'
  );
  const field = $('#meshText');
  field.addEventListener('input', () => {
    $('#length').textContent = field.value.length + ' / 160';
    $('[data-a="transmit"]').disabled = !field.value.trim();
  });
  field.focus();
}

function meshCommand(k, v, u) {
  const p = Number(v);
  switch (k) {
    case 'radio':
      $$('#notices .radio').forEach((e) => e.remove());
      if (G.listen(false)) queueSave();
      mesh();
      break;
    case 'radioTab':
      mesh(v, v === 'mail' ? mailCursor : null);
      break;
    case 'nextUnread': {
      const next = G.unread()[0];
      if (next) mesh('mail', S.messages.indexOf(next));
      break;
    }
    case 'node':
      mesh('links', p);
      break;
    case 'older':
      mesh('mail', mailCursor + 1);
      break;
    case 'newer':
      mesh('mail', mailCursor - 1);
      break;
    case 'readPacket':
      $$('#notices .radio').forEach((e) => e.remove());
      mesh('mail', p);
      break;
    case 'reply':
      composeMessage(G.operator(S.messages[mailCursor]), mailCursor);
      break;
    case 'compose':
      composeMessage(p);
      break;
    case 'transmit': {
      if (mode !== 'compose' || !writing) break;
      const body = $('#meshText').value;
      const ok = writing.index === null ? G.packet('message', writing.z, body) : G.reply(writing.index, body);
      if (ok && !finish()) mesh();
      break;
    }
    case 'point':
      map(p);
      break;
    case 'send': {
      const ok = G.packet(v, Number(u));
      if (!finish()) mesh(ok ? 'mail' : 'links');
      break;
    }
    case 'charge':
      G.recharge(v ? p : null);
      if (!finish()) v ? passage(p) : mesh();
      break;
    case 'relay':
      recipeList(true, 'relay');
      break;
    default:
      return false;
  }
  return true;
}

// Keep inspection and navigation local. The server checks ownership, battery,
// terrain and the live roster again before making a change.
const CrewRadio = (() => {
  const active = () => typeof Coop !== 'undefined' && Coop.active;
  const contacts = (net) =>
    !active()
      ? []
      : Coop.players.filter((p) => p.id !== Coop.id).map((p) => ({ ...p, link: G.crewLink(p, net) }));

  let screen;
  // A walking crewmate shouldn't redraw the whole panel at every footstep.
  // Compare the displayed route, not the survivor's exact position.
  const stamp = (net) =>
    JSON.stringify([
      S.messages[0]?.id,
      S.northRun?.number,
      NorthRun.pending(G),
      S.northRun && Math.max(0, Math.ceil((S.northRun.next - S.t) / 60)),
      net.filter((n) => n.relay).map((n) => [n.p, n.r, n.hop, n.parent]),
      G.unread().length,
      G.radio()?.battery,
      G.weather,
      contacts(net).map((p) => [p.id, !!p.r, p.link?.hop, Math.floor(p.link?.strength / 25)]),
    ]);
  function track(page, target, net) {
    screen = { page, target, selected: S.messages[mailCursor]?.id, stamp: stamp(net) };
  }

  // Preserve the packet under the cursor if the server prepends new mail.
  function refresh() {
    if (
      !active() ||
      !screen ||
      mode !== 'radio' ||
      screen.page === 'manual' ||
      !G.radio()?.battery ||
      screen.stamp === stamp(G.links())
    )
      return;
    const index = S.messages.findIndex((m) => m.id === screen.selected);
    mesh(screen.page, screen.page === 'mail' ? Math.max(index, 0) : screen.target);
  }

  function handle(k, v, u) {
    if (!active()) return false;
    const prior = mode;
    const send = (action, options = {}, after = () => mesh()) =>
      Coop.send({ op: 'radio', action, ...options }, (ok) => {
        if (ok && mode === prior && active()) after();
      });
    switch (k) {
      case 'radio':
        $$('#notices .radio').forEach((e) => e.remove());
        if (G.radio()?.battery) send('listen');
        else mesh();
        break;
      case 'crewWrite':
      case 'crewReply': {
        const original = k === 'crewReply' ? S.messages[mailCursor] : null;
        const peer = contacts(G.links()).find((p) => p.id === (original?.peer ?? v));
        if (peer?.link) composeMessage(-1, original && !original.out ? mailCursor : null, peer);
        else note('Crew handset offline or out of range.', 'warn');
        break;
      }
      case 'transmit': {
        if (mode !== 'compose' || !writing) break;
        const field = $('#meshText');
        const submit = $('[data-a="transmit"]');
        if (submit.disabled) break;
        field.readOnly = submit.disabled = true;
        const { parent, to, z } = writing;
        const action = to ? { action: 'crew', to } : { action: 'write', key: z };
        Coop.send({ op: 'radio', ...action, body: field.value, parent }, (ok) => {
          if (!field.isConnected) return;
          if (ok) mesh();
          else field.readOnly = submit.disabled = false;
        });
        break;
      }
      case 'send':
        send('request', { channel: v, key: Number(u) });
        break;
      case 'charge': {
        const p = v ? Number(v) : null;
        send('recharge', { p }, () => (v ? passage(p) : mesh()));
        break;
      }
      default:
        return false;
    }
    return true;
  }

  return { active, handle, contacts, track, refresh };
})();
