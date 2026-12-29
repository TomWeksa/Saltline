'use strict';
const $ = (s) => document.querySelector(s),
  $$ = (s) => Array.from(document.querySelectorAll(s));
const ui = $('#screen'),
  world = $('#world'),
  hud = $('#hud');
const { defs, plans, structures, materials, effective, mass, quality } = Stock;
const { W, H, x, y, id, range } = Coast;
const { floor, ceil, min, max, round } = Math;
const pad = (n) => String(n).padStart(2, '0');
const clockTime = (t) => pad(floor(t / 60) % 24) + ':' + pad(t % 60);
function when(t, estimated = false) {
  const reading = G.timeReading(t, estimated);
  return reading.source === 'estimate' ? '≈ ' + reading.phase : clockTime(t);
}
const day = (t) => floor(t / 1440) + 1;
const sat = (v) => max(0, min(v, 100));
const pct = (v) => round(v) + '%';
const fmt = (v) => Number(v.toFixed(2));
const picture = (i, cl = '') =>
  '<img class="pixel ' + cl + '" src="' + Icons.url(i) + '" draggable="false" alt="">';
// Both the chip text and CSS colour come from the curated palette.
function colourTag(o) {
  const swatch = Stock.shade(o);
  return swatch
    ? '<span class="colour-chip" style="--dye:' + swatch.hex + '">' + swatch.name + '</span>'
    : '';
}
const paths = {
  clothes: 'M8 4c0 5 8 5 8 0l6 4-3 5-2-1v9H7v-9l-2 1-3-5z',
  view: 'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0zm-2 4 7 7M7 10h6M10 7v6',
  radio: 'M12 8v13m-4 0h8M8 5a6 6 0 0 0 0 9m8 0a6 6 0 0 0 0-9M5 2a10 10 0 0 0 0 15m14 0a10 10 0 0 0 0-15',
  mail: 'M2 5h20v14H2zM2 6l10 8L22 6',
  pencil: 'M14 5l5 5M4 15 16 3l5 5L9 20l-6 1zM13 21h8',
  store: 'M12 2v12m-5-5 5 5 5-5M3 12v9h18v-9',
  effects: 'M3 6h3m3 0h12M3 12h3m3 0h12M3 18h3m3 0h12',
  flame:
    'M12 22C4 22 2 14 7 8l1 4c3-4 4-7 3-10 6 3 6 8 6 10l2-3c5 9-2 13-7 13Zm0 0c-4 0-2-5 1-8 0 3 4 8-1 8Z',
  rust: 'M3 7 7 3h10l4 4v10l-4 4H7l-4-4ZM15 3l-5 8h5l-5 10M7 7h.1M17 17h.1',
  shield: 'M12 2 3 5v6q0 7 9 11 9-4 9-11V5ZM8 12l3 3 5-6',
  clock: 'M12 2a10 10 0 1 0 .01 0M12 6v6l4 3',
  shift: 'M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3',
  tools: 'm3 21 8-9c-3-6 3-11 8-9l-4 4 2 2 4-4c2 6-3 11-8 9l-8 8Z',
  play: 'M6 4 20 12 6 20Z',
  up: 'm12 20 0-16m-7 7 7-7 7 7',
  next: 'm9 5 7 7-7 7',
  close: 'M5 5l14 14M5 19 19 5',
  back: 'm11 5-7 7 7 7M4 12h16',
  plus: 'M12 4v16M4 12h16',
  more: 'M6 4v16M18 4v16',
  settings: 'M3 6h8m4 0h6M3 12h3m4 0h11M3 18h11m4 0h3M11 4h4v4h-4zM6 10h4v4H6zM14 16h4v4h-4z',
  book: 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  heart: 'M12 21 3 12C-2 5 6-1 12 6 18-1 26 5 21 12Z',
  hunger: 'M5 3v6q0 3 3 3t3-3V3M8 3v18M18 3q-4 5-3 10h3m0-10v18',
  bleed: 'M12 2C9 7 5 11 5 15a7 7 0 0 0 14 0C19 11 15 7 12 2ZM9 15h6m-3-3v6',
  illness: 'M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M12 2v3m0 14v3M2 12h3m14 0h3M8 9l1 1m6 3 1 1m-6 1h1',
  water: 'M12 2C9 7 5 11 5 15a7 7 0 0 0 14 0C19 11 15 7 12 2ZM8 15q0 3 4 3',
  heat: 'M9 14V5a3 3 0 0 1 6 0v9a5 5 0 1 1-6 0M12 17v-7M18 5h3M18 10h3',
  energy: 'M14 2 4 14h7l-1 8 10-12h-8z',
  clear:
    'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M19 5l-1 1M6 18l-1 1',
  moon: 'M21 15A10 10 0 0 1 9 3a9.7 9.7 0 1 0 12 12Z',
  snow: 'M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3M4 11l4-1-1-4M20 13l-4 1 1 4M4 13l4 1-1 4M20 11l-4-1 1-4',
  rain: 'M5 14a4 4 0 1 1 1-8 6 6 0 0 1 11 1 4 4 0 0 1 2 8M8 14l-2 5m7-5-2 5m7-2-2 5',
  storm: 'M5 15a4 4 0 1 1 1-8 6 6 0 0 1 11 0 4 4 0 0 1 2 8M14 10l-5 6h5l-4 6',
  fog: 'M3 6h14M8 10h13M3 14h13M6 18h15',
  tide: 'M2 8q2 3 5 0 2-3 5 0 3 3 5 0 2-3 5 0M2 15q2 3 5 0 2-3 5 0 3 3 5 0 2-3 5 0',
  sound: 'M3 9h4l5-5v16l-5-5H3zM16 8q5 4 0 8m3-11q7 7 0 14',
  mute: 'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m-6 0 6-6',
  full: 'M9 3H3v6M15 3h6v6M9 21H3v-6m12 6h6v-6',
  check: 'm3 13 6 6L21 5',
  pin: 'M12 22S4 14 4 10a8 8 0 0 1 16 0c0 4-8 12-8 12Zm3-12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  pause: 'M7 5h2v14H7zM15 5h2v14h-2z',
  save: 'M4 3h12l5 5v13H4zM8 3v6h8V3M8 21v-7h9v7',
};
const svg = (key) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + paths[key] + '"/></svg>';
const light =
  '<svg class="light" viewBox="0 0 64 50" aria-hidden="true"><path d="M8 39q5-5 12 0t12 0 12 0 12 0M14 45q5-4 12 0t12 0 12 0M24 34l4-17h8l4 17M22 17h20M26 8h12v9H26zm-3 0 9-6 9 6zM2 9l19 3L2 17M62 9l-19 3 19 5" /></svg>';
function escapedText(value) {
  // Messages and container names can come from players and imported saves.
  const el = document.createElement('span');
  el.textContent = value;
  return el.innerHTML;
}

const tag = (t) => '<span class="tag">' + t + '</span>';
const text = (t) => '<p>' + t + '</p>';
const key = (t) => '<kbd>' + t + '</kbd>';
const btn = (a, label, cls = '', off = false, title = '') =>
  '<button data-a="' +
  a +
  '" class="' +
  cls +
  '" ' +
  (off ? 'disabled ' : '') +
  (title ? 'title="' + title + '" aria-label="' + title + '"' : '') +
  '>' +
  label +
  '</button>';
const row = (...list) => '<div class="row">' + list.join('') + '</div>';
const mainBtn = (a, t, off = false) => btn(a, t + svg('next'), 'primary', off);
const square = (a, icon, title) => btn(a, svg(icon), 'square', false, title);
const closeBtn = () => square('close', 'close', 'Close');
const para = (a) => a.map(text).join('');
const split = (a, b) =>
  '<div class="split"><div class="left">' + a + '</div><div class="right">' + b + '</div></div>';
const line = (a, b) => '<div class="line"><span>' + a + '</span><b>' + b + '</b></div>';
const section = (name, body) => '<h3>' + name + '</h3>' + body;
function read(k) {
  try {
    return JSON.parse(localStorage.getItem('saltline.1.' + k));
  } catch {
    return null;
  }
}
function write(k, v) {
  try {
    localStorage.setItem('saltline.1.' + k, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
}
let opts = {
  fx: 0.78,
  music: 0.7,
  mute: false,
  reduce: matchMedia('(prefers-reduced-motion:reduce)').matches,
  markers: false,
  tapMode: false,
  walkPad: false,
  miniMap: false,
  zoom: 1,
  ...read('options'),
};
let G,
  S,
  cam,
  mode = 'title',
  from = 'title',
  slot = read('last') || 1,
  slotChoice = slot,
  canSave = true;
let currentTab = '',
  selected = 0,
  other = null,
  lootP = -1,
  building = '',
  buildingLot = null,
  buildingParts = null,
  area = 0,
  tab = 'status',
  mapSpot = -1;
let idleAt = 0,
  route = [],
  goal = null,
  held = [],
  movingAt = 0,
  tick = 0,
  flashFall = false,
  showMarks = false,
  draft = {};
function info(n) {
  return read('info' + n);
}
function save() {
  if (!G || Coop.active) return;
  const id = S.testKit ? 'test' : slot;
  const good = write('save' + id, TestKit.save(G.snapshot()));
  if (good) {
    if (!S.testKit) write('last', slot);
    write('info' + id, {
      t: S.t,
      site: G.site,
      place: G.location(),
      sites: S.visited.length + S.explored.length + S.landmarks.length,
      seed: S.seed,
    });
  } else if (canSave) note('Browser storage unavailable. Export a save from the pause menu.', 'warn');
  canSave = good;
}
let lazy;
function queueSave() {
  if (Coop.active) return;
  clearTimeout(lazy);
  lazy = setTimeout(save, 280);
}
function mix() {
  document.body.classList.toggle('reduce', opts.reduce);
  Sound.mix(opts.mute ? 0 : opts.music, opts.mute ? 0 : opts.fx);
  write('options', opts);
}
function scene() {
  const roof = G?.inside;
  const tent = G?.campAt()?.roll.d > 0;
  const cover = !G
    ? 'open'
    : tent
      ? roof
        ? 'indoorTent'
        : 'tent'
      : roof
        ? G.enclosed()
          ? 'room'
          : 'roof'
        : 'open';
  Sound.scene({
    cover,
    windbreak: !!tent && G.campSite().pine,
    mode:
      mode === 'credits'
        ? 'credits'
        : !G
          ? 'title'
          : mode === 'map'
            ? 'map'
            : tent || roof || G.near('fire', 3)
              ? 'camp'
              : 'field',
    zone: G?.zone || 0,
    night: !!G?.night,
    weather: G?.weather || 'clear',
    window: G ? !!G.baseAt() : false,
    tideHigh: !!G?.tide,
    shoreline: G ? G.onWater() : false,
    stove: G ? G.roomHeatUntil() > G.s.t : false,
    clock: G ? !!G.tool('watch') : false,
    danger: G ? max(G.threat ? 1 : 0, 1 - S.hp / 100) : 0,
  });
}
function note(msg, kind = '') {
  const p = document.createElement('div');
  p.className = kind;
  p.textContent = msg;
  const notices = $('#notices');
  notices.append(p);
  if (notices.children.length > 3) notices.firstChild.remove();
  // Small screens show one line of feedback at a time. Give each queued
  // message a turn before it expires, including bursts during a single step.
  const compact = mode === 'play' && matchMedia('(max-width:690px), (max-height:550px)').matches;
  setTimeout(() => p.remove(), 3000 + (compact ? 1800 * (notices.children.length - 1) : 0));
}
function effect(k, msg) {
  if (Work.delayMessage(k, msg)) return;
  if (k !== 'info') Sound.play(k);
  if (k === 'hurt') cam.hurt = tick;
  if (k === 'fail') flashFall = true;
  if (msg) note(msg, k);
}
function stop() {
  Trail.abandon();
  TouchWorld.stopPad();
  if (cam) cam.dropTarget = null;
  held = [];
  route = [];
  goal = null;
  movingAt = 0;
}
function show(next, html = '', cls = '', retain = false) {
  TouchWorld.reset();
  if (mode === 'sleeping') Bedtime.cancel();
  if (next !== 'rest' && G) G.restTarget = null;
  if (next !== 'craft') IngredientChoice.reset();
  if (next !== 'play') FurnitureDrag.cancel();
  ui.inert = false;
  cancelPackingDrag();
  const same = mode === next,
    scrolls = retain && same ? $$('#screen,.scroll,.left,.right').map((e) => e.scrollTop) : [];
  if (next !== 'play') {
    stop();
    building = '';
    buildingLot = null;
  }
  if (['trade', 'map', 'book', 'structure', 'intro', 'pause'].includes(next))
    $('#notices').replaceChildren();
  mode = next;
  document.body.dataset.mode = next;
  hud.hidden = mode !== 'play';
  world.hidden = !G;
  $('#poster').hidden = !!G;
  ui.className = next === 'title' ? 'cover' : next === 'play' ? '' : 'veil';
  ui.innerHTML =
    next === 'title' || next === 'play' ? html : '<section class="panel ' + cls + '">' + html + '</section>';
  if (mode !== 'play') {
    ui.focus({ preventScroll: true });
    $$('#screen,.scroll,.left,.right').forEach((e, i) => (e.scrollTop = scrolls[i] || 0));
  } else document.activeElement?.blur();
  TileInspector.clear();
  scene();
}
function heading(title, sub, icon = '') {
  return (
    '<header>' +
    (icon ? picture(icon) : '') +
    '<div>' +
    tag(sub) +
    '<h2>' +
    title +
    '</h2></div>' +
    closeBtn() +
    '</header>'
  );
}
function title() {
  if (G) {
    save();
    G = S = cam = null;
  }
  const slotInfo = info(slot);
  const nav = (a, txt, ic, cls = '') =>
    btn(a, svg(ic) + '<span>' + txt + '</span>' + svg('next'), 'menu ' + cls);
  show(
    'title',
    '<div class="landing"><div class="brandline">' +
      light +
      '<span>THE WASH</span></div>' +
      '<h1>Saltline</h1><nav><div class="solo-actions">' +
      (slotInfo ? nav('continue', 'Continue', 'play', 'hot') : nav('new', 'New world', 'play', 'hot')) +
      nav('testPlay', 'Test save', 'tools') +
      '</div>' +
      nav('lobbyAddress', 'Join by address', 'mail') +
      nav('browserHost:host', 'Host a world', 'radio') +
      '<div class="landing-tools">' +
      btn('coop', 'Co-op', 'menu') +
      btn('guide', 'Field guide', 'menu') +
      btn('settings', 'Settings', 'menu') +
      '</div></nav>' +
      (slotInfo
        ? '<div class="caption">Day ' +
          day(slotInfo.t) +
          ' &nbsp; · &nbsp; ' +
          escapedText(slotInfo.place || Tales.sites[slotInfo.site][0]) +
          '</div>'
        : '') +
      '</div>' +
      '<footer>' +
      btn('worlds', svg('save') + ' Manage saves', 'plain') +
      (location.hostname === 'saltline.cabledknot9.chatgpt.site'
        ? '<a href="/Saltline.html" download="Saltline.html" class="plain download-game" title="Download Saltline.html">' +
          svg('store') +
          'Download HTML</a>'
        : '') +
      '<div>' +
      square('mute', opts.mute ? 'mute' : 'sound', 'Sound') +
      (document.fullscreenEnabled ? square('full', 'full', 'Full screen') : '') +
      '</div></footer>'
  );
}
function slots() {
  let html = heading('Worlds', 'Local saves');
  for (let n = 1; n <= 3; n++) {
    const v = info(n);
    html +=
      '<div class="save">' +
      tag('0' + n) +
      '<div><strong>' +
      (v ? escapedText(v.place || Tales.sites[v.site][0]) : 'Empty world') +
      '</strong>' +
      tag(v ? 'Day ' + day(v.t) + ' · ' + v.sites + ' places' : 'Ready to explore') +
      '</div>' +
      (v ? btn('replace:' + n, 'Replace', 'plain') : '') +
      btn((v ? 'load:' : 'make:') + n, v ? 'Play' : 'New', 'primary') +
      '</div>';
  }
  const test = info('test');
  const workshop = Number.isFinite(test?.t) && typeof test.place === 'string'
    ? 'Day ' + day(test.t) + ' · ' + escapedText(test.place)
    : 'Home Quay · 100 of each item';
  html +=
    '<div class="save workshop-save">' +
    svg('tools') +
    '<div><strong>Test save</strong>' +
    tag(workshop) +
    '</div>' +
    btn('testReset', 'Reset', '', false, 'Reset test save') +
    btn('testPlay', test ? 'Resume' : 'Play', 'primary') +
    '</div>' +
    text('Worlds save automatically in this browser. You can also export a copy from the pause menu.') +
    btn('import', 'Import a save');
  show('worlds', html);
}
function setup(n = slotChoice, reset = false) {
  slotChoice = n;
  const seed = reset ? '' : $('#worldSeed')?.value || '';
  if (reset) draft = { peace: false, slow: false, keep: false, live: false };
  const opt = (name, label, a, b) => line(label, btn('option:' + name, draft[name] ? b : a, 'toggle'));
  show(
    'setup',
    heading('New world', 'Slot 0' + n + '  /  Sandbox') +
      text(
        'Start at Home Quay. Follow the roads north to the works, the Exclusion Zone and the Far North. Leave the seed blank to shuffle the destinations.'
      ) +
      line(
        '<label for="worldSeed">World seed</label>',
        '<input id="worldSeed" placeholder="Random" inputmode="numeric" maxlength="10" autocomplete="off">'
      ) +
      opt('live', 'Clock', 'On action', 'Live') +
      opt('peace', 'Wildlife', 'Territorial', 'Peaceful') +
      opt('slow', 'Hunger and thirst', 'Standard', 'Slower') +
      opt('keep', 'On collapse', 'Leave pack', 'Keep pack') +
      (info(n) ? '<p class="warn">Starting here will replace the world in slot 0' + n + '.</p>' : '') +
      row(mainBtn('begin', info(n) ? 'Replace and begin' : 'Begin'), btn('worlds', 'Choose slot')),
    'compact'
  );
  $('#worldSeed').value = seed;
}
function enter(n, old, seed = old?.seed ?? floor(Math.random() * 2147483647)) {
  if (!old?.testKit) slot = n;
  G = new Journey(seed, old, effect);
  S = G.s;
  if (!old) S.rules = { ...draft };
  world.hidden = false;
  cam = new Paint.Camera(world, G);
  cam.zoom = opts.zoom;
  cam.resize();
  $('#notices').replaceChildren();
  building = '';
  flashFall = false;
  stop();
  const repacked = S.repacked;
  delete S.repacked;
  save();
  if (old) {
    if (S.line) linePanel();
    else play();
    if (repacked != null)
      note(
        'Old supplies repacked. Extra items are on the ground at ' + x(repacked) + ' / ' + y(repacked) + '.',
        'warn'
      );
  } else showIntro();
}
function pause() {
  if (Coop.active) return Lobby.crew();
  save();
  show(
    'pause',
    heading('Paused', 'Day ' + G.day + ' · ' + (S.worldVersion === 1 ? 'Original coast' : 'Seed ' + S.seed)) +
      text(
        canSave
          ? S.testKit
            ? 'Test save updated. Export a copy to keep your progress before resetting.'
            : 'Progress saved to slot 0' + slot + '.'
          : 'Local storage unavailable. Export your save before leaving.'
      ) +
      '<nav class="stack">' +
      mainBtn('play', 'Resume') +
      btn('guide', 'Field guide') +
      btn('settings', 'Settings') +
      btn('export', 'Export save') +
      (S.testKit ? btn('testReset', 'Reset test save') : '') +
      btn('title', 'Main menu') +
      '</nav>',
    'compact'
  );
}
function settings() {
  const slider = (k, t) =>
    '<label class="line">' +
    t +
    '<input type="range" min="0" max="100" value="' +
    Math.round(opts[k] * 100) +
    '" data-opt="' +
    k +
    '"></label>';
  const toggle = (k, t) => line(t, btn('switch:' + k, opts[k] ? 'On' : 'Off', 'toggle'));
  show(
    'settings',
    heading('Settings', 'Sound and display') +
      slider('music', 'Music') +
      slider('fx', 'Ambience & effects') +
      toggle('mute', 'Mute') +
      toggle('reduce', 'Reduced motion') +
      toggle('markers', 'Always mark objects') +
      toggle('tapMode', 'Use touch controls with a mouse') +
      line('World scale', btn('zoom', pct(100 * opts.zoom), 'toggle')) +
      row(btn('credits', 'Credits'), document.fullscreenEnabled ? btn('full', 'Full screen') : ''),
    'compact'
  );
}
function credits() {
  show(
    'credits',
    heading('Saltline', 'Credits') +
      '<div class="estuary" aria-hidden="true"></div>' +
      text(
        'An original survival game made with OpenAI Codex. The title and credits illustrations were created with OpenAI image generation. The playable coast, items, people and animals are drawn in code.'
      ) +
      text(
        'The score blends synthesised steel, tape keys and tidal noise. All music and effects are generated live on this device.'
      ) +
      text('Barlow, Barlow Condensed and IBM Plex Mono are included under the SIL Open Font License.') +
      btn('settings', 'Settings')
  );
}
function guide() {
  const a = [
    [
      'Around the quay',
      'Open Journal for notes, tides and catch records. O opens the tide table and U opens restoration projects. Explore the strand at low water and add your own notes to the chart. Protect belongings in inventory to keep them out of recipes. The Household page lets you display objects and arrange a workshop.',
    ],
    [
      'Explore',
      'Press and hold to inspect a tile. Release to hide the details. Double-click or double-tap to walk or interact. On a touchscreen you can also tap once and choose an action above the toolbar. Use View for zoom, quiet walking, markers and the optional walk pad. Hold an arrow to keep moving. Tap anywhere on the ground to interrupt a walk. On a keyboard, use WASD or arrows, E to interact and Space to attack. Point at a list to scroll with the wheel or arrows. Hold Tab to highlight objects. X toggles quiet steps. Esc stops a walk or pauses. Travel, rest and gathering advance time. Crafting and building are instant. Live worlds also move one minute every three seconds while you stand still. Solo menus pause the clock.',
    ],
    [
      'Journal and tasks',
      'Press J and choose Tasks. Start with a conversation at any market counter. Listen to residents and radio operators for requests. Use Map beside a task to check a bearing. You can read the original directions again after finishing a job.',
    ],
    [
      'Telling the time',
      'Without a timepiece, you judge the time by the light. The ≈ mark means an estimate. Darkness and bad weather make it harder to judge. Find a wristwatch in luggage or a writing desk, or carry a charged mesh radio for exact time. Choose Wear on wrist or Clip on in Items to keep them outside your bags. Tap the radio display below the weather to open the newest unread message.',
    ],
    [
      'Change clothes',
      'Press T or choose Clothes in Inventory. Tap a layer to replace or remove it. Choose where to put the old clothes, then confirm the change. A rack holds four pieces. Choose Hang beside a packed garment, Swap to exchange a worn layer on the same peg, or To bag to pack it. The blue droplet fills as clothing gets wet. Heat speeds up drying. The cottage luggage northeast of Home Quay has a cardigan and socks. You can also make them by hand.',
    ],
    [
      'Material qualities',
      'Look for the gold words beside a find. Fluffy yarn gives a cardigan more insulation. A strong cord can add room to a pack. Choose components in Craft to compare real pieces from your bags and nearby storage. Ordinary materials go first. Protect a favourite to guarantee it stays put. Matching qualities carry through processing. The same quality only counts once in a batch.',
    ],
    [
      'Carry and loot',
      'Gold marks are salvage, blue marks are facilities, orange crosses are markets. Press I for inventory. Carry up to 20 kg, or 26 kg with a hauling belt. Rain and wading leave your carried weight unchanged. Tools work anywhere you carry them. Equip clothing and weapons to use them.',
    ],
    [
      'Where to put things',
      'Double-click or double-tap to take an item into the bag you have open. All carried uses the first bag with space. Repeat on a packed item to put it in the open container, or to drop it if no store is open. Drag to see the weight and space first. Choose Sort for heavy, bulky or soon-to-spoil items. Destroy spoiled food from its details or keep it for compost.',
    ],
    [
      'Packing bags',
      'Equip up to three bags by picking them up. Each one keeps its contents and has its own volume limit. The weight limit covers everything you carry. Drag items onto a bag in the top row or choose Move. Drop or store a bag to free a slot. Use the category tabs to filter both sides of a transfer.',
    ],
    [
      'Choosing a colour',
      'Open Craft and choose a garment. Choose components shows the colour of each piece. The outer material sets the colour. If you select several colours of that material, tap the one you want under Use colour from. Apply selection, then craft. Twine, yarn and sailcloth keep the colour of the canvas you use.',
    ],
    [
      'Item effects',
      'Press K or select Effects in inventory. Rain and wading can wet the clothes you wear. Change into dry layers or take shelter. The rest of your gear stays dry.',
    ],
    [
      'Keeping warm overnight',
      'Walk into a fire to add driftwood or charcoal from your pack or stores. Check the burn time against eight hours or dawn. A fire warms a bunk within two tiles on the same side of a wall. Moving a hearth keeps its fuel and burn time.',
    ],
    [
      'Firelight',
      'Craft a pitch torch under Tools. Stand near a campfire or inside a base with a lit stove and choose Light torch in inventory. It takes your weapon hand and extends your survey radius by four tiles. Snuff it to save fuel. Rest, stowing it, wading and exposed storms put the flame out.',
    ],
    [
      'Food, drink and treatment',
      'Select a supply to see its effects. The solid bar shows your current level. Stripes show the expected change. Orange stripes warn of a loss or worsening illness. Check the numbers before eating salty food or drinking ditch water. Use food and aid directly in an open container, or use the batch you just made from the crafting window. Your inventory stays open after use.',
    ],
    [
      'Energy on the trail',
      'Tap the bars to check your walking, work and attack costs. A heavy pack uses more energy. Shallows, hauling and moving quietly take longer, so budget for the way back. Shivering adds another drain. Sit on a chair or sofa for a quick boost, or sleep in a bunk or tent. Below 7 energy your strikes weaken. At zero you lose health.',
    ],
    [
      'Illness',
      'A striped energy bar means illness is making walking, work and fighting more tiring. The white mark on health shows where illness damage stops at 40%. Injuries and empty survival bars can still take you lower. Eat, drink, stop bleeding, then sleep warm and dry to stop the loss and get well.',
    ],
    [
      'Health and recovery',
      'Tap the bars when Losing health appears, or press R and choose First aid. Treat bleeding with a field dressing. Craft one from a canvas strip. Blue tablets reduce illness. Warm, dry sleep can cure it. A snug night adds 25% to sleep recovery. Sleep beside a bunk or in a pitched trail tent. Get under cover if you’re shivering. Food and water must stay above 10 and bleeding must stop. Rest shows health changes before you commit.',
    ],
    [
      'Bedtime',
      'Turn in between 21:00 and 23:00 for eight hours at a bunk or in a tent. Well rested cuts walking effort by 15% until you sleep again. Select a bedtime drink in Rest and its bonus will start when you wake after eight hours, even outside the bedtime window.',
    ],
    [
      'Weather and shelter',
      'Blue drops show wet clothing. The tall gauges show body warmth on the left and wetness on the right. Arrows show the direction of change. A dash means steady. A red down arrow by health means an ongoing effect is hurting you. Tap the figure to compare layers, inspect an item or switch to the map. Warm, dry walks cost 15% less energy. Press Q for shelter and weather. Below 60% condition, oilskins and ponchos leak. Use a canvas strip to repair the seams. Being cold or soaked in the open costs extra energy. Pitch a trail tent from Rest on clear, dry ground. A standing pine shields it from wind and a roof keeps the canvas dry. Walk back onto it to sleep or pack up. Wear waders to cross the shallows. Take wet clothes off to dry, or hang them near heat. A powered heater warms the whole building with secure doors, continuous walls, an intact roof and shut windows.',
    ],
    [
      'Improvised arms',
      'Equip a frying pan, ring spanner or bat from your pack. Open Craft and select Arms to compare damage, reach, energy and noise. A staff can strike from two squares away. A catapult uses pellets. Search workshops for parts or strip furniture with a boarding axe or wrecking bar.',
    ],
    [
      'Cooking for the journey',
      'Smoke a catch or brew a drink at a fire. A reusable pan or stoneware pot lets you cook meat, fish, stews and porridge. Choose ingredients inside one recipe. Check the preview for the bonus. Only the latest bonus lasts until sleep. Snacks, water, first aid and a short rest leave it in place.',
    ],
    [
      'Live off the shore',
      'Look for wrack, parcels and tidal pools on the map. Approach one to search it. Carry a sea rod beside water and tap Fish or press F. The percentage is your chance of a bite. A rod comes ready to cast. Set a crab pot on highlighted water and bait it before high tide. Reel in a catch by balancing line tension. Collect runoff with R and boil it by a fire. Rain barrels refill daily. Dress bleeding early. Bunks and portable bivvies restore energy and health.',
    ],
    [
      'Claim a building',
      'The Base icon appears beside a vacant doorway. Step inside and press L or choose Base. Clear any animals, claim the site and fit shutters to keep wildlife out. Hollow drops mark roof gaps. Filled drops show rain coming in. Select Fix roof or press L to see the materials and seal the whole roof. Stay clear of dripping tiles until then. Add insulation, then install a stove and feed it fuel. A bunk lets you set a return point. Check your claims under Structures in the journal.',
    ],
    [
      'Furnish your base',
      'C opens Craft. Use the Structures filter for building work. Select a linked tool or ingredient to see its plan, then Back to return. Better stock yields better tools. Work within three squares of the station. In a building, press L to see repairs, fittings and upgrades together. Choose a fitting and select a highlighted tile. B opens the same list filtered to Structures. Use materials from storage within four tiles or anywhere inside your current base. Each recipe shows which supplies it will use. Skip or Esc shortens the work scene. Materials are spent when you confirm. Crafting and building do not advance the clock. Set home beside a bunk. Interact with structures to upgrade them. Strip furniture with a wrecking bar or axe.',
    ],
    [
      'Farming and trapping',
      'Build a kitchen plot, choose one of five crops and water it or wait for rain. Compost spoiled food. Crops mature while you travel. In winter plant kale or add a glasshouse. Bait snares near trees for game or near water for crabs. Night and cover improve the catch.',
    ],
    [
      'Shore mesh',
      'V opens the radio. Find a transceiver at a substation or craft one at a bench. Read incoming broadcasts and sent messages on its display. Carry a working phone or laptop to write, reply or request reports. Build repeaters to reach distant operators and check nearby crops and traps. After visiting a market, listen on Channel 08 for requests from the north. All traffic stays in this game.',
    ],
    [
      'Enduring workshops',
      'Mount solar arrays and wind turbines on outer walls. The whole building shares their power. Surplus charges indoor battery banks. Select a device in inventory to remove or swap its cell. A battery charger refills two portable cells. Each takes six hours on a steady supply. Use a mill to cut planks, a kiln to make furnace blocks and a sail loft to weave weatherproof kit. The home tab of your journal maps your buildings.',
    ],
    [
      'Survive',
      'Feral hounds and boar will chase you. Use a flare, sneak or fight. A spear reaches two squares. A crossbow fires bolts along a clear line. After a collapse, your bags and supplies usually stay at a red cross on the map. There is no final day.',
    ],
    [
      'Inspect the ground',
      'Press a tile to see walking time, exposure and hazards. Slide across the ground to compare tiles. Release to hide details. Hold still briefly before sliding across furniture to avoid dragging it. On touch, select a piece of furniture before dragging it. To attack an animal, choose Attack. Costs are per tile with your current kit. Inspect a building for leaks, or a chest to see whether you have searched it. A folding coracle lets you cross deep water. Press F at the shore with a sea rod to fish. Collect runoff from Rest.',
    ],
    [
      'Go further',
      'M opens the map. Use + and −, the mouse wheel or a pinch to zoom. Drag the map to pan. Press 0 to fit the coast. Dark ground is uncharted. Explored ground stays visible, including animals and objects. Step into a doorway to reveal the whole building permanently. Zoom out to 15% to look back across explored land. Pin a bearing anywhere or walk a surveyed route. Select a tile and choose Mark to save a named symbol. My marks centres the map on a saved place. Draw circles or paths in coloured ink, tap a line with Erase to remove it and choose Done to pan again. Your markings stay private in co-op. Automatic travel avoids broken scrap, poison mist and flooded shallows. Use the movement keys or touch pad to cross deliberately. A powered mesh set puts all seven stations on the chart. Cross the mainland on foot. Use a coracle or restored boat offshore. Two tidal banks open at low water. Inland works have broken scrap, fumes and better salvage.',
    ],
    [
      'Move furniture',
      'Point at a fixture and press G, or choose Move furniture from Build or Base. Search locked or unopened cabinets first. On touch, select an adjacent piece first. Drag it onto clear ground, or choose Drag and walk between rooms. Contents stay inside. Press G or choose Place and select an explored tile. Escape cancels placement and keeps the piece in tow.',
    ],
    [
      'Restore a workshop',
      'Search a generator at a substation or machine shop. Choose Move or repair. Repairs need a gear set, two wires and machine oil. Mount a solar array or wind turbine on an outer wall. Fit battery banks inside to store their surplus or charge from charcoal. The whole building shares power. Dotted lines show possible connections before placement.',
    ],
    [
      'Inland roads',
      'The roads inland from the quays lead to the works and the industrial belt. The Exclusion Zone and the Far North lie beyond. Reach the central junction to chart a place. You can then select it on the map. Bridges, detours and bad weather can add hours.',
    ],
    [
      'Inland risks',
      'Follow the roads north from a quay. The risk beside your minimap reflects the country around you. Hounds follow roads and boar forage in scrub. Moving quietly helps you slip past. Inland, search machine shops for bearings and control rooms for electronics. Check Journal → Coast for places you have explored.',
    ],
    [
      'Living on the coast',
      'Seasons run for 21 days each. Winter has shorter daylight, snow and frost. Visit local markets for rotating trades. J opens your journal. Empty outdoor salvage piles wash back after three days. Buildings stay looted. Food can spoil in unopened buildings.',
    ],
  ];
  show(
    'guide',
    heading('Field guide', 'Notes for a new keeper', 'log') +
      '<div class="scroll">' +
      a.map(([n, t]) => section(n, text(t))).join('') +
      '</div>' +
      row(mainBtn('close', 'Back')),
    'guide'
  );
}
const bars = [
  ['hp', 'heart', 'Health', '#f2775d'],
  ['hunger', 'hunger', 'Food', '#e7b561'],
  ['water', 'water', 'Hydration', '#6dcedc'],
  ['energy', 'energy', 'Energy', '#bbce80'],
  ['heat', 'heat', 'Warmth', '#e29862'],
];
function bar(k, ic, title, colour, trend = 0) {
  const n = round(sat(S[k]));
  const illness = G.illness();
  const tired = k === 'energy' && illness.extra > 0;
  const limit = k === 'hp' && illness.extra > 0;
  // Movement rebuilds the HUD. Use the same animation phase across redraws.
  const phase = tired ? ';--pulse-delay:-' + Math.floor(performance.now() % 2400) + 'ms' : '';
  const detail = tired
    ? ' · Illness adds ' + illness.extra + '% effort'
    : limit
      ? ' · Illness alone stops at ' + illness.floor + '%'
      : '';
  return (
    '<div data-stat="' + k + '" class="bar' +
    (n <= 20 ? ' low-need' : '') +
    (tired ? ' fever' : limit ? ' ill-health' : '') +
    '" style="--meter:' +
    (n > 20 ? colour : '#ff5943') +
    phase +
    (limit ? ';--ill-floor:' + illness.floor + '%' : '') +
    '" title="' +
    title +
    ' ' +
    n +
    ' / 100' +
    detail +
    '">' +
    svg(ic) +
    '<i><u style="width:' +
    n +
    '%"></u></i><span>' +
    (trend ? '<em class="meter-trend" data-trend="' + (trend < 0 ? 'down' : 'up') +
      '" aria-hidden="true">' + (trend < 0 ? '↓' : '↑') + '</em>' : '') +
    (n <= 20
      ? '<b>' +
        ({ hp: 'Injured', energy: 'Tired', water: 'Thirsty', hunger: 'Hungry', heat: 'Cold' }[k] || 'Low') +
        '</b> '
      : '') +
    n +
    '</span></div>'
  );
}
function actionTarget() {
  const wanted = Trail.arrived();
  if (wanted != null) return wanted;
  const b = nearest();
  if (b && range(S.p, b.p) <= 1 && b.type !== 'hare') return b.p;
  const f = G.nearby(1).filter(
      ([p, a]) => G.visible(p) && Paint.interactive(a) && (!a.decor || G.canAlter(p))
    ),
    first = f.find(([, a]) => a.first && !a.items);
  return (
    (G.campAt() ? S.p : null) ??
    first?.[0] ??
    f.find(([p]) => p === S.p + Coast.directions[S.dir])?.[0] ??
    f.find(([, a]) => !a.items || a.items.length)?.[0] ??
    f[0]?.[0] ??
    CoastLife.nearest(G) ??
    -1
  );
}
function nearest() {
  if (G.protectedAt()) return null;
  return S.beasts
    .filter((a) => a.hp > 0 && G.visible(a.p) && range(S.p, a.p) <= max(1, G.stat('reach')))
    .sort((a, b) => (a.type === 'hare') - (b.type === 'hare') || range(S.p, a.p) - range(S.p, b.p))[0];
}
function ammoCount(type) {
  // Attack uses Journey.tool, so only intact rounds in this player's pack count.
  let count = 0;
  for (const o of S.bag) if (o.i === type && o.d > 0) count++;
  return count;
}
function paintHud() {
  if (mode !== 'play') return;
  Trail.observe();
  const load = G.load(),
    target = actionTarget(),
    d = G.site;
  const torch = G.burningTorch();
  const effects = carriedEffects();
  const loss = healthWarning(effects.c);
  const direction = { hp: loss ? -1 : 0, heat: BodyReading.trends(effects.c).heat };
  const triage = loss
    ? '<span class="health-loss"><strong>Losing health</strong>' + loss.causes.join(' · ') + '</span>'
    : S.hp < 99.5 || S.bleed || S.sick > 0
      ? '<span class="triage">+ First aid</span>'
      : '';
  const stains = [
    S.bleed > 0 && !loss?.losses.bleeding ? 'Bleeding' : '',
    S.sick > 0 && !loss?.losses.illness ? 'Ill · ' + ceil(S.sick) + '%' : '',
    load.ratio > 1 ? 'Overloaded' : '',
    S.stealth ? 'Quiet' : '',
    G.threat ? 'Danger' : '',
    S.wellRested ? 'Well rested' : '',
    S.meal && Meals.bonuses[S.meal] ? Meals.bonuses[S.meal][0] + ' · Until sleep' : '',
  ].filter(Boolean);
  $('#status').innerHTML =
    btn(
      'aid',
      bars.map((a) => bar(...a, direction[a[0]])).join('') + triage,
      'bars',
      false,
      'Health and first aid' +
        (loss ? ' · Losing health from ' + loss.causes.join(', ') : '') +
        (S.sick > 0
          ? ' · Energy ' + round(S.energy) + ' · Illness adds ' + G.illness().extra + '% effort'
          : '')
    ) +
    '<div class="alerts">' +
    stains.map((a) => tag(a)).join('') +
    (torch ? btn('gear:' + torch.n, svg('flame') + torch.fuel + ' min', 'torch-read') : '') +
    baseAlert() +
    effectAlert(effects.counts) +
    '</div>';
  $('#place').innerHTML =
    tag(North.region(G.world, S.p) || Tales.districts[G.zone]) +
    '<b>' +
    (G.vicinity()
      ? G.outName(G.vicinity().n)
      : G.world.landmarks && y(S.p) < 216
        ? chartedLandmark(S.p)?.name || G.lotAt()?.label || Tales.districts[G.zone] + ' uplands'
        : Tales.sites[d][0]) +
    '</b><small class="risk' +
    (Coast.danger(G.world, S.p) >= 4 ? ' elevated' : '') +
    '">' +
    Districts.risk(G.world, S.p) +
    ' risk</small><small id="comfort-gain"></small>';
  const time = G.timeReading();
  weatherBar(time, effects);
  radioHud(time);
  BodyReading.hud(effects.c);
  const workshop = buildingInRange();
  const hand = G.equipped('hand');
  const ammo = hand && defs[hand.i].stats?.ammo;
  const shots = ammo && ammoCount(ammo);
  const badge = ammo
    ? '<b class="ammo-count' + (shots ? '' : ' empty') + '" aria-hidden="true">' + shots + '</b>'
    : '';
  const icons = [
    ['attack', torch ? 'litTorch' : hand?.i || 'club', 'Space', 'Attack'],
    ['pack', 'pack', 'I', 'Items'],
    ['craft', 'toolkit', 'C', 'Craft'],
    ...(workshop && !workshop.owner ? [['base', 'house', 'L', 'Base']] : []),
    ['map', 'chart', 'M', 'Map'],
    ['book', 'log', 'J', 'Journal'],
    ['radio', 'radio', 'V', 'Radio'],
    ['rest', 'pitchedTent', 'R', 'Rest'],
    ['pause', null, 'Esc', Coop.active ? 'Crew · ' + Coop.players.length : 'Menu'],
  ];
  TouchWorld.extendToolbar(icons, workshop);
  $('#toolbar').innerHTML = icons
    .map(([a, i, k, t]) =>
      btn(
        a,
        (i ? picture(i) : svg(a === 'viewTools' ? 'view' : a === 'unload' ? 'shift' : 'pause')) +
          (a === 'attack' ? badge : '') +
          '<span>' +
          t +
          '</span>' +
          (k ? key(k) : ''),
        a === 'base' ? 'tool base-tool' : 'tool',
        false,
        a === 'base'
          ? workshop.label + ' · Building projects (L)'
          : a === 'attack' && ammo
            ? t + ' (' + k + ') · ' + defs[ammo].name + ' × ' + shots
            : k ? t + ' (' + k + ')' : 'World controls'
      )
    )
    .join('');
  TouchWorld.updateTools();
  $('#action').innerHTML = building
    ? btn('cancel', 'Place ' + placementName() + ' · Cancel', 'use')
    : route.length > 1
      ? btn('cancel', 'Stop walking', 'use')
      : S.haul
        ? btn(
            'unload',
            key('G') +
              svg('shift') +
              'Place ' +
              namedContainer(G.fixtureName(S.haul.object), S.haul.object) +
              (S.haul.object.items?.length
                ? '<small>' + itemCount(S.haul.object.items.length) + '</small>'
                : ''),
            'use haul-action'
          )
        : (target >= 0
          ? btn(
              'act:' + target,
              key('E') + (CoastLife.label(G, target) || namedContainer(Paint.here(G, target), G.get(target))),
              'use'
            )
          : '') + CoastLife.prompt(G);
  const first = G.get(G.world.start - W - 1);
  $('#guide').innerHTML = building
    ? CoastLife.placing(building)
      ? 'Choose highlighted tidal water'
      : ['solar', 'windmill', 'relay', 'battery'].includes(building === 'relocate' ? S.haul?.object.k : building)
        ? G.placementHint(building === 'relocate' ? S.haul?.object.k : building)
        : buildingLot
        ? 'Choose a highlighted space inside ' + buildingLot.label
        : building === 'relocate'
          ? 'Choose a clear explored tile. Cancel to keep dragging.'
          : 'Choose an empty square beside you'
    : G.threat
      ? 'Space to strike · X to sneak'
      : S.haul
        ? 'Dragging · 1 extra energy per tile · G to place'
        : first?.first && !first.items && G.site === 2 && S.steps < 12
          ? 'Search the chest beside the fire'
          : S.crafted === 0 && S.steps < 16
            ? 'Craft hooks from wire for a sea rod'
            : '';
  if (TouchWorld.active()) {
    const guide = $('#guide');
    if (building)
      guide.textContent = CoastLife.placing(building)
        ? 'Tap highlighted water to preview, then confirm.'
        : 'Tap a site to preview, then confirm placement.';
    else if (S.haul) guide.textContent = '1 extra energy per tile · Tap Place to set down.';
    else if (G.threat) guide.textContent = 'Tap Attack to strike a nearby threat.';
    else if (S.steps < 8) guide.textContent = 'Hold to inspect · Double-tap to walk';
  }
  const a = S.pin;
  const marked = a == null ? null : ChartInk.at(a);
  const here = G.lotAt();
  const counter = here?.service && !route.length ? G.near('service', 1)?.[0] : null;
  const counterButton =
    counter != null
      ? btn(
          'act:' + counter,
          svg('pin') +
            '<span>' +
            (Landmarks.present(G, here.service)
              ? 'Talk to ' + Landmarks.info(here.service).person
              : 'Use counter') +
            '</span>' +
            svg('next'),
          'pin counter-button'
        )
      : '';
  $('#hint').innerHTML =
    Trail.button() +
    counterButton +
    (a == null
      ? ''
      : btn(
          'unpin',
          svg('pin') +
            (marked
              ? '<span class="pin-label">' + escapedText(ChartInk.name(marked)) + '</span>'
              : G.seen[a]
                ? chartedLandmark(a)?.name ||
                  (G.world.landmarks && y(a) < 216
                    ? North.region(G.world, a)
                    : Tales.sites[G.world.site(a)][0])
                : G.stationBearing(a) != null
                  ? Tales.sites[G.stationBearing(a)][0]
                  : 'Bearing') +
            ' · ' +
            Coast.dist(S.p, a) +
            svg('close'),
          'pin'
        ));
  scene();
}
function play() {
  idleAt = tick + 3;
  show('play');
  cam.build = building;
  G.recordSurvey();
  cam.buildTiles = CoastLife.placing(building)
    ? CoastLife.sites(G, building)
    : building
      ? G.buildSites(buildingLot, building === 'relocate' ? S.haul?.object.k : building, building === 'relocate')
      : [];
  cam.draw(tick, opts.markers, route, opts.reduce);
  paintHud();
  queueSave();
}
function finish() {
  idleAt = tick + 3;
  if (flashFall) {
    flashFall = false;
    building = '';
    save();
    show(
      'collapse',
      tag('Day ' + G.day + ' · ' + when(S.t)) +
        '<h2>Back at camp</h2>' +
        text(
          Coop.active
            ? 'Your crew’s clock kept running. You recovered at your bunk.'
            : 'You lost eight hours getting back to your bunk. Your neighbours left you a bottle and a little food.'
        ) +
        text(
          S.rules?.keep
            ? 'Your pack came back with you.'
            : 'Your worn gear is safe. Open your lost pack at the red marker and choose Recover all. Collect any furniture you were dragging separately.'
        ) +
        mainBtn('play', 'Get up'),
      'compact'
    );
    return true;
  }
  G.recordSurvey();
  paintHud();
  queueSave();
  return false;
}
const tabList = (items, k, value) =>
  '<div class="tabs">' +
  items.map(([v, label]) => btn(k + ':' + v, label, v === value ? 'on' : '')).join('') +
  '</div>';
const catList = ['All', 'Arms', 'Wear', 'Bags', 'Tools', 'Aid', 'Food', 'Salvage'];
const caps = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const statNames = {
  damage: 'Strike',
  reach: 'Reach',
  cost: 'Energy cost',
  noise: 'Noise radius',
  chop: 'Timber yield',
  pry: 'Prying',
  catch: 'Reel bonus · m',
  armour: 'Protection',
  filter: 'Filtration',
  warm: 'Insulation',
  light: 'Light radius',
  kg: 'Load bonus · kg',
  litres: 'Capacity · L',
};
function strength(o) {
  const d = defs[o.i],
    q = 0.36 + 0.64 * quality(o);
  const list = [];
  if (Stock.clothing(o)) {
    const cover = Stock.leaky(o) ? 'Leaky seams' : Stock.waterproof(o) ? 'Waterproof' : 'Not waterproof';
    list.push(line('Water protection', cover));
    if (d.waterproof && !o.d) list.push(tag('Repair to restore waterproofing'));
  }
  if (d.stats)
    for (const k of new Set([...Object.keys(d.stats), ...Object.keys(o.bonuses || {})])) {
      if (!statNames[k]) continue;
      const effort = k === 'cost' && S.sick > 0;
      const amount = (item) => (effort ? fmt(G.attackEnergy(effective(item, k))) : effective(item, k));
      const v = amount(o),
        eq = d.slot !== 'tool' ? G.equipped(d.slot) : null,
        delta = eq ? fmt(v - amount(eq)) : 0;
      const better = ['cost', 'noise'].includes(k) ? delta < 0 : delta > 0;
      const change = delta
        ? ' <small class="' + (better ? 'good' : 'warn') + '">' + (delta > 0 ? '+' : '') + delta + '</small>'
        : '';
      list.push(
        line(
          effort ? 'Energy cost while ill' : statNames[k],
          v + (['armour', 'filter'].includes(k) ? '%' : '') + change
        )
      );
    }
  if (d.stats?.ammo) {
    const count = ammoCount(d.stats.ammo);
    list.push(
      line(
        defs[d.stats.ammo].name,
        '<span class="' + (count ? 'good' : 'warn') + '">' + count + ' carried</span>'
      )
    );
  }
  if (['porridge', 'tea', 'stew'].includes(o.i)) list.push(line('Warmth', '+25'));
  const affects = {
    hunger: 'Food',
    water: 'Water',
    energy: 'Energy',
    hp: 'Health',
    sick: 'Illness relief',
    bleed: 'Clotting',
  };
  for (const k in affects) {
    const value = Stock.nutrition(o, k, q);
    if (value) list.push(line(affects[k], (value > 0 ? '+' : '') + round(value)));
  }
  if (d.burn) {
    list.push(line('Fuel', (o.fuel ?? Stock.burnMinutes(o)) + ' min'));
    list.push(line('Survey range when lit', '+' + d.burn.light));
  }
  if (d.hours && !o.n)
    list.push(
      line(
        'Fresh for',
        o.d <= 0 ? '<span class="warn">Spoiled</span>' : fmt((Stock.hours(o) * o.d) / 100) + ' h'
      )
    );
  if (d.risk || (o.d <= 0 && d.cat === 'Food'))
    list.push(line('Illness risk', o.d <= 0 ? '100%' : pct(d.risk)));
  return list.join('');
}
const cond = (o) => ItemStatus.condition(o);
function itemDesc(o, f = null, controls = '') {
  const a = defs[o.i],
    m = materials[a.material];
  const uses = [...new Set(plans.filter((r) => r.req[o.i]).map((r) => defs[r.i].name))];
  return (
    '<div class="itemtop drag-title"' +
    (G.isBag(o) ? ' data-drop="' + o.n + '"' : '') +
    '>' +
    picture(o.lit ? 'litTorch' : o) +
    '<div>' +
    tag(cond(o) + '  /  ' + (a.slot || a.cat)) +
    '<h3>' +
    itemName(o, f?.items) +
    '</h3></div></div>' +
    controls +
    qualitiesPanel(o) +
    HistoryBook.quick(o) +
    (G.isBag(o) ? bagSummary(o, f?.items) : '') +
    itemProtection(o, f) +
    (a.burn && !f && !o.lit && G.ignitionError(o)
      ? '<p class="ignition">' + G.ignitionError(o) + '</p>'
      : '') +
    text(
      o.dish
        ? o.i === 'tea'
          ? 'Brewed over a fire. Restores water and energy.'
          : o.i === 'stew'
            ? 'A hot serving of stew.'
            : a.desc
        : a.desc
    ) +
    '<div class="numbers">' +
    line('Condition', cond(o)) +
    line('Grade', o.q + ' / 125') +
    line(G.isBag(o) ? 'Empty weight' : 'Weight', mass(o) + ' g') +
    line(G.isBag(o) ? 'Empty size' : 'Volume', Stock.volumeOf(o) + ' ml') +
    line('Material', m.name) +
    (Landmarks.detail(o) ? line('Speciality', escapedText(Landmarks.detail(o))) : '') +
    (Stock.shade(o) ? line('Colour', colourTag(o)) : '') +
    (Number.isSafeInteger(o.colourFrom) && Stock.colourSource(o)
      ? line('Colour from', defs[Stock.colourSource(o)].name + ' #' + o.colourFrom)
      : '') +
    (!controls && Stock.cellDevice(o) ? line('Cell', devicePowerLabel(o)) : '') +
    (o.i === 'cell' ? line('Charge', cellLevel(o)) : '') +
    strength(o) +
    '</div>' +
    (a.slot
      ? text(
          'Wear per use ' +
            fmt(((m.useWear * 100) / o.q) * Stock.wearRate(o)) +
            ' · Repairs ' +
            o.repairs +
            ' · Uses ' +
            o.uses
        )
      : '') +
    '<div class="fine">' +
    tag('Origin · #' + o.n) +
    '<p>' +
    escapedText(o.h) +
    ' · Day ' +
    day(o.b) +
    '</p>' +
    (o.from ? tag('Components') + text(escapedText(o.from)) : '') +
    (uses.length ? tag('Used in') + text(uses.join(', ')) : '') +
    '</div>'
  );
}
function source(i) {
  const hint = {
    water: 'Rain barrels at road crossings',
    brine: 'At the water’s edge, choose Rest',
    berries: 'Bramble bushes',
    herb: 'Bramble bushes',
    fish: 'A sea rod at the shore',
    meat: 'Hunt or set a snare',
    leather: 'Hunt boar or search cars',
    wood: 'Timber crates or a tree',
    resin: 'Home Quay · Stores crates (SE) or fell a tree',
    sheet: 'Home Quay · Cottage cupboard (NE) or public house crates (SW)',
    wire: 'Workshops and substations',
    scrap: 'Rubble or workshops',
    glass: 'Cars and substations',
    cell: 'Cars and machinery',
    rubber: 'Boats and cars',
    cloth: 'Homes or outdoor salvage',
    oil: 'Boatyards and workshops',
    cord: 'Home Quay · Net loft crates (NW) or braid cloth',
  };
  const pool = Object.keys(Coast.pools).find((k) => Coast.pools[k].includes(i));
  return (
    hint[i] ||
    {
      house: 'Search cottages',
      clinic: 'Search surgeries',
      boat: 'Search net lofts',
      works: 'Search machine shops',
      lab: 'Search substations',
      food: 'Search grocers',
      nature: 'Search brambles',
      car: 'Search vehicle wrecks',
      rich: 'Search locked stores',
      timber: 'Search freight crates',
      dump: 'Search outdoor salvage',
    }[pool] ||
    'Make from raw materials'
  );
}
function storageNote() {
  const scope = G.baseAt()
    ? 'Storage throughout this base and supplies within four tiles are available.'
    : 'Supplies in storage within four tiles are available. Claim a building to share storage across its rooms.';
  return (
    '<p class="fine">' +
    scope +
    ' Ordinary pieces go first. For ties, better condition and grade take priority. Protected and displayed items stay where they are.</p>'
  );
}
function needs(req, stock = G.stock(), picked = null) {
  const pool = stock.filter((o) => req[o.i] && G.available(o, stock));
  const selected = picked || G.materials(req, null, stock);
  const stores = G.stores();
  function sources(i) {
    const groups = new Map();
    for (const o of selected) {
      if (o.i !== i) continue;
      const [p, f] = stores.find(([, f]) => f.items.includes(o)) || [];
      const items = f ? f.items : S.bag;
      const bag = o.bagId && G.container(o.bagId, items);
      const name = f
        ? namedContainer(G.fixtureName(f), f) + (containerLabel(f) ? '' : ' · ' + x(p) + ' / ' + y(p))
        : 'Carried';
      const label =
        name +
        (bag ? ' › ' + bagName(bag, items) : '') +
        (o.traits?.length ? ' · #' + o.n + ' ' + traitNames(o) : '');
      groups.set(label, (groups.get(label) || 0) + 1);
    }
    return [...groups]
      .map(([name, count]) => '<span class="supply-origin">' + count + ' × ' + name + '</span>')
      .join('');
  }
  return Object.entries(req)
    .map(([i, n]) => {
      const have = pool.filter((o) => o.i === i).length,
        idx = plans.findIndex((a) => a.i === i);
      const label =
        picture(i) +
        '<span>' +
        (Meals.family[i] || defs[i].name) +
        sources(i) +
        (have < n ? tag(source(i)) : '') +
        '</span><b class="' +
        (have >= n ? 'good' : 'warn') +
        '">' +
        have +
        ' / ' +
        n +
        '</b>' +
        (idx >= 0 ? svg('next') : '');
      return idx >= 0
        ? btn('recipe:' + idx, label, 'entry need')
        : '<div class="entry need">' + label + '</div>';
    })
    .join('');
}
const craftPages = [];
function alternatives(sel, options) {
  if (options.length < 2) return '';
  const label = (r, copy) =>
    '<option value="' +
    r.k +
    '"' +
    (r.k === sel.k ? ' selected' : '') +
    '>' +
    escapedText((r.ok ? '✓ ' : '') + copy) +
    '</option>';
  const picker = (title, entries) =>
    '<label>' +
    title +
    '<select class="substitution" aria-label="' +
    title +
    '">' +
    entries.join('') +
    '</select></label>';
  if (sel.i === 'stew') {
    // Two choices, even when all seven catches can be paired with six sides.
    const groups = new Map();
    for (const r of options) {
      const key = Object.keys(r.req)[0];
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(r);
    }
    const main = Object.keys(sel.req)[0];
    const side = (r) =>
      Object.keys(r.req)
        .filter((k) => k !== 'water')
        .slice(1);
    const mains = [...groups].map(([i, entries]) => {
      const r =
        i === main
          ? sel
          : entries.find((a) => side(a)[0] === side(sel)[0]) ||
            entries.find((a) => a.ok) ||
            entries.find((a) => a.ready) ||
            entries[0];
      return label(r, defs[i].name);
    });
    return (
      '<div class="variants">' +
      picker('Base', mains) +
      picker(
        'With',
        groups.get(main).map((r) =>
          label(
            r,
            side(r)
              .map((i) => defs[i].name)
              .join(' + ')
          )
        )
      ) +
      '</div>'
    );
  }
  const station = new Set(options.map((r) => r.at)).size > 1;
  const alternatives = options
    .slice()
    .sort((a, b) => Number(b.ok) - Number(a.ok) || Number(b.ready) - Number(a.ready));
  return (
    '<div class="variants">' +
    picker(
      'Use',
      alternatives.map((r) =>
        label(r, r.label + (station ? ' · ' + r.at : '') + (r.n > 1 ? ' · ×' + r.n : ''))
      )
    ) +
    '</div>'
  );
}
const stationCode = (at) => ({ Fire: 'fire', Bench: 'bench' })[at] || Almanac.stations[at];
// A stepper changes only the detail pane. Rebuilding the whole recipe index
// for every tap is expensive in a base with several full supply chests.
let activeRecipe;
function batchControls(r, stock) {
  const amounts = Object.entries(plans[r.k].req).map(([i, n]) =>
    floor(stock.filter((o) => o.i === i && G.available(o, stock)).length / n)
  );
  const limit = min(G.batchLimit(r.k), ...amounts);
  if (limit < 2 && r.count === 1) return '';
  return (
    '<div class="craft-quantity" role="group" aria-label="Batches">' +
    btn('batch:minus', '−', '', r.count === 1, 'Make one fewer batch') +
    '<output aria-label="Batches" aria-live="polite">' + r.count + '</output>' +
    btn('batch:plus', '+', '', r.count >= limit, 'Make one more batch') +
    '</div>'
  );
}

function recipeEquipment(r, preview, vessel) {
  const station = stationCode(r.at);
  if (!station) return '';
  const { tile, cost, items, tools } = preview;
  const [name, icon] = structures[station];
  const present = G.station(r.at);
  let ready = present;
  let label = name;
  if (r.at === 'Fire') {
    ready = tile != null;
    label = ready ? 'Lit fire' : 'a lit fire';
  } else if (r.at === 'Bench' && tile == null) {
    ready = present && (!items || tools.length === r.count);
    label = ready ? 'Tool roll' : 'bench or tool roll';
  }
  const requirement = (action, icon, label, ready) =>
    btn(action, picture(icon) + (ready ? '✓ ' : 'Need ') + label, 'tool-link ' + (ready ? 'good' : 'warn'));
  let links = requirement('facility:' + station, icon, label, ready);
  if (Meals.needs(r))
    links += requirement(
      'recipe:' + projectId('pot'), vessel?.i || 'pot', vessel ? defs[vessel.i].name : 'pot or pan', !!vessel
    );
  if (cost) {
    const live = tile != null && G.gridLive(tile);
    const supply = live ? 'Direct power' : cost + ' power';
    links += '<span class="' + (tile == null ? 'warn">Need ' : 'good">✓ ') + supply + '</span>';
  }
  return '<div class="prerequisites" role="group" aria-label="Required equipment">' + links + '</div>';
}

function recipeDetail({ single, flavours }, stock, count) {
  const build = !single.i;
  const preview = build ? null : IngredientChoice.batchPreview(single.k, count, stock);
  const first = preview?.projects[0];
  const sel = build ? single : {
    ...single, count, req: preview.req, n: preview.n,
    colour: first?.colour, ok: !preview.error,
  };
  const parts = build ? IngredientChoice.selected(sel, stock) : preview.items;
  const sample = { i: sel.i, q: first?.q ?? 100, d: 100, w: 0 };
  if (first) Traits.apply(sample, Traits.preview(single, preview.runs[0]));
  const grades = preview?.projects.map((p) => p.q) || [];
  const grade = grades.some((q) => q !== sample.q) ? min(...grades) + '–' + max(...grades) : sample.q;
  let weight = build ? 0 : mass(sample) * sel.n;
  if (first && (sel.i === 'plank' || sel.i === 'handle')) {
    weight = preview.runs.reduce((sum, items, i) => {
      const species = items.find((o) => o.species)?.species;
      return sum + mass({ ...sample, species }) * preview.projects[i].n;
    }, 0);
  }
  const stats = build ? '' : strength(sample);
  const serving = Meals.recipe(sel);
  const desc = serving ? Meals.describe(serving[1], S.meal) : '';
  const vessel = Meals.needs(sel) && Meals.vessel(G, stock);
  const quantity = build ? '' : batchControls(sel, stock);
  const method = build ? 'On site' : sel.at === 'Hand' ? 'By hand' : '';
  const meta = [method || sel.cat, !build && sel.n > count && sel.n / count + ' per batch'].filter(Boolean);
  return (
    '<div class="itemtop recipe-top">' +
    picture(sel.colour ? sel : sel.icon) +
    '<div class="recipe-name">' +
    tag(meta.join(' · ')) +
    (count === 1 ? colourTag(sel) : '') +
    '<h3>' + (serving?.[0] || sel.name) + '</h3>' +
    '</div>' +
    '<div class="recipe-actions">' +
    quantity +
    mainBtn(
      build ? 'place:' + sel.k : 'makeitem:' + sel.k,
      sel.installed ? 'Already installed' : build ? 'Choose site' : 'Craft' + (sel.n > 1 ? ' ×' + sel.n : ''),
      !sel.ok
    ) +
    '</div></div>' +
    recipeEquipment(sel, preview, vessel) +
    '<div class="scroll">' +
    (build ? '' : IngredientChoice.result(sel.k)) +
    alternatives(single, flavours) +
    IngredientChoice.requirements(sel, stock) +
    (build ? '<div class="layout-links">' + layoutHeading() + baseLink() + '</div>' : '') +
    (preview?.error ? '<p class="warn">' + escapedText(preview.error) + '</p>' : '') +
    (desc ? '<p class="daily-benefit">' + escapedText(desc) + '</p>' : '') +
    (S.benchNotes && sel.at === 'Bench' ? text('Service notes · +15 grade on the first batch.') : '') +
    (preview?.cost
      ? '<div class="power-links">' +
        btn('facility:solar', picture('panel') + 'Solar', 'tool-link') +
        btn('facility:windmill', picture('rotor') + 'Wind', 'tool-link') +
        btn('facility:battery', picture('cell') + 'Battery bank', 'tool-link') +
        '</div>'
      : '') +
    IngredientChoice.panel(sel, stock, preview) +
    text(
      sel.i === 'tea'
        ? 'A warming brew for the journey.'
        : sel.i === 'stew'
          ? 'Simmer the ingredients together for a filling hot meal.'
          : sel.i === 'smoked'
            ? 'Slow smoking preserves the catch for a long trip.'
            : sel.desc
    ) +
    (!build
      ? '<div class="numbers">' +
        line(parts ? 'Grade' : 'Base grade', grade) +
        line(sel.n > 1 ? 'Total weight' : 'Weight', weight + ' g') +
        (count > 1 && stats ? '<div class="batch-stats">' + tag('First batch') + '</div>' : '') +
        stats +
        '</div>'
      : '') +
    section('Material sources', needs(sel.req, stock, parts)) +
    storageNote() +
    '</div>'
  );
}

function stepBatch(direction) {
  if (mode !== 'craft' || !activeRecipe?.single.i || activeRecipe.single.k !== selected) return;
  const pane = $('.recipes .right');
  const control = pane.querySelector('[data-a="batch:' + direction + '"]');
  if (!control || control.disabled) return;
  const focus = control === document.activeElement;
  const top = pane.querySelector('.scroll').scrollTop;
  const count = IngredientChoice.quantity(selected) + (direction === 'plus' ? 1 : -1);
  pane.innerHTML = recipeDetail(activeRecipe, G.stock(), count);
  pane.querySelector('.scroll').scrollTop = top;
  if (focus) {
    const next = pane.querySelector('[data-a="batch:' + direction + '"]:enabled') ||
      pane.querySelector('.craft-quantity button:enabled');
    next?.focus({ preventScroll: true });
  }
}

function recipeList(
  build = false,
  j = null,
  filter = 'All',
  retain = false,
  typing = false,
  previousQuery = null,
  count = 1
) {
  if (mode !== 'craft') craftPages.length = 0;
  if (build && !retain) filter = 'Structures';
  currentTab = filter;
  const search = previousQuery ?? (typing || retain ? $('#recipeQuery')?.value || '' : '');
  const query = search.trim().toLowerCase();
  const recipes = [
    ...plans.map((r, k) => ({
      ...r,
      k,
      icon: r.i,
      name: Meals.family[r.i] || defs[r.i].name,
      desc: defs[r.i].desc,
      cat: defs[r.i].cat,
    })),
    ...Object.entries(structures).map(([k, [name, icon, req, desc]]) => ({
      k,
      name,
      icon,
      req,
      desc,
      at: 'Site',
      n: 1,
      cat: 'Structures',
    })),
  ];
  const groups = new Map();
  const stock = G.stock(),
    vessel = Meals.vessel(G, stock);
  const stations = new Map();
  for (const r of recipes) {
    if (!['All', 'Ready', r.at, r.cat].includes(filter)) continue;
    const id = r.i ? 'item:' + r.i : 'site:' + r.k;
    const group = groups.get(id) || [];
    group.push(r);
    groups.set(id, group);
    const ingredients = Object.keys(r.req).map((i) => defs[i].name);
    const meal = Meals.recipe(r);
    r.match =
      !query ||
      [
        r.name,
        defs[r.i]?.name,
        ...ingredients,
        r.at,
        meal?.[0],
        r.cat,
        stationCode(r.at),
        meal && Meals.describe(meal[1]),
      ].some((v) => v?.toLowerCase().includes(query));
    r.label = Object.entries(r.req)
      .map(([id, n]) => (n > 1 ? n + ' × ' : '') + (Meals.family[id] || defs[id].name))
      .join(' + ');
    const parts = IngredientChoice.selected(r, stock);
    if (!stations.has(r.at)) stations.set(r.at, G.station(r.at) && G.powered(r.at));
    r.installed = r.k === 'bed' && G.hasBunk();
    r.ready = !r.installed && !!parts;
    if (r.i && parts) Object.assign(r, G.project(r, parts));
    r.ok =
      r.ready && stations.get(r.at) && (!Meals.needs(r) || !!vessel);
  }
  const list = [];
  for (const variants of groups.values()) {
    const matches = variants.filter((r) => r.match);
    if (!matches.length) continue;
    const chosen = variants.find((r) => r.k === j);
    if (filter === 'Ready' && !matches.some((r) => r.ok) && !(chosen && IngredientChoice.justMade(chosen.k)))
      continue;
    const r = chosen || matches.find((r) => r.ok) || matches.find((r) => r.ready) || matches[0];
    if (variants.length > 1) r.variant = variants.length + ' options';
    list.push(r);
  }
  if (query)
    list.sort(
      (a, b) => Number(b.name.toLowerCase().includes(query)) - Number(a.name.toLowerCase().includes(query))
    );
  const sel = list.find((r) => r.k === j || 'product:' + r.i === j) || list.find((r) => r.ok) || list[0];
  selected = sel?.k;
  let body = list
    .map((a) =>
      btn(
        'choose:' + a.k,
        picture(a.colour ? a : a.icon) +
          '<span>' +
          a.name +
          (a.n > 1 ? ' ×' + a.n : '') +
          tag(a.installed ? 'Installed' : a.at + (a.variant ? ' · ' + a.variant : '')) +
          '</span>' +
          (a.ok ? svg('check') : ''),
        'entry plan' + (sel === a ? ' sel' : '')
      )
    )
    .join('');
  activeRecipe = sel && { single: sel, flavours: groups.get('item:' + sel.i) || [] };
  const detail = sel
    ? recipeDetail(activeRecipe, stock, sel.k === j ? count : 1)
    : text('Try another category. Find materials and stand near a work bench or fire for more options.');
  if (typing) {
    // Leave the text field mounted so phone keyboards and the caret stay put.
    $('.left').innerHTML = body || text('No matching recipes.');
    $('.left').scrollTop = 0;
    $('.right').innerHTML = detail;
    return;
  }
  const filters = ['All', 'Ready', 'Structures', ...catList.slice(1)];
  if (!filters.includes(filter)) filters.splice(2, 0, filter);
  show(
    'craft',
    heading('Craft', 'Recipes & structures', 'toolkit') +
      tabList(
        filters.map((k) => [k, k]),
        'crafttab',
        filter
      ) +
      split(body || text('No matching recipes.'), detail),
    'wide recipes',
    retain
  );
  const field = document.createElement('input');
  field.type = 'search';
  field.id = 'recipeQuery';
  field.placeholder = 'Find recipe or material';
  field.setAttribute('aria-label', 'Search recipes by name or ingredient');
  field.value = search;
  field.addEventListener('input', () => recipeList(false, null, filter, false, true));
  $('#screen header .square').before(field);
  if (craftPages.length)
    field.insertAdjacentHTML('beforebegin', btn('craftBack', svg('back') + 'Back', 'craft-return'));
  if (j != null && !retain) $('.left .sel')?.scrollIntoView({ block: 'nearest' });
  $('.tabs .on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
document.addEventListener('change', (e) => {
  if (mode === 'craft' && e.target.classList.contains('substitution'))
    recipeList(false, Number(e.target.value), currentTab, true);
});
function bedMenu(p = -1, roll = G.tool('tent')) {
  G.restTarget = G.get(p)?.action === 'bed' ? p : null;
  const bed = G.restBed(),
    water = G.onWater(),
    tea = Bedtime.selected() || Bedtime.selected('voteTea');
  show(
    'rest',
    heading('Rest & recovery', 'Day ' + G.day + ' · ' + when(S.t), 'pitchedTent') +
      '<div class="scroll">' +
      '<div class="numbers">' +
      line('Health', pct(S.hp)) +
      line('Energy', pct(S.energy)) +
      line('Water', pct(S.water)) +
      line('Food', pct(S.hunger)) +
      '</div>' +
      sleepAdvice() +
      Bedtime.controls(tea) +
      '<div class="sleepchoices">' +
      [1, 4, 8].map((hours) => sleepOption(hours, tea)).join('') +
      '</div>' +
      (p >= 0 ? HomeLife.link(p) : '') +
      HomeLife.bedding(p) +
      tentControls(roll) +
      (Coop.active
        ? text(
            'Your estimates assume uninterrupted rest. Everyone online must agree. Anyone can wake the crew.'
          )
        : '') +
      (G.restMode() === 'sit' && G.seating()
        ? line(
            'Short rest',
            (G.seating() >= 2 ? 'Seat and table' : 'Seated') + ' · +' + G.seating() * 3 + ' energy / h'
          )
        : '') +
      row(btn('aid', 'First aid', 'primary'), btn('food', 'Eat or drink'), btn('weather', 'Weather')) +
      (bed
        ? row(
            btn(
              'home',
              S.home === S.p ? 'Home set' : 'Set home',
              '',
              S.home === S.p || !G.canAlter(S.p) || !G.canAlter(bed[0])
            ),
            layoutLink(bed[0])
          )
        : '') +
      baseLink() +
      section(
        'Shoreline',
        row(btn('dig', 'Dig worms for traps'), btn('fill', 'Collect runoff', '', !water))
      ) +
      row(btn('quiet', S.stealth ? 'Walk normally' : 'Move quietly'), btn('wait', 'Wait 15 min')) +
      '</div>',
    'guide sleep-panel'
  );
  Bedtime.updateTea();
}
function coastList(z) {
  const head = Tales.districts[z];
  return (
    tag(G.world.version >= 3 ? Districts.industries[z] : Coast.hazards[z]) +
    '<h3>' +
    head +
    '</h3>' +
    Array.from({ length: 4 }, (_, j) => {
      const n = z * 4 + j,
        market = j === 2,
        p = market ? G.world.marks[n] : G.world.home[n],
        place = Tales.sites[n][0];
      if (!G.known(p))
        return (
          '<div class="unmapped">' +
          svg('pin') +
          '<span>' +
          place +
          tag('Location uncharted') +
          '</span></div>'
        );
      return btn(
        market ? 'find:' + n : 'point:' + p,
        (market ? picture('sling') : svg('pin')) +
          '<span>' +
          place +
          tag(market ? 'Trader · ' + G.merchant(z) : 'Town centre') +
          '</span>' +
          svg('next'),
        'entry'
      );
    }).join('') +
    section(
      'Backcountry',
      G.world.remote
        .filter((a) => a.s >> 2 === z)
        .map((a) => {
          const known = S.explored.includes(a.n) || G.known(a.p);
          if (!known) return '';
          return btn(
            'point:' + a.p,
            svg('pin') +
              '<span>' +
              G.outName(a.n) +
              tag(known ? G.world.lots[a.n + 200].label : a.island ? 'Offshore' : 'Unsurveyed') +
              '</span>' +
              svg('next'),
            'entry logline'
          );
        })
        .join('')
    )
  );
}
function taskCargo(r) {
  if (r.key !== 'whiteTor') return '';
  const rows = r.cargo.map(({ i, delivered, need, carried }) => {
    const stocked = delivered >= need;
    const recipe = !stocked && carried + delivered < need && plans.some((a) => a.i === i);
    const title = picture(i) + '<b>' + escapedText(defs[i].name) + '</b>';
    const label = recipe ? btn('ammo:' + i, title + svg('next'), 'task-recipe') : '<span>' + title + '</span>';
    return '<div class="task-supply">' + label +
      '<span>' + (stocked ? svg('check') : '') + delivered + '/' + need + ' at hut</span>' +
      (stocked ? '' : '<span>' + carried + ' packed</span>') + '</div>';
  }).join('');
  return '<div class="task-cargo">' + rows + '</div>' +
    (r.ready ? '<strong>Ready to deliver · ' + chartBearing(r.p) + '</strong>' :
      !r.complete ? '<p>Only usable, unprotected supplies in your bags count. Look for tins in kitchens.</p>' : '');
}
function taskPages() {
  const rows = G.taskRows();
  if (!rows.length)
    return '<div class="task-page task-blank">' + svg('log') + '<h3>No tasks yet</h3></div>';
  function entry(r) {
    const source = r.via + ' · ' + r.from + ' · Day ' + r.day;
    const location = Number.isInteger(r.p) && r.p >= 0 && r.p < G.world.ground.length;
    const route = location ? btn('point:' + r.p, svg('pin') + 'Map', 'task-point') : '';
    const times = Number.isSafeInteger(r.times) && r.times > 1
      ? ' · ' + r.times + (r.key.startsWith('parcel:') ? ' visits' : ' deliveries')
      : '';
    return (
      '<article class="task-row' + (r.complete ? ' task-done' : r.cargo ? ' task-radio' : '') + '">' +
      '<div class="task-mark">' + (r.complete ? svg('check') : picture(r.icon)) + '</div>' +
      '<div>' + tag(escapedText(source)) + '<h3>' + escapedText(r.title) + '</h3>' +
      '<p>' + escapedText(r.description) + '</p>' + taskCargo(r) +
      (r.reward ? '<strong>In return · ' + escapedText(r.reward) + '</strong>' : '') +
      (r.complete && Number.isSafeInteger(r.done) ? '<strong>Completed on day ' + r.done + times + '</strong>' : '') +
      '</div>' + route + '</article>'
    );
  }
  const open = rows.filter((r) => !r.complete);
  const complete = rows.filter((r) => r.complete);
  return (
    '<div class="task-page">' +
    '<div class="task-heading">' + svg('log') + '<h3>To do</h3>' + tag(open.length + ' open') + '</div>' +
    (open.length ? open.map(entry).join('') : text('All caught up.')) +
    (complete.length ? '<div class="task-heading">' + svg('check') + '<h3>Completed</h3>' +
      tag(complete.length + ' done') + '</div>' + complete.map(entry).join('') : '') +
    '</div>'
  );
}
function syncJournalTasks() {
  const page = $('#task-pages');
  if (!page) return;
  const html = taskPages();
  if (html === page.lastTaskMarkup) return;
  const offset = page.scrollTop;
  page.innerHTML = html;
  page.scrollTop = offset;
  page.lastTaskMarkup = html;
}
function journal(where = 'status', z = G.zone) {
  tab = where;
  area = z;
  const weather = G.climate(),
    time = weather.name + ' · Day ' + weather.date;
  let body = '';
  const districts = Tales.districts
    .map((d, i) =>
      btn(
        'journal:' + i,
        svg('pin') +
          '<span>' +
          d +
          tag(G.world.version >= 3 ? Districts.industries[i] : Coast.hazards[i]) +
          '</span>' +
          tag(
            S.visited.filter((a) => a >> 2 === i).length +
              S.explored.filter((n) => floor(n / 12) === i).length +
              ' / 16'
          ) +
          svg('next'),
        'entry logline' + (where === 'coast' && i === z ? ' sel' : '')
      )
    )
    .join('');
  if (tab === 'status') {
    body = split(
      section(
        'Condition',
        bars.map((a) => bar(...a)).join('') +
          line('Bleeding', S.bleed > 0 ? 'Bind wound' : 'None') +
          line('Illness', ceil(S.sick) + '%') +
          section('Energy on the trail', energyReadout()) +
          row(btn('aid', 'First aid'), btn('rest', 'Rest'))
      ) +
        (S.meal ? section('Food & drink', text(Meals.describe(S.meal))) : '') +
        (G.world.services
          ? section(
              'Address book',
              btn(
                'contacts',
                picture('fieldbook') +
                  'People met · ' +
                  Landmarks.ids.filter((id) => S.contacts[id]?.met).length,
                'entry'
              )
            )
          : '') +
        section(
          'This world',
          line(
            'Places visited',
            S.visited.length +
              S.explored.length +
              S.landmarks.length +
              ' / ' +
              (112 + (G.world.landmarks?.length || 0))
          ) +
            line('Steps', S.steps) +
            line('Searches', S.searches) +
            line('Items crafted', S.crafted) +
            line('Structures built', S.built) +
            line('Falls', S.falls)
        ),
      '<div class="scroll">' +
        section(
          time,
          text(
            weather.temp +
              '°C · ' +
              caps(weather.weather) +
              ' · ' +
              (21 - weather.date) +
              ' days left this season. Crops and wildlife change with the weather.'
          )
        ) +
        btn('weather', skyIcon(G.conditions()) + ' Weather & shelter', 'entry') +
        section('Field notes',
          row(btn('notesHere', 'Notes'), btn('coast:tides', 'Tide table'), btn('coast:catch', 'Catch records')) +
          row(btn('hmbook', 'Collection'), btn('powerBook', 'Quay lights'))
        ) +
        section('Coast', districts) +
        '</div>'
    );
  } else if (tab === 'tasks') {
    body = '<div id="task-pages" class="scroll"></div>';
  } else if (tab === 'events') {
    body =
      '<div class="scroll">' +
      S.journal
        .map((a) => line('Day ' + day(a.t) + ' · ' + when(a.t, a.estimated), escapedText(a.text)))
        .join('') +
      '</div>';
  } else if (tab === 'home') {
    body =
      '<div class="scroll">' +
      section(
        'Home and outposts',
        text(
          'Select a structure to find it on the chart. Check distant equipment by placing a mesh repeater at your base.'
        )
      ) +
      row(btn('homelife', 'Household'), btn('hmsurfaces', 'Furnish'), btn('rstShow', 'Restoration')) +
      btn('findhome', svg('pin') + 'Home bunk', 'entry') +
      baseIndex() +
      S.stations
        .map((p) => {
          const f = G.get(p);
          return btn(
            'point:' + p,
            picture(structures[f.k][1]) +
              '<span>' +
              Paint.here(G, p) +
              tag(G.location(p) + ' · ' + x(p) + ' / ' + y(p)) +
              '</span>' +
              tag(G.visible(p) ? G.status(p) : 'Unexplored') +
              svg('next'),
            'entry'
          );
        })
        .join('') +
      '</div>';
  } else {
    body = split(districts, '<div class="scroll">' + coastList(z) + '</div>');
  }
  show(
    'book',
    heading('Journal', 'Day ' + G.day + ' · ' + time, 'log') +
      tabList(
        [
          ['status', 'Overview'],
          ['tasks', 'Tasks'],
          ['coast', 'Coast'],
          ['home', 'Structures'],
          ['events', 'Events'],
        ],
        'tab',
        tab
      ) +
      body,
    'wide'
  );
  if (tab === 'tasks') syncJournalTasks();
  $('.tabs .on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
function interact(p, direct = p === Trail.arrived()) {
  if (p < 0 || !G.visible(p)) return note('Nothing in reach. Select a nearby object.');
  const b = G.beast(p),
    f = G.get(p);
  if (b) {
    cam.enemy = b;
    cam.hit = tick;
    if (Coop.active) return Coop.send({ op: 'attack', p });
    G.attack(b);
    finish();
    return;
  }
  if (range(S.p, p) > 1) return note('Move closer.');
  if (CoastLife.context(G, p)) return CoastLife.open(p);
  if (G.campAt(p)) {
    if (p === S.p) return bedMenu();
    // Interactions can reach diagonally, but entering the tent always uses
    // the ordinary walking rules, with a real step and its full time cost.
    const path = G.path(p, false, true);
    if (!path?.length) return note('No safe way into the tent.', 'warn');
    Trail.start(p);
    route = path;
    goal = () => {
      if (S.p === p && G.campAt()) bedMenu();
    };
    return paintHud();
  }
  if (f?.cargo) {
    if (Coop.active)
      return Coop.send({ op: 'recover', p }, (ok) => {
        if (ok) play();
      });
    if (G.recoverCart(p) && !finish()) play();
    return;
  }
  if (G.isHearth(f) && !(direct && f.items?.length)) return firePanel(p);
  if (f?.k === 'clothesRack') return Clothes.open(p);
  if (f?.k === 'charger') return chargerPanel(p);
  if (direct && f?.items?.length && HomeLife.capacity(f)) {
    if (Coop.active) return Coop.open(p);
    G.freshen(f);
    return inventory(0, p);
  }
  if (direct && f?.action === 'offline' && f.items?.length) {
    if (Coop.active) return Coop.open(p);
    G.freshen(f);
    return inventory(0, p);
  }
  if (f?.action === 'offline' || (f?.decor && Stock.fittings[f.k])) return layoutPanel(p);
  if (!f || f.decor) return note(Paint.here(G, p));
  // An approach opens the chosen storage or the station's controls.
  // The controls' own Use action goes directly to the underlying activity.
  if (f.built && (!direct || (direct !== 'station' && !f.items?.length && f.action !== 'store')))
    return passage(p);
  if (f.built && f.items?.length) {
    if (Coop.active) return Coop.open(p);
    G.freshen(f);
    return inventory(0, p);
  }
  if (f.action === 'bed' || ['chair', 'sofa', 'table'].includes(f.k)) return bedMenu(p);
  if (f.action === 'bench') return recipeList(false, null, 'All');
  if (f.action === 'trade') return visitMarket(f.s >> 2);
  if (f.action === 'service') return Venue.open(p);
  if (Coop.active) return Coop.open(p);
  if (f.action === 'store') {
    G.freshen(f);
    G.change(p, f);
  } else if (f.pool || ['pile', 'corpse', 'bag'].includes(f.k)) {
    if (!G.search(p)) return;
  } else if (!G.harvest(p)) return;
  if (!finish()) inventory(0, p);
}
function beginWalk(p) {
  Trail.cancel();
  if (p < 0 || p >= G.world.ground.length) return;
  if (!G.visible(p)) {
    const gate = G.entrance(p);
    if (gate == null) return note('Uncharted ground. Move closer to survey it.', 'warn');
    // Aim only at the known threshold. Interior obstacles and items are
    // deliberately never consulted for the approach.
    const path = G.path(gate, false, true);
    if (!path?.length) return note('No safe route to the entrance.', 'warn');
    Trail.start(gate);
    route = path;
    return paintHud();
  }
  if (Restoration.focus(p)) return;
  if (HistoryBook.focus(p)) return;
  if (G.lotAt()?.flue === p && G.baseAt()?.stove) return basePanel('stoke');
  if (p < 0 || p >= G.world.ground.length) return;
  const b = G.beast(p),
    act = b || CoastLife.focus(G, p) || Paint.interactive(G.get(p));
  if (act && range(S.p, p) <= (b ? max(1, G.stat('reach')) : 1)) {
    Trail.reached(p);
    interact(p, true);
    return;
  }
  // A hazardous destination can be approached from an adjacent safe tile.
  // A specific interaction still takes precedence over the ground underneath.
  const crossing = !act && (G.needsBoat(p) || !!G.travelHazard(p));
  const near = !!act || crossing;
  function checkCrossing() {
    if (G.needsBoat(p)) return G.waterWarning();
    const hazard = G.travelHazard(p);
    if (hazard) note(hazard + ' · Use movement keys or the touch pad to cross.', 'warn');
  }
  if (crossing && range(S.p, p) <= 1) {
    checkCrossing();
    return paintHud();
  }
  const a = G.path(p, near, true);
  if (!a) {
    if (G.needsBoat(p)) G.waterWarning();
    else note('No safe route on surveyed ground.', 'warn');
    return paintHud();
  }
  Trail.start(p, near);
  route = a;
  goal = act ? p : crossing ? checkCrossing : null;
  paintHud();
}
function clickWorld(p) {
  stop();
  if (building) return placeFixture(p);
  beginWalk(p);
}
function move(t) {
  if (mode !== 'play' || t < movingAt || Coop.walking) return;
  const d = held.at(-1),
    walking = route.length > 0;
  if (d == null && !walking) return;
  if (walking && Trail.hit()) return Trail.interrupt(true);
  let q = walking ? route.shift() : S.p + Coast.directions[d];
  movingAt = t + (opts.reduce ? 0.112 : 0.14) * (Restoration.riding(G) ? 0.67 : 1);
  if (building) {
    stop();
    placeFixture(q);
    return;
  }
  // Touch-pad steps use the movement loop too, but are direct input.
  const automatic = walking && !Trail.current()?.single;
  if (automatic && (!G.visible(q) || !G.autoPass(q))) return Trail.repath();
  if (walking && G.beast(q)) return Trail.blocked(q);
  if (!walking) Trail.cancel();
  const prev = { impact: S.impact || 0, falls: S.falls, order: Trail.current(), q };
  if (!walking && G.visible(q) && !G.pass(q) && Paint.interactive(G.get(q))) {
    stop();
    interact(q);
    return;
  }
  if (Coop.active) return Coop.step(q, (ok) => afterStep(ok, walking, prev), prev.order);
  afterStep(G.step(q), walking, prev);
}
function afterStep(moved, walking, prev) {
  if (!Coop.active && finish()) return;
  if (prev.falls !== S.falls) return;
  // A second tap while a crew step was in flight replaces the route.
  // Replan the new order from the position confirmed by the host.
  if (prev.order !== Trail.current()) {
    if (Trail.current() && route.length) Trail.repath();
    return;
  }
  if (walking && Trail.interrupt((S.impact || 0) !== prev.impact)) return;
  if (!moved) {
    // An incoming tide can close the route while the step is with the host.
    if (walking && !prev.order?.single && !G.autoPass(prev.q)) return Trail.repath();
    if (walking && G.beast(prev.q)) return Trail.blocked(prev.q);
    stop();
    return paintHud();
  }
  if (walking && !route.length) Trail.complete();
}
function close() {
  if (mode === 'peer') return PeerWorld.close();
  if (mode === 'title') return;
  if (mode === 'clothes') return Clothes.back();
  if (mode === 'line') {
    if (Coop.active) return Coop.send({ op: 'reel', key: 'cut' }, play);
    G.reel('cut');
    play();
    return;
  }
  if (mode === 'play') {
    if (TileInspector.focused() != null) return TouchWorld.dismiss();
    if (!$('#viewTools').hidden) return TouchWorld.handle('viewTools');
    if (building || route.length) {
      stop();
      building = '';
      play();
    } else pause();
    return;
  }
  if (mode === 'compose')
    return writing?.index != null
      ? mesh('mail', writing.index)
      : mesh('links', G.world.marks[writing.z * 4 + 2]);
  if (mode === 'credits') return settings();
  if (mode === 'settings' || mode === 'guide') {
    if (!G) return title();
    if (from === 'intro') return showIntro();
    return pause();
  }
  if (mode === 'replace' && S?.testKit) return pause();
  if (mode === 'replace' || mode === 'setup' || mode === 'import') return slots();
  if (!G) return title();
  if (mode === 'strip' || (['pack', 'loot'].includes(mode) && packingPanel))
    return inventory(selected, lootP, currentTab, true);
  play();
}
function showIntro() {
  show(
    'intro',
    tag('Lampwick  /  Home Quay') +
      '<h2>On the Wash</h2>' +
      para(Tales.intro) +
      (G.world.services
        ? text(
            'Follow the roads inland to The Last Turn. Trade supplies for hot food at the counter. Meet people at their counters to add them to your journal.'
          )
        : G.world.landmarks
          ? text('Head inland. Beyond the works lies ' + G.world.landmarks[0].name + '.')
          : '') +
      text(
        'Live here for as many seasons as you like. ' +
          (S.rules?.live ? 'The live clock pauses in menus.' : 'Time moves when you do.')
      ) +
      text(
        TouchWorld.active()
          ? 'Hold a tile to inspect it and lift to hide the details. Double-tap to walk or interact, or choose an action above the toolbar. Open View for zoom and a walking pad.'
          : 'Hold the mouse button to inspect a tile. Release to hide the details. Double-click to walk or interact, or move with WASD.'
      ) +
      row(mainBtn('play', 'Step ashore'), btn('guide', 'Field guide')),
    'story'
  );
}
function importSave() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json';
  input.onchange = async () => {
    try {
      if (!input.files.length) return;
      const file = input.files[0];
      if (file.size > 5000000) throw Error();
      const src = await file.text();
      // Player writing is always rendered as text. Keep punctuation intact
      // in these fields while retaining the stricter rules for game IDs.
      const savedText = new Set(['seen', 'copy', 'nickname', 'personal', 'note', '-1', '-2', '-3', '-4']);
      const data = JSON.parse(src, function (k, v) {
        if (['__proto__', 'prototype', 'constructor'].includes(k) || /[<>"']/u.test(k)) throw Error();
        if (
          typeof v === 'string' &&
          !savedText.has(k) &&
          !(k === 'name' && this.key === 'cutter') &&
          !(
            k === 'label' &&
            Number.isInteger(this.p) &&
            Number.isInteger(this.icon) &&
            Number.isInteger(this.color)
          ) &&
          /[<>"']/u.test(v)
        )
          throw Error();
        if (k === 'n' && !Number.isSafeInteger(v)) throw Error();
        return v;
      });
      if (
        data.format !== 'saltline-1' ||
        !data.s ||
        !Number.isInteger(data.s.seed) ||
        !Number.isInteger(data.s.p) ||
        data.s.p < 0 ||
        data.s.p >= Coast.W * Coast.heightFor(data.s.worldVersion)
      )
        throw Error();
      data.s = TestKit.load(data.s);
      const test = new Journey(data.s.seed, data.s);
      test.load();
      test.stock();
      test.snapshot();
      other = data.s;
      if (other.testKit)
        return show(
          'import',
          heading('Import test save', 'Home Quay workshop') +
            text('This will replace only your test save.') +
            row(btn('worlds', 'Cancel'), mainBtn('restoreTest', 'Import test save')),
          'compact'
        );
      show(
        'import',
        heading('Import world', 'Day ' + test.day + ' · ' + test.location()) +
          text('Select a slot. Importing replaces its current save.') +
          row(
            ...[1, 2, 3].map((n) => btn('restore:' + n, 'Slot ' + n + (info(n) ? ' · Replace' : ' · Empty')))
          )
      );
    } catch {
      note('This file is not a readable Saltline save.', 'warn');
    }
  };
  input.click();
}
function respond(a) {
  if (mode === 'sleeping') {
    if (a === 'skipnight') Bedtime.end();
    else if (a.startsWith('wake:')) Coop.handle('wake', a.slice(5));
    return;
  }
  if (mode === 'work') {
    if (a === 'skipwork') Work.end();
    return;
  }
  const [k, v, u] = a.split(':'),
    n = Number(v),
    o = G?.item(n);
  if (mode === 'craft' && ['recipe', 'facility'].includes(k) && selected != null) {
    craftPages.push({
      selected, filter: currentTab, count: IngredientChoice.quantity(selected),
      query: $('#recipeQuery')?.value || '',
    });
    if (craftPages.length > 16) craftPages.shift();
  }
  if (k === 'browserHost') return v === 'manage' ? PeerWorld.manage() : PeerWorld.open('', v);
  if (mode === 'peer' && PeerWorld.handle(k, v)) return;
  if (k === 'coop') return Lobby.open();
  if (G && k.startsWith('venue')) return Venue.act(k, n, u);
  if (G && k === 'contacts' && G.world.services) return roadContacts(v, u);
  if (k === 'cast') {
    if (building) return note('Finish placing your item first.', 'warn');
    const why = CoastLife.castError(G);
    if (why) return note(why, 'warn');
    stop();
  }
  if (Lobby.handle(k, v, u)) return;
  if (Coop.active && Coop.handle(k, v, u)) return;
  if (TouchWorld.handle(k, v, u)) return;
  if (!['inspect', 'choose', 'switch', 'mute', 'act', 'attack'].includes(k))
    Sound.play(k === 'close' ? 'back' : 'select');
  if (
    G &&
    (Clothes.handle(k, v) ||
      HistoryBook.handle(k, v, u) ||
      HomeLife.handle(k, v, u) ||
      Restoration.handle(k, v, u) ||
      CoastLife.handle(k, v, u))
  )
    return;
  switch (k) {
    case 'testPlay': {
      const data = read('savetest');
      if (!data && !info('test')) return enter(slot, TestKit.fresh());
      let restored;
      try {
        if (data?.testKit === true) restored = TestKit.load(data);
      } catch {
        // Invalid storage must never fall through to a regular save slot.
      }
      if (!restored) return note('Test save unavailable. Reset it in Manage saves.', 'warn');
      enter(slot, restored);
      break;
    }
    case 'testReset':
      if (mode !== 'worlds' && !(mode === 'pause' && S?.testKit)) return;
      show(
        'replace',
        heading('Reset test save?', 'Home Quay workshop') +
          text(
            'Replace your test progress with a fresh workshop, every crafted item and 100 of each supply. Your three regular worlds stay as they are.'
          ) +
          row(btn(S?.testKit ? 'pause' : 'worlds', 'Cancel', 'primary'), btn('testFresh', 'Reset and play')),
        'compact'
      );
      break;
    case 'testFresh':
      if (mode !== 'replace' || Coop.active) return;
      clearTimeout(lazy);
      enter(slot, TestKit.fresh());
      break;
    case 'restoreTest':
      if (!other?.testKit) return;
      enter(slot, other);
      other = null;
      break;
    case 'new':
      setup(slot, true);
      break;
    case 'make':
    case 'replace':
      setup(n, true);
      break;
    case 'option':
      draft[v] = !draft[v];
      setup(slotChoice);
      break;
    case 'continue':
    case 'load': {
      const w = n || slot,
        data = read('save' + w);
      if (!data) note('Save unavailable. Choose another world.', 'warn');
      else enter(w, data);
      break;
    }
    case 'begin': {
      const input = $('#worldSeed');
      const raw = input.value.trim();
      if (raw && (!/^\d+$/.test(raw) || Number(raw) > 2147483647)) {
        input.focus();
        return note('Enter a whole number from 0 to 2147483647.', 'warn');
      }
      enter(slotChoice, null, raw ? Number(raw) : undefined);
      break;
    }
    case 'worlds':
      slots();
      break;
    case 'import':
      importSave();
      break;
    case 'restore':
      enter(n, other);
      other = null;
      break;
    case 'export': {
      const url = URL.createObjectURL(
        new Blob([JSON.stringify({ format: 'saltline-1', s: TestKit.save(G.snapshot()) })], {
          type: 'application/json',
        })
      );
      const link = document.createElement('a');
      link.href = url;
      link.download = (S.testKit ? 'Saltline-test-' : 'Saltline-') + S.seed + '-day-' + G.day + '.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      break;
    }
    case 'title':
      title();
      break;
    case 'guide':
    case 'settings':
      if (mode !== 'credits') from = mode;
      k === 'guide' ? guide() : settings();
      break;
    case 'switch':
      opts[v] = !opts[v];
      if (v === 'tapMode') TouchWorld.setInput(matchMedia('(pointer: coarse)').matches);
      mix();
      settings();
      break;
    case 'zoom':
      setWorldScale(nextWorldScale(1, true));
      settings();
      break;
    case 'credits':
      credits();
      break;
    case 'full':
      (document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen()
      )?.catch(() => note('Fullscreen unavailable.'));
      break;
    case 'mute':
      opts.mute = !opts.mute;
      mix();
      if (mode === 'title') title();
      break;
    case 'play':
      play();
      break;
    case 'cancel':
      stop();
      building = '';
      play();
      break;
    case 'close':
      close();
      break;
    case 'pause':
      pause();
      break;
    case 'attack': {
      stop();
      const b = nearest();
      if (b) interact(b.p);
      else note('No animal in reach.');
      break;
    }
    case 'act':
      stop();
      interact(n);
      break;
    case 'station':
      play();
      interact(n, 'station');
      break;
    case 'effects':
      effectsPanel();
      break;
    case 'effectfilter':
      effectsPanel(v);
      break;
    case 'weather':
      weatherPanel();
      break;
    case 'aid':
      aidPanel();
      break;
    case 'heal':
    case 'use':
      useSupply(n, k === 'heal');
      break;
    case 'gear':
      inventory(n);
      $('.left .sel')?.scrollIntoView({ block: 'nearest' });
      break;
    case 'wear':
      inventory(0, -1, 'Wear');
      break;
    case 'food':
      inventory(0, -1, 'Food');
      break;
    case 'ammo': {
      const index = plans.findIndex((a) => a.i === v && G.station(a.at) && G.ingredients(a.req));
      recipeList(false, index < 0 ? projectId(v) : index);
      break;
    }
    case 'pack':
      inventory();
      break;
    case 'rename':
      renameContainer(v === 'store' ? v : n);
      break;
    case 'openbag':
      inventory(0, mode === 'loot' ? lootP : -1, 'All', false, n);
      break;
    case 'moveitem':
    case 'additems':
      inventory(n, lootP, k === 'additems' ? 'All' : currentTab, true, openBagId, k);
      break;
    case 'recoverPack':
      recoverLostPack(n);
      break;
    case 'moveto':
      transferItem(n, u === 'store' ? 'store' : Number(u));
      break;
    case 'destroySpoiled':
      destroySpoiled(n);
      break;
    case 'take':
      takeIntoPack(n);
      break;
    case 'store':
    case 'equip':
    case 'ignite':
    case 'extinguish':
    case 'repair':
    case 'drop':
    case 'recycle': {
      if (k === 'store') G.stash(lootP, o);
      if (o && ['equip', 'ignite', 'extinguish', 'repair', 'drop', 'recycle'].includes(k)) G[k](o);
      if (!finish()) {
        if (k === 'ignite' && o?.lit) {
          inventory(n, lootP);
          $('.left .sel')?.scrollIntoView({ block: 'nearest' });
        } else inventory(selected, lootP, currentTab, true);
      }
      break;
    }
    case 'inspect':
      inventory(n, lootP, currentTab, true);
      if ($('.right .scroll')) $('.right .scroll').scrollTop = 0;
      if (innerWidth < 680) $('.right')?.scrollIntoView({ block: 'nearest' });
      break;
    case 'invtab':
      inventory(0, mode === 'loot' ? lootP : -1, v, false, openBagId);
      break;
    case 'strip':
      selected = n;
      show(
        'strip',
        heading('Strip for parts?', defs[o.i].name, o.i) +
          text(
            'This destroys the item. Recover ' + defs[o.i].recycle
              .filter((i) => i !== 'cell' || !Stock.cellDevice(o))
              .map((i) => defs[i].name)
              .concat(G.hasCell(o) ? ['Dry cell · ' + devicePowerLabel(o)] : []).join(', ') + '.'
          ) +
          row(btn('close', 'Cancel'), mainBtn('recycle:' + o.n, 'Strip item')),
        'compact'
      );
      break;
    case 'craft':
      recipeList();
      break;
    case 'recipe':
      if (plans[n]) recipeList(false, 'product:' + plans[n].i);
      break;
    case 'crafttab':
      recipeList(false, null, v);
      break;
    case 'build':
      recipeList(true);
      break;
    case 'choose':
      recipeList(false, Object.hasOwn(structures, v) ? v : n, currentTab, true);
      if ($('.right .scroll')) $('.right .scroll').scrollTop = 0;
      if (innerWidth < 680) $('.right')?.scrollIntoView({ block: 'nearest' });
      break;
    case 'layout':
      layoutPanel(n);
      break;
    case 'walkfixture':
      play();
      beginWalk(n);
      if (route.length) goal = () => layoutPanel(n);
      break;
    case 'accessfixture':
      if (range(S.p, n) <= 1) interact(n);
      break;
    case 'stripfixture':
      stripFixture(n);
      break;
    case 'haul':
      if (G.haulFixture(n) && !finish()) play();
      break;
    case 'unload':
      unload();
      break;
    case 'restoregen':
      Work.generator(n, true);
      break;
    case 'generator':
      Work.generator(n, false);
      break;
    case 'ingredients':
      IngredientChoice.open();
      break;
    case 'craftresult':
      IngredientChoice.act(n, u);
      break;
    case 'place':
      buildingParts = mode === 'craft' ? IngredientChoice.serials(v) : null;
      if (mode === 'craft' && !buildingParts) return note('Check the materials for this build.', 'warn');
      buildingLot = mode === 'base' ? G.lotAt() : null;
      if (mode === 'base' && (!buildingLot || buildingLot.owner))
        return note('Enter a vacant building first.');
      building = v;
      play();
      if (!cam.buildTiles.length) note(G.placementHint(v), 'warn');
      break;
    case 'batch':
      stepBatch(v);
      break;
    case 'makeitem':
      {
        const chosen = IngredientChoice.serials(n);
        if (!chosen) return note('Check the materials for this recipe.', 'warn');
        Work.craft(n, chosen, IngredientChoice.quantity(n));
      }
      break;
    case 'salvage':
      G.salvage(n);
      if (!finish()) play();
      break;
    case 'improve':
      Work.improve(n, play);
      break;
    case 'dismantle':
      show(
        'demolish',
        heading('Dismantle?', Paint.here(G, n)) +
          text('Recover part of the original materials. Installed upgrades will be lost.') +
          row(btn('close', 'Cancel'), mainBtn('remove:' + n, 'Dismantle')),
        'compact'
      );
      break;
    case 'remove':
      G.dismantle(n);
      if (!finish()) play();
      break;
    case 'campmenu':
      bedMenu(-1, o);
      break;
    case 'pitch':
      if (G.pitchTent(o) && !finish()) play();
      break;
    case 'packtent':
      if (G.packTent(n, undefined, Number(u)) && !finish()) play();
      break;
    case 'showtent':
      if (G.campAt(n)) map(n);
      break;
    case 'rest':
      bedMenu();
      break;
    case 'sleep': {
      const tea = n === 8 ? Bedtime.selected() : null;
      const view = Bedtime.capture(n, tea);
      if (G.sleep(n, tea) && !finish()) {
        if (view) Bedtime.start(view);
        else play();
      }
      break;
    }
    case 'wait':
    case 'fill':
    case 'home':
    case 'quiet': {
      let ok = true;
      if (k === 'wait') G.advance(15);
      if (k === 'fill') ok = G.fill();
      if (k === 'home') {
        const bed = G.restBed();
        if (!bed) return G.fail('Stand next to a bunk.');
        if (!G.canAlter(S.p) || !G.canAlter(bed[0])) return G.fail('This building is occupied.');
        S.home = S.p;
        S.homeBunk = bed[0];
        G.log('Home moved here.', 'goal');
      }
      if (k === 'quiet') {
        S.stealth = !S.stealth;
        note(S.stealth ? 'Moving quietly' : 'Walking normally');
      }
      if (ok && !finish()) play();
      break;
    }
    case 'bodyView':
      if (mode === 'play' && !opts.miniMap) return weatherPanel();
      opts.miniMap = !opts.miniMap;
      write('options', opts);
      BodyReading.hud(G.conditions());
      if (mode === 'weather') return play();
      break;
    case 'map':
      map();
      break;
    case 'find':
      map(G.world.marks[n]);
      break;
    case 'findhome':
      map(S.home);
      break;
    case 'pin':
      S.pin = mapSpot;
      play();
      break;
    case 'unpin':
      S.pin = null;
      if (mode === 'map') map(S.p);
      else {
        paintHud();
        queueSave();
      }
      break;
    case 'resumeWalk':
      return Trail.resume();
    case 'go':
      S.pin = mapSpot;
      play();
      beginWalk(mapSpot);
      break;
    case 'book':
      journal();
      break;
    case 'tab':
      journal(v, area);
      break;
    case 'journal':
      journal('coast', n);
      break;
    case 'craftBack': {
      const page = craftPages.pop();
      if (page) recipeList(false, page.selected, page.filter, false, false, page.query, page.count);
      break;
    }
    case 'facility':
      recipeList(true, v);
      break;
    default:
      activities(k, v, u);
      break;
  }
}
const moveKeys = { arrowup: 0, w: 0, arrowright: 1, d: 1, arrowdown: 2, s: 2, arrowleft: 3, a: 3 };
const shortcuts = {
  t: 'clothes',
  u: 'rstShow',
  o: 'coast',
  q: 'weather',
  l: 'base',
  g: 'unload',
  k: 'effects',
  f: 'cast',
  v: 'radio',
  i: 'pack',
  c: 'craft',
  b: 'build',
  m: 'map',
  j: 'book',
  r: 'rest',
  x: 'quiet',
  ' ': 'attack',
  p: 'pause',
};
// The walking view follows Mae. The chart keeps its own independent zoom.
const worldScales = [0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.8, 1, 1.25, 1.5, 2];
function nextWorldScale(direction, cycle = false) {
  if (direction === 0) return 1;
  if (direction > 0) return worldScales.find((n) => n > opts.zoom) ?? (cycle ? worldScales[0] : opts.zoom);
  return [...worldScales].reverse().find((n) => n < opts.zoom) ?? opts.zoom;
}
let zoomSave;
function setWorldScale(value) {
  const zoom = min(2, max(worldScales[0], round(value * 100) / 100));
  if (opts.zoom === zoom) return;
  opts.zoom = zoom;
  if (cam) {
    cam.zoom = zoom;
    cam.resize();
    cam.draw(tick, showMarks || opts.markers, route, opts.reduce);
    TileInspector.update();
    TouchWorld.updateTools();
  }
  clearTimeout(zoomSave);
  zoomSave = setTimeout(() => write('options', opts), 160);
}
world.addEventListener(
  'wheel',
  (e) => {
    if (mode !== 'play' || e.ctrlKey || e.metaKey || !e.deltaY) return;
    e.preventDefault();
    const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
    setWorldScale(opts.zoom * Math.exp(-max(-200, min(200, delta)) * 0.002));
  },
  { passive: false }
);
let pinch = null;
function spread(touches) {
  const [a, b] = touches;
  return max(1, Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY));
}
world.addEventListener(
  'touchstart',
  (e) => {
    if (mode !== 'play' || e.touches.length !== 2) return;
    e.preventDefault();
    FurnitureDrag.cancel();
    TouchWorld.dismiss();
    pinch = { distance: spread(e.touches), zoom: opts.zoom };
  },
  { passive: false }
);
world.addEventListener(
  'touchmove',
  (e) => {
    if (!pinch || mode !== 'play' || e.touches.length !== 2) return;
    e.preventDefault();
    setWorldScale((pinch.zoom * spread(e.touches)) / pinch.distance);
  },
  { passive: false }
);
function finishPinch(e) {
  if (!pinch) return;
  if (e.cancelable) e.preventDefault();
  if (e.touches.length < 2) pinch = null;
}
world.addEventListener('touchend', finishPinch, { passive: false });
world.addEventListener('touchcancel', finishPinch);
document.addEventListener('click', (e) => {
  Sound.unlock();
  const b = e.target.closest('[data-a]');
  if (b && !b.disabled) {
    respond(b.dataset.a);
    return;
  }
  if (
    e.target === ui &&
    [
      'pack',
      'craft',
      'build',
      'book',
      'map',
      'loot',
      'rest',
      'structure',
      'charger',
      'effects',
      'clothes',
      'base',
      'layout',
      'venue',
      'contacts',
    ].includes(mode)
  )
    close();
});
document.addEventListener('input', (e) => {
  if (e.target.dataset.opt) {
    Sound.unlock();
    opts[e.target.dataset.opt] = Number(e.target.value) / 100;
    opts.mute = false;
    mix();
    $('[data-a="switch:mute"]').textContent = 'Off';
  }
});
TileInspector.install();
FurnitureDrag.install();
TouchWorld.install();
document.addEventListener('keydown', (e) => {
  if (ui.inert || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (!e.repeat) Sound.unlock();
  if (mode === 'sleeping') {
    if (['escape', ' ', 'enter'].includes(k) && e.target.dataset.a?.split(':')[0] !== 'wake') {
      e.preventDefault();
      if (!e.repeat) Bedtime.end();
    }
    return;
  }
  if (mode === 'work') {
    if (['escape', ' ', 'enter'].includes(k)) {
      e.preventDefault();
      if (!e.repeat && (!Coop.active || Work.skippable)) Work.end();
    }
    return;
  }
  if (k === 'escape') {
    e.preventDefault();
    FurnitureDrag.cancel();
    if (!e.repeat && !cancelPackingDrag()) close();
    return;
  }
  if (e.target.matches('input, textarea, select')) return;
  if (mode === 'play') {
    if (TileInspector.focused() != null || !$('#viewTools').hidden) {
      TouchWorld.reset();
      TouchWorld.dismiss();
    }
    if (['+', '=', '-', '0'].includes(k)) {
      e.preventDefault();
      setWorldScale(nextWorldScale(k === '0' ? 0 : k === '-' ? -1 : 1));
      return;
    }
    if (k === 'tab') {
      e.preventDefault();
      showMarks = true;
      return;
    }
    if (k in moveKeys) {
      e.preventDefault();
      if (e.repeat) return;
      Trail.cancel();
      route = [];
      goal = null;
      cam.dropTarget = null;
      const d = moveKeys[k];
      if (!held.includes(d)) held.push(d);
      movingAt = 0;
      move(tick);
      return;
    }
    if (e.repeat) return;
    if (k === 'e') {
      stop();
      interact(actionTarget());
      return;
    }
    if (shortcuts[k]) {
      e.preventDefault();
      respond(shortcuts[k]);
      return;
    }
    if (k === 'h') {
      from = 'pause';
      guide();
    }
  } else {
    if (e.repeat) return;
    if (k === 't' && ['pack', 'loot', 'weather'].includes(mode)) {
      e.preventDefault();
      respond('clothes');
      return;
    }
    if (k === 'k' && ['pack', 'loot', 'weather'].includes(mode)) {
      e.preventDefault();
      respond('effects');
      return;
    }
    if (mode === shortcuts[k] || (mode === 'layout' && k === 'g')) {
      close();
      return;
    }
    if (k === 'enter' && e.target === ui) {
      const b = $('main .hot,main .primary:not(:disabled)');
      if (b) {
        e.preventDefault();
        respond(b.dataset.a);
      }
    }
  }
});
document.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'tab') showMarks = false;
  held = held.filter((d) => moveKeys[k] !== d);
});
function leave() {
  TouchWorld.reset();
  TileInspector.clear();
  if (mode === 'play') TouchWorld.updateTools();
  stop();
  showMarks = false;
  save();
}
window.addEventListener('blur', leave);
window.addEventListener('pagehide', leave);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) leave();
});
window.addEventListener('resize', () => {
  if (cam) cam.resize();
});
let last = -1;
function frame(now) {
  tick = now / 1000;
  if (mode === 'sleeping' || mode === 'work') {
    if (mode === 'sleeping') Bedtime.update(tick);
    else Work.update(tick);
    requestAnimationFrame(frame);
    return;
  }
  if (mode === 'line') drawFishing(tick);
  if (mode === 'play') {
    TouchWorld.pulse();
    if (mode !== 'play') return requestAnimationFrame(frame);
    move(tick);
    if (
      mode === 'play' &&
      !Coop.active &&
      S.rules?.live &&
      tick >= idleAt &&
      !document.hidden &&
      document.hasFocus() &&
      !building
    ) {
      G.advance(1);
      finish();
    }
    if (tick - last >= 1 / 50) {
      cam.draw(tick, showMarks || opts.markers, route, opts.reduce);
      TileInspector.update();
      last = tick;
    }
  } else if (G && tick - last > 0.25) {
    cam.draw(tick, false, [], opts.reduce);
    last = tick;
  }
  requestAnimationFrame(frame);
}
mix();
title();
if (!PeerWorld.invited() && Coop.available) Lobby.open();
requestAnimationFrame(frame);
