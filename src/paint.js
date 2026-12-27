const Paint = (() => {
  const { W, id, x, y, hash, range, rand } = Coast;
  const tile = 32,
    sprites = new Map();
  const makeCanvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  function rect(c, colour, x, y, w, h) {
    c.fillStyle = colour;
    c.fillRect(Math.floor(x), Math.floor(y), w, h);
  }
  function line(c, colour, x1, y1, x2, y2, n = 1) {
    const len = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1);
    for (let i = 0; i <= len; i++)
      rect(c, colour, x1 + ((x2 - x1) * i) / len, y1 + ((y2 - y1) * i) / len, n, n);
  }
  const colours = {
    g: '#778553',
    a: '#596f47',
    d: '#a49268',
    r: '#676c63',
    b: '#87674b',
    m: '#40817b',
    u: '#9d956d',
    s: '#c2ac7b',
    w: '#245565',
    c: '#7d8179',
    f: '#987253',
    h: '#434840',
    t: '#869054',
    j: '#87735c',
  };
  // Keep the coast, water depths, hazards and floorboards consistent. Inland,
  // soil and verge plants change together, even on the small chart.
  const belts = [
    colours,
    { ...colours, g: '#98934d', a: '#657337', d: '#ad8454', r: '#716d5e', blade: '#646135', tip: '#e1bd61' },
    {
      ...colours,
      g: '#71935f',
      a: '#456e4b',
      d: '#ae8e69',
      r: '#64696c',
      c: '#929189',
      blade: '#3d603e',
      tip: '#acd578',
    },
    {
      ...colours,
      g: '#887751',
      a: '#605e43',
      d: '#986e52',
      r: '#56575b',
      c: '#777477',
      blade: '#584732',
      tip: '#c49659',
    },
    {
      ...colours,
      g: '#7c805f',
      a: '#535e46',
      d: '#998d72',
      r: '#505a5c',
      c: '#757f77',
      blade: '#384d40',
      tip: '#b7b988',
    },
    {
      ...colours,
      g: '#617e70',
      a: '#405d54',
      d: '#867469',
      r: '#5b656f',
      c: '#798489',
      blade: '#2f5148',
      tip: '#95b19b',
    },
  ];
  const palette = (world, p) => belts[world.belts?.[p]] || colours;
  const wet = (k) => 'wm'.includes(k);
  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  function ground(c, g, p, X, Y) {
    const k = g.world.ground[p],
      turf = palette(g.world, p),
      a = hash(p + g.s.seed),
      rng = rand(a),
      r = (max) => Math.floor(rng() * max);
    const box = (col, u, v, w, h) => rect(c, col, X + u, Y + v, w, h);
    box(turf[k], 0, 0, 32, 32);
    const gr = 'gadtsuj'.includes(k);
    if (gr || wet(k) || k === 'r') {
      for (let j = 0; j < 12; j++) {
        const w = 4 + r(11),
          h = (wet(k) ? 1 : 3) + r(5),
          i = r(33 - w),
          l = r(33 - h);
        box(j % 3 === 0 ? '#d7d87b13' : '#26393310', i, l, w, h);
      }
      for (let i = 0; i < (gr ? 65 : 27); i++) {
        const u = r(32),
          v = r(32);
        box(i % 2 ? '#ffe09134' : '#0c292d35', u, v, Math.min(32 - u, 1 + r(3)), 1);
      }
      for (let n = 0; n < 4; n++) {
        const [dx, dy] = dirs[n],
          q = p + dx + dy * W,
          other = g.world.ground[q];
        if (!other || other === k) continue;
        if (wet(k) && !wet(other) && other !== 'u') {
          for (let i = 0; i < 32; i += 2) {
            const d = 2 + r(3);
            const strip = (col, min, len) =>
              box(
                col,
                dx < 0 ? min : dx > 0 ? 32 - len - min : i,
                dy < 0 ? min : dy > 0 ? 32 - len - min : i,
                dx ? len : 2,
                dy ? len : 2
              );
            strip('#1a3d42', 0, d);
            strip('#80c2a0', d, 2);
            if (i % 5 < 3) strip('#c0ddbb', d + 2, 1);
          }
        }
        if (gr && 'agdtjsu'.includes(other) && 'agdtjsu'.indexOf(k) > 'agdtjsu'.indexOf(other)) {
          const edge = palette(g.world, q)[other];
          for (let i = 0; i < 32; i += 2) {
            const l = Math.floor(3 + 2 * Math.sin(i * 0.3) + r(5));
            box(
              edge,
              dx < 0 ? 0 : dx > 0 ? 32 - l : i,
              dy < 0 ? 0 : dy > 0 ? 32 - l : i,
              dx ? l : 2,
              dy ? l : 2
            );
          }
        }
        if (k === 'r' && other !== 'r' && other !== 'b') {
          const z = (col, l, off) =>
            box(
              col,
              dx < 0 ? off : dx > 0 ? 32 - l - off : 0,
              dy < 0 ? off : dy > 0 ? 32 - l - off : 0,
              dx ? l : 32,
              dy ? l : 32
            );
          z('#4d5349', 5, 0);
          z(turf === belts[2] ? '#bdb6a1' : turf === belts[4] ? '#d4bb72' : '#afa37b', 2, 2);
          if (turf === belts[2]) {
            // Joints in the kerb of the old residential streets.
            for (let j = 0; j < 32; j += 8)
              box(
                '#444846',
                dx < 0 ? 0 : dx > 0 ? 28 : j,
                dy < 0 ? 0 : dy > 0 ? 28 : j,
                dx ? 4 : 1,
                dy ? 4 : 1
              );
          }
          if (turf === belts[4]) z('#d4bb72', 2, 6);
        }
        if (!wet(k) && wet(other) && k !== 'u') {
          for (let i = 0; i < 32; i += 2) {
            const l = 2 + r(3);
            box(
              i % 3 === 0 ? '#534d39' : '#655338',
              dx < 0 ? 0 : dx > 0 ? 32 - l : i,
              dy < 0 ? 0 : dy > 0 ? 32 - l : i,
              dx ? l : 2,
              dy ? l : 2
            );
          }
        }
      }
    }
    if (k === 'g' || k === 'a' || k === 't' || k === 's' || k === 'u') {
      const pale = k === 's' || k === 'u';
      for (let i = 0, n = pale ? r(3) : k === 'a' ? 10 : 3 + r(4); i < n; i++) {
        const u = 3 + r(25),
          v = 7 + r(23);
        box('#192c2930', u - 2, v, 6, 2);
        for (let j = 0; j < 4; j++) {
          const h = 2 + r(k === 'a' ? 7 : 4);
          box(pale ? '#7c7247' : turf.blade || '#435f39', u + j, v - h, h > 3 ? 2 : 1, h);
          box(pale ? '#d6bb73' : turf.tip || '#abc061', u + j, v - h, 1, 2);
          if (j === 1 && a % 6 === 1 && (pale || !turf.tip))
            box(a % 2 ? '#f3c35f' : '#eee1ab', u + j - 1, v - h - 1, 3, 2);
        }
      }
      if (turf.tip && 'ga'.includes(k) && a % 4 === 1) {
        const u = 6 + r(14),
          v = 13 + r(12);
        for (let j = 0; j < 3; j++) {
          const i = u + j * 4,
            h = v + r(5);
          if (turf === belts[1]) {
            // Bent heads of barley above the verge.
            box('#78552b', i, h - 8, 1, 9);
            box('#e6a646', i, h - 9, 2, 5);
            box('#ffe298', i + 1, h - 11, 2, 4);
          } else if (turf === belts[2]) {
            box('#345941', i, h - 3, 1, 5);
            box('#ede6ce', i - 2, h - 4, 5, 2);
            box('#efb138', i, h - 5, 2, 2);
          } else if (turf === belts[3]) {
            // Clinker in the grass.
            box('#4c3833', i, h, 5, 3);
            box('#b26442', i, h - 1, 4, 2);
          } else if (turf === belts[4]) {
            box('#50594f', i, h - 1, 4, 3);
            box('#b5ae95', i - 1, h - 2, 4, 2);
          } else {
            box('#384947', i - 1, h - 4, 5, 6);
            box('#875a83', i, h - 6, 4, 5);
            box('#dc98bb', i, h - 7, 2, 3);
          }
        }
      }
    }
    if (k === 'd' || k === 's' || k === 'j') {
      for (let i = 0; i < 4; i++) {
        let u = r(28),
          v = r(28);
        box('#443f343e', u, v, 4, 3);
        box('#cab27c', u, v, 3, 2);
      }
    }
    if (k === 'j')
      for (let i = 0; i < 5; i++) {
        const u = 6 + r(21),
          v = 6 + r(19);
        box('#663d2c', u - 2, v - 1, 7, 5);
        line(c, '#d57b48', X + u - 4, Y + v - 4, X + u + 3, Y + v + 2, 2);
        box('#eee1be', u, v, 3, 1);
      }
    if (k === 'r') {
      const markings =
        g.world.roadLines?.[p] ?? (x(p) % Coast.SX === 26 ? 2 : 0) | (y(p) % Coast.SY === 23 ? 1 : 0);
      if (markings & 2 && y(p) % 2 === 0) box('#c9af6b', 15, 3, 2, 15);
      if (markings & 1 && x(p) % 2 === 0) box('#c9af6b', 3, 15, 15, 2);
      if (turf === belts[3] && a % 7 === 0) {
        // Slotted access covers in the freight roads.
        box('#2b3436', 4, 5, 10, 16);
        box('#887569', 5, 6, 8, 14);
        for (let j = 7; j < 20; j += 3) box('#3b3431', 6, j, 6, 2);
      }
      if (a % 4 === 1) {
        let u = r(16) + 6;
        for (let i = 0; i < 18; i++) {
          u += r(3) - 1;
          box('#3b4740', u, 4 + i, 2, 1);
          if (i % 3 === 0) box('#afb194', u - 1, 4 + i, 1, 1);
        }
      }
    }
    if (k === 'f' || k === 'b') {
      const dock = k === 'b';
      for (let v = 0; v < 32; v += 8) {
        const u = r(25) + 3;
        box(dock ? '#675342' : '#74513f', 0, v, 32, 1);
        box('#e6bb785c', 0, v + 1, 32, 1);
        box('#593e2f', u, v, 1, 8);
        box('#47392e', u - 2, v + 4, 1, 1);
        for (let n = 0; n < 3; n++) box('#482d242b', r(22), v + 2 + r(5), r(8) + 2, 1);
      }
      if (dock) {
        box('#332b25', 0, 0, 2, 32);
        box('#d2a46b', 2, 0, 1, 32);
        for (let j = 0; j < 32; j += 8) box('#352e29', 4, j + 3, 2, 2);
      }
    }
    if (k === 'c') {
      box('#535955', 0, 0, 32, 1);
      box('#535955', 0, 0, 1, 32);
      box('#b4a787', 1, 1, 31, 1);
      for (let j = 0; j < 50; j++) box('#333e382e', r(30), r(31), 2, 1);
    }
    if (g.world.roofs[p] != null && k !== 'h') {
      if (g.world.ground[p - W] === 'h') box('#201f224b', 0, 0, 32, 9);
      if (g.world.ground[p - 1] === 'h') box('#201f223a', 0, 0, 5, 32);
    }
  }
  // Yard paint and track are part of the ground. Keep them in the terrain
  // cache, under rain, route dots, loose items and feet.
  const yardMarks = new Set([
    'railEW',
    'railNS',
    'furrow',
    'runway',
    'bayline',
    'hazard',
    'helipad',
    'wirepost',
    'conduit',
    'crossing',
    'scree',
    'checkers',
  ]);
  function yard(c, kind, X, Y, a, small) {
    const box = (col, u, v, w, h) => rect(c, col, X + u, Y + v, w, h);
    const chalk = '#e2dbba',
      gold = '#e7b54c',
      tar = '#333b3c';
    if (kind === 'railEW' || kind === 'railNS' || kind === 'crossing') {
      const rail = kind === 'railEW' ? (col, u, v, w, h) => box(col, v, u, h, w) : box;
      rail('#36333473', 2, 0, 28, 32);
      for (let i = 1; i < 32; i += 8) {
        rail('#472f26', 2, i, 28, 6);
        rail('#856148', 3, i, 26, 4);
        if (!small) rail('#b58c5e', 4, i, 23, 1);
      }
      if (kind === 'crossing') {
        rail('#555c59', 0, 0, 32, 32);
        for (const u of [1, 28]) {
          rail(chalk, u, 0, 3, 32);
          for (let i = 0; i < 32; i += 8) rail('#b3422d', u, i, 3, 4);
        }
      }
      for (const u of [7, 21]) {
        rail('#222c30', u - 1, 0, 6, 32);
        rail('#9b7560', u, 0, 4, 32);
        rail('#ced1bc', u, 0, 2, 32);
        if (!small)
          for (let i = 2; i < 32; i += 8) {
            rail('#2d3030', u - 2, i, 2, 2);
            rail('#2d3030', u + 4, i, 2, 2);
          }
      }
    } else if (kind === 'checkers') {
      // Worn black and cream lino. Expose some of the original floor at the seams.
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 4; i++) {
          const u = i * 8,
            v = j * 8,
            pale = (i + j) % 2;
          box(pale ? '#d6c99fda' : '#394749db', u, v, 8, 8);
          if (!small) {
            box('#fdf1b837', u, v, 7, 1);
            box('#182a3035', u + 7, v, 1, 8);
            if ((a >> (4 * j + i)) & 1) box('#796f5e75', u + 4, v + 6, 3, 1);
          }
        }
    } else if (kind === 'scree') {
      const random = rand(a);
      box('#4a4f5b53', 0, 0, 32, 32);
      for (let i = 0; i < (small ? 6 : 14); i++) {
        const u = Math.floor(random() * 25),
          v = Math.floor(random() * 27),
          w = 3 + (i % 5);
        box('#2228368a', u + 1, v + 2, w - 1, 3);
        box('#545c64', u, v + 1, w, 3);
        box('#8c9092', u + 1, v, w - 2, 3);
        box(i % 3 ? '#b5b5ac' : '#d6d7c9', u + 1, v, w - 2, 1);
      }
    } else if (kind === 'furrow') {
      for (let i = 0; i < 32; i += 8) {
        box('#60412fac', i, 0, 6, 32);
        box('#dea567af', i + 6, 0, 2, 32);
        if (!small)
          for (let j = 1; j < 30; j += 8) {
            const v = j + ((a >> (j + i)) & 3);
            box('#594a2d', i + 1, v + 2, 5, 2);
            box('#849142', i + 1, v, 4, 3);
            box('#cad46a', i + 3, v - 1, 3, 2);
          }
      }
    } else if (kind === 'runway') {
      box('#2c363a80', 0, 0, 32, 32);
      for (const u of [3, 26]) box('#2a303462', u, 0, 3, 32);
      box(chalk, 13, 3, 6, 23);
      box('#59605d', 13 + (a & 3), 5 + ((a >> 3) & 15), 2, 3);
    } else if (kind === 'bayline') {
      box('#454741', 0, 14, 32, 6);
      box(gold, 0, 14, 32, 4);
      box(gold, 1, 3, 3, 14);
      box('#706758', a % 27, 16, 4, 1);
    } else if (kind === 'hazard') {
      box(tar, 0, 8, 32, 16);
      for (let i = 0; i < 32; i += 16) for (let j = 0; j < 8; j++) box(gold, i + 7 - j, 8 + 2 * j, 8, 2);
    } else if (kind === 'helipad') {
      for (let v = 0; v < 32; v++) {
        const w = Math.round(Math.sqrt(256 - (v - 15.5) ** 2));
        box(gold, 16 - w, v, 2 * w, 1);
        if (w > 3 && v >= 3 && v < 29) box('#455358', 19 - w, v, 2 * w - 6, 1);
      }
      for (const u of [8, 19]) box(chalk, u, 8, 5, 16);
      box(chalk, 12, 14, 8, 4);
    } else if (kind === 'wirepost') {
      // Ground anchors with chipped black and yellow footplates.
      box('#3e37346e', 8, 10, 19, 17);
      box(tar, 7, 7, 18, 18);
      box('#849391', 9, 9, 14, 14);
      for (const i of [9, 20]) for (const j of [9, 20]) box(gold, i, j, 3, 3);
      box('#353e42', 12, 12, 8, 8);
      box('#abb5a4', 13, 13, 5, 4);
    } else if (kind === 'conduit') {
      box(tar, 9, 0, 14, 32);
      for (const i of [10, 16]) {
        box(i === 10 ? '#719295' : '#a26541', i, 0, 5, 32);
        box(i === 10 ? '#c4d7cb' : '#efa15e', i + 1, 0, 2, 32);
      }
      box('#344247', 7, 13, 18, 7);
      box('#90a19a', 8, 14, 16, 3);
      for (const i of [9, 21]) box(tar, i, 15, 2, 2);
    }
  }
  function masonry(colour, top, base, windowpane) {
    const key = 'wall' + colour + (top ? 't' : base ? 'b' : 's') + windowpane;
    if (sprites.has(key)) return sprites.get(key);
    const image = makeCanvas(36, 60),
      c = image.getContext('2d');
    const X = 0,
      Y = 26,
      side = !top && !base;
    const [rim, fill, shade, bright] = [
      ['#a65538', '#9a6b4c', '#744934', '#d88c55'],
      ['#486465', '#717f75', '#485b59', '#a8ab8a'],
      ['#656d56', '#8b8b6a', '#66674e', '#c5b480'],
      ['#444e58', '#797973', '#535659', '#aaab98'],
    ][colour];
    const box = (col, u, v, w, h) => rect(c, col, X + u, Y + v, w, h);
    const height = base ? 13 : top ? 33 : 22;
    const dark = '#222f2e';
    const offset = side ? 4 : 0,
      bw = 32 - 2 * offset;
    box('#15252b54', offset + 1, 3, bw + 2, 31);
    box(dark, offset, 10 - height, bw, height + 17);
    box(shade, offset + 2, 14 - height, bw - 4, height + 10);
    for (let v = 20 - height; v < 22; v += 5)
      for (let j = offset + 2; j < 30 - offset; j += 9) {
        box((j + v) % 3 === 0 ? shade : fill, j, v, Math.min(8, 30 - offset - j), 4);
      }
    if (windowpane) {
      box(dark, 5, -7, 22, 24);
      box('#c7b481', 6, -6, 20, 21);
      box('#31474a', 7, -5, 18, 18);
      for (let j = 0; j < 2; j++)
        for (let i = 0; i < 2; i++) {
          box(windowpane === 2 ? '#f5ac51' : '#669090', 8 + i * 9, -4 + j * 9, 7, 7);
          box(windowpane === 2 ? '#ffda87' : '#96af9b', 8 + i * 9, -4 + j * 9, 6, 2);
        }
      box('#574632', 3, 16, 26, 3);
      box('#d3b27d', 3, 15, 26, 2);
    }
    box(dark, offset, 7 - height, bw, 10);
    box(rim, offset + 1, 8 - height, bw - 2, 6);
    box(bright, offset + 2, 8 - height, bw - 4, 2);
    if (top || base) {
      box(shade, 0, 10 - height, 2, 4);
      box(dark, 29, 8 - height, 1, 7);
    }
    sprites.set(key, image);
    return image;
  }
  // Enamel signs survive the tide. Their silhouettes are drawn at the
  // same pixel pitch as the bricks, once per trade, when a wall is seen.
  const badges = {
    works: ['#85492e', '0000000', '1100011', '1111111', '0111110', '0011100', '0011100', '0111110'],
    lab: ['#86502b', '0001100', '0011000', '0110000', '1111111', '0000110', '0001100', '0011000'],
    clinic: ['#873e36', '0011100', '0011100', '1111111', '1111111', '1111111', '0011100', '0011100'],
    house: ['#42636a', '0001000', '0011100', '0111110', '1100011', '0101010', '0101010', '0111110'],
    boat: ['#305b63', '0001000', '0011010', '0111010', '1111011', '0001000', '1111111', '0111110'],
    store: ['#466644', '0010100', '0100010', '1111111', '1000001', '1101011', '0101010', '0111110'],
    inn: ['#7c4a33', '0000000', '1111100', '1000111', '1000101', '1000111', '1000100', '1111100'],
    shed: ['#555d56', '1111111', '1100011', '1010101', '1001001', '1010101', '1100011', '1111111'],
  };
  function plaque(kind) {
    const key = 'plaque-' + kind;
    if (sprites.has(key)) return sprites.get(key);
    const [colour, ...shape] = badges[kind];
    const image = makeCanvas(24, 24),
      ctx = image.getContext('2d');
    rect(ctx, '#24302d', 0, 0, 24, 24);
    rect(ctx, '#d5be8b', 1, 1, 22, 21);
    rect(ctx, colour, 2, 2, 20, 19);
    for (let j = 0; j < 7; j++)
      for (let i = 0; i < 7; i++) if (shape[j][i] === '1') rect(ctx, '#f4e4b6', 5 + i * 2, 5 + j * 2, 2, 2);
    for (const i of [2, 20]) for (const j of [2, 19]) rect(ctx, '#594c34', i, j, 2, 2);
    sprites.set(key, image);
    return image;
  }
  // Enamel, flashing, roof profile and stencil. The same sign faces the
  // street and the back yard, so both approaches have a visible landmark.
  const emblems = {
    diner: [
      '#973936',
      '#66e0cd',
      'awning',
      '..+.+.... .+.+..... ..+.+.... ......... ########. ######..# ########. .####.... +++++++++',
    ],
    net: [
      '#27395a',
      '#78efaf',
      'aerial',
      '.#######. #.......# #..+++..# #.+...+.# #.......# #...+...# .#######. ....#.... ..#####..',
    ],
    mill: [
      '#613921',
      '#ffbd5b',
      'saw',
      '......+++ .....++.+ ....+++++ ...###+++ ..####... .####.... ####..... ###...... #.#......',
    ],
    rescue: [
      '#235367',
      '#ff8952',
      'ridge',
      '.+....... +++...#.. .+...###. ....##### ..#.#..+# .###..++# ###.#.++# ##...#++# #.....###',
    ],
    cross: [
      '#ac3337',
      '#ff8c72',
      'beacon',
      '...###... ...###... ...###... ######### ######### ######### ...###... ...###... ...###...',
    ],
    cart: [
      '#286b50',
      '#a9d769',
      'awning',
      '##....... .##...... .######## ..##.#.## ..####### ..######. ......... ..##..##. ..##..##.',
    ],
    rail: [
      '#2c4059',
      '#efaa52',
      'vent',
      '.#######. ##+++++## ##..#..## ##..#..## ######### #++###++# .#######. ..#...#.. ##.....##',
    ],
    pump: [
      '#195873',
      '#63d9df',
      'tank',
      '....#.... ...###... ...###... ..#####.. .#######. .##+####. .###+###. ..#####.. ...###...',
    ],
    grain: [
      '#85502d',
      '#ffcd60',
      'tank',
      '....#.... .#.###.#. .##.#.##. ..#####.. .##.#.##. ..#####.. ...###... ....#.... ....#....',
    ],
    power: [
      '#3a3646',
      '#ffc54c',
      'mast',
      '....++++. ...++++.. ..++++... .++++.... +++++++++ ....++++. ...++++.. ..+++.... .++......',
    ],
    dish: [
      '#4e4277',
      '#c9a0ef',
      'dish',
      '......+++ ....+...+ #....+..+ ##..#.... #####.... .#####... ..#####.. ...##.... ..#####..',
    ],
    shield: [
      '#354d3e',
      '#d5c36a',
      'beacon',
      '...###... ######### ##..+..## ##.+++.## ##..+..## .##...##. .#######. ..#####.. ....#....',
    ],
    plane: [
      '#285071',
      '#94cfee',
      'sock',
      '....#.... ...###... ...###... ..#####.. ######### ###.#.### ....#.... ...###... ..#####..',
    ],
    flask: [
      '#225659',
      '#7fe4bc',
      'vent',
      '..#####.. ...#.#... ...#.#... ..##.##.. ..#...#.. .#+++++#. ##+++#+## #+++++++# .#######.',
    ],
    kiln: [
      '#8f382a',
      '#ff9b45',
      'stack',
      '.....#... ...+.##.. ..##.##.. .###.##+# .######+# ####++### ###+..+## .##+..+#. ..#....#.',
    ],
    tree: [
      '#204f43',
      '#b4d879',
      'gable',
      '....#.... ...###... ..#####.. ...###... ..#####.. .#######. ..#####.. ######### ...+++...',
    ],
    anchor: [
      '#215567',
      '#79d7cc',
      'gable',
      '...###... ...#.#... ...###... .#######. ....#.... ##..#..## ###.#.### .#######. ...###...',
    ],
    works: [
      '#5b382d',
      '#ef8e46',
      'stack',
      '......#.. .....##.. ....###.# ....##### ...####.. ..###.... .###..... #+##..... ###......',
    ],
    fuel: [
      '#8f3e35',
      '#f5bb66',
      'awning',
      '.####.... ##++##.#. ##++##..# ######..# ##..##### ######..# ######.## ######... #######..',
    ],
    tent: [
      '#5e522f',
      '#e8af66',
      'sock',
      '...#.#... ....#.... ...###... ...###... ..##.##.. ..##.##.. .##...##. .##...##. ##.....##',
    ],
  };
  function landmark(emblem, part) {
    const key = 'front-' + emblem + part;
    if (sprites.has(key)) return sprites.get(key);
    const [paint, flash, profile, stencil] = emblems[emblem];
    const image = makeCanvas(32, part === 'sign' || part === 'gate' ? 32 : 48),
      ctx = image.getContext('2d');
    const dark = '#18262c',
      cream = '#fff3cc',
      steel = '#5c7275';
    const box = (col, u, v, w, h) => rect(ctx, col, u, v, w, h);
    if (part === 'sign') {
      box(dark, 2, 0, 28, 32);
      box(dark, 0, 2, 32, 28);
      box(flash, 2, 1, 28, 29);
      box(flash, 1, 3, 30, 25);
      box(paint, 2, 2, 28, 27);
      const shape = stencil.split(' ');
      for (let j = 0; j < 9; j++)
        for (let i = 0; i < 9; i++) {
          const pixel = shape[j][i];
          if (pixel === '.') continue;
          box('#1c222cc0', 3 + i * 3, 3 + j * 3, 3, 3);
          box(pixel === '#' ? cream : flash, 2 + i * 3, 2 + j * 3, 3, 3);
        }
    } else if (part === 'gate') {
      // Leave the opening and any fitted shutters readable.
      box('#28303290', 0, 11, 32, 11);
      for (const u of [0, 26]) {
        box(dark, u, 5, 6, 20);
        box(paint, u + 1, 6, 4, 17);
        for (const v of [6, 18]) box(flash, u + 1, v, 4, 4);
        box(cream, u + 1, 6, 3, 1);
      }
      for (const u of [9, 14, 19]) box(flash, u, 20, 3, 2);
    } else {
      // Each section fits one surveyed wall tile. Keep all of the stepped
      // roof behind the existing windows, boards and refuge pennants.
      if (part === 'corner') {
        if (profile === 'aerial') {
          box(dark, 13, 2, 5, 32);
          box(steel, 14, 3, 2, 28);
          for (const v of [7, 15, 23]) {
            box(dark, 3, v, 26, 4);
            box(cream, 4, v + 1, 23, 1);
            for (const u of [3, 25]) {
              box(dark, u, v - 3, 4, 10);
              box(flash, u + 1, v - 2, 2, 7);
            }
          }
          box(flash, 14, 1, 3, 4);
        } else if (profile === 'ridge') {
          box(dark, 6, 1, 4, 30);
          box(cream, 7, 2, 1, 26);
          for (let i = 0; i < 6; i++) {
            box(dark, 10 + 3 * i, 2 + i, 3, 13 - 2 * i);
            box(flash, 10 + 3 * i, 3 + i, 3, 11 - 2 * i);
          }
          box(cream, 12, 8, 5, 1);
          box(cream, 14, 6, 1, 5);
        } else if (profile === 'stack' || profile === 'tank') {
          const tank = profile === 'tank',
            left = tank ? 5 : 9;
          const width = 32 - left * 2,
            top = tank ? 11 : 4;
          box(dark, left, top, width, 34 - top);
          box(paint, left + 1, top + 2, width - 3, 32 - top);
          box(flash, left + 3, top + 2, 3, 32 - top);
          box(dark, left - 2, top, width + 4, 5);
          box(steel, left - 1, top, width + 2, 3);
          box(cream, left, top, width - 3, 1);
          if (tank) {
            for (let i = 0; i < 4; i++) {
              box(dark, 6 + i * 2, 9 - i * 2, 20 - i * 4, 2);
              box(steel, 8 + i * 2, 10 - i * 2, 16 - i * 4, 2);
            }
            for (let u = 12; u <= 18; u += 6) box(dark, u, 16, 2, 18);
            for (let v = 16; v < 34; v += 4) box(cream, 13, v, 6, 1);
          } else {
            for (const v of [13, 24]) box(cream, left + 1, v, width - 2, 4);
          }
        } else if (profile === 'dish') {
          // A stepped steel bowl facing northeast, with a feed horn.
          box(dark, 12, 18, 8, 15);
          box(steel, 13, 18, 3, 14);
          line(ctx, dark, 15, 17, 25, 7, 3);
          line(ctx, cream, 15, 17, 25, 7);
          box(dark, 23, 5, 6, 6);
          box(flash, 24, 6, 4, 3);
          for (let i = 0; i < 12; i++) {
            const depth = Math.round(10 * Math.sin((i * Math.PI) / 11));
            box(dark, 3 + 2 * i, 5 + 2 * i, 4, depth + 4);
            box(steel, 4 + 2 * i, 6 + 2 * i, 2, depth + 2);
            box(cream, 4 + 2 * i, 6 + 2 * i, 2, 2);
          }
        } else if (profile === 'mast' || profile === 'sock') {
          box(dark, 8, 4, 4, 32);
          box('#c2c2aa', 9, 5, 1, 29);
          if (profile === 'mast') {
            for (const v of [10, 19, 28]) {
              box(dark, 2, v, 24, 4);
              box('#92a7a2', 3, v, 22, 1);
              for (const u of [3, 22]) box(flash, u, v - 4, 3, 4);
            }
            box('#f36440', 8, 1, 4, 5);
            box(cream, 9, 1, 2, 2);
          } else {
            for (let i = 0; i < 5; i++) {
              box(dark, 11 + 4 * i, 4 + i, 4, 12 - i);
              box(i % 2 ? cream : '#e06336', 11 + 4 * i, 5 + i, 4, 9 - i);
            }
          }
        } else if (profile === 'beacon') {
          box(dark, 7, 13, 18, 21);
          box(steel, 9, 15, 14, 18);
          box(cream, 10, 10, 12, 10);
          box(flash, 15, 10, 6, 10);
          box(dark, 5, 8, 22, 4);
          box(paint, 8, 5, 16, 4);
          box(flash, 11, 3, 10, 3);
          box(dark, 6, 20, 20, 4);
        }
      }
      if (profile === 'gable' || profile === 'ridge') {
        for (let i = 0; i < 8; i++) {
          box(dark, i * 2, 30 - i * 2, 32 - 4 * i, 5);
          box(flash, i * 2, 30 - i * 2, 3, 2);
          box(paint, 29 - i * 2, 30 - i * 2, 3, 2);
        }
        box(dark, 10, 24, 12, 11);
        for (let v = 25; v < 33; v += 3) box(steel, 11, v, 10, 1);
      } else if (profile === 'saw') {
        // Sawtooth roof lights over the cutting floor.
        for (let i = 0; i < 8; i++) {
          const v = 28 - 2 * i;
          box(dark, i * 4, v, 4, 34 - v);
          box(paint, i * 4, v + 2, 3, 32 - v);
          box(flash, i * 4, v, 4, 1);
        }
        for (const u of [17, 24]) {
          box(dark, u - 1, 25, 7, 8);
          box('#aec7b8', u, 26, 5, 5);
        }
      } else if (profile === 'vent' || profile === 'stack') {
        for (let i = 0; i < 8; i++) {
          box(dark, i * 4, 32 - i * 2, 4, 6 + i * 2);
          box(steel, i * 4, 33 - i * 2, 3, 5 + i * 2);
          box('#b2d9ce', i * 4, 33 - i * 2, 3, 2);
        }
      }
      box(dark, 0, 32, 32, 16);
      box(paint, 0, 33, 32, 12);
      box(flash, 0, 33, 32, 2);
      for (let i = 0; i < 32; i += 8) {
        if (profile === 'awning' && i % 16 === 0) box(cream, i, 33, 8, 12);
        box('#141d254f', i + 6, 35, 2, 10);
        box('#fffbcb46', i, 35, 1, 8);
      }
      box(flash, 0, 43, 32, 2);
      box(cream, 2, 43, 6, 1);
    }
    sprites.set(key, image);
    return image;
  }
  function wall(c, g, p, X, Y, dark, windows) {
    const lot = g.lotAt(p),
      top = y(p) === lot.Y,
      base = y(p) === lot.Y + lot.height - 1,
      wx = x(p) - lot.X,
      a = hash(p + g.s.seed),
      glazed = top && wx % 3 === 2,
      sash = g.baseAt(p) && lot.windows?.includes(p),
      lit = dark && (glazed || sash) && HomeLife.windowLight(g, p),
      windowpane = glazed ? (lit ? 2 : 1) : 0;
    if (lit) windows.push([X + 16, Y + 3, sash && !top, lit]);
    c.drawImage(masonry(lot.colour, top, base, windowpane), X, Y - 26);
    const box = (col, u, v, w, h) => rect(c, col, X + u, Y + v, w, h);
    const height = base ? 13 : top ? 33 : 22;
    const offset = top || base ? 0 : 4,
      bw = 32 - 2 * offset;
    if (top || base) {
      for (let j = 0; j < 3; j++) box('#3c4541', (a >> (j * 4)) & 15, 12 - height, 1 + j, 3);
    }
    const room = g.baseAt(p);
    if (emblems[lot.emblem]) {
      const [paint, flash] = emblems[lot.emblem];
      if (top) {
        const corner = wx === 0 || wx === lot.width - 1;
        c.drawImage(landmark(lot.emblem, corner ? 'corner' : 'roof'), X, Y - 64);
      } else {
        box(paint, offset + 1, 8 - height, bw - 2, 7);
        box(flash, offset + 1, 8 - height, bw - 2, 2);
      }
    }
    if (lot.phase && top) {
      if (wx === 1) c.drawImage(plaque(lot.kind), X + 4, Y - 9);
      // Volunteers have tied ochre cloth above the sleeping bays.
      if (!room && lot.phase === 'refuge' && wx === lot.width - 2) {
        box('#463422', 5, -16, 22, 3);
        box('#a8502b', 9, -13, 13, 27);
        box('#edb14f', 10, -12, 10, 21);
        box('#ffdd8e', 11, -12, 2, 20);
        box('#db8537', 17, 7, 3, 9);
      }
      if (!room && lot.phase === 'abandoned' && windowpane && a % 2) {
        for (let i = 0; i < 13; i++) {
          box('#49382a', 3 + 2 * i, 11 - i, 2, 6);
          box('#ac8356', 3 + 2 * i, 11 - i, 2, 3);
        }
        box('#453529', 7, 10, 2, 2);
        box('#453529', 23, 2, 2, 2);
      }
      if (lot.phase === 'working' && wx > 0 && wx < lot.width - 1) {
        for (let i = 0; i < 4; i++) {
          box(i % 2 ? '#d59153' : '#e0c992', 8 * i, -16, 8, 5);
          box(i % 2 ? '#a04728' : '#a49670', 8 * i, -11, 8, 3);
        }
      }
    }
    if (room?.roof) {
      box('#82422a', offset, 7 - height, bw, 5);
      box('#df8d53', offset, 8 - height, bw, 3);
      box('#ffd082', offset + 2, 8 - height, bw - 4, 1);
      if (room.insulation && windowpane) {
        for (const i of [4, 20]) {
          box('#383427', i, -7, 8, 24);
          box('#885441', i + 1, -6, 6, 21);
          box('#c58758', i + 2, -6, 3, 20);
          for (let j = -4; j < 14; j += 6) box('#6c4637', i + 1, j, 6, 1);
        }
      }
    } else if (a % 3 === 0) {
      for (let v = 0; v < 9; v++) {
        const j = ((a >> v) % 14) + 6;
        box('#4c653f', j, 9 - height, 3, 3 + v);
        box('#829045', j, 9 - height + v, 2, 2);
      }
    }
    if (emblems[lot.emblem]) {
      if (base && wx === 1) c.drawImage(landmark(lot.emblem, 'sign'), X, Y - 4);
      if (top && lot.flue === p && !room?.stove && !room?.aerial)
        c.drawImage(landmark(lot.emblem, 'sign'), X, Y - 49);
    }
  }
  // Timber catches spring back when Mae leaves an entrance. The copper
  // flashing and insulated curtain are separate from the room's masonry.
  function gate(c, lot, p, u, v, nearby) {
    const side = x(p) === lot.X || x(p) === lot.X + lot.width - 1;
    c.save();
    c.translate(u, v);
    if (side) c.rotate(Math.PI / 2);
    rect(c, '#1b292d65', -16, -6, 32, 16);
    for (const sign of [-1, 1]) {
      const x = sign < 0 ? -16 : 12;
      rect(c, '#1e2725', x, -14, 5, 23);
      rect(c, '#ab7641', x + 1, -12, 3, 17);
      rect(c, '#ffca80', x + 1, -12, 3, 3);
    }
    if (nearby) {
      rect(c, '#312b22', -12, -24, 6, 31);
      for (let i = 0; i < 5; i++) rect(c, '#a57145', -11, i * 6 - 23, 4, 5);
      rect(c, '#e5ab5a', -11, -24, 4, 2);
      rect(c, '#ecc971', -6, -19, 2, 3);
    } else {
      rect(c, '#292820', -12, -11, 24, 18);
      for (let j = 0; j < 6; j++) {
        rect(c, j % 2 ? '#935433' : '#b96f41', j * 4 - 11, -9, 3, 15);
        rect(c, '#dc995d', j * 4 - 11, -9, 1, 15);
      }
      for (const y of [-7, 2]) {
        rect(c, '#483d2d', -12, y, 25, 3);
        rect(c, '#a2a589', -11, y, 23, 1);
      }
      rect(c, '#383221', 4, -5, 6, 6);
      rect(c, '#ffbe66', 5, -4, 4, 4);
      rect(c, '#ffe89b', 5, -4, 4, 1);
    }
    c.restore();
  }
  function roomStove(c, u, v, lit, time) {
    const box = (colour, x, y, w, h) => rect(c, colour, u + x, v + y, w, h);
    box('#202629', -5, -47, 10, 45);
    box('#4a5555', -3, -44, 5, 30);
    box('#83908a', -3, -44, 1, 30);
    box('#141c20', -7, -48, 14, 5);
    box('#8d907d', -6, -48, 12, 1);
    box('#151e20', -12, -20, 24, 32);
    box('#515853', -10, -18, 20, 26);
    box('#a6aa91', -10, -18, 20, 2);
    box('#1b2224', -9, -13, 18, 14);
    box('#3b3531', -7, -11, 14, 10);
    if (lit) {
      box('#f26726', -7, -11, 14, 10);
      for (let n = 0; n < 7; n++) {
        const height = 3 + (hash(n + Math.floor(time * 5)) % 7);
        box('#ffb132', -7 + n * 2, -1 - height, 2, height);
        box('#fff3ad', -7 + n * 2, -1 - Math.floor(height * 0.6), 2, Math.floor(height * 0.6));
      }
      for (let k = 0; k < 7; k++) {
        const life = (time * 0.44 + k * 0.146) % 1;
        box(
          '#bdc3b254',
          Math.floor(Math.sin(time + k) * 3 - 9 * life),
          -48 - 31 * life,
          3 + Math.floor(life * 5),
          3
        );
      }
    }
    for (let n = -7; n <= 7; n += 3) box('#141e21', n, 3, 2, 3);
    box('#f6c478', 8, -8, 3, 3);
  }
  // The moor has a denser mix of blue spruce. Use identical silhouettes
  // for the daylight shadow and the snow-covered branches.
  function canopy(world, p, a) {
    if (world.belts?.[p] === 5 && a % 4) return 9 + (a % 3) * 3;
    return a % 6;
  }
  function natural(k, variant, frost = false) {
    const key = k + variant + (frost ? 'winter' : '');
    if (sprites.has(key)) return sprites.get(key);
    const cv = makeCanvas(96, 108),
      c = cv.getContext('2d'),
      rng = rand(hash(variant * 33 + 101)),
      r = (n) => Math.floor(rng() * n);
    const box = (colour, u, v, w, h) => rect(c, colour, 48 + u, 91 + v, w, h);
    const oval = (colour, u, v, w, h) => {
      for (let i = -h; i <= h; i++) {
        let a = Math.round(w * Math.sqrt(1 - (i / h) ** 2));
        box(colour, u - a, v + i, a * 2 + 1, 1);
      }
    };
    oval('#172b3270', 4, 5, k === 'tree' ? 20 : 13, 6);
    if (k === 'tree') {
      box('#1a2b29', -5, -39, 10, 44);
      box('#604331', -3, -39, 5, 43);
      box('#946443', -2, -25, 2, 24);
      box('#4a3c2a', -8, 2, 16, 3);
      box('#534130', -6, 0, 11, 4);
      const spruce = variant % 3 === 0;
      const tones =
        variant >= 9
          ? ['#142b31', '#1f4140', '#325c56', '#50806d', '#84a694']
          : variant % 5 === 1
            ? ['#293b31', '#494f31', '#858032', '#c2a044', '#e8b747']
            : ['#192f2c', '#224337', '#356044', '#57804a', '#91a94f'];
      if (spruce) {
        for (let j = 0; j < 5; j++) {
          const w = 24 - j * 3,
            b = -12 - j * 12;
          for (let i = 0; i < 28; i++) {
            const half = Math.round((1 - i / 28) * w);
            box(tones[i < 5 ? 0 : 1], -half, b - i, half * 2 + 1, 1);
            if (i > 5) box(tones[2], -half, b - i, half + 2, 1);
          }
          for (let i = 0; i < 90; i++) {
            const u = r(2 * w) - w,
              v = b - 23 + Math.floor((23 * Math.abs(u)) / w) + r(8);
            box(tones[(u < 2 ? 2 : 1) + r(2)], u, v, 2 + r(4), 2 + r(3));
          }
        }
      } else {
        const h = 44 + r(14);
        for (let i = 0; i < 17; i++) {
          const u = i === 0 ? 0 : r(35) - 17,
            v = i === 0 ? -h : -h + r(27) - 13,
            w = 9 + r(8);
          oval(tones[0], u, v, w, 12);
          oval(tones[1], u, v - 3, w, 11);
        }
        for (let i = 0; i < 180; i++) {
          const u = r(49) - 25,
            v = -h + r(34) - 19;
          const l = Math.min(4, Math.max(1, Math.floor(2.3 - (v + h) * 0.072 - u * 0.038 + rng())));
          box(tones[l], u, v, 4 + r(5), 2 + r(5));
          box(tones[Math.min(4, l + 1)], u, v, 3, 1);
        }
      }
    } else if (k === 'rock') {
      for (let i = 0; i < 5; i++) {
        let u = r(18) - 10,
          v = r(10) - 4;
        oval('#444840', u, v, 7, 5);
        oval('#777462', u, v - 2, 6, 4);
        box('#a69f81', u - 5, v - 5, 7, 3);
        box('#d2ba87', u - 1, v - 6, 4, 2);
      }
    } else {
      if (k === 'garden') {
        box('#443221', -15, -13, 30, 26);
        box('#926943', -14, -11, 28, 23);
      }
      for (let i = 0; i < 14; i++) {
        let u = r(23) - 12,
          v = r(14) - 11;
        oval('#243e2c', u, v, 5, 5);
        box('#41633c', u - 4, v - 5, 8, 6);
        box('#749341', u - 2, v - 6, 5, 4);
        box('#b8bd54', u - 2, v - 6, 4, 1);
        if (variant < 6) box(k === 'garden' ? '#ff9944' : '#cf4840', u, v - 4, 2, 2);
      }
    }
    if (frost) {
      // Dusted tips follow the actual branch clusters, even on partially harvested shrubs.
      const pixels = c.getImageData(0, 0, cv.width, cv.height);
      const rgb = pixels.data;
      for (let i = 0; i < rgb.length; i += 4) {
        if (rgb[i + 3] < 250 || rgb[i + 1] < 117 || rgb[i] > rgb[i + 1] * 1.4) continue;
        const light = rgb[i + 1] > 153;
        rgb[i] = light ? 211 : 140;
        rgb[i + 1] = light ? 230 : 169;
        rgb[i + 2] = light ? 232 : 176;
      }
      c.putImageData(pixels, 0, 0);
    }
    sprites.set(key, cv);
    return cv;
  }
  // The simulation's sunrise and sunset are exact for solar equipment and
  // survey range. Sky colour follows the *distance* from those events.
  function smoothstep(start, end, value) {
    const f = Math.min(1, Math.max(0, (value - start) / (end - start)));
    return f * f * (3 - 2 * f);
  }
  function daylight(hour, season, weather) {
    const rising = hour - Almanac.sunrise[season],
      setting = Almanac.sunset[season] - hour,
      height = Math.min(rising, setting),
      cloud = { clear: 1, fog: 0.46, rain: 0.24, snow: 0.52, storm: 0.1 }[weather] ?? 1;
    // The first light touches the east long before sunrise. Keep the warm
    // colour longer in the west, then leave a cool blue hour before night.
    const gold = cloud * smoothstep(-0.95, 0.4, height);
    return {
      east: gold * (1 - smoothstep(0.55, 2.2, rising)),
      west: gold * (1 - smoothstep(0.5, 2.8, setting)),
      dark: 1 - smoothstep(-1.7, 1.25, height),
    };
  }
  function sunGradient(c, w, h, east) {
    const rays = c.createLinearGradient(east ? w : 0, 0, east ? 0 : w, h * 0.78);
    rays.addColorStop(0, east ? '#fff2a377' : '#ffb55c75');
    rays.addColorStop(0.35, east ? '#ffc4563c' : '#ff874538');
    rays.addColorStop(0.65, east ? '#f4984019' : '#ef614525');
    rays.addColorStop(1, east ? '#50365821' : '#4024523a');
    return rays;
  }
  // Shear each of the canopy silhouettes into the plane of
  // the ground once per direction. The trunk's foot stays on its tile.
  function treeShadow(variant, east) {
    const key = 'tree-shadow' + variant + east;
    if (!sprites.has(key)) {
      const cv = makeCanvas(180, 32),
        c = cv.getContext('2d');
      c.imageSmoothingEnabled = false;
      c.setTransform(1, 0, east ? 0.56 : -0.56, -0.27, 90, 4);
      c.drawImage(natural('tree', variant, false), -48, -91);
      c.resetTransform();
      c.globalCompositeOperation = 'source-in';
      rect(c, '#19263650', 0, 0, cv.width, cv.height);
      sprites.set(key, cv);
    }
    return sprites.get(key);
  }
  // Four trapezoids leave two dark mullions across the warm light.
  // Draw after the night tint so the panes fade with dawn and dusk.
  function windowSpill(c, u, v, side, strength) {
    c.save();
    c.globalAlpha = strength;
    c.translate(u, v);
    if (side) c.rotate(-Math.PI / 2);
    glow(c, 0, -4, 39, '#fba65061');
    c.fillStyle = '#f9ba6752';
    for (const dx of [-1, 1]) {
      for (const [start, end] of [
        [7, 22],
        [26, 41],
      ]) {
        c.beginPath();
        c.moveTo(dx * 1.5, -start);
        c.lineTo(dx * (8 + start * 0.25), -start);
        c.lineTo(dx * (8 + end * 0.25), -end);
        c.lineTo(dx * 1.5, -end);
        c.closePath();
        c.fill();
      }
    }
    c.restore();
  }
  function glow(c, a, b, r, colour) {
    const m = c.createRadialGradient(a, b, 0, a, b, r);
    m.addColorStop(0, colour);
    m.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = m;
    c.fillRect(a - r, b - r, 2 * r, 2 * r);
  }
  function pitchFlame(c, tip, time, wind) {
    const { x, y } = tip,
      frame = Math.floor(time * 9),
      phase = hash(frame),
      rise = 8 + (phase & 3),
      lean = ((phase >> 3) & 3) - 2 - wind;
    // The pitch burns low and bright, with a ragged tongue above the core.
    rect(c, '#b83d1b', x - 3, y - 4, 7, 4);
    rect(c, '#fa6824', x - 2, y - 5, 5, 6);
    rect(c, '#ff7424', x - 1, y - 7, 3, 3);
    line(c, '#ef4c1e', x - 1, y - 5, x + lean, y - rise, 2);
    line(c, '#ff9d27', x, y - 4, x + lean, y - rise + 1);
    line(c, '#ff852a', x + 2, y - 3, x + 4 - wind, y - 5 - ((phase >> 7) & 1));
    line(c, '#ff852a', x - 2, y - 3, x - 4 - wind, y - 6 - ((phase >> 8) & 1));
    rect(c, '#ffcc43', x - 2, y - 3, 5, 3);
    rect(c, '#ffca43', x - 1, y - 5, 3, 5);
    rect(c, '#fff7b1', x - 1, y - 2, 3, 2);
    rect(c, '#fff7b1', x, y - 4, 1, 3);
  }
  // Position each spark from its source, birth cycle and age. Panning or
  // opening a menu never leaves a trail of particles in screen space.
  function embers(c, u, v, seed, time, wind, small = false) {
    for (let i = 0; i < (small ? 3 : 9); i++) {
      const clock = time * (0.64 + (i % 4) * 0.12) + (seed & 255) / 256 + i * 0.38;
      const age = clock % 1;
      if (age > 0.89) continue;
      const a = hash(seed ^ (i << 20) ^ Math.floor(clock));
      const drift = Math.sin(age * 7 + (a & 7)) * 2 - wind * age * 2.5;
      const X = u + drift + ((a >>> 4) % (small ? 5 : 9)) - (small ? 2 : 4);
      const Y = v - age * ((small ? 11 : 23) + ((a >>> 8) & 7));
      const ash = !small && (a & 3) === 0;
      const tint = ash ? '#d2cbb86a' : age < 0.25 ? '#ffef9e' : age < 0.56 ? '#ffc04f' : '#ff6938b8';
      if (!ash && age < 0.45) rect(c, '#ff8d291f', X - 1, Y - 1, 3, 4);
      rect(c, tint, X, Y, ash ? 2 : 1, age < 0.35 ? 2 : 1);
    }
  }

  // A front travels along the surveyed waterline. Each little crest
  // advances, breaks into spray, then pulls foam back into the water.
  function surf(c, u, v, face, phase, time, storm) {
    const [dx, dy] = dirs[face];
    const wave = time * (storm ? 0.58 : 0.36) + phase;
    for (let i = 0; i < 4; i++) {
      const age = (wave + i * 0.05) % 1;
      if (age > 0.74) continue;
      const breaking = age > 0.22 && age < 0.48;
      const edge = 13 - Math.abs(age - 0.32) * 17;
      const along = -15 + i * 8;
      const X = u + dx * edge + (dx ? 0 : along);
      const Y = v + dy * edge + (dy ? 0 : along);
      const length = breaking ? 7 : 4;
      rect(c, breaking ? '#ddf8e6de' : '#9fded3a4', X, Y, dx ? 1 : length, dy ? 1 : length);
      const flight = (age - 0.26) / 0.31;
      if (flight < 0 || flight > 1) continue;
      const lift = flight * (1 - flight) * (storm ? 20 : 14);
      // Keep the spray on the visible water side of the edge.
      const x = X + (dx ? -dx * lift : 1 + flight * 3);
      const y = Y + (dy ? -dy * lift : 4 - lift);
      rect(c, '#f0fff5', x, y, 1, 1);
      rect(c, '#d3f5ecc2', x + (dx ? -dx : 2), y + (dy ? -dy : 2), 1, 1);
    }
  }

  function poisonMist(c, u, v, seed, time, animate) {
    // Reuse a single haze sprite across all the motes and all affected tiles.
    let haze = sprites.get('mist');
    if (!haze) {
      haze = makeCanvas(28, 28);
      glow(haze.getContext('2d'), 14, 14, 14, '#d2ed6866');
      sprites.set('mist', haze);
    }
    const t = time + (seed & 255) / 64;
    for (let n = 0; n < 3; n++) {
      const x = u + Math.round(Math.sin(n * 3 + t) * 9);
      const y = v - Math.floor((t * 8 + n * 13) % 26);
      c.drawImage(haze, x - 14, y - 14);
    }
    if (!animate) return;
    for (let i = 0; i < 5; i++) {
      const a = hash(seed + i);
      const age = (time * (0.34 + (a & 3) * 0.06) + (a >>> 24) / 256) % 1;
      const x = u - 10 + ((a >>> 4) % 20) + 3 * Math.sin(7 * age + i);
      const y = v + 8 - 22 * age;
      rect(c, age < 0.58 ? '#ecfc91d2' : '#bde25a74', x, y, age < 0.4 ? 2 : 1, 1);
    }
  }

  // In the Far North, scattered grains rise against the snowfall, line
  // up briefly in midair and separate again. Never mark an item or a foe.
  function northGrains(c, u, v, seed, time) {
    const phase = (time * 0.23 + (seed & 1023) / 1024) % 1;
    if (phase > 0.76) return;
    const age = phase / 0.76;
    const spread = Math.abs(age - 0.5) * 2;
    const X = u + 2 * Math.sin(5 * age + (seed & 15));
    for (let i = 0; i < 6; i++) {
      const a = hash(seed + i);
      const x = X + ((a % 21) - 10) * spread;
      const y = v + 9 - 18 * age + (i - 2.5) * 2;
      const tint = a & 1 ? '#b8a4ff' : '#8df5ef';
      rect(c, a & 1 ? '#b8a4ff37' : '#8df5ef37', x - 1, y - 1, 3, 3);
      rect(c, spread < 0.13 ? '#ddfbff' : tint, x, y, 1, 1);
    }
  }
  // Reject the whole particle when it crosses a roof or the edge of the
  // survey. Most drops occupy just one cell, even during storms.
  const soundTent = (f) => f?.k === 'tent' && f.roll?.d > 0;
  const covered = (f) => f && (f.k === 'trader' || f.vendor != null || soundTent(f));
  function outside(world, mask, x0, y0, x1, y1) {
    const i0 = Math.floor(x0 / tile),
      j0 = Math.floor(y0 / tile);
    const i1 = Math.floor(x1 / tile),
      j1 = Math.floor(y1 / tile);
    if (i0 < 0 || j0 < 0 || i1 >= W || j1 >= world.height) return false;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const q = id(i, j);
        if (!mask[q] || world.roofs[q] != null || covered(world.objects[q])) return false;
      }
    }
    return true;
  }
  function wetSurface(c, k, u, v, a, time, sea, storm) {
    const x = u - 7 + ((a >>> 6) % 15),
      y = v - 8 + ((a >>> 12) % 16);
    const pool = !sea && 'drsb'.includes(k) && a % 9 < (storm ? 3 : 1);
    if (pool) {
      const half = 3 + ((a >>> 9) % 6);
      rect(c, '#21394d5e', x - half, y - 1, half * 2, 4);
      rect(c, '#54768191', x - half + 1, y - 2, half + 2, 5);
      rect(c, '#95b6bd85', x - 3, y - 1, half + 3, 2);
      rect(c, '#ddeddd96', x - half + 2, y - 2, 4, 1);
      rect(c, '#b4d4c875', x + half - 2, y + 3, 3, 1);
    }
    // Stagger each impact. A pair of droplets gives way to a widening ring.
    const life = (time * (storm ? 1.7 : 1.25) + (a & 1023) / 1024) % 1;
    if (life > (sea || pool ? 0.39 : 0.12)) return;
    if (life < 0.085) {
      rect(c, '#c8ebf198', x - 2, y - 2, 1, 2);
      rect(c, '#e1f3f7c4', x + 1, y - 3, 1, 1);
      rect(c, '#d9edf4b3', x - 1, y, 3, 1);
    } else if (sea || pool) {
      const radius = Math.floor(2 + life * 10);
      const col = life < 0.22 ? '#b4e3e695' : '#a1d5e060';
      rect(c, col, x - radius, y, 2, 1);
      rect(c, col, x + radius - 1, y, 2, 1);
      rect(c, col, x - 1, y - 1, 3, 1);
      rect(c, col, x - 2, y + 1, radius, 1);
    }
  }
  // Cache the stair-stepped strokes and use different bands of falling speed.
  function rainDrop(storm, near) {
    const key = 'rain' + storm + near;
    if (sprites.has(key)) return sprites.get(key);
    const sprite = makeCanvas(12, 14),
      c = sprite.getContext('2d');
    const end = storm ? (near ? 12 : 8) : near ? 8 : 5;
    for (let j = 0; j < end; j++) {
      const x = Math.floor((end - j) * (storm ? 0.77 : 0.29));
      rect(c, j < end / 3 ? '#b8d4e526' : near ? '#d3edf499' : '#b9d4e268', x, j, 1, 1);
    }
    sprites.set(key, sprite);
    return sprite;
  }
  function precipitation(c, weather, t, reduced, world, mask, left, top, stride) {
    // Draw weather in backing pixels. A distant camera still has a bounded
    // particle budget, and the thinnest drops remain a whole pixel wide.
    const w = c.canvas.width,
      h = c.canvas.height;
    c.save();
    c.resetTransform();
    const storm = weather === 'storm',
      snow = weather === 'snow';
    const count = Math.min(440, (w * h) / (storm ? 810 : snow ? 1090 : 1590)) * (reduced ? 0.84 : 1);
    const near = snow ? null : rainDrop(storm, true),
      far = snow ? null : rainDrop(storm, false);
    const wind = snow ? 15 : storm ? 159 : 47;
    const speed = snow ? 26 : storm ? 212 : 164;
    for (let i = 0; i < count; i++) {
      const a = hash(i + 811),
        close = (a & 3) <= (snow ? 1 : 0);
      const phase = t * (close ? 1.17 : 0.8 + ((a >>> 5) & 15) * 0.012);
      const x = (((a % (w + 16)) + w + 16 - ((phase * wind) % (w + 16))) % (w + 16)) - 12;
      const y = (((a >>> 12) + phase * speed) % (h + 16)) - 14;
      const u = snow ? x + Math.sin(phase * 1.8 + i) * 7 : x;
      const X = left + Math.floor(u) * stride,
        Y = top + Math.floor(y) * stride;
      const end = storm ? (close ? 12 : 8) : close ? 8 : 5;
      const dx = snow ? 1 : Math.floor(end * (storm ? 0.77 : 0.29));
      const dy = snow ? 2 : end - 1;
      const pad = snow ? stride : 0;
      if (!outside(world, mask, X - pad, Y - pad, X + dx * stride, Y + dy * stride)) continue;
      if (snow) {
        if (close) rect(c, '#69899b87', u, y + 1, 2, 2);
        rect(c, close ? '#fffcf1eb' : '#e7f3ffe0', u, y, close ? 2 : 1, close ? 2 : 1);
        if (i % 9 === 0) {
          rect(c, '#f8faffdd', u - 1, y, 3, 1);
          rect(c, '#f8faffe5', u, y - 1, 1, 3);
        }
      } else c.drawImage(close ? near : far, Math.floor(x), Math.floor(y));
    }
    c.restore();
  }
  function seaFog(c, w, h, t, dark) {
    const bank = c.createRadialGradient(w * 0.5, h * 0.53, 24, w * 0.5, h * 0.53, Math.max(w, h) * 0.54);
    const tint =
      '#' +
      [213 - 89 * dark, 224 - 73 * dark, 213 - 39 * dark].map((n) => Math.round(n).toString(16)).join('');
    bank.addColorStop(0, tint + '0a');
    bank.addColorStop(0.44, tint + '31');
    bank.addColorStop(0.8, tint + '76');
    bank.addColorStop(1, tint + 'aa');
    c.fillStyle = bank;
    c.fillRect(0, 0, w, h);
    c.save();
    c.scale(1, 0.25);
    for (let i = 0; i < 12; i++) {
      const x = ((hash(i + 9) + t * (6 + (i % 4))) % (w + 338)) - 169;
      const y = hash(i + 54) % h;
      glow(c, x, y * 4, 162, tint + '28');
    }
    c.restore();
  }
  // At overview scales, a tile is only a few pixels wide. Paint its surface
  // features at that resolution instead of allocating full-size terrain.
  function overviewGround(c, g, q, X, Y) {
    const k = g.world.ground[q],
      turf = palette(g.world, q),
      a = hash(q + g.s.seed);
    rect(c, turf[k], X, Y, tile, tile);
    rect(c, a & 1 ? '#142a3220' : '#f8e1a417', X + (a & 12), Y + ((a >> 5) & 12), 16, 12);
    if (wet(k)) {
      for (const [dx, dy] of dirs) {
        const other = g.world.ground[q + dx + W * dy];
        if (other && !wet(other) && other !== 'u')
          rect(c, '#8fbcac', X + (dx > 0 ? 28 : 0), Y + (dy > 0 ? 28 : 0), dx ? 4 : 32, dy ? 4 : 32);
      }
    } else if (k === 'r') {
      const line = g.world.roadLines?.[q];
      if (line & 1) rect(c, '#cab680', X + 4, Y + 14, 16, 3);
      if (line & 2) rect(c, '#cab680', X + 14, Y + 4, 3, 16);
    } else if (k === 'f' || k === 'b') {
      for (let j = 0; j < 32; j += 8) rect(c, '#43282766', X, Y + j, 32, 2);
    } else if (k === 'c') {
      rect(c, '#414f4c', X, Y, 32, 2);
      rect(c, '#414f4c', X, Y, 2, 32);
    } else if (k === 'a' || k === 'g') {
      rect(c, turf.blade || '#435f39', X + ((a >> 8) & 24), Y + ((a >> 16) & 24), 5, 6);
    }
  }
  function seasons(c, season, k, exposed, a, u, v, small) {
    if (exposed && season === 1 && 'rb'.includes(k) && a % 4 !== 0) {
      const dx = u + (a % 2 ? 9 : -10);
      for (let n = 0; n < (small ? 2 : 7); n++) {
        const j = (a >>> (n * 4)) & 31;
        rect(
          c,
          n < 4 ? '#b3ced75e' : '#e1e9ed8c',
          dx - 3 + (j & 3),
          v - 16 + (j % 29),
          2 + (j % 5),
          1 + (j % 3)
        );
      }
    }
    if (exposed && season === 1 && 'gads'.includes(k)) {
      rect(c, '#cddef0ab', u - 16, v - 16, 32, 32);
      if (!small)
        for (let n = 0; n < 7; n++)
          rect(c, '#e3e7deaa', u - 13 + ((a >> n) & 23), v - 14 + ((a >> (n * 3)) & 25), 5, 3);
    }
    if (season === 3 && 'ga'.includes(k)) rect(c, '#c7b73530', u - 16, v - 16, 32, 32);
    if (season === 2 && 'ga'.includes(k)) rect(c, '#8ede3930', u - 16, v - 16, 32, 32);
  }
  function coastFeature(world, coast, q) {
    const raw = world.ground[q],
      sea = world.coastal;
    return (
      raw === 'u' ||
      raw === 'm' ||
      (raw === 's' && sea.points.has(q)) ||
      sea.bars.has(q) ||
      sea.visitors.has(q) ||
      sea.wrecks.has(q) ||
      coast.parcels[q] ||
      coast.posts[q] ||
      coast.pots[q]
    );
  }
  // Each chunk stays at 256 square backing pixels. Transparent cells are
  // filled on first discovery. A zoomed-out viewport fits in the cache, so
  // scrolling does not continually evict and redraw the same set of chunks.
  function terrainChunk(cache, g, bx, by, stride, season, sight) {
    const sz = 8 * stride,
      key = id(bx, by);
    let part = cache.get(key);
    if (part) {
      cache.delete(key);
      cache.set(key, part);
      if (part.revision === sight.revision) return part;
    }
    for (let j = 0; j < sz && by + j < g.world.height; j++)
      for (let i = 0; i < sz && bx + i < W; i++) {
        const q = id(bx + i, by + j);
        if (!sight.mask[q] || part?.painted[i + j * sz]) continue;
        if (!part) {
          const image = makeCanvas(256, 256);
          const ctx = image.getContext('2d');
          ctx.scale(1 / stride, 1 / stride);
          part = {
            image,
            ctx,
            painted: new Uint8Array(sz * sz),
            left: bx * tile,
            top: by * tile,
            size: sz * tile,
          };
          cache.set(key, part);
          if (cache.size > 96) cache.delete(cache.keys().next().value);
        }
        const X = i * tile,
          Y = j * tile;
        if (stride > 1) overviewGround(part.ctx, g, q, X, Y);
        else ground(part.ctx, g, q, X, Y);
        const trim = g.world.trim[q];
        if (trim && yardMarks.has(trim)) yard(part.ctx, trim, X, Y, hash(q), stride > 1);
        seasons(
          part.ctx,
          season,
          g.world.ground[q],
          g.world.roofs[q] == null,
          hash(q),
          X + 16,
          Y + 16,
          stride > 1
        );
        part.painted[i + j * sz] = 1;
      }
    if (part) part.revision = sight.revision;
    return part;
  }
  const interactive = (f) => f && (!f.decor || !!Stock.fittings[f.k]);
  function serviceLabel(g, id) {
    const { name, person, role } = Landmarks.info(id);
    return name + ' · ' + (Landmarks.present(g, id) ? person + ' · ' + role : 'Unattended counter');
  }
  function here(g, p) {
    const object = objectLabel(g, p);
    if (object) return object;
    const lot = g.lotAt(p);
    if (!lot) return Coast.labels[g.groundAt(p)] || 'Open sea';
    if (lot.service && g.s.entered[lot.key]) return serviceLabel(g, lot.service);
    if (g.baseAt(p)?.stove && lot.flue === p) return 'Flue stove';
    const status = lot.owner || (g.protectedAt(p) ? 'Secure base' : g.baseAt(p) ? 'Your base' : 'Vacant');
    return lot.label + ' · ' + status + (g.roofGap(p) ? ' · Exposed' : '');
  }
  function objectLabel(g, p) {
    const a = g.get(p),
      b = g.beast(p);
    if (b) return b.type === 'dog' ? 'Feral hound' : b.type === 'hare' ? 'Hare' : 'Wild boar';
    if (a?.northRun) return 'North Run · Dispatch box';
    if (a?.relief) return 'Neighbourhood chest';
    if (a?.k === 'service') return serviceLabel(g, a.place);
    if (a?.k === 'trader') return g.merchant(a.s >> 2);
    if (a?.vendor != null) return Coast.names[a.k] + ' · ' + g.merchant(a.vendor) + ' only';
    if (a?.k === 'tent') return Stock.defs.tent.name;
    if (a?.built && !a.up) return Stock.structures[a.k][0];
    if (a?.up) return g.fixtureName(a);
    if (a?.cargo) return 'Recover ' + g.fixtureName(a.cargo.object);
    if (a?.decor && Stock.fittings[a.k]) return g.fixtureName(a);
    if (a?.action === 'store') return g.fixtureName(a);
    if (a) return (Coast.names[a.k] || a.k) + (a.lock ? ' · Locked' : '');
  }
  function leakFloor(c, u, v, rainy, snow, daylight) {
    if (!rainy && !snow && daylight) {
      c.globalAlpha = daylight;
      for (let l = 0; l < 8; l++) rect(c, '#ffe29b39', u - 8 - l, v - 16 + l * 4, 22, 4);
      c.globalAlpha = 1;
    }
    // A tide mark survives dry spells. Water or slush pools inside it.
    const rim = snow ? '#b7d6e0ac' : rainy ? '#254552b8' : '#503a2857';
    const fill = snow ? '#f5fcfaca' : rainy ? '#649cafb0' : '#c0a17277';
    rect(c, rim, u - 9, v + 2, 15, 2);
    rect(c, rim, u - 12, v + 4, 23, 5);
    rect(c, rim, u - 6, v + 9, 14, 2);
    rect(c, fill, u - 10, v + 5, 19, 3);
    rect(c, fill, u - 7, v + 3, 12, 2);
    rect(c, fill, u - 5, v + 8, 11, 2);
    rect(c, rim, u + 8, v + 11, 4, 1);
    rect(c, rim, u - 12, v + 1, 2, 1);
    if (rainy || snow) {
      rect(c, '#d4f6ffee', u - 8, v + 4, 6, 1);
      rect(c, '#a1daeddb', u + 6, v + 7, 3, 1);
    }
  }
  function leakMark(c, x, y, a, time, rainy, storm, snow) {
    // Hollow in dry weather, filled when water is coming through.
    const edge = '#10232d',
      light = snow ? '#f0fbff' : rainy ? '#86edff' : '#98c8cf';
    rect(c, edge, x - 1, y - 14, 3, 2);
    rect(c, edge, x - 2, y - 12, 5, 2);
    rect(c, edge, x - 3, y - 10, 7, 5);
    rect(c, edge, x - 2, y - 5, 5, 1);
    rect(c, light, x, y - 13, 1, 2);
    rect(c, light, x - 1, y - 11, 3, 2);
    rect(c, light, x - 2, y - 9, 5, 3);
    rect(c, light, x - 1, y - 6, 3, 1);
    rect(c, rainy ? '#348fb8' : snow ? '#aacce3' : edge, x - 1, y - 9, 3, 3);
    if (!rainy) return;
    rect(c, '#efffff', x - 1, y - 9, 1, 2);
    const phase = (time * (storm ? 1.65 : 1.15) + (a & 255) / 256) % 1;
    if (phase < 0.42) {
      const end = y - 3 + Math.floor(phase * phase * 58);
      rect(c, '#69c9ed', x, end - 2, 1, 3);
      rect(c, '#efffff', x, end, 2, 1);
    } else if (phase < 0.91) {
      const r = Math.floor((phase - 0.42) * 11) + 1;
      const col = r < 4 ? '#d4faff' : '#97d7ebad';
      rect(c, col, x - r, y + 7, 2, 1);
      rect(c, col, x + r - 1, y + 7, 2, 1);
      rect(c, col, x - 1, y + 8, 3, 1);
      if (r < 4) {
        rect(c, col, x - r - 1, y + 4 - r, 1, 2);
        rect(c, col, x + r, y + 6 - r, 1, 1);
      }
    }
  }
  function badge(c, x, y, col, size, shape) {
    rect(c, '#101e20', x - size, y - size, size * 2 + 1, 2 * size + 1);
    rect(c, col, x - size + 1, y - size + 1, 2 * size - 1, 2 * size - 1);
    if (shape === 'cross') {
      rect(c, '#222b2c', x - 2, y, 5, 1);
      rect(c, '#222b2c', x, y - 2, 1, 5);
    }
    if (shape === 'key') {
      rect(c, '#2f302c', x - 2, y, 5, 3);
      rect(c, '#2f302c', x - 1, y - 2, 3, 2);
    }
    if (shape === 'dot') rect(c, '#203135', x - 1, y - 1, 3, 3);
  }
  // Only the camera keeps these timers. Rendering must not advance the
  // simulation, consume any of its random numbers or change a saved survivor.
  function sneeze(r, t, ill, local, reduced) {
    if (!ill) {
      r.nextSneeze = r.sneezeStart = null;
      return 0;
    }
    if (document.body.dataset.mode !== 'play' || document.hidden || Coop.resting || !document.hasFocus())
      return 0;
    if (r.nextSneeze == null || t > r.nextSneeze + 1)
      r.nextSneeze = t + 5 + (hash(r.p + Math.floor(t * 1000)) % 4500) / 1000;
    if (t >= r.nextSneeze) {
      r.sneezeStart = t;
      r.nextSneeze = t + 36 + (hash(r.p + Math.floor(t * 1000)) % 29);
      if (local) Sound.play('sneeze');
    }
    if (reduced || r.sneezeStart == null) return 0;
    // The recorded sneeze breaks a quarter second after the first intake.
    const age = t - r.sneezeStart;
    return age < 0.25 ? 1 : age < 0.41 ? 2 : age < 0.65 ? 3 : 0;
  }

  function coatDrip(c, r, moisture, dir, X, Y, L, T, time) {
    if (moisture !== 'Wet' && moisture !== 'Wet through') {
      r.drop = null;
      return;
    }
    const d = (r.drop ??= { start: time + (hash(r.p) % 750) / 1000 });
    const age = time - d.start;
    if (age < 0) return;
    if (age >= 0.55) {
      d.start =
        time + (moisture === 'Wet through' ? 0.27 : 1.5) + (hash(r.p + Math.floor(time * 1000)) % 700) / 1000;
      d.x = null;
      return;
    }
    // The bead follows the cuff until it falls. Remember that world pixel
    // so a moving survivor leaves the splash behind on the ground.
    if (age < 0.16 || d.x == null) {
      const edge = dir === 1 ? -8 : dir === 3 ? 8 : hash(Math.floor(d.start * 1000)) & 1 ? 9 : -9;
      d.x = L + X + edge;
      d.y = T + Y;
    }
    Props.drip(c, d.x - L, d.y - T - 4, d.y - T + 8, age);
  }

  function dispatchBox(c, u, v) {
    Props.draw(c, 'cache', u, v);
    for (const dx of [-5, 1]) {
      rect(c, '#752e22', u + dx, v - 11, 4, 18);
      rect(c, '#ff8446', u + dx, v - 11, 3, 8);
      rect(c, '#da542c', u + dx, v - 2, 3, 9);
      rect(c, '#ffda91', u + dx, v - 8, 3, 2);
    }
  }

  function serviceCounter(c, g, p, place, u, v, time) {
    const online = Landmarks.online(g, place);
    const ridge = place === 'rescue' && p === g.world.services?.rescue?.p && Landmarks.ridgeOnline(g);
    Locals.draw(c, place, u, v, Landmarks.present(g, place), online, time, ridge);
    return online;
  }

  // Use the same artwork, including the original material variant, while
  // choosing a new site and after the fixture is set down.
  function fixture(c, f, u, v, seed, time, minute, occupant = null, animate = false) {
    if (f.k === 'tent') {
      const blink = (time + 1.02) % 3.4 < 0.11;
      Props.draw(c, 'tent', u, v, occupant ? (blink ? 2 : 1) : 0, false, null, null, occupant);
      return HomeLife.surface(c, f, u, v, time, minute);
    }
    if (f.k === 'piano') return HistoryBook.upright(c, u, v, f.tuned);
    if (f.k === 'garden') {
      const stage = !f.crop ? 0 : f.growth >= 100 ? 3 : f.growth > 38 ? 2 : 1;
      return Props.draw(c, 'crop', u, v, stage);
    }
    if (f.k === 'relay') return Props.draw(c, 'relay', u, v, 0, !(f.powerUntil > minute));
    const frame =
      f.k === 'windmill' ? Math.floor(time * 5) : f.k === 'fire' ? Math.floor(time * 6) : (f.variant ?? seed);
    const empty = f.action === 'fire' ? !(f.fireUntil > minute) : !!f.items && !f.items.length;
    Props.draw(c, f.k, u, v, frame, empty, f.items, animate ? time : null);
    HomeLife.surface(c, f, u, v, time, minute);
  }

  // The load follows the last walked tile, including the inside of turns.
  // A separate interpolator keeps the furniture on Mae's actual path.
  function tow(c, load, x, y, dir, time, minute, moving, reduced) {
    const { f, u, v } = load;
    const dx = u - x,
      dy = v - y;
    const length = Math.max(1, Math.hypot(dx, dy));
    const hx = x + [-9, -10, 9, 10][dir],
      hy = y - (dir === 2 ? 8 : 6);
    const endX = u - Math.round((9 * dx) / length),
      endY = v - Math.round((7 * dy) / length) - 2;
    const front = v - y > 10;
    // The piece rides on its runners even when its feet are in marsh water.
    rect(c, '#10181ac0', u - 13, v + 6, 26, 4);
    for (const offset of [-9, 8]) {
      rect(c, '#261e1c', u + offset - 1, v + 2, 5, 9);
      rect(c, '#c18b57', u + offset, v + 4, 3, 6);
      rect(c, '#f2c278', u + offset, v + 9, 3, 1);
    }
    c.save();
    if (front && f.k === 'windmill') c.globalAlpha = 0.67;
    fixture(c, f, u, v - 1, hash(load.source), f.k === 'windmill' ? 0 : time, minute, false, !reduced);
    c.restore();
    if (f.items?.length && f.k !== 'clothesRack' && f.k !== 'charger') {
      rect(c, '#18282a', u - 5, v, 10, 6);
      rect(c, '#edc47d', u - 4, v + 1, 8, 4);
      rect(c, '#855335', u - 1, v + 1, 2, 4);
    }
    const midX = Math.round((hx + endX) / 2),
      midY = Math.round((hy + endY) / 2) + (moving ? 0 : 2);
    for (const [colour, n] of [
      ['#111b1e', 3],
      ['#d8ad6b', 1],
    ]) {
      const d = n === 3 ? -1 : 0;
      line(c, colour, hx + d, hy + d, midX + d, midY + d, n);
      line(c, colour, midX + d, midY + d, endX + d, endY + d, n);
    }
    rect(c, '#ffe3a1', endX - 1, endY - 1, 3, 2);
    if (moving)
      for (let i = 0; i < 5; i++) {
        const a = (time * 3 + i * 0.23) % 1;
        rect(
          c,
          a < 0.45 ? '#d5c4979a' : '#bba98966',
          u + (i % 2 ? 9 : -9) + (dx / length) * a * 10,
          v + 8 + (dy / length) * a * 6 - a * 4,
          2,
          1
        );
      }
  }

  function powerLinks(c, grid, p, U, V) {
    if (!grid?.links.length) return;
    const colour = grid.online ? '#97f3d2' : '#ffba66';
    const u = U(p),
      v = V(p) + 10;
    for (const q of grid.links) {
      const du = U(q) - u,
        dv = V(q) + 10 - v;
      const dots = Math.ceil(Math.hypot(du, dv) / 8);
      for (let i = 1; i < dots; i++) {
        const a = Math.round(u + (du * i) / dots),
          b = Math.round(v + (dv * i) / dots);
        rect(c, '#0b1d21aa', a - 1, b - 1, 4, 4);
        rect(c, colour, a, b, 2, 2);
      }
      badge(c, u + du, v + dv, colour, 3, 'dot');
    }
    badge(c, u, v, colour, 3, 'dot');
  }

  class Camera {
    constructor(canvas, g) {
      this.el = canvas;
      this.ctx = canvas.getContext('2d');
      this.g = g;
      this.fields = new Map();
      this.ai = new Map();
      this.hero = {};
      this.aim = -1;
      this.start = 0;
      this.hurt = -3;
      this.hit = -3;
      this.resize();
    }
    resize() {
      const a = this.el.getBoundingClientRect();
      let scale = (a.width < 650 ? 1.55 : Math.min(3, Math.max(1.5, a.width / 650))) * (this.zoom || 1);
      // Frame the whole worksite, even at maximum map magnification.
      if (this.work) scale = Math.max(1, Math.min(5.5, a.width / 136, a.height / 119));
      // Keep map coordinates in logical 32-pixel tiles. Choose a power of two
      // for the backing store so texel boundaries line up across chunks.
      const w = Math.max(1, Math.round(a.width / scale)),
        h = Math.max(1, Math.round(a.height / scale));
      let stride = 1;
      while (!this.work && (w * h > 1250000 * stride * stride || Math.max(w, h) > 2048 * stride)) stride *= 2;
      if (this.stride !== stride) this.fields.clear();
      this.stride = stride;
      this.width = Math.ceil(w / stride) * stride;
      this.height = Math.ceil(h / stride) * stride;
      // Keep one backing store through a bedtime camera move. The world
      // projection changes continuously, including on high zoom settings.
      if (this.night) {
        const density = Math.min(1, 1280 / Math.max(1, a.width, a.height));
        this.el.width = Math.max(1, Math.round(a.width * density));
        this.el.height = Math.max(1, Math.round(a.height * density));
        this.night.wide = this.width;
        this.night.close = Math.max(1, Math.min(this.width, Math.max(62, 72 * this.el.width / this.el.height)));
        this.ctx.imageSmoothingEnabled = false;
        this.scene = null;
        this.night.frame = -1;
        return;
      }
      this.el.width = this.width / stride;
      this.el.height = this.height / stride;
      this.ctx.setTransform(1 / stride, 0, 0, 1 / stride, 0, 0);
      this.ctx.imageSmoothingEnabled = false;
      this.scene = null;
      this.vignette = null;
      this.east = sunGradient(this.ctx, this.width, this.height, true);
      this.west = sunGradient(this.ctx, this.width, this.height, false);
    }
    // The focus follows the bunk itself, even when it is behind Mae or
    // diagonally beside her. Move in log space for a steady apparent speed.
    frameBed(n) {
      const { wide, close, focus, view } = n;
      // Come close enough to read the mug in the smaller tent opening.
      // Ease back to the normal bedside framing as the quilt comes up.
      const sipping = n.cup ? 1 - n.down : 0;
      const aspect = this.el.width / this.el.height;
      const detail = view.tent ? Math.max(34, 43 * aspect) : Math.max(44, 56 * aspect);
      const target = close + (Math.min(close, detail) - close) * sipping;
      const w = wide * Math.pow(target / wide, focus);
      const h = w * this.el.height / this.el.width;
      let stride = 1;
      while (w * h > 1250000 * stride * stride || Math.max(w, h) > 2048 * stride) stride *= 2;
      if (stride !== this.stride) {
        this.stride = stride;
        this.fields.clear();
        this.scene = null;
      }
      const cx = x(view.from) + (x(view.p) - x(view.from)) * focus;
      const cy = y(view.from) + (y(view.p) - y(view.from)) * focus;
      const left = (cx + 0.5) * tile - w / 2;
      const headroom = view.tent ? 0 : 8 * sipping * focus;
      const top = (cy + 0.5) * tile - h * (0.53 - 0.05 * focus) - headroom;
      // Align the scene on whole world pixels but keep the pan subpixel
      // smooth. One pixel of overscan on each side covers fractional edges.
      n.left = left;
      n.top = top;
      this.left = Math.floor(left) - 1;
      this.top = Math.floor(top) - 1;
      const scale = this.el.width / w;
      this.ctx.setTransform(scale, 0, 0, scale, (this.left - left) * scale, (this.top - top) * scale);
      if (this.width !== w + 2 || this.height !== h + 2) {
        this.width = w + 2;
        this.height = h + 2;
        this.vignette = null;
        this.east = sunGradient(this.ctx, this.width, this.height, true);
        this.west = sunGradient(this.ctx, this.width, this.height, false);
      }
    }
    // Blend the last rendered sky towards the new one as game time passes.
    sunlight(t, season, weather, reduced) {
      const minute = this.g.s.t;
      if (this.skyMinute !== minute || this.skyWeather !== weather) {
        this.skyMinute = minute;
        this.skyWeather = weather;
        this.skyTo = daylight(this.g.hour, season, weather);
      }
      const to = this.skyTo,
        from = this.skyLight,
        elapsed = t - this.skyTick;
      this.skyTick = t;
      if (reduced || !from || from === to) return (this.skyLight = to);
      // A new step may arrive before the last fade finishes. Approach the
      // latest reading from the displayed light without restarting a timer.
      // Returning from a menu may leave seconds between draws.
      const f = 1 - Math.exp(-Math.min(0.08, Math.max(0, elapsed)) / 0.2);
      const delta = Math.max(
        Math.abs(to.dark - from.dark),
        Math.abs(to.east - from.east),
        Math.abs(to.west - from.west)
      );
      if (delta < 0.001) return (this.skyLight = to);
      this.skyLight = {
        dark: from.dark + f * (to.dark - from.dark),
        east: from.east + f * (to.east - from.east),
        west: from.west + f * (to.west - from.west),
      };
      return this.skyLight;
    }
    coord(clientX, clientY) {
      const a = this.el.getBoundingClientRect();
      const u = Math.floor((((clientX - a.left) * this.width) / a.width + this.left) / 32),
        v = Math.floor((((clientY - a.top) * this.height) / a.height + this.top) / 32);
      return u < 0 || v < 0 || u >= W || v >= this.g.world.height ? -1 : id(u, v);
    }
    smooth(s, p, t, speed) {
      if (s.p !== p) {
        s.prev = s.p;
        s.p = p;
        s.from = t;
        s.u0 = s.u ?? x(p);
        s.v0 = s.v ?? y(p);
        if (Math.abs(x(p) - s.u0) + Math.abs(y(p) - s.v0) > 3) {
          s.u0 = x(p);
          s.v0 = y(p);
        }
        s.dir = Coast.directions.indexOf(p - s.prev);
      }
      const f = Math.min(1, (t - s.from) / speed);
      s.u = s.u0 + (x(p) - s.u0) * f;
      s.v = s.v0 + (y(p) - s.v0) * f;
      s.moving = f < 1;
    }
    // The static surface, weather coverage and ordered draw lists share one
    // survey. Pad the lists by a couple of tiles for a smooth camera pan.
    viewport(u0, v0, u1, v1, sight, season, weather) {
      const g = this.g,
        s = g.s,
        world = g.world,
        prev = this.scene;
      if (
        prev &&
        prev.revision === sight.revision &&
        prev.objects === g.objectRevision &&
        prev.t === s.t &&
        prev.p === s.p &&
        prev.weather === weather &&
        prev.season === season &&
        prev.x0 <= u0 &&
        prev.y0 <= v0 &&
        prev.x1 >= u1 &&
        prev.y1 >= v1
      )
        return prev;
      const x0 = u0 - 2,
        y0 = v0 - 2,
        x1 = u1 + 2,
        y1 = v1 + 2;
      const chunks = [],
        surfaces = [],
        breaks = [],
        grains = [],
        kerbs = [],
        props = [],
        trees = [],
        // Reuse the rain mask for cast shadows at close range. The overview
        // skips both the shadow pass and clear-weather mask construction.
        castShadows = weather === 'clear' && this.stride === 1,
        sky = weather === 'clear' && !castShadows ? null : new Path2D();
      const visible = sight.mask,
        stride = this.stride,
        sz = 8 * stride;
      const imin = Math.max(0, x0),
        jmin = Math.max(0, y0),
        imax = Math.min(x1, W - 1),
        jmax = Math.min(y1, world.height - 1);
      for (let j = Math.floor(jmin / sz) * sz; j <= jmax; j += sz)
        for (let i = Math.floor(imin / sz) * sz; i <= imax; i += sz) {
          const chunk = terrainChunk(this.fields, g, i, j, stride, season, sight);
          if (chunk) chunks.push(chunk);
        }
      const trader = jmin < world.height / 2 ? North.trader(g) : null;
      const actors = new Set([s.p, ...s.beasts.map((b) => b.p), ...g.wetTracks.map((a) => a.p)]);
      if (trader) actors.add(trader.p);
      if (typeof Coop !== 'undefined' && Coop.active) for (const a of Coop.players) actors.add(a.p);
      for (const a of Object.values(s.restorations.sites)) actors.add(a.p);
      const rainy = weather === 'rain' || weather === 'storm';
      for (let j = jmin; j <= jmax; j++) {
        let start = -1;
        for (let i = imin; i <= imax; i++) {
          const q = id(i, j),
            object = visible[q] ? world.objects[q] : null,
            roofGap = world.roofs[q] == null,
            exposed = roofGap && !covered(object);
          if (sky) {
            if (visible[q] && exposed) {
              if (start < 0) start = i;
            } else if (start >= 0) {
              sky.rect(start * tile, j * tile, (i - start) * tile, tile);
              start = -1;
            }
          }
          if (!visible[q]) continue;
          const raw = world.ground[q],
            lot = world.buildings[q] != null;
          // Choose kerb lights during the survey pass. Only the power state
          // changes between frames and the lamps never become obstacles.
          if (
            raw === 'r' &&
            !lot &&
            s.places?.power &&
            ((i % 5 === 0 && world.ground[q - W] !== 'r') || (j % 5 === 0 && world.ground[q - 1] !== 'r'))
          )
            kerbs.push(q);
          const fine = stride === 1 || range(s.p, q) <= 12;
          // Sample tiny ripples and splashes at low zoom. All actual objects
          // (including shore gear and animals) remain visible at every scale.
          if (
            coastFeature(world, s.coast, q) ||
            raw === 't' ||
            (raw === 'w' && (fine || hash(q) % 9 === 0)) ||
            (roofGap && lot) ||
            (exposed && rainy && (fine || hash(q) % 11 === 0))
          )
            surfaces.push(q);
          // Collect emitters during the existing survey, once per tide or
          // camera change. Skip the tiny details entirely at overview scales.
          if (stride === 1 && exposed) {
            if ('wmu'.includes(raw) && wet(g.groundAt(q))) {
              for (let face = 0; face < dirs.length; face++) {
                const [dx, dy] = dirs[face];
                const next = q + dx + dy * W;
                if (i + dx < 0 || i + dx >= W || !visible[next] || wet(g.groundAt(next))) continue;
                const phase = (dx ? j : i) * 0.2 + (dx ? i : j) * 0.07 + (hash(q) & 15) / 256;
                breaks.push({ q, face, phase });
              }
            } else if (
              !object &&
              !lot &&
              world.belts?.[q] === 5 &&
              (world.trim[q] === 'wirepost' || ('agd'.includes(raw) && hash(q) % 29 === 0))
            )
              grains.push(q);
          }
          if (castShadows && exposed && object?.k === 'tree' && (!object.last || s.t - object.last >= 5760))
            trees.push(q);
          const trim = world.trim[q];
          if (object || (trim && !yardMarks.has(trim)) || lot || actors.has(q) || g.harbourPositions.has(q))
            props.push(q);
        }
        if (start >= 0) sky.rect(start * tile, j * tile, (imax + 1 - start) * tile, tile);
      }
      return (this.scene = {
        x0,
        y0,
        x1,
        y1,
        chunks,
        surfaces,
        breaks,
        grains,
        kerbs,
        props,
        trader,
        trees,
        sky,
        revision: sight.revision,
        p: s.p,
        t: s.t,
        objects: g.objectRevision,
        weather,
        season,
      });
    }
    canPlace(p) {
      if (p < 0 || !this.g.visible(p)) return false;
      if (this.buildTiles.includes(p)) return true;
      if (this.build !== 'relocate' || p === this.g.s.p) return false;
      // The placement session owns an immutable set of neighbouring tiles.
      // Cache the more expensive exit check when pointing across the room.
      if (this.candidate?.tiles !== this.buildTiles || this.candidate.p !== p)
        this.candidate = { tiles: this.buildTiles, p, valid: this.g.placementClear(p, null, this.g.s.haul?.object.k) };
      return this.candidate.valid;
    }
    placement(p, U, V, time) {
      const g = this.g,
        s = g.s,
        c = this.ctx;
      if (CoastLife.placing(this.build)) {
        c.save();
        c.globalAlpha = 0.78;
        CoastLife.gearArt(c, this.build, U(p), V(p), time);
        c.restore();
        return;
      }
      const haul = this.build === 'relocate' ? s.haul?.object : null;
      if (this.build === 'relocate' && !haul) return;
      // A new placement session replaces buildTiles. Cache one candidate so
      // the power network is not traversed on every animation frame.
      const prev = this.preview;
      if (!prev || prev.tiles !== this.buildTiles || prev.p !== p || prev.minute !== s.t) {
        const f = haul || { k: this.build, items: [], powerUntil: Infinity };
        this.preview = { tiles: this.buildTiles, p, minute: s.t, f, grid: g.powerInfo(f.k, p, haul) };
      }
      const { f, grid } = this.preview;
      c.save();
      c.globalAlpha = p === s.p + W ? 0.44 : 0.68;
      fixture(c, f, U(p), V(p), hash(p), time, s.t);
      if (f.up) badge(c, U(p) - 9, V(p) - 12, '#80ddb3', 3, 'dot');
      c.restore();
      powerLinks(c, grid, p, U, V);
    }
    draw(t, hints, route = [], reduced = false) {
      const night = this.night;
      if (night) this.frameBed(night);
      const dusk = night && !night.waking ? night.view : null;
      const c = this.ctx,
        w = this.width,
        h = this.height,
        g = this.g,
        s = g.s,
        p = s.p,
        hero = this.hero;
      const climate = dusk?.climate || g.climate();
      const minute = dusk?.minute ?? s.t;
      const { weather, phase: season, temp } = climate;
      if (this.roofRevision !== g.world.roofRevision || this.season !== season) {
        this.roofRevision = g.world.roofRevision;
        this.season = season;
        this.fields.clear();
        this.scene = null;
      }
      this.smooth(hero, p, t, reduced ? 0.001 : 0.125);
      const job = this.work;
      const cx = job ? x(job.p) * tile + 16 - job.side * 13 : hero.u * tile + 16,
        cy = job ? y(job.p) * tile + 16 : hero.v * tile + 16;
      const stride = this.stride;
      if (!night) {
        this.left = Math.round((cx - w / 2) / stride) * stride;
        this.top = Math.round((cy - h * (job ? 0.49 : 0.53)) / stride) * stride;
      }
      const L = this.left, T = this.top;
      const u0 = Math.floor(L / 32) - 2,
        v0 = Math.floor(T / 32) - 2,
        u1 = u0 + Math.ceil(w / 32) + 5,
        v1 = v0 + Math.ceil(h / 32) + 7;
      const U = (q) => x(q) * 32 - L + 16,
        V = (q) => y(q) * 32 - T + 16;
      const { dark, east, west } = dusk
        ? daylight((minute % 1440) / 60, season, weather)
        : this.sunlight(t, season, weather, reduced || !!night),
        focusTile = dusk?.p ?? p,
        gold = east + west,
        sheltered = !job && !hero.moving && !s.haul && soundTent(g.get(p)),
        sight = g.sight(),
        storm = weather === 'storm',
        rainy = storm || weather === 'rain',
        snow = weather === 'snow',
        { sky, chunks, surfaces, breaks, grains, props, trader, trees, kerbs } = this.viewport(
          u0,
          v0,
          u1,
          v1,
          sight,
          season,
          weather
        );
      const lights = [],
        windows = [],
        marks = [],
        leaks = [],
        actors = {};
      let torch;
      c.fillStyle = '#101f28';
      c.fillRect(0, 0, w, h);
      const spacing = 4 * stride,
        firstX = Math.floor(u0 / spacing) * spacing,
        firstY = Math.floor(v0 / spacing) * spacing;
      for (let i = firstX; i <= u1; i += spacing) {
        rect(c, '#739c9e12', i * 32 - L, 0, stride, h);
        for (let j = firstY; j <= v1; j += spacing) {
          const dx = i * 32 - L,
            dy = j * 32 - T;
          rect(c, '#73aaa739', dx - 3 * stride, dy, 7 * stride, stride);
          rect(c, '#73aaa739', dx, dy - 3 * stride, stride, 7 * stride);
        }
      }
      for (let j = firstY; j <= v1; j += spacing) rect(c, '#739c9e12', 0, j * 32 - T, w, stride);
      const live = (q) => sight.mask[q];
      for (const part of chunks) c.drawImage(part.image, part.left - L, part.top - T, part.size, part.size);
      const time = reduced ? 1 : t,
        aim = this.aim,
        inspected = this.inspecting ? aim : -1;
      if (!reduced) {
        for (const { q, face, phase } of breaks) surf(c, U(q), V(q), face, phase, time, storm);
        for (const q of grains) northGrains(c, U(q), V(q), hash(q), time);
      }
      for (const q of surfaces) {
        const k = g.groundAt(q),
          a = hash(q),
          u = U(q),
          v = V(q);
        const roofGap = g.world.roofs[q] == null,
          sea = wet(k);
        if (roofGap && k !== 'h') {
          const lot = g.lotAt(q);
          if (lot) {
            // A ruin can be entirely open. Scatter a few puddles but still flag
            // storage, the player's square and any gap under the pointer.
            const sample = !g.isOpenRoof(lot) || a % 53 === 0;
            // A pitched tent shields the floor but doesn't repair the gap.
            if (sample && !soundTent(g.get(q))) leakFloor(c, u, v, rainy, snow, 1 - dark);
            if (sample || q === p || q === inspected || g.get(q)?.items) leaks.push(q);
          }
        }
        const fine = stride === 1 || range(p, q) <= 12;
        if (sea) {
          if (g.world.ground[q] === 'u') rect(c, '#276c70af', u - 16, v - 16, 32, 32);
          for (let n = 0; n < (fine ? 3 : 1); n++) {
            const l = (a >> (n * 4)) & 15,
              m = (a >> (n * 3)) & 7;
            const z = (time * (storm ? 0.78 : 0.5) + (a & 1023) / 1024 + n * 0.3) % 1;
            const crest = z > 0.4 && z < 0.68,
              X = u - 14 + l + 5 * z,
              Y = v - 14 + n * 9 + m,
              width = Math.floor(2 + Math.sin(z * 3.14) * 8);
            rect(c, crest ? '#b2d4b3' : '#93c7b067', X, Y, width, 1);
            if (!reduced && stride === 1 && n === 1 && crest && ((a >>> 24) & 7) < (storm ? 3 : 1)) {
              const flight = (z - 0.4) / 0.28;
              const lift = flight * (1 - flight) * (storm ? 21 : 12);
              rect(c, '#d6f6ede6', X + 5 - flight * 4, Y - lift, 1, 1);
              rect(c, '#bde3d9dc', X + 7 - flight, Y - lift * 0.62, 1, 1);
            }
            if (gold && crest && fine) {
              c.globalAlpha = gold;
              rect(c, east > west ? '#fff1ae' : '#ffbc70', X, Y, width, 1);
              c.globalAlpha = 1;
            }
          }
        } else if (k === 't') {
          if (fine) poisonMist(c, u, v, a, time, stride === 1 && !reduced);
          rect(c, '#d4e67b', u - 2, v, 5, 2);
        }
        if (coastFeature(g.world, s.coast, q)) CoastLife.draw(c, g, q, u, v, time);
        if (
          rainy &&
          roofGap &&
          (fine || a % 11 === 0) &&
          u > -16 &&
          v > -16 &&
          u < w + 16 &&
          v < h + 16 &&
          !covered(g.get(q))
        )
          wetSurface(c, k, u, v, a, time, sea, storm);
      }
      for (const q of kerbs) {
        if (!Landmarks.lit(g, q)) continue;
        const north = x(q) % 5 === 0 && g.world.ground[q - W] !== 'r',
          u = U(q) - (north ? 0 : 12),
          v = V(q) - (north ? 11 : 0);
        rect(c, '#172831', u - 4, v - 6, 8, 10);
        rect(c, '#81928b', u - 3, v - 5, 6, 8);
        rect(c, '#393d3c', u - 3, v - 2, 6, 3);
        rect(c, dark ? '#ffce66' : '#d8b06b', u - 3, v - 5, 6, 4);
        rect(c, '#fff8ce', u - 2, v - 5, 4, 2);
        if (dark) lights.push([u, v - 4, false]);
      }
      if (gold && trees.length) {
        c.save();
        c.translate(-L, -T);
        c.clip(sky);
        c.translate(L, T);
        for (const side of [true, false]) {
          const strength = side ? east : west;
          if (!strength) continue;
          c.globalAlpha = strength;
          for (const q of trees)
            c.drawImage(treeShadow(canopy(g.world, q, hash(q)), side), U(q) - 90, V(q) - 4);
        }
        c.restore();
      }
      const dot = Math.max(2, stride);
      for (const q of route) rect(c, '#ffe89dbe', U(q) - dot, V(q) - dot, 2 * dot, 2 * dot);
      for (const b of s.beasts) {
        if (b.hp <= 0 || !sight.mask[b.p] || x(b.p) < u0 || x(b.p) > u1 || y(b.p) < v0 || y(b.p) > v1)
          continue;
        if (!this.ai.has(b)) this.ai.set(b, {});
        const a = this.ai.get(b);
        this.smooth(a, b.p, t, 0.16);
        actors[b.p] = [b, a];
      }
      const crew = new Map();
      if (typeof Coop !== 'undefined' && Coop.active) {
        this.peers ??= new Map();
        for (const a of Coop.players) {
          if (a.id === Coop.id || !sight.mask[a.p]) continue;
          if (!this.peers.has(a.id)) this.peers.set(a.id, {});
          const r = this.peers.get(a.id);
          this.smooth(r, a.p, t, reduced ? 0.001 : 0.17);
          crew.set(a.p, { a, r });
        }
      }
      for (const q of props) {
        const i = x(q),
          j = y(q);
        if (i < u0 || i > u1 || j < v0 || j > v1) continue;
        const occupied = dusk?.p === q && (dusk.tent || night.t >= 0.69);
        const f = occupied ? dusk.bedding : dusk?.lights.get(q) || g.get(q),
          k = g.groundAt(q),
          u = U(q),
          v = V(q),
          a = hash(q),
          fade = i === x(focusTile) && j > y(focusTile) && j <= y(focusTile) + 2;
        if (fade) c.globalAlpha = 0.46;
        const trim = g.world.trim[q];
        if (trim && !f && !yardMarks.has(trim)) {
          if (trim !== 'rug' && trim !== 'reeds' && trim !== 'pallet' && trim !== 'plank' && range(p, q) <= 1)
            c.globalAlpha = 0.42;
          Props.draw(c, trim, u, v, trim === 'flag' ? Math.floor(time * 5) : a);
          c.globalAlpha = 1;
        }
        if (k === 'h') wall(c, g, q, u - 16, v - 16, dark, windows);
        const lot = g.lotAt(q),
          room = lot && s.bases[lot.key];
        if (emblems[lot?.emblem] && lot.gates.includes(q)) {
          c.save();
          c.translate(u, v);
          if (i === lot.X || i === lot.X + lot.width - 1) c.rotate(Math.PI / 2);
          c.drawImage(landmark(lot.emblem, 'gate'), -16, -16);
          if (lot.service && Landmarks.online(g, lot.service)) {
            for (const dx of [-15, 11]) rect(c, '#ffefb0', dx, -10, 4, 4);
            if (dark) lights.push([u, v, false]);
          }
          c.restore();
        }
        if (room?.shutters && lot.gates.includes(q)) gate(c, lot, q, u, v, range(p, q) <= 1);
        if (room?.stove && lot.flue === q) {
          const lit = room.heatUntil > minute;
          roomStove(c, u, v, lit, time);
          if (lit) lights.push([u, v - 6, true]);
        }
        if (f && !(job?.assemble && job.p === q)) {
          if (f.k === 'trader' || f.vendor != null) Props.draw(c, f.k, u, v, f.vendor ?? (f.s >> 2));
          else if (f.k === 'service') {
            const online = serviceCounter(c, g, q, f.place, u, v, time);
            if (online && dark) lights.push([u, v - 6, false]);
          } else if (f.k === 'terminal' || f.k === 'logs') {
            const powered = f.k === 'terminal' && lot?.service && Landmarks.online(g, lot.service);
            Locals.fitting(c, f.k, u, v, powered);
          } else if (['tree', 'bush', 'rock'].includes(f.k)) {
            if (f.k !== 'tree' || !f.last || s.t - f.last >= 5760)
              c.drawImage(
                natural(
                  f.k,
                  f.k === 'tree' ? canopy(g.world, q, a) : f.last && s.t - f.last < 2160 ? 6 : a % 6,
                  season === 1 && g.world.roofs[q] == null
                ),
                u - 48,
                v - 91
              );
            else Props.draw(c, 'post', u, v, a);
          } else if (f.k === 'solar' || f.k === 'windmill') {
            const output = Almanac.generation(f, climate);
            const spin = f.k === 'windmill' && output && !reduced ? Math.floor(time * Math.min(10, 3 * output)) : 0;
            Props.draw(c, f.k, u, v, spin, !output);
          } else if (f.k === 'relay') {
            Props.draw(c, 'relay', u, v, 0, !g.radioOn(q));
          } else if (f.northRun) {
            dispatchBox(c, u, v);
          } else if (['pile', 'bag', 'corpse'].includes(f.k)) {
            Icons.draw(c, f.k === 'bag' ? 'pack' : f.k === 'corpse' ? 'bone' : f.items[0], u - 16, v - 20);
          } else fixture(c, f, u, v, a, time, minute, !dusk && q === p && sheltered ? g.appearance() : null, !reduced);
          const lit = f.action === 'fire' && f.fireUntil > minute;
          if (lit && f.k === 'fire' && !reduced && stride === 1 && live(q - W))
            embers(c, u, v - 13, a, time, g.world.roofs[q] == null ? climate.wind : 0);
          if (lit || f.k === 'lamp' || (f.k === 'heater' && f.active) || f.k === 'trader')
            lights.push([u, v - (f.k === 'lamp' ? 41 : 9), lit]);
          if (f.up && !night) badge(c, u - 9, v - 12, '#80ddb3', 3, 'dot');
          if (!night && interactive(f) && (!f.decor || hints || q === inspected)) {
            const done = f.action === 'trade' && s.standing[f.s >> 2] > 0;
            let col = done
              ? '#9edf77'
              : f.action === 'trade' || f.k === 'bag'
                ? '#ff8240'
                : f.action
                  ? '#94ded4'
                  : f.lock
                    ? '#ee8558'
                    : '#ffd473';
            if (f.items && !f.items.length && !f.action) col = '#788477';
            if (
              (hints ||
                q === inspected ||
                range(p, q) <= 1 ||
                (f.first && !f.items) ||
                f.action === 'trade' ||
                f.action === 'service' ||
                f.k === 'bag') &&
              (!['tree', 'rock'].includes(f.k) || hints || q === inspected)
            ) {
              const big = f.lock || f.action === 'trade' || (f.first && !f.items);
              marks.push([
                u + (f.k === 'service' ? 13 : 10),
                v -
                  (f.k === 'tree' ? 29 : f.k === 'service' ? 25 : 17) +
                  Math.floor(Math.sin(time * 3 + (a % 8))),
                col,
                big ? 4 : 3,
                f.lock ? 'key' : big ? 'cross' : f.action ? 'dot' : '',
              ]);
            }
          }
        }
        if (fade) c.globalAlpha = 1;
        if (room || f?.quilt || HomeLife.capacity(f) || (!f && g.wetTracks.length && range(p, q) < 11))
          HomeLife.draw(c, g, q, u, v, time, lights, true, minute, f);
        if (room?.aerial || Restoration.occupies(g, q)) Restoration.draw(c, g, q, u, v, time);
        if (g.harbourPositions.has(q)) HistoryBook.draw(c, g, q, u, v, time, lights);
        if (actors[q]) {
          const [b, r] = actors[q],
            X = Math.round(r.u * 32 + 16) - L,
            Y = Math.round(r.v * 32 + 16) - T;
          Actors.animal(
            c,
            X,
            Y,
            b.type,
            r.dir >= 0 ? r.dir : 2,
            time,
            r.moving,
            this.enemy === b && t - this.hit < 0.14
          );
          if (this.alerts?.has(b.p)) {
            const pulse = reduced ? 1 : Math.round(1 + Math.sin(time * 5));
            const r = 13 + pulse;
            for (const dx of [-1, 1])
              for (const dy of [-1, 1]) {
                const i = X + dx * r,
                  j = Y - 9 + dy * r;
                rect(c, '#3f161b', i - (dx > 0 ? 7 : 1), j - 1, 10, 4);
                rect(c, '#3f161b', i - 1, j - (dy > 0 ? 7 : 1), 4, 10);
                rect(c, '#ff433a', i - (dx > 0 ? 6 : 0), j, 8, 2);
                rect(c, '#ff433a', i, j - (dy > 0 ? 6 : 0), 2, 8);
              }
            rect(c, '#ff5542', X - 1, Y - 34 - pulse, 3, 6);
            rect(c, '#ff5542', X - 1, Y - 26 - pulse, 3, 2);
          }
          if (b.anger || b.hp < b.max) {
            rect(c, '#142021', X - 12, Y - 23, 24, 4);
            rect(c, '#ec714c', X - 11, Y - 22, Math.ceil((22 * b.hp) / b.max), 2);
          }
        }
        if (q === trader?.p) {
          const r = (this.traderPose ??= {});
          this.smooth(r, q, t, reduced ? 0.001 : 0.21);
          const offset = q === p || crew.has(q) ? -11 : 0;
          const foot = (i + j) % 2 ? 1 : -1;
          const step = !reduced && r.moving && r.dir >= 0 ? foot : 0;
          Locals.trader(c, r.u * tile + 16 - L + offset, r.v * tile + 16 - T, time, step);
        }
        if (crew.has(q)) {
          const { a, r } = crew.get(q);
          const X = Math.round(r.u * tile + 16) - L + (q === p ? 10 : 0),
            Y = Math.round(r.v * tile + 16) - T;
          if (k === 'w') Props.draw(c, 'dinghy', X, Y + 2, 0);
          const gesture = sneeze(r, t, a.ill && a.state === 'Online', false, reduced);
          Actors.player(c, X, Y, a.dir, time, !reduced && r.moving, a.hand, false, false, a, gesture);
          if (!reduced) coatDrip(c, r, a.moisture, a.dir, X, Y, L, T, time);
          // A label one tile south would cover the sleeper at close range.
          if (!night) {
            c.save();
            c.font = 'bold 10px sans-serif';
            c.textAlign = 'center';
            const label = a.name + (a.state === 'Resting' ? ' · z' : '');
            const width = Math.min(116, Math.ceil(c.measureText(label).width)) + 10;
            rect(c, '#0b2023e6', X - Math.floor(width / 2), Y - 45, width, 14);
            c.fillStyle = '#91f5d4';
            c.fillText(label, X, Y - 35, 106);
            c.restore();
          }
        }
        if (q === dusk?.p) Bedtime.occupant(c, night, u, v, f.variant ?? a, occupied);
        if (dusk) continue;
        if (q === p && sheltered) {
          if (g.burningTorch()) lights.push([u - 4, v, true]);
          if (s.stealth) rect(c, '#a1ddd1', u - 4, v - 19, 8, 2);
        } else if (q === p && !job) {
          const X = Math.round(cx) - L,
            Y = Math.round(cy) - T;
          if (k === 'w' && !Restoration.boat(g)) Props.draw(c, 'dinghy', X, Y + 2, 0);
          const hauling = s.haul;
          let load = null;
          if (hauling && (this.build !== 'relocate' || aim < 0)) {
            let trail = hauling.trail ?? hauling.source;
            if (trail == null || range(p, trail) !== 1) trail = p - Coast.directions[s.dir];
            if (this.dragged?.haul !== hauling) this.dragged = { haul: hauling };
            this.smooth(this.dragged, trail, t, reduced ? 0.001 : 0.13);
            load = {
              source: hauling.source,
              f: hauling.object,
              u: Math.round(this.dragged.u * tile + 16) - L,
              v: Math.round(this.dragged.v * tile + 16) - T,
            };
            if (load.v <= Y) tow(c, load, X, Y, s.dir, time, s.t, hero.moving, reduced);
          } else this.dragged = null;
          const hand = g.equipped('hand')?.i;
          const gesture = sneeze(hero, t, s.sick > 0 && !load, true, reduced);
          const tip = Actors.player(
            c,
            X,
            Y,
            s.dir,
            time,
            !reduced && hero.moving,
            hand,
            t - this.hurt < 0.18,
            !!load,
            g.appearance(),
            gesture
          );
          if (!reduced) coatDrip(c, hero, g.moisture(), s.dir, X, Y, L, T, time);
          if (load && load.v > Y) tow(c, load, X, Y, s.dir, time, s.t, hero.moving, reduced);
          if (tip && g.burningTorch()) {
            torch = tip;
            const wind = g.inside ? 0 : climate.wind;
            pitchFlame(c, tip, time, Math.floor(wind / 2));
            if (!reduced && stride === 1) embers(c, tip.x, tip.y - 7, 17, time, wind, true);
          }
          if (k === 'm') rect(c, '#90e0da88', X - 10, Y + 5, 21, 3);
          if (!reduced && !gesture && temp <= 3 && !g.inside && s.dir !== 0) {
            const phase = (time % 3) / 1.35;
            if (phase < 1) {
              const dx = s.dir === 1 ? 1 : -1,
                u = X + dx * (5 + phase * 10),
                v = Y - 18 - phase * 8;
              rect(c, phase < 0.58 ? '#ecf8ff88' : '#ecf8ff48', u - 2, v, 3 + Math.floor(phase * 4), 2);
              if (phase > 0.2) rect(c, '#d7e6ee43', u - 1, v - 2, 4, 2);
            }
          }
          if (s.stealth) rect(c, '#a1ddd1', X - 4, Y - 37, 8, 2);
        }
      }
      if (dark < 1 && !reduced && weather === 'clear') {
        c.globalAlpha = 1 - dark;
        // Moving cloud shadow and occasional gull shadows over the coastal strip.
        const a = ((time * 9 + 40) % (w + 370)) - 160;
        glow(c, a, h * 0.14, 177, '#14292f25');
        if (y(p) > 94)
          for (let i = 0; i < 4; i++) {
            const u = ((time * 35 + i * 43) % (w + 420)) - 193,
              v = h * 0.27 + Math.sin(time * 0.4 + i) * 16 + i * 13;
            const j = Math.round(Math.cos(time * 3 + i) * 3);
            line(c, '#14252a75', u - 6, v + j, u, v, 2);
            line(c, '#14252a75', u + 6, v + j, u, v, 2);
          }
        c.globalAlpha = 1;
      }
      if (gold) {
        if (east) {
          c.globalAlpha = east;
          rect(c, this.east, 0, 0, w, h);
        }
        if (west) {
          c.globalAlpha = west;
          rect(c, this.west, 0, 0, w, h);
        }
        c.globalAlpha = 1;
      }
      if (rainy || snow) {
        c.save();
        c.translate(-L, -T);
        c.fillStyle = storm ? '#0a2a426a' : rainy ? '#153c5340' : '#93b7cf2a';
        c.fill(sky);
        c.restore();
      }
      if (dark) {
        // Survey range changes on the hour. Let the penumbra contract only
        // after twilight, reaching the actual sight radius at full dark.
        const radius = (10 + (Math.max(4, sight.r) - 10) * smoothstep(0.5, 1, dark)) * tile;
        const shade = c.createRadialGradient(w / 2, h * 0.53, 12, w / 2, h * 0.53, radius);
        shade.addColorStop(0, '#0614312f');
        shade.addColorStop(0.6, '#03132d67');
        shade.addColorStop(1, '#030d2088');
        c.globalAlpha = dark;
        rect(c, shade, 0, 0, w, h);
        c.globalAlpha = 1;
      }
      c.globalCompositeOperation = 'lighter';
      // Warm light stops at the four walls and falls off from the flue.
      for (const [key, room] of Object.entries(s.bases)) {
        const lot = g.world.lots[key];
        if (
          room.heatUntil > minute &&
          live(lot.flue) &&
          lot.X <= u1 &&
          lot.Y <= v1 &&
          lot.X + lot.width >= u0 &&
          lot.Y + lot.height >= v0
        ) {
          c.save();
          c.beginPath();
          c.rect(lot.X * tile - L, lot.Y * tile - T - 12, lot.width * tile, lot.height * tile + 12);
          c.clip();
          c.globalAlpha = 0.27 + 0.73 * dark;
          glow(c, U(lot.flue), V(lot.flue) + 32, tile * lot.height, '#f28a394a');
          c.restore();
        }
      }
      for (const [u, v, side, strength] of windows) windowSpill(c, u, v, side, dark * strength);
      for (const [u, v, fire] of lights) {
        if (!fire && !dark) continue;
        c.globalAlpha = fire ? 1 : dark;
        glow(c, u, v, 38 + 53 * dark, fire ? '#ff740e73' : '#f4b65360');
      }
      c.globalAlpha = 1;
      if (torch) {
        const pulse = 1 + 0.04 * Math.sin(time * 11) + 0.03 * Math.sin(time * 21);
        c.globalAlpha = 0.76 + 0.24 * dark;
        glow(c, torch.x, torch.y - 3, (29 + 51 * dark) * pulse, '#ff88204b');
        c.globalAlpha = 1;
      }
      c.globalCompositeOperation = 'source-over';
      if (sky && weather === 'fog') {
        c.save();
        c.translate(-L, -T);
        c.clip(sky);
        c.translate(L, T);
        seaFog(c, w, h, time, dark);
        c.restore();
      } else if (rainy || snow) {
        precipitation(c, weather, time, reduced, g.world, sight.mask, night?.left ?? L,
          night?.top ?? T, night ? (w - 2) / this.el.width : stride);
      }
      if (!this.vignette) {
        const shadow = c.createRadialGradient(
          w / 2,
          h * 0.51,
          h * 0.18,
          w / 2,
          h * 0.51,
          Math.max(w, h) * 0.62
        );
        shadow.addColorStop(0, '#141b1900');
        shadow.addColorStop(1, '#07182185');
        this.vignette = shadow;
      }
      c.fillStyle = this.vignette;
      c.fillRect(0, 0, w, h);
      if (night) {
        Bedtime.shade(c, night, w, h, U(focusTile), V(focusTile), lights);
        return;
      }
      if (job) {
        Work.paint(c, job, U(job.p), V(job.p), time, fixture);
        return;
      }
      // Draw placement marks above the walls as well as on empty floors.
      if (this.build) {
        for (const q of this.buildTiles) {
          if (!sight.mask[q]) continue;
          const u = U(q),
            v = V(q);
          rect(c, '#9cecb739', u - 15, v - 15, 30, 30);
          c.strokeStyle = '#98dfbc';
          c.lineWidth = 1;
          c.strokeRect(u - 14.5, v - 14.5, 29, 29);
          rect(c, '#d5f2d7', u - 3, v, 7, 1);
          rect(c, '#d5f2d7', u, v - 3, 1, 7);
        }
      }
      if (this.build && this.canPlace(aim)) this.placement(aim, U, V, time);
      else if (this.build === 'relocate' && s.haul && aim >= 0) {
        // Keep the object attached to the pointer across blocked floor space.
        c.save();
        c.globalAlpha = 0.36;
        fixture(c, s.haul.object, U(aim), V(aim), hash(s.haul.source), time, s.t);
        c.restore();
      }
      if (this.dropTarget != null && s.haul) {
        const q = this.dropTarget;
        c.save();
        c.globalAlpha = 0.58;
        fixture(c, s.haul.object, U(q), V(q), hash(q), time, s.t);
        c.restore();
        c.strokeStyle = '#fee09b';
        c.strokeRect(U(q) - 15.5, V(q) - 15.5, 31, 31);
      }
      for (const q of leaks) {
        const offset = q === p || actors[q] || g.get(q) ? 10 : 0;
        leakMark(c, U(q) - offset, V(q), hash(q), time, rainy, storm, snow);
      }
      if (aim >= 0) {
        // Bracket the actual square above the weather and night shading.
        const colour = this.build ? (this.canPlace(aim) ? '#bbec93' : '#ec6745') : '#ffda93';
        c.save();
        c.strokeStyle = colour + '77';
        c.lineWidth = stride;
        const left = U(aim) - 16,
          top = V(aim) - 16,
          length = Math.max(7, 2 * stride);
        c.strokeRect(left + stride / 2, top + stride / 2, 32 - stride, 32 - stride);
        for (let dx = 0; dx < 2; dx++)
          for (let dy = 0; dy < 2; dy++) {
            rect(c, colour, left + dx * (32 - length), top + dy * (32 - stride), length, stride);
            rect(c, colour, left + dx * (32 - stride), top + dy * (32 - length), stride, length);
          }
        c.restore();
      }
      for (const args of marks) badge(c, ...args);
      if (s.pin != null) {
        const dx = U(s.pin) - w / 2,
          dy = V(s.pin) - h / 2,
          r = Math.min(1, (w / 2 - 21 * stride) / Math.abs(dx), (h / 2 - 27 * stride) / Math.abs(dy));
        const u = w / 2 + dx * r,
          v = h / 2 + dy * r;
        c.save();
        c.translate(u, v);
        c.scale(stride, stride);
        badge(c, 0, 0, '#ff8547', 5, 'dot');
        c.restore();
        if (r < 1)
          line(c, '#fff1ca', u, v, u + (dx / Math.hypot(dx, dy)) * 10, v + (dy / Math.hypot(dx, dy)) * 10, 2);
      }
      if (!reduced && t - this.hurt < 0.3) rect(c, '#ad2d223d', 0, 0, w, h);
    }
  }
  function atlas(cv, g, local = false, terrainOnly = false) {
    const c = cv.getContext('2d'),
      H = g.world.height,
      s = g.s;
    const mask = g.sight().mask;
    const scale = local ? 3 : 2;
    const cx = local ? x(s.p) - Math.floor(cv.width / 6) : 0,
      cy = local ? y(s.p) - Math.floor(cv.height / 6) : 0;
    c.fillStyle = '#192d31';
    c.fillRect(0, 0, cv.width, cv.height);
    const X = (q) => (x(q) - cx) * scale + 1,
      Y = (q) => (y(q) - cy) * scale + 1;
    for (let j = Math.max(0, cy); j < Math.min(H, cy + cv.height / scale); j++)
      for (let i = Math.max(0, cx); i < Math.min(W, cx + cv.width / scale); i++) {
        const p = id(i, j);
        if (!mask[p]) continue;
        const k = g.groundAt(p),
          f = g.get(p);
        const colour =
          f?.k === 'tree'
            ? '#345545'
            : k === 'h'
              ? g.world.landUse?.[p] === 1
                ? '#99b6b3'
                : g.world.landUse?.[p] === 2
                  ? '#e4af80'
                  : '#dec791'
              : k === 'r' || k === 'b'
                ? '#bba885'
                : palette(g.world, p)[k];
        rect(c, colour, (i - cx) * scale, (j - cy) * scale, scale, scale);
      }
    c.globalAlpha = 1;
    if (!local)
      for (let i = 0; i < 7; i++) {
        if (i && g.world.borders) {
          const border = g.world.borders[i - 1];
          for (let j = 0; j < H; j++) rect(c, '#0a1b235c', border[j] * scale, j * scale, 2, scale);
        } else rect(c, '#0a1b235c', i * Coast.SX * scale, 0, 2, cv.height);
        if (terrainOnly) continue;
        rect(c, '#152629cf', i * 208 + 2, 2, 204, 34);
        c.fillStyle = '#f4edcf';
        c.font = '19px Mono';
        c.textAlign = 'center';
        c.fillText(Tales.districts[i], i * 208 + 104, 25);
      }
    if (!terrainOnly) atlasMarks(c, g, local, X, Y);
  }
  // At street scale use survey symbols contained in a single square. World
  // textures can borrow colour from adjacent tiles, including unseen ones,
  // so the chart has its own transparent, tile-local screen of ink.
  function chartHatch(k, variant) {
    const key = 'atlas:' + k + variant;
    if (sprites.has(key)) return sprites.get(key);
    const image = makeCanvas(32, 32),
      c = image.getContext('2d');
    const dark = '#18333552',
      light = '#ffedba4d';
    const rng = rand(hash(k.charCodeAt(0) * 97 + variant));
    const roll = (n) => Math.floor(rng() * n);
    if (wet(k)) {
      for (let n = 0; n < (k === 'm' ? 4 : 2); n++) {
        const i = roll(20) + 2,
          j = n * 7 + roll(4) + 3;
        rect(c, k === 'm' ? '#b1ece1a6' : '#85c9c766', i, j, 7, 1);
        rect(c, '#112e3b66', i + 3, j + 2, 7, 1);
      }
    } else if (k === 'b' || k === 'f' || k === 'h') {
      for (let j = 0; j < 32; j += 8) {
        rect(c, dark, 0, j, 32, 1);
        rect(c, light, 0, j + 1, 32, 1);
        if (k === 'h') {
          const off = j % 16 ? 8 : 0;
          for (let i = off; i < 32; i += 16) rect(c, dark, i, j, 1, 8);
        } else if (k === 'b') {
          for (const i of [3, 27]) rect(c, '#3b3329a1', i, j + 3, 2, 2);
        } else rect(c, '#43271836', roll(27), j + 4, 5, 1);
      }
    } else if (k === 'j' || k === 't') {
      const ink = k === 'j' ? '#ffae64' : '#dcf18a';
      rect(c, '#222d3388', 0, 0, 32, 32);
      for (let j = -24; j < 32; j += 8) line(c, ink + '55', j, 32, j + 32, 0, 2);
      c.beginPath();
      c.moveTo(16, 5);
      c.lineTo(28, 26);
      c.lineTo(4, 26);
      c.closePath();
      c.fillStyle = '#253030';
      c.fill();
      c.strokeStyle = ink;
      c.lineWidth = 2;
      c.stroke();
      rect(c, ink, 15, 13, 3, 6);
      rect(c, ink, 15, 21, 3, 3);
    } else {
      for (let n = 0; n < 10; n++) rect(c, n & 1 ? light : dark, roll(30), roll(32), 1 + roll(3), 1);
      if (k === 'g' || k === 'a') {
        for (let n = 0; n < (k === 'a' ? 4 : 1); n++) {
          const i = 4 + roll(23),
            j = 3 + roll(26);
          line(c, dark, i - 2, j - 2, i, j);
          line(c, dark, i, j, i + 2, j - 2);
          rect(c, light, i, j - 3, 1, 2);
        }
      }
    }
    sprites.set(key, image);
    return image;
  }
  function chartFixture(c, g, p, f, u, v, scale) {
    const k = f.k,
      a = hash(p);
    if (k === 'tree' && (!f.last || g.s.t - f.last >= 5760)) {
      c.drawImage(natural(k, canopy(g.world, p, a)), u, v, scale, scale);
      return;
    }
    if (k === 'rock' || k === 'bush') {
      const variant = f.last && g.s.t - f.last < 2160 ? 6 : a % 6;
      c.drawImage(natural(k, variant), 26, 62, 44, 44, u, v, scale, scale);
      return;
    }
    c.save();
    c.beginPath();
    c.rect(u, v, scale, scale);
    c.clip();
    const size = ['windmill', 'relay', 'lamp', 'turbine'].includes(k) ? 80 : 48;
    c.translate(u + scale / 2, v + scale * (1 - 16 / size));
    c.scale(scale / size, scale / size);
    if (k === 'creel' || k === 'tidepost') CoastLife.gearArt(c, k, 0, -4, 0, f.due <= g.s.t);
    else if (k === 'service') serviceCounter(c, g, p, f.place, 0, 0, 0);
    else if (k === 'terminal' || k === 'logs') {
      const site = g.lotAt(p)?.service;
      Locals.fitting(c, k, 0, 0, k === 'terminal' && site && Landmarks.online(g, site));
    } else if (k === 'tree') Props.draw(c, 'post', 0, 0, a);
    else if (k === 'trader' || f.vendor != null) Props.draw(c, k, 0, 0, f.vendor ?? (f.s >> 2));
    else if (k === 'relay') Props.draw(c, 'relay', 0, 0, 0, !g.radioOn(p));
    else if (f.northRun) dispatchBox(c, 0, 0);
    else if (k === 'pile' || k === 'bag' || k === 'corpse')
      Icons.draw(c, k === 'bag' ? 'pack' : k === 'corpse' ? 'bone' : f.items?.[0] || 'scrap', -16, -24);
    else fixture(c, f, 0, 0, a, 0, g.s.t);
    c.restore();
  }

  // Retain one transparent viewport per open chart, never a magnified
  // copy of the whole world. Pencil strokes can redraw without surveying
  // the same tiles again. Closing the chart releases its backing store.
  const detailLayers = new WeakMap();
  function atlasDetail(ctx, g, left, top, scale, width, height) {
    if (scale < 7) return;
    const cv = ctx.canvas;
    const key = [left, top, scale, width, height, g.sight().revision, g.objectRevision, g.s.t].join('/');
    let layer = detailLayers.get(cv);
    if (!layer || layer.image.width !== cv.width || layer.image.height !== cv.height) {
      layer = { image: makeCanvas(cv.width, cv.height) };
      detailLayers.set(cv, layer);
    }
    if (layer.key !== key) {
      const c = layer.image.getContext('2d');
      c.setTransform(cv.width / width, 0, 0, cv.height / height, 0, 0);
      c.clearRect(0, 0, width, height);
      c.imageSmoothingEnabled = scale < 32;
      const mask = g.sight().mask;
      const large = scale >= 18;
      const x0 = Math.max(0, Math.floor(-left / scale)),
        x1 = Math.min(W, Math.ceil((width - left) / scale));
      const y0 = Math.max(0, Math.floor(-top / scale)),
        y1 = Math.min(g.world.height, Math.ceil((height - top) / scale));
      for (let j = y0; j < y1; j++)
        for (let i = x0; i < x1; i++) {
          const p = id(i, j);
          if (!mask[p]) continue;
          const k = g.groundAt(p),
            f = g.get(p);
          const u = left + i * scale,
            v = top + j * scale;
          if (large && f?.k === 'tree') {
            c.fillStyle = palette(g.world, p)[k];
            c.fillRect(u, v, scale, scale);
          }
          if (large || k === 'j' || k === 't' || k === 'm' || k === 'b')
            c.drawImage(chartHatch(k, hash(p) & 3), u, v, scale, scale);
          if (k === 'r') {
            const lanes = g.world.roadLines?.[p];
            c.fillStyle = '#f9e9b9';
            if (lanes & 1) c.fillRect(u + scale * 0.18, v + scale * 0.46, scale * 0.64, scale * 0.08);
            if (lanes & 2) c.fillRect(u + scale * 0.46, v + scale * 0.18, scale * 0.08, scale * 0.64);
          }
          const lot = g.lotAt(p);
          if (lot?.gates.includes(p) && k !== 'h') {
            const side = i === lot.X || i === lot.X + lot.width - 1;
            c.fillStyle = '#132e31';
            for (const edge of [0, 0.78])
              c.fillRect(
                u + scale * (side ? 0.08 : edge),
                v + scale * (side ? edge : 0.08),
                scale * (side ? 0.84 : 0.22),
                scale * (side ? 0.22 : 0.84)
              );
          }
          if (large) {
            c.fillStyle = '#0b202c42';
            c.fillRect(u, v, scale, 1);
            c.fillRect(u, v, 1, scale);
            if (f) chartFixture(c, g, p, f, u, v, scale);
            else if (g.s.coast.pots[p])
              chartFixture(c, g, p, { k: 'creel', due: g.s.coast.pots[p].due }, u, v, scale);
            else if (g.s.coast.posts[p]) chartFixture(c, g, p, { k: 'tidepost' }, u, v, scale);
            else if (g.world.trim[p] === 'pallet') chartFixture(c, g, p, { k: 'pallet' }, u, v, scale);
          } else if (f && !['tree', 'rock', 'bush'].includes(f.k)) {
            const tone = f.lock ? '#ed8e66' : f.pool ? '#ffc975' : f.action ? '#8ecfc9' : '#25383a';
            badge(c, u + scale / 2, v + scale / 2, tone, Math.floor(scale / 4), '');
          }
        }
      layer.key = key;
    }
    ctx.drawImage(layer.image, 0, 0, width, height);
  }
  // The chart can scale its cached terrain without enlarging every symbol.
  function atlasMarks(c, g, local, X, Y) {
    const s = g.s;
    if (local) {
      for (const mark of s.chartInk?.marks || []) {
        const u = X(mark.p),
          v = Y(mark.p);
        if (u < 0 || v < 0 || u > c.canvas.width || v > c.canvas.height) continue;
        c.beginPath();
        c.arc(u, v, 3, 0, Math.PI * 2);
        c.fillStyle = ChartInk.colors[mark.color];
        c.fill();
        c.strokeStyle = '#10252b';
        c.lineWidth = 1.5;
        c.stroke();
      }
    }
    g.world.marks.forEach((p) => {
      if (g.known(p)) badge(c, X(p), Y(p), '#ff9348', local ? 4 : 10, 'cross');
    });
    for (const a of g.world.remote) {
      if (g.known(a.p) || s.explored.includes(a.n))
        badge(
          c,
          X(a.p),
          Y(a.p),
          s.explored.includes(a.n) ? '#aaeb9d' : a.island ? '#75bfc4' : '#a5aaa4',
          local ? 3 : 5,
          'dot'
        );
    }
    if (!local && g.radio()) {
      // A radio hop can span tens of thousands of pixels at street scale.
      // Batch the paths and let the canvas clip them to the viewport.
      c.beginPath();
      for (const n of g.links()) {
        if (!n.hop || n.parent == null) continue;
        c.moveTo(X(n.p), Y(n.p));
        c.lineTo(X(n.parent), Y(n.parent));
      }
      c.strokeStyle = '#78e3cc';
      c.lineWidth = 3;
      c.stroke();
    }
    if (!local) for (const note of s.archive.notes) badge(c, X(note.p), Y(note.p), '#f5d7a6', 6, 'key');
    for (const p of s.stations)
      badge(c, X(p), Y(p), g.get(p).k === 'relay' ? '#65ffe5' : '#a7ddbd', local ? 3 : 6, '');
    for (const base of Object.values(s.bases))
      badge(c, X(base.p), Y(base.p), base.shutters ? '#7adebe' : '#efb86e', local ? 4 : 8, 'key');
    badge(c, X(s.home), Y(s.home), '#bfdc98', local ? 3 : 7, 'dot');
    for (const p of s.piles) badge(c, X(p), Y(p), '#fa5643', 7, 'cross');
    if (s.pin != null) badge(c, X(s.pin), Y(s.pin), '#ff8a48', 7, 'cross');
    if (local)
      for (const b of s.beasts)
        if (b.hp && b.type !== 'hare' && g.visible(b.p)) rect(c, '#fb6f53', X(b.p) - 2, Y(b.p) - 2, 5, 5);
    if (typeof Coop !== 'undefined' && Coop.active)
      for (const a of Coop.players)
        if (a.id !== Coop.id && g.visible(a.p)) badge(c, X(a.p), Y(a.p), '#74f3cc', local ? 4 : 7, 'dot');
    const r = local ? 3 : 6;
    c.beginPath();
    c.arc(X(s.p), Y(s.p), r + 1, 0, Math.PI * 2);
    c.strokeStyle = '#092327';
    c.lineWidth = 3;
    c.stroke();
    c.fillStyle = '#fff8e4';
    c.fill();
  }
  return { Camera, here, atlas, atlasDetail, atlasMarks, interactive };
})();
