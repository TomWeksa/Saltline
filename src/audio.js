// SALTLINE  •  "Things left turning"
// All timing below is in audio time. The game can take as many days as it
// likes over one measure, and opening the map doesn't restart a piece.
const Sound = (() => {
  'use strict';
  let ctx, master, score, fx, felt, reed, bell, noise, weatherBeds;
  let sneeze;
  let disabled = false;
  let musicVolume = 0.7,
    fxVolume = 0.8;
  let view = { mode: 'title', zone: 0, night: false, weather: 'clear', danger: 0 };

  // The soundtrack must never advance the game's random stream.
  let seed = (Date.now() | 1) >>> 0;
  function rand() {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  }
  const between = (lo, hi) => lo + rand() * (hi - lo);
  const choose = (xs) => xs[Math.floor(rand() * xs.length)];
  const limit = (n) => Math.max(0, Math.min(1, Number(n) || 0));
  const hz = (key) => 146 * Math.pow(2, key / 12); // slightly flat D3 is the datum
  const unit = (node, out) => {
    node.connect(out);
    return node;
  };
  function gain(value, out) {
    const g = unit(ctx.createGain(), out);
    g.gain.value = value;
    return g;
  }
  function filter(type, frequency, q, out) {
    const f = unit(ctx.createBiquadFilter(), out);
    f.type = type;
    f.frequency.value = frequency;
    f.Q.value = q;
    return f;
  }
  function wavetable(harmonics) {
    const imag = Float32Array.from([0, ...harmonics]);
    return ctx.createPeriodicWave(new Float32Array(imag.length), imag);
  }
  // An empty ferry shed. Scattered early returns followed by a much darker
  // wash. Scale by energy so dry/wet balance holds across sample rates.
  function space(out, length, tail) {
    const room = unit(
      ctx.createConvolver(),
      filter('lowpass', 4500, 0.55, filter('highpass', 155, 0.6, out))
    );
    const n = Math.floor(ctx.sampleRate * length);
    const impulse = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let ch = 0; ch < 2; ++ch) {
      const ir = impulse.getChannelData(ch);
      const start = Math.floor((0.025 + ch * 0.013) * ctx.sampleRate);
      let energy = 0.00001;
      let amp = 1;
      const decay = Math.exp(-5.5 / n);
      for (let i = start; i < n; ++i) {
        ir[i] = (2 * rand() - 1) * amp;
        amp *= decay;
        energy += ir[i] * ir[i];
      }
      const normalize = tail / Math.sqrt(energy);
      for (let i = start; i < n; ++i) ir[i] *= normalize;
      for (let i = 0; i < 6; ++i) {
        const time = 0.038 + 0.062 * i + between(-0.013, 0.013);
        ir[Math.floor(ctx.sampleRate * time)] += ((i % 2 ? -1 : 1) * 0.32) / (1 + i * 0.66);
      }
    }
    room.normalize = false;
    room.buffer = impulse;
    return room;
  }
  function channel(length, tail) {
    const level = gain(0, master);
    const tone = filter('lowpass', 10600, 0.66, level);
    return { level, dry: tone, wet: space(tone, length, tail) };
  }
  // A single send per instrument or small group of partials. Only two
  // convolution nodes and one noise sample are shared across the whole score.
  function place(bus, pan, wet) {
    if (!pan && !wet) return bus.dry;
    const dest = pan && ctx.createStereoPanner ? unit(ctx.createStereoPanner(), bus.dry) : gain(1, bus.dry);
    if (dest.pan) dest.pan.value = Math.max(-1, Math.min(1, pan));
    if (wet) dest.connect(gain(wet, bus.wet));
    return dest;
  }
  function envelope(out, time, peak, attack, decay) {
    const v = gain(0, out);
    const end = time + attack + decay;
    v.gain.setValueAtTime(0, time);
    v.gain.linearRampToValueAtTime(peak, time + attack);
    v.gain.exponentialRampToValueAtTime(Math.max(0.000001, peak * 0.002), end);
    v.gain.linearRampToValueAtTime(0, end + 0.01);
    return v;
  }
  function note(out, t, wave, freq, level, attack, decay, slide = 0, slideTime = 0.09) {
    const os = unit(ctx.createOscillator(), envelope(out, t, level, attack, decay));
    if (wave) os.setPeriodicWave(wave);
    os.frequency.setValueAtTime(freq, t);
    if (slide) os.frequency.exponentialRampToValueAtTime(slide, t + slideTime);
    os.start(t);
    os.stop(t + attack + decay + 0.015);
  }
  function scrape(out, t, center, q, level, attack, decay, finish = 0) {
    const bp = filter('bandpass', center, q, envelope(out, t, level, attack, decay));
    if (finish) {
      bp.frequency.setValueAtTime(center, t);
      bp.frequency.exponentialRampToValueAtTime(finish, t + attack + decay * 0.56);
    }
    const grain = unit(ctx.createBufferSource(), bp);
    grain.buffer = noise;
    grain.loop = true;
    grain.start(t, rand() * noise.duration);
    grain.stop(t + attack + decay + 0.012);
  }
  // Felt hammers, a little out of unison. The upper wire dies first.
  function key(bus, t, pitch, level, pan, ring = 1) {
    const out = place(bus, pan, 0.86);
    const f = hz(pitch) * between(0.998, 1.002);
    note(out, t, felt, f, level, 0.015, 4.75 * ring);
    note(out, t + 0.003, null, f * 2.006, level * 0.29, 0.009, 2.1 * ring);
    note(out, t, null, f * 3.014, level * 0.12, 0.004, 0.95 * ring);
    scrape(out, t, 780, 1.15, level * 0.45, 0.004, 0.092);
  }
  // Three inharmonic modes of a hanging plate. Long strikes become bells,
  // the short damped version is used for links and loose bolts.
  function plate(bus, t, f, level, duration, pan, wet = 0.62) {
    const out = place(bus, pan, wet);
    const a = duration > 1 ? 0.022 : 0.002;
    note(out, t, bell, f, level, a, duration);
    note(out, t, null, f * 1.466, level * 0.34, a * 0.7, duration * 0.67);
    note(out, t, null, f * 2.537, level * 0.2, a * 0.4, duration * 0.32);
    scrape(out, t, Math.min(5400, f * 3), 1.6, level * 1.6, 0.001, Math.min(0.105, duration * 0.66));
  }
  function swell(t, key, duration, level, pan) {
    const freq = hz(key);
    const out = place(score, pan, 0.84);
    const amp = gain(0, out);
    const a = between(0.23, 0.46);
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(level, t + duration * a);
    amp.gain.linearRampToValueAtTime(0.65 * level, t + duration * 0.62);
    amp.gain.linearRampToValueAtTime(0, t + duration);
    for (const sign of [-1, 1]) {
      const voice = unit(ctx.createOscillator(), amp);
      voice.setPeriodicWave(reed);
      voice.frequency.value = freq;
      voice.detune.setValueAtTime(sign * between(1.4, 4.3), t);
      voice.detune.linearRampToValueAtTime(sign * between(4, 8), t + duration * 0.57);
      voice.detune.linearRampToValueAtTime(sign * between(1, 3), t + duration);
      voice.start(t);
      voice.stop(t + duration + 0.02);
    }
    scrape(out, t, freq * 2, 5, level * 0.9, duration * a, duration * (1 - a));
  }

  // Air, wash on the steps, rain on a zinc roof and a transformer below
  // the floor. Independent offsets and rates mask the loop boundaries.
  function bed(pan, type, center, q, rate) {
    const amp = gain(0, place(fx, pan, 0));
    const band = filter(type, center, q, amp);
    const source = unit(ctx.createBufferSource(), band);
    source.buffer = noise;
    source.loop = true;
    source.playbackRate.value = rate;
    source.start(0, rand() * noise.duration);
    return { band, amp };
  }
  function recording(encoded) {
    const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
    return ctx.decodeAudioData(bytes.buffer);
  }
  // Keep the same two loops running across weather, roof and menu changes.
  // One volume control for the whole effects bus, including mute and fades.
  function fieldRecording(encoded) {
    const amp = gain(0, fx.dry);
    const band = filter('lowpass', 13500, 0.55, amp);
    const bed = { amp, band, ready: false };
    recording(encoded)
      .then((buffer) => {
        const source = unit(ctx.createBufferSource(), band);
        source.buffer = buffer;
        source.loop = true;
        source.start();
        bed.ready = true;
        weather();
      })
      .catch(() => {
        // Older browsers retain the existing ambience if MP3 decoding fails.
      });
    return bed;
  }
  const fieldTakes = new Map();
  function cue(name, t, volume, pan = 0) {
    const buffer = fieldTakes.get(name);
    if (!buffer) return;
    const sample = unit(ctx.createBufferSource(), gain(volume, place(fx, pan, 0.12)));
    sample.buffer = buffer;
    sample.playbackRate.value = between(0.92, 1.05);
    sample.start(t);
  }
  let nextThunder = 0;
  function thunder(t) {
    if (t < nextThunder || !fieldTakes.has('thunder')) return;
    nextThunder = t + between(17, 37);
    cue('thunder', t, view.mode === 'camp' ? 0.32 : 0.65, between(-0.35, 0.35));
  }
  function atmosphere() {
    for (const [name, data] of Object.entries(FieldAudio))
      recording(data)
        .then((buffer) => fieldTakes.set(name, buffer))
        .catch(() => {});

    weatherBeds = {
      patter: fieldRecording(WeatherAudio.rain),
      reeds: fieldRecording(WeatherAudio.gale),
      wind: bed(-0.23, 'bandpass', 300, 2.2, 0.69),
      wash: bed(0.33, 'bandpass', 570, 0.66, 0.85),
      rain: bed(-0.11, 'bandpass', 2350, 0.52, 1.21),
      ground: bed(0, 'lowpass', 106, 0.62, 0.93),
    };
  }
  function weather() {
    const { mode, night, weather, danger } = view;
    const storm = weather === 'storm',
      rain = weather === 'rain' || storm;
    const fog = weather === 'fog',
      inside = mode === 'camp',
      underRoof = view.cover === 'roof' || view.cover === 'room' || view.cover === 'indoorTent',
      enclosed = view.cover === 'room',
      canvas = view.cover === 'tent' || view.cover === 'indoorTent',
      outside = !canvas && !underRoof;
    const distance = inside ? 0.42 : mode === 'map' ? 0.6 : mode === 'credits' ? 0.46 : 1;
    const t = ctx.currentTime;
    const air = weatherBeds;
    const aim = (param, target, time) => param.setTargetAtTime(target, t, time);
    const focus = mode === 'title' || mode === 'credits' ? 0 : mode === 'map' ? 0.5 : 1;
    const downpour = rain ? (storm ? 1.13 : 0.84) : 0;
    const breeze = storm ? 0.94 : weather === 'snow' ? 0.67 : rain ? 0.38 : fog ? 0.055 : 0.15;
    const windCover = outside ? 1 : enclosed ? 0.1 : underRoof ? 0.25 : view.windbreak ? 0.28 : 0.53;
    aim(
      air.patter.amp.gain,
      focus * downpour * (enclosed ? 0.32 : underRoof ? 0.57 : canvas ? 0.87 : 1),
      0.52
    );
    aim(air.patter.band.frequency, enclosed ? 1050 : underRoof ? 2650 : canvas ? 4900 : 14300, 0.3);
    aim(air.reeds.amp.gain, focus * breeze * windCover, 0.82);
    aim(air.reeds.band.frequency, outside ? 9900 : underRoof ? 680 : 2300, 0.45);
    aim(
      air.wind.amp.gain,
      distance * (storm ? 0.24 : fog ? 0.089 : night ? 0.112 : 0.117) * (air.reeds.ready ? 0.48 : 1),
      1.1
    );
    aim(air.wash.amp.gain, distance * (storm ? 0.075 : fog ? 0.032 : 0.052), 1.9);
    aim(
      air.rain.amp.gain,
      (rain && !air.patter.ready ? (storm ? 0.044 : 0.027) : 0) * (inside ? 0.62 : 1),
      0.65
    );
    aim(air.rain.band.frequency, inside ? 1020 : 2450, 0.68);
    aim(air.ground.amp.gain, 0.072 + 0.04 * danger + (storm ? 0.06 : 0), 1);
    aim(score.dry.frequency, mode === 'map' ? 1500 : inside ? 3400 : night ? 4700 : 7800, 0.74);
  }
  function gullies(t, beat) {
    const { weather, mode, night } = view;
    const storm = weather === 'storm';
    const rain = storm || weather === 'rain';
    const far = mode === 'map' || mode === 'camp' || mode === 'credits';
    const { wind, wash } = weatherBeds;
    wind.band.frequency.setTargetAtTime(between(185, storm ? 740 : 430), t, between(1.6, 3.6));
    wash.band.frequency.setTargetAtTime(between(250, storm ? 1160 : 780), t, 1.24);
    if (!fxVolume) return;
    if (rain && !weatherBeds.patter.ready) {
      const pan = between(-0.75, 0.75);
      for (let i = 0; i < (storm ? 6 : 3); ++i) {
        const at = t + rand() * beat * 3.8;
        const f = between(410, 1190);
        const drop = place(fx, between(-0.61, 0.61), 0.24);
        note(drop, at, null, f, between(0.004, 0.013), 0.006, 0.11, f * 1.45, 0.045);
        scrape(drop, at, 2450, 1.4, 0.044, 0.002, 0.07);
      }
      if (rand() < 0.31) plate(fx, t + beat * 0.41, between(390, 645), 0.009, 0.65, pan);
    }
    if (storm) thunder(t);
    if (storm && !fieldTakes.has('thunder') && rand() < 0.18) {
      const crack = place(fx, between(-0.5, 0.5), 1);
      scrape(crack, t, 190, 0.74, 0.26, 0.14, 5.1, 48);
      scrape(crack, t + 0.4, 67, 0.7, 0.38, 0.95, 6.6);
    }
    if (mode === 'camp') {
      // Quiet domestic sounds have their own irregular timing under the score.
      if (view.stove) {
        scrape(fx.dry, t, 360, 0.82, 0.023, 0.09, 0.85, 180);
        if (rand() < 0.37) plate(fx, t + 0.2, between(240, 325), 0.012, 0.55, -0.4, 0.42);
      }
      if (view.window && storm && rand() < 0.42) {
        for (let i = 0; i < 4; i++) scrape(fx.dry, t + i * 0.09, 335 + i * 36, 1.9, 0.048, 0.005, 0.085, 170);
      }
      if (view.clock && night)
        for (let i = 0; i < 3; i++) scrape(fx.dry, t + i, 1320 + 130 * (i % 2), 3, 0.025, 0.001, 0.025, 645);
    }
    if (view.shoreline && !view.tideHigh && !storm && rand() < 0.64)
      scrape(fx.dry, t + 0.1, 420, 1.6, 0.04, 0.85, 1.7, 980);
    if (view.shoreline && view.tideHigh && rand() < 0.24)
      plate(fx, t + 0.2, between(430, 467), 0.018, 2.4, 0.64);
    if (far) return;
    if (rand() < 0.51) {
      const tide = place(fx, between(-0.6, 0.55), 0.1);
      scrape(tide, t, 260, 0.69, between(0.046, 0.09), between(0.7, 2.1), 4.9, 1570);
    }
    // Distant iron float and cables. The high ring has no visible source.
    if (rand() < (weather === 'fog' ? 0.15 : night ? 0.095 : 0.055)) {
      const pan = between(-0.78, 0.78);
      plate(fx, t, hz(12), 0.012, 5.8, pan, 1.6);
      plate(fx, t + between(0.65, 1.6), hz(19), 0.006, 4.3, pan, 1.7);
    }
  }

  // Two-bar voicings, in semitones above the datum. Each has a small
  // written call and an alternative answer, not a run up and down a scale.
  // Triples are beat, pitch, weight. There is room for unfinished sentences.
  const harmony = {
    d: {
      bass: -12,
      reeds: [-5, 3, 14],
      line: [
        [0, 12, 1, 1.56, 14, 0.79, 3, 7, 0.82, 5.54, 3, 0.64],
        [0.52, 2, 0.64, 2, 7, 0.84, 2.74, 10, 0.58, 5, 12, 0.85],
      ],
    },
    b: {
      bass: -16,
      reeds: [-9, 0, 7],
      line: [
        [1, 8, 0.81, 2.56, 7, 0.56, 4, 0, 0.72],
        [0, 3, 0.88, 3, 12, 0.6, 4.51, 10, 0.72, 6.58, 7, 0.54],
      ],
    },
    f: {
      bass: -9,
      reeds: [-2, 2, 7],
      line: [
        [0.58, 10, 0.85, 3, 14, 0.64, 4, 15, 0.76, 6, 10, 0.73],
        [0, 7, 0.84, 2.45, 3, 0.58, 3.58, 2, 0.79],
      ],
    },
    c: {
      bass: -14,
      reeds: [-7, 0, 5],
      line: [
        [0, 5, 0.92, 1.5, 10, 0.73, 3, 14, 0.7],
        [1, 12, 0.93, 2.55, 10, 0.68, 4.6, 5, 0.57, 6, 2, 0.64],
      ],
    },
    g: {
      bass: -19,
      reeds: [-5, 3, 8],
      line: [
        [0, 5, 0.87, 1, 7, 0.52, 3, 8, 0.72, 5.54, 12, 0.59],
        [0.54, 3, 0.84, 3, 0, 0.81, 4.61, -2, 0.62],
      ],
    },
    a: {
      bass: -17,
      reeds: [-10, 0, 5],
      line: [
        [1, 7, 0.86, 3.54, 5, 0.69, 4, 2, 0.73, 6.56, 0, 0.58],
        [0, 14, 0.89, 2, 19, 0.56, 4, 17, 0.61],
      ],
    },
    x: {
      bass: -11,
      reeds: [-4, 0, 8],
      line: [
        [0, 1, 0.78, 2, 5, 0.7, 4.52, 8, 0.49],
        [0.55, 12, 0.8, 1.58, 13, 0.44, 4, 8, 0.58, 6, 5, 0.45],
      ],
    },
    e: {
      bass: -10,
      reeds: [-4, 0, 5],
      line: [
        [0, 5, 0.69, 3.6, 2, 0.66, 5, 8, 0.56],
        [1.06, 12, 0.85, 3, 8, 0.55, 5.59, 5, 0.5],
      ],
    },
    o: {
      bass: -12,
      reeds: [-5, 0, 7],
      line: [
        [0.55, 7, 0.76, 2, 12, 0.87, 5, 19, 0.55],
        [0, 12, 0.79, 1.57, 7, 0.62, 4, 0, 0.74],
      ],
    },
  };
  // Each region has its own eight-stop progression. Other progressions
  // bleed in between visits. Home and the last scene have separate cadences.
  const records = [
    'dbfcgbad',
    'ogdbfaeo',
    'bfgdcbao',
    'cgebdago',
    'dxgbecad',
    'fdbgxgao',
    'ebdxgaeo',
    'ofdcbfgo',
    'dbfcofgo',
  ];
  const tempos = [66, 64, 70, 68, 63, 71, 68, 62, 65];
  const grooves = [
    // Sixteen eighths per two bars. Dots are actual rests, lowercase
    // letters are ghost strokes. Combinations come from separate tracks.
    ['K......k..k.....', '....S......s.S..', '..h..h.H....h..h'],
    ['K.....k.K..k....', '....S.......S..s', 'h..h..H..h....H.'],
    ['K..k.....K....k.', '.....S......s...', '..H..hh...h..H..'],
    ['K.....k...K..k..', '....S..s....S...', '.h.h..H..h.h.hh.'],
    ['K....k..K.....k.', '..s.S.......S.s.', '.h..h..h..H..h..'],
  ];
  function kick(t, level) {
    note(score.dry, t, null, 112, level * 0.19, 0.007, 0.54, 47, 0.088);
    note(score.dry, t + 0.008, felt, 66, level * 0.068, 0.018, 0.48, 46, 0.15);
    scrape(score.dry, t, 380, 0.63, 0.088 * level, 0.003, 0.085, 110);
  }
  function brake(t, level) {
    const out = place(score, 0.18, 0.49);
    note(out, t, null, 212, 0.044 * level, 0.006, 0.2, 129, 0.074);
    scrape(out, t, 1130, 0.57, 0.094 * level, 0.004, 0.35, 310);
    scrape(out, t + 0.031, 2400, 1.15, 0.06 * level, 0.007, 0.19);
    plate(score, t + 0.014, 318, 0.019 * level, 0.34, -0.29, 0.67);
  }
  function link(t, level, second) {
    const out = place(score, second ? 0.51 : -0.34, 0.22);
    const f = between(2150, 3560);
    scrape(out, t, f, 0.85, 0.046 * level, 0.002, second ? 0.17 : 0.085);
    note(out, t, null, f * 0.7, 0.005 * level, 0.002, 0.041);
    note(out, t, null, f * 0.49, 0.008 * level, 0.002, 0.064);
    if (second) scrape(out, t + 0.033, 1310, 2, 0.066 * level, 0.002, 0.092, 3380);
  }
  function machine(t, tick, strength, pattern) {
    const [k, s, h] = grooves[pattern];
    const ghost = () => (rand() < 0.64 ? between(0.32, 0.61) : 0);
    const vel = (c) =>
      !c || c === '.' ? 0 : strength * (c === c.toLowerCase() ? ghost() : between(0.83, 1));
    let v = vel(k[tick]);
    if (v) kick(t, v);
    v = vel(s[tick]);
    if (v) brake(t + between(0.012, 0.033), v);
    v = vel(h[tick]);
    if (v) link(t + between(0, 0.02), v, tick % 3 === 0);
  }

  let nextBeat = 0,
    index = 0,
    pass = -1;
  let record = 0,
    rest = 0,
    pace = 0,
    groove = 0,
    unison = 0;
  let chord, phrase, density, leadPan;
  let reset = false;
  function begin() {
    ++pass;
    const { mode, zone, night } = view;
    const local = mode === 'credits' ? 8 : mode === 'camp' ? 7 : mode === 'title' ? 0 : zone;
    record = !pass || mode === 'credits' || rand() < 0.67 ? local : Math.floor(rand() * 7);
    groove = (pass + zone) % grooves.length;
    pace = tempos[record] + (night ? -2 : 0) + between(-1.3, 1.3);
    // One in four sides is mostly texture. Longer intervals of weather
    // alone at camp, shorter ones on a dangerous expedition.
    unison = pass % 4 === 2 && mode !== 'credits' ? 0.14 : pass % 4 === 3 ? 0.65 : 1;
    rest =
      mode === 'title' || mode === 'credits'
        ? 2
        : mode === 'camp' || night
          ? choose([6, 10, 14])
          : choose([2, 4, 6, 8]);
  }
  function arrange(t, beat) {
    if (reset || index >= 64 + rest * 4) {
      index = 0;
      reset = false;
    }
    if (!index) begin();
    const { mode, night, danger, zone } = view;
    const room = mode === 'camp' || mode === 'map' || mode === 'credits';
    const pressure = mode === 'field' ? danger : 0;
    const step = index % 8,
      section = Math.floor(index / 8);
    if (index % 4 === 0) gullies(t, beat);
    if (!step && section < 8) {
      chord = harmony[records[record][section]];
      const variant = !pass || mode === 'credits' ? section % 2 : rand() < 0.5 ? 0 : 1;
      phrase = chord.line[variant];
      leadPan = between(-0.36, 0.36);
      const intensity = [0, 0.25, 0.77, 1, 0.8, 1, 0.62, 0.18][section];
      density = intensity * unison * (rand() < 0.2 ? 0.38 : 1);
      if (section && rand() < 0.11 + 0.25 * (1 - unison)) phrase = [];
    }
    if (!musicVolume) {
      ++index;
      return;
    }

    // A muted motor can rise above the water between musical sections.
    if (pressure > 0.28 && (step % 2 === 0 || pressure > 0.78)) {
      const now = t + between(0.002, 0.015);
      note(score.dry, now, reed, hz(-12), pressure * 0.045, 0.04, 0.66, hz(-12.7), 0.29);
      if (step % 2 === 0) scrape(score.dry, now, 138, 1, 0.076 * pressure, 0.032, 0.53);
    }
    if (section >= 8) {
      ++index;
      return;
    }
    const softness = mode === 'map' ? 0.59 : night ? 0.86 : 1;
    if (!step) {
      const span = beat * between(7.7, 10.5);
      swell(t, chord.bass, span, 0.052 * softness, 0);
      const voices = unison < 0.2 ? 2 : 3;
      for (let k = 0; k < voices; ++k) {
        const start = t + between(0.03, 0.69) + k * 0.16;
        const scale = [0.028, 0.024, 0.016][k];
        const pan = [-0.46, 0.32, 0.06][k] * (section % 2 ? -1 : 1);
        swell(start, chord.reeds[k], span * between(0.83, 1.16), scale * softness, pan);
      }
      if (section === 4 || section === 0 || rand() < 0.17) {
        const f = hz(chord.reeds[0] + 12);
        plate(score, t + 0.22, f, 0.021 * softness, 6.6, between(-0.53, 0.53), 1.5);
      }
    }
    for (let i = 0; i < phrase.length; i += 3) {
      if (Math.floor(phrase[i]) !== step) continue;
      const start = t + (phrase[i] - step) * beat + between(0.01, 0.055);
      const pitch = phrase[i + 1];
      const weight = phrase[i + 2] * softness * (0.65 + 0.35 * unison);
      key(score, start, pitch, 0.075 * weight, leadPan, between(1, 1.45));
      // A distant copy of the last hammer, as if printed on a worn tape.
      if (i === phrase.length - 3 || rand() < 0.22) {
        key(score, start + beat * 1.5, pitch, 0.018 * weight, -leadPan, 1.38);
      }
    }
    let drive = density * (room ? 0.19 : night ? 0.56 : 0.82);
    if (mode === 'field') drive = Math.min(1, density * (0.68 + 0.085 * zone) + pressure * 0.37);
    if (drive > 0.12) {
      const motion = step * 2;
      machine(t, motion, drive, groove);
      machine(t + beat * 0.545, motion + 1, drive, groove);
      if (step === 0 || step === 4 || (step === 6 && rand() < 0.48)) {
        const octave = step === 6 ? 12 : 0;
        note(score.dry, t, felt, hz(chord.bass + octave), drive * 0.093, 0.046, 2.55 * beat);
      }
    }
    ++index;
  }
  function clock() {
    if (!ctx || ctx.state !== 'running' || document.hidden) return;
    const now = ctx.currentTime;
    if (nextBeat < now) nextBeat = now + 0.036; // don't replay a backlog after sleep
    while (nextBeat < now + 0.28) {
      const beat = 60 / (pace || 66);
      arrange(nextBeat, beat);
      nextBeat += 60 / pace;
    }
  }

  function detent(t, up, velocity = 1) {
    const f = (up ? 420 : 270) * between(0.94, 1.05);
    const out = place(fx, 0, 0.09);
    note(out, t, felt, f, 0.056 * velocity, 0.002, 0.065, f * 0.68, 0.038);
    note(out, t + 0.016, null, f * 0.53, 0.059 * velocity, 0.003, 0.103);
    scrape(out, t, 1620, 1.35, 0.095 * velocity, 0.001, 0.06, 525);
  }
  function cloth(t, level) {
    const out = place(fx, -0.16, 0.09);
    scrape(out, t, 480, 0.8, 0.18 * level, 0.052, 0.42, 1660);
    scrape(out, t + 0.086, 1610, 0.62, 0.092 * level, 0.056, 0.3, 547);
  }
  function effect(name, t) {
    switch (name) {
      case 'sneeze':
        if (sneeze && ctx.state === 'running') {
          const source = unit(ctx.createBufferSource(), gain(0.48, fx.dry));
          source.buffer = sneeze;
          source.start(t);
        }
        break;
      case 'select':
        detent(t, true, 1.22);
        break;
      case 'back':
        detent(t, false);
        break;
      case 'pack':
        cloth(t, 0.82);
        for (let i = 0; i < 7; ++i) {
          scrape(fx.dry, t + 0.034 + 0.019 * i, 1190 + i * 101, 1.34, 0.11, 0.002, 0.046);
        }
        plate(fx, t + 0.195, 590, 0.029, 0.23, 0.28, 0.18);
        break;
      case 'loot':
        cloth(t, 0.84);
        detent(t + 0.085, true, 1.3);
        plate(fx, t + 0.15, hz(7), 0.057, 0.79, -0.24);
        plate(fx, t + 0.247, hz(19), 0.038, 1.22, 0.25);
        break;
      case 'work-hammer':
        note(fx.dry, t, null, 171, 0.135, 0.002, 0.12, 66, 0.06);
        plate(fx, t, 533, 0.053, 0.15, 0.16, 0.2);
        break;
      case 'work-saw':
        scrape(fx.dry, t, 760, 1.6, 0.12, 0.035, 0.28, 2180);
        scrape(fx.dry, t + 0.26, 1920, 1.45, 0.088, 0.05, 0.31, 988);
        break;
      case 'work-turn':
        for (let i = 0; i < 4; i++) plate(fx, t + i * 0.038, 350 + 13 * i, 0.036, 0.08, 0.12, 0.09);
        break;
      case 'work-weld':
        scrape(fx.dry, t, 2550, 0.8, 0.076, 0.006, 0.18, 650);
        for (let i = 0; i < 5; i++) scrape(fx.dry, t + i * 0.022, 3100 + i * 134, 1.7, 0.082, 0.001, 0.023);
        break;
      case 'work-dig':
        note(fx.dry, t, null, 118, 0.13, 0.006, 0.115, 42, 0.09);
        scrape(fx.dry, t, 244, 0.8, 0.15, 0.025, 0.37, 891);
        break;
      case 'work-stitch':
        cloth(t, 0.48);
        break;
      case 'work-stir':
        scrape(fx.dry, t, 491, 1.5, 0.08, 0.064, 0.38, 769);
        plate(fx, t + 0.19, 813, 0.023, 0.16, 0.07, 0.1);
        break;
      case 'craft':
        scrape(fx.dry, t, 870, 1, 0.17, 0.084, 0.3, 1840);
        [0, 0.146, 0.427].forEach((delay, i) => {
          const at = t + 0.07 + delay;
          note(fx.dry, at, null, 186, 0.104, 0.006, 0.21, 79, 0.072);
          plate(
            fx,
            at,
            [480, 495, hz(12)][i],
            i === 1 ? 0.044 : 0.074,
            i === 2 ? 0.92 : 0.26,
            0.15 - i * 0.12
          );
        });
        break;
      case 'travel':
        [-0.3, 0.26].forEach((pan, i) => {
          const at = t + i * 0.37;
          const out = place(fx, pan, 0.28);
          note(out, at, felt, 119, 0.084, 0.011, 0.24, 61, 0.069);
          scrape(out, at, 320, 0.8, 0.19, 0.014, 0.34, 132);
          scrape(out, at + 0.053, 1150, 0.85, 0.095, 0.021, 0.51, 2380);
        });
        break;
      case 'eat':
        for (let i = 0; i < 7; ++i) {
          const at = t + 0.054 * i + rand() * 0.023;
          scrape(fx.dry, at, between(600, 1940), 0.95, between(0.069, 0.136), 0.002, 0.086, 360);
          scrape(fx.dry, at, 3050, 1.3, 0.055, 0.001, 0.062);
        }
        break;
      case 'drink':
        scrape(fx.dry, t, 590, 0.6, 0.112, 0.084, 0.73);
        [0, 0.115, 0.291, 0.35].forEach((delay, i) => {
          const f = [263, 215, 272, 470][i];
          note(fx.dry, t + delay, null, f, 0.048, 0.011, 0.13, f * 1.46, 0.065);
        });
        break;
      case 'mug-down':
        // A dull contact on wood, then the brief ring of the enamel rim.
        scrape(fx.dry, t, 390, 0.85, 0.088, 0.002, 0.064, 190);
        plate(fx, t + 0.008, 1170, 0.021, 0.19, 0.18, 0.16);
        break;
      case 'rest':
        cloth(t, 0.87);
        key(fx, t + 0.21, 7, 0.051, -0.25, 1.32);
        key(fx, t + 0.62, 0, 0.064, 0.2, 1.38);
        break;
      case 'hit': {
        const stroke = place(fx, between(-0.19, 0.19), 0.2);
        scrape(stroke, t, 430, 1.1, 0.142, 0.043, 0.096, 1530);
        const at = t + 0.054;
        note(stroke, at, felt, between(171, 202), 0.15, 0.004, 0.24, 84, 0.054);
        scrape(stroke, at, 780, 0.72, 0.218, 0.002, 0.18, 212);
        break;
      }
      case 'warn':
        detent(t, false, 0.73);
        note(fx.dry, t + 0.056, felt, 243, 0.057, 0.006, 0.235, 187, 0.105);
        break;
      case 'hound':
      case 'boar':
        cue(name, t, 0.52, between(-0.42, 0.42));
        break;
      case 'hurt':
        note(fx.dry, t, reed, 124, 0.186, 0.008, 0.69, 46, 0.26);
        scrape(fx.dry, t, 245, 0.71, 0.325, 0.007, 0.49, 88);
        scrape(fx.dry, t + 0.077, 630, 1.4, 0.137, 0.166, 0.8, 247);
        break;
      case 'repair':
        for (let i = 0; i < 9; ++i) {
          const at = t + i * 0.028;
          plate(fx, at, between(385, 420), 0.035, 0.087, i * 0.035 - 0.16, 0.085);
        }
        detent(t + 0.31, false, 1.48);
        key(fx, t + 0.39, 12, 0.048, 0.24, 0.41);
        break;
      case 'alarm':
        for (const dt of [0, 0.29]) {
          const out = place(fx, 0, 0.44);
          note(out, t + dt, reed, 328, 0.091, 0.013, 0.48, 308, 0.088);
          note(out, t + dt, null, 331, 0.05, 0.015, 0.36);
          scrape(out, t + dt, 1100, 1, 0.086, 0.01, 0.157);
        }
        break;
      case 'discovery':
        [0, 2, 7].forEach((pitch, i) =>
          key(fx, t + i * 0.166, pitch + 12, 0.073 - i * 0.009, (i - 1) * 0.22, 0.97)
        );
        break;
      case 'goal':
        [0, 14, 19, 24].forEach((pitch, i) => {
          key(fx, t + i * 0.245, pitch, 0.068, Math.sin(i * 2) * 0.42, 1.26);
          if (!i) plate(fx, t, hz(0), 0.061, 4.6, 0, 1.2);
        });
        break;
      case 'fail': {
        const out = place(fx, 0, 1.17);
        note(out, t, reed, 110, 0.136, 0.26, 3.5, 66, 1.35);
        note(out, t + 0.15, reed, 165, 0.064, 0.17, 3.2, 96, 1.47);
        scrape(out, t, 220, 1.16, 0.238, 0.19, 2.7, 76);
        break;
      }
      case 'radio': {
        const out = place(fx, -0.14, 0.17);
        detent(t, true, 0.88);
        scrape(out, t, 1860, 1.47, 0.104, 0.007, 0.34);
        scrape(out, t + 0.102, 980, 0.72, 0.071, 0.079, 0.69, 2186);
        note(out, t + 0.12, bell, 739, 0.044, 0.004, 0.24);
        note(out, t + 0.245, bell, 546, 0.043, 0.004, 0.25);
        detent(t + 0.48, false, 0.68);
        break;
      }
    }
  }

  let timer;
  const last = new Map();
  const spacing = {
    hound: 3.8,
    boar: 3.5,
    warn: 0.81,
    travel: 0.68,
    pack: 0.21,
    hurt: 0.22,
    goal: 1.4,
    fail: 1.7,
    alarm: 0.65,
    radio: 0.54,
  };
  function levels() {
    if (!ctx) return;
    const t = ctx.currentTime;
    score.level.gain.setTargetAtTime(musicVolume, t, 0.022);
    fx.level.gain.setTargetAtTime(fxVolume, t, 0.022);
  }
  function mix(music, effects) {
    musicVolume = limit(music);
    fxVolume = limit(effects);
    levels();
  }
  function scene(update = {}) {
    const next = { ...view, ...update };
    next.zone = Math.max(0, Math.min(6, Math.round(Number(next.zone) || 0)));
    next.danger = limit(next.danger);
    if (view.mode !== next.mode && (next.mode === 'credits' || next.mode === 'title')) {
      pass = -1;
      reset = true;
    }
    const changed =
      next.mode !== view.mode ||
      next.weather !== view.weather ||
      next.cover !== view.cover ||
      next.windbreak !== view.windbreak ||
      next.night !== view.night ||
      next.danger !== view.danger;
    view = next;
    if (changed && ctx) weather();
  }
  function visibility() {
    if (!ctx) return;
    if (document.hidden) {
      clearInterval(timer);
      timer = 0;
      ctx.suspend().catch(() => {});
    } else {
      if (!timer) timer = setInterval(clock, 100);
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
      clock();
    }
  }
  function init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) {
      disabled = true;
      return;
    }
    ctx = new AC({ latencyHint: 'interactive' });
    const limiter = unit(ctx.createDynamicsCompressor(), ctx.destination);
    limiter.threshold.value = -8;
    limiter.knee.value = 8;
    limiter.ratio.value = 9;
    limiter.attack.value = 0.005;
    limiter.release.value = 0.24;
    master = gain(0.85, filter('highpass', 31, 0.65, limiter));
    score = channel(2.93, 0.83);
    fx = channel(1.21, 0.66);
    felt = wavetable([1, 0.33, 0.089, 0.021, 0.014]);
    reed = wavetable([1, 0.42, 0.23, 0.087, 0.035, 0.016, 0.007]);
    bell = wavetable([1, 0.082, 0.093, 0.011]);
    noise = ctx.createBuffer(1, 111769, 24000);
    const mono = noise.getChannelData(0);
    for (let i = 0; i < mono.length; ++i) mono[i] = rand() * 2 - 1;
    atmosphere();
    recording(WeatherAudio.sneeze)
      .then((buffer) => {
        sneeze = buffer;
      })
      .catch(() => {});
    weather();
    levels();
    document.addEventListener('visibilitychange', visibility);
    visibility();
  }
  function unlock() {
    if (disabled) return;
    try {
      if (!ctx) init();
      else if (ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {});
    } catch {
      // Some browsers expose the constructors while disabling audio output.
      disabled = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', visibility);
      if (ctx && ctx.close) ctx.close().catch(() => {});
      ctx = null;
    }
  }
  function play(name) {
    if (!ctx || !fxVolume || document.hidden) return;
    const t = ctx.currentTime + 0.008;
    // A held direction may move many tiles. Keep the two-foot cadence.
    const id = name === 'select' || name === 'back' ? 'click' : name;
    const elapsed = t - (last.get(id) ?? -10);
    if (elapsed < (spacing[id] || (id === 'click' ? 0.085 : 0.135))) return;
    last.set(id, t);
    effect(name, t);
  }
  function shortwave(level, tones = []) {
    if (!ctx || !fxVolume || document.hidden) return;
    const t = ctx.currentTime + 0.012,
      q = limit(level);
    // A narrow speaker resonance and tuning noise under each station ident.
    const out = filter('bandpass', 1050, 0.84, place(fx, -0.14, 0.11));
    if (q < 1) scrape(out, t, 1950, 0.74, 0.068 * (1 - q) + 0.016, 0.012, 0.35 + tones.length * 0.12, 780);
    for (const [n, f] of tones.slice(0, 12).entries()) {
      if (!Number.isFinite(f) || f <= 0) continue;
      const at = t + 0.14 + n * 0.245;
      note(out, at, null, f, 0.095 * q, 0.012, 0.32);
      note(out, at, null, f * 2.001, 0.026 * q, 0.006, 0.19);
      if (q === 1) plate(fx, at, f, 0.029, 0.69, 0.05);
    }
  }
  return Object.freeze({ unlock, mix, scene, play, shortwave });
})();
