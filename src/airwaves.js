// Analogue shortwave receiver. This is independent of the packet mesh and can
// never send messages or consume charge from a mesh transceiver.
const Airwaves = (() => {
  'use strict';
  Stock.defs.wireless = {
    i: 'wireless',
    name: 'Shortwave receiver',
    m: 940,
    v: 1430,
    material: 'electrical',
    cat: 'Tools',
    slot: 'tool',
    stats: {},
    desc: 'A transistor set with a cassette deck and telescopic aerial. Open Projects to tune. Accepts dry cells.',
    recycle: ['coil', 'wire', 'circuit'],
  };
  Stock.defs.reelTape = {
    i: 'reelTape',
    name: 'Pocket cassette',
    m: 42,
    v: 56,
    material: 'polymer',
    cat: 'Tools',
    desc: 'One broadcast per side-A loop. Record on a shortwave receiver, then carry or display it.',
    recycle: ['rubber'],
  };
  Stock.plans.push(
    { i: 'wireless', req: { coil: 1, wire: 2, circuit: 1, cell: 1, scrap: 1 }, at: 'Bench', n: 1 },
    { i: 'reelTape', req: { rubber: 1, wire: 1, tape: 1 }, at: 'Bench', n: 2 }
  );
  const aerialReq = { wire: 3, pipe: 1, cable: 1 };
  const shoreWatch = [
    'Post going out from Ropewalk. The old roadster is still there if anyone has a chain to spare.',
    'Last bag down to the quay at dusk. Deliveries beyond the causeway depend on the tide.',
    'Home Quay market open. Bring dry supplies to trade.',
  ];
  const sunday = [
    'The chapel singers crowd round a single microphone. A chair scrapes. The applause goes on for ages.',
    '“Keep the channel clear for the harbour forecast.” The wind rattles the aerial.',
    '“Today’s winner of the longest onion is Sid Coates, East Pier. Forty inches, tip to root.”',
  ];
  const ridgeFrequency = 6610;
  const stations = [
    {
      khz: 5290,
      title: 'Shore watch',
      zone: 0,
      schedule: 'First light to dusk',
      notes: [261, 329, 261],
      open: (g) => !g.night,
      copy: (g) => shoreWatch[g.day % 3],
    },
    {
      khz: 5740,
      title: 'Wharf exchange',
      zone: 1,
      schedule: '06–10 and 15–19',
      notes: [392, 294, 196, 247],
      open: (g) => (g.hour >= 6 && g.hour < 10) || (g.hour >= 15 && g.hour < 19),
      copy: () =>
        'Len at Mill Wharf. I’ll give you a cell and a bottle of oil for a pendant. There’s a polisher over on Jubilee Row. The green glass washes up on Bell Sands.',
    },
    {
      khz: 6030,
      title: 'Shipping forecast',
      zone: null,
      schedule: 'Continuous',
      notes: [440, 440, 330],
      open: () => true,
      copy: (g) => {
        const later = [3, 6, 9]
          .map((hours) => {
            const weather = g.climate(g.s.t + hours * 60);
            return '+' + hours + ' h · ' + weather.weather + ' ' + weather.temp + '°';
          })
          .join(' / ');
        return Tales.districts[g.zone] + ' waters. ' + later + '. ' + CoastLife.forecast(g);
      },
    },
    {
      khz: 6390,
      title: 'Fifth bell',
      zone: 3,
      schedule: 'Night only',
      notes: [247, 330, 392, 494, 392],
      open: (g) => g.night,
      copy: (g) =>
        [
          'A piano, then wind in an open door. The pianist always leaves the same note out.',
          'Someone is turning the pages too soon. A little voice counts them in again.',
          '“For Val at the bonded stores. Turn it up this time, love.” A hymn tune, through the hiss.',
        ][Math.floor(g.s.t / 180) % 3],
    },
    {
      khz: ridgeFrequency,
      title: 'White Tor Rescue',
      zone: null,
      schedule: 'Continuous',
      open: (g) => !!g.world.services?.rescue,
      copy: (g) => Landmarks.ridgeOnline(g) ? Landmarks.ridgeReport(g) : Landmarks.ridgeCall(g),
    },
    {
      khz: 6820,
      title: 'Breakers harbour',
      zone: 4,
      schedule: '06–21',
      notes: [294, 294, 220, 196],
      open: (g) => g.hour >= 6 && g.hour < 21,
      copy: (g) =>
        g.s.restorations.sites.cutter.parts.length < 3
          ? 'Red dinghy near the middle of Breakers Quay. Patch the seams before you try her. The old mast’s sound.'
          : 'Herringby traffic. Leave the inner berth clear. ' +
            (g.weather === 'storm'
              ? 'Take down the sail and keep to shelter.'
              : 'Watch the shoals on the way in.'),
    },
    {
      khz: 7180,
      title: 'East Pier beacon',
      zone: 6,
      schedule: 'Once commissioned',
      notes: [523, 523, 392, 523],
      open: (g) => {
        const a = g.s.restorations.sites.light;
        return a.parts.length >= 5 && Restoration.lightReserve(a) > 0;
      },
      copy: (g) =>
        'Two short, one long. East Pier identification confirmed. Lantern reserve ' +
        Math.ceil(Restoration.lightReserve(g.s.restorations.sites.light) / 60) +
        ' hours. ' +
        (g.night ? 'Light showing.' : 'Day watch.'),
    },
    {
      khz: 7610,
      title: 'Sunday wireless',
      zone: 5,
      schedule: 'Every seventh day, 18–23',
      notes: [294, 370, 440, 494, 440],
      open: (g) => g.day % 7 === 0 && g.hour >= 18 && g.hour < 23,
      copy: (g) => sunday[Math.floor(g.day / 7) % 3],
    },
  ];
  // Replace only superseded broadcasts on a stored tape or in a radio log.
  function refreshRecording(entry) {
    if (typeof entry?.copy !== 'string') return;
    if (entry.khz === 5290 && entry.copy.startsWith('Two letters returned')) entry.copy = shoreWatch[2];
    if (entry.khz === 7610) {
      const index = ['The chapel singers,', '“Our next listener', '“Today’s winner'].findIndex((prefix) =>
        entry.copy.startsWith(prefix)
      );
      if (index >= 0) entry.copy = sunday[index];
    }
  }
  // Shared worlds keep the same clock during actions.
  function duration(minutes) {
    return S.rules?.coop ? '' : ' · ' + minutes + ' min';
  }
  function button() {
    return btn('swRadio', 'Shortwave', mode === 'shortwave' ? 'on' : '');
  }
  function receivers(g) {
    // Installed or displayed sets are usable in the same building. Field
    // receivers and the aerial remain independent of radio network routing.
    const all = [...g.s.bag];
    if (g.baseAt())
      for (const [p, f] of g.stores())
        if (g.lotAt(p) === g.lotAt()) {
          g.freshen(f);
          all.push(...g.storeItems(p, f));
        }
    for (const p of g.displayed) {
      if (!(g.baseAt() && g.lotAt(p) === g.lotAt()) && !(Coast.range(g.s.p, p) <= 1 && g.visible(p)))
        continue;
      const f = g.get(p);
      if (f?.items) all.push(...f.items.filter((o) => o.displaySlot));
    }
    return [...new Set(all)].filter((o) => o.i === 'wireless' && o.d > 0);
  }
  function receiver(g) {
    const list = receivers(g),
      id = g.s.restorations.air.receiver;
    return list.find((o) => o.n === id) || list[0];
  }
  function power(o) {
    return o && o.fittedCell !== null ? (o.power ?? 100) : 0;
  }
  function charge(g) {
    return !!g.baseAt()?.aerial && g.gridAvailable();
  }
  function grade(g, station, o) {
    if (!power(o) || !station || !station.open(g)) return 0;
    const distance = station.zone == null ? 0 : Math.abs(station.zone - g.zone);
    const loss = (g.weather === 'storm' ? 29 : g.weather === 'rain' ? 8 : 0) + (g.inside ? 11 : 0);
    return Stock.clamp(
      Math.round(
        37 + 58 * Stock.quality(o) - distance * 14 + (g.night ? 14 : 0) + (g.baseAt()?.aerial ? 48 : 0) - loss
      )
    );
  }
  function carrier(g, khz, o) {
    const s = stations.find((s) => s.khz === khz);
    const strength = grade(g, s, o);
    return { s, strength, audible: strength >= 30 };
  }
  function dial(g, o, freq) {
    let ticks = '';
    for (let i = -14; i <= 14; i++) {
      const k = freq + i * 10;
      const value = carrier(g, k, o).strength;
      const noise = power(o) ? (Coast.hash(k + g.day * 23) % 7) + 2 : 0;
      ticks += '<i style="height:' + Math.max(noise, Math.floor(0.55 * value)) + 'px"></i>';
    }
    return '<div class="sw-dial"><div>' + ticks + '</div><b>' + freq + ' kHz</b></div>';
  }
  function blank(g) {
    return g.s.bag.find((o) => o.i === 'reelTape' && !o.recording && g.available(o));
  }
  function capture(g, signal, tape, khz, level) {
    const reading = g.timeReading();
    const hhmm = [Math.floor(g.s.t / 60) % 24, g.s.t % 60].map((v) => String(v).padStart(2, '0')).join(':');
    return {
      title: signal.title,
      khz,
      level,
      day: g.day,
      copy: signal.copy(g),
      time: reading.source === 'estimate' ? '≈ ' + reading.phase : hhmm,
      tape: tape?.n,
    };
  }
  function listen(g, record = false, tape = null) {
    const air = g.s.restorations.air,
      o = receiver(g),
      cost = Stock.chargeCost(o, record ? 5 : 2);
    if (power(o) < cost) return g.fail('Recharge the receiver.');
    const tune = carrier(g, air.frequency, o);
    let entry;
    if (tape) {
      if (!tape.d || !tape.recording || tape.i !== 'reelTape') return;
      entry = { ...tape.recording, playback: true };
    } else if (tune.audible) {
      const medium = record ? blank(g) : null;
      if (record && !medium) return g.fail('Carry a blank cassette.');
      entry = capture(g, tune.s, medium, air.frequency, tune.strength);
      // A tape remembers what Kit actually said, even after the relay comes online.
      if (entry.khz === ridgeFrequency && !Landmarks.ridgeOnline(g)) entry.ridgeRequest = true;
      if (medium) medium.recording = { ...entry };
    } else return g.fail('Only static. Try another frequency.');
    o.power = Math.round((power(o) - cost) * 100) / 100;
    air.last = entry;
    if (entry.khz === ridgeFrequency && entry.ridgeRequest) g.hearWhiteTor('Shortwave');
    if (entry.khz === 5740) g.hearTask('pendant', entry.title, 'Shortwave');
    if (entry.khz === 6820) g.hearRepair('cutter', entry.title, 'Shortwave');
    if (entry.khz === 5290 && entry.copy === shoreWatch[0]) g.hearRepair('cycle', entry.title, 'Shortwave');
    if (!tape) {
      air.log = [entry, ...air.log.filter((q) => q.khz !== entry.khz)];
    }
    g.advance(record ? 5 : 2, 'radio');
    return true;
  }
  function tune(g, k) {
    const o = receiver(g);
    const air = g.s.restorations.air;
    if (!power(o)) return g.fail('Fit a charged dry cell first.');
    if (k === 'seek') {
      const next = stations.filter((s) => grade(g, s, o) >= 30);
      if (!next.length) return g.fail('No stations in range. Try after dark.');
      air.frequency = (next.find((s) => s.khz > air.frequency) || next[0]).khz;
    } else {
      const f = k;
      if (![-100, -10, 10, 100].includes(f) && !air.log.some((entry) => entry.khz === f)) return false;
      air.frequency = f >= 5000 ? f : Math.min(7800, Math.max(5000, air.frequency + f));
    }
    delete air.last;
    return true;
  }
  function aerialJob(g) {
    const lot = g.lotAt();
    return (
      lot && {
        p: lot.flue,
        site: lot.label,
        name: 'Raise a long wire aerial',
        icon: 'wireless',
        kind: 'weld',
      }
    );
  }
  function perform(g, action, value, expected) {
    const air = g.s.restorations.air;
    if (action === 'swSelect') {
      if (!receivers(g).some((o) => o.n === value)) return false;
      air.receiver = value;
      return true;
    }
    if (action === 'swInstall') {
      const base = g.baseAt();
      if (!base || base.aerial) return false;
      const pieces = g.ingredients(aerialReq);
      if (!pieces) return g.fail('Missing aerial parts.');
      pieces.forEach((o) => g.remove(o));
      base.aerial = true;
      g.log('Long wire aerial connected at ' + g.lotAt().label + '.', 'repair');
      return true;
    }
    const set = receiver(g);
    if (!set || (expected != null && expected !== set.n)) return g.fail('Check your receiver.');
    switch (action) {
      case 'swTune':
        return tune(g, value);
      case 'swListen':
        return listen(g);
      case 'swRecord':
        return listen(g, true);
      case 'swPlay': {
        const tape = Number.isInteger(value) && g.item(value);
        return !!tape && listen(g, false, tape);
      }
      case 'swBank':
        if (power(set) >= 100) return false;
        if (!g.hasCell(set)) return g.fail('Fit a dry cell first.');
        if (!charge(g) || !g.drawPower(g.s.p, 1)) return false;
        set.power = 100;
        g.advance(3);
        return true;
      default:
        return false;
    }
  }
  function present(action) {
    const air = S.restorations.air;
    if (action === 'swTune') {
      const o = receiver(G);
      if (power(o)) Sound.shortwave(carrier(G, air.frequency, o).strength / 100, []);
    } else if (['swListen', 'swRecord', 'swPlay'].includes(action) && air.last) {
      const entry = air.last;
      const station = stations.find((s) => s.khz === entry.khz);
      Sound.shortwave(Math.max(0.12, entry.level / 100), station?.notes || []);
    }
    panel(action === 'swTune');
  }
  function transcript(entry) {
    return (
      '<article class="sw-log">' +
      tag('Day ' + entry.day + ' · ' + escapedText(entry.time) + ' · ' + entry.khz + ' kHz') +
      '<h3>' +
      escapedText(entry.title) +
      (entry.playback ? ' · playback' : entry.tape ? ' · tape #' + entry.tape : '') +
      '</h3>' +
      text(escapedText(entry.copy)) +
      (entry.ridgeRequest && S.tasks?.entries?.whiteTor && G.world.services?.rescue
        ? row(btn('tab:tasks', 'Journal · Tasks'), btn('point:' + G.world.services.rescue.anchor, 'Map pin'))
        : '') +
      '</article>'
    );
  }
  function panel(keep = false) {
    const air = S.restorations.air,
      o = receiver(G),
      frequency = air.frequency;
    const { s, strength, audible } = carrier(G, frequency, o);
    const tapes = S.bag.filter((o) => o.i === 'reelTape' && o.recording);
    const kit = receivers(G),
      base = G.baseAt();
    let display = dial(G, o, frequency);
    display += line(audible ? s.title : strength ? 'Carrier too faint' : 'No carrier', strength + '%');
    if (o) {
      display +=
        line('Set #' + o.n + ' · ' + ItemStatus.condition(o), Stock.cellPercent({ cellCharge: power(o) }) + '% charge') +
        line(
          base?.aerial ? 'Long wire aerial' : 'Telescopic aerial',
          G.weather + ' · ' + Tales.districts[G.zone]
        ) +
        '<div class="sw-controls">' +
        [
          ['-100', '−100'],
          ['-10', '−10'],
          ['seek', 'Seek'],
          ['10', '+10'],
          ['100', '+100'],
        ]
          .map(([v, t]) => btn('swTune:' + v, t, '', !power(o)))
          .join('') +
        '</div>' +
        row(
          mainBtn('swListen', 'Listen' + duration(2), !audible || power(o) < Stock.chargeCost(o, 2)),
          btn(
            'swRecord',
            'Record' + duration(5),
            '',
            !audible || power(o) < Stock.chargeCost(o, 5) || !blank(G)
          )
        ) +
        text(
          'Listening uses ' +
            Stock.chargeCost(o, 2) +
            '% charge. Recording uses ' +
            Stock.chargeCost(o, 5) +
            '% and one blank cassette from your kit. ' +
            (blank(G) ? 'Next tape · #' + blank(G).n : 'No unprotected blanks.')
        ) +
        deviceCellControls(o, -2, 'shortwave') +
        row(
          charge(G) && G.hasCell(o) ? btn('swBank', G.gridLive() ? 'Grid · direct' : 'Bank · 1 unit', '', power(o) >= 100) : '',
          btn('recipe:' + projectId('reelTape'), 'Cassette recipe')
        );
      if (kit.length > 1)
        display += row(
          ...kit.map((set) =>
            btn('swSelect:' + set.n, '#' + set.n + ' · ' + Stock.cellPercent({ cellCharge: power(set) }) + '%', 'small', set === o)
          )
        );
    } else
      display +=
        text(
          'Find a shortwave receiver or make one at a bench. Carry it or keep it in storage at your base. Channel 08 uses a separate set.'
        ) + row(mainBtn('recipe:' + projectId('wireless'), 'Receiver recipe'));
    let log = air.last
      ? transcript(air.last)
      : text(
          'Seek the next clear signal or step the dial by hand. High ground is scarce. A long wire and a quiet night help.'
        );
    log += section(
      'Frequency log',
      air.log
        .map((entry) => {
          const st = stations.find((s) => s.khz === entry.khz);
          return btn(
            'swTune:' + entry.khz,
            '<span>' +
              escapedText(entry.title) +
              tag(entry.khz + ' kHz · ' + (st?.schedule || '')) +
              '</span>' +
              svg('next'),
            'entry'
          );
        })
        .join('') || text('Shipping forecast · 6030 kHz. Listen to a station to log it.')
    );
    if (tapes.length)
      log += section(
        'Cassette deck',
        tapes
          .map((t) =>
            btn(
              'swPlay:' + t.n,
              picture(t.i) +
                '<span>' +
                escapedText(t.recording.title) +
                tag('Tape #' + t.n + ' · Day ' + t.recording.day) +
                '</span>' +
                svg('play'),
              'entry',
              !t.d || power(o) < Stock.chargeCost(o, 2)
            )
          )
          .join('')
      );
    if (base && !base.aerial)
      log += section(
        'Roof aerial',
        text('A permanent signal boost here. Use live generation or battery power to recharge.') +
          needs(aerialReq) +
          row(btn('swInstall', 'Fit aerial', '', !G.ingredients(aerialReq)))
      );
    else if (!base) log += text('At your own base you can fit a permanent roof aerial.');
    show(
      'shortwave',
      heading('Shortwave', 'Marine receiver · 5.00–7.80 MHz', 'wireless') +
        '<div class="tabs">' +
        btn('fieldbook', 'Fieldbook') +
        btn('rstShow', 'Restoration') +
        button() +
        '</div>' +
        split(display, '<div class="scroll">' + log + '</div>'),
      'wide salvage-bay shortwave',
      keep === true
    );
    document.querySelector('.shortwave .tabs button:last-child')?.classList.add('on');
  }
  function item(o, location) {
    if (!o) return '';
    if (o.i === 'wireless')
      return (
        line('Receiver', Stock.cellPercent({ cellCharge: power(o) }) + '% charge') +
        row(btn('swSelect:' + o.n, 'Shortwave', '', !o.d || !!(location && !receivers(G).includes(o))))
      );
    if (o.i === 'reelTape' && o.recording) {
      const set = receiver(G);
      return (
        transcript(o.recording) +
        row(
          btn(
            'swPlay:' + o.n,
            'Play' + duration(2),
            '',
            !G.item(o.n) || !o.d || power(set) < Stock.chargeCost(set, 2)
          )
        )
      );
    }
    if (o.i === 'cabochon' || o.i === 'pendant')
      return (
        line('Glass', escapedText(o.colour || 'Green')) +
        text(escapedText(o.marking || '')) +
        row(btn('rstShow:tumbler', 'Barrel polisher'))
      );
    return '';
  }
  function handle(k, v) {
    if (!/^sw[A-Z]/.test(k)) return false;
    if (k === 'swRadio') panel();
    else if (k === 'swInstall') Work.custom(aerialJob(G), () => perform(G, k), panel);
    else if (perform(G, k, v === 'seek' ? v : Number(v))) {
      if (k === 'swSelect' || k === 'swTune') queueSave();
      else if (finish()) return true;
      present(k);
    }
    return true;
  }
  return { button, handle, item, perform, present, panel, receiver, aerialJob, refreshRecording };
})();
