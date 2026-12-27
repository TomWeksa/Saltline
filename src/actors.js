// Saltline. A near and far walk cycle, drawn by joint, with hand-pixelled
// heads, oilskins and kit. Actors are aligned to the centre of a floor tile.
const Actors = (() => {
  'use strict';
  const sprites = new Map();
  const p = {
    '#': '#0b151c',
    K: '#15171c',
    d: '#302327',
    h: '#523232',
    H: '#80503c',
    r: '#793125',
    R: '#bf4421',
    o: '#ef641f',
    O: '#ff8a29',
    Y: '#ffb846',
    b: '#965038',
    s: '#c67a50',
    S: '#eea066',
    F: '#ffd18e',
    w: '#fff6d9',
    k: '#1a242c',
    t: '#2e393e',
    T: '#495654',
    l: '#717669',
    c: '#93a6a0',
    C: '#cde1cb',
    g: '#283635',
    m: '#4f604b',
    M: '#888f61',
    L: '#bdba7b',
    a: '#6b4736',
    B: '#aa7549',
    A: '#edb768',
    z: '#742b2a',
    Z: '#dd4931',
    f: '#e7b463',
    v: '#566576',
    V: '#778899',
    i: '#3d4551',
    u: '#655047',
    U: '#8c6651',
    q: '#b08966',
    Q: '#e1be8a',
    P: '#efa489',
  };

  // Only the fabric brush changes palette. Skin, gloves, pack, tools and
  // fire keep their own colours when drawn across a different sleeve.
  const fabrics = {
    shirt: { r: '#173641', R: '#205661', o: '#428683', O: '#78b7a3', Y: '#a6e0bb' },
    jumper: {
      r: '#544a50',
      R: '#897667',
      o: '#b9ab8a',
      O: '#e4d6b2',
      Y: '#fff2c9',
      c: '#1d5562',
      C: '#258381',
      w: '#57bb9e',
    },
    cardigan: {
      r: '#352741',
      R: '#4e3965',
      o: '#896099',
      O: '#c68eae',
      Y: '#f7c7c4',
      c: '#b9ab8a',
      C: '#e4d6b2',
      w: '#fff2c9',
    },
    poncho: { r: '#653624', R: '#a45926', o: '#d99027', O: '#f4bb39', Y: '#fce883' },
    vest: { r: '#363835', R: '#5d5b41', o: '#848359', O: '#aca775', Y: '#d6ce8c' },
  };

  // Remap just the five fabric values. The contrasting knit patterns,
  // fasteners, skin and reflective trim use their own colours.
  function dyedBrush(c, colour, original) {
    const dye = Stock.shade(colour);
    if (!dye) return brush(c, original);
    const [r, R, o, O, Y] = dye.tones;
    return brush(c, { ...original, r, R, o, O, Y });
  }

  function outfitKey(a) {
    return [
      a.body,
      a.bodyColour,
      a.head,
      a.headColour,
      a.face,
      a.faceColour,
      a.feet,
      a.feetColour,
      a.packColour === null ? '-' : a.packColour,
    ].join(':');
  }

  function brush(c, fabric) {
    function rect(x, y, w, h, colour) {
      c.fillStyle = fabric?.[colour] || p[colour] || colour;
      c.fillRect(x, y, w, h);
    }
    function dot(x, y, col) {
      rect(x, y, 1, 1, col);
    }
    function stamp(x, y, rows) {
      rows.forEach((row, j) => {
        for (let i = 0; i < row.length; i++) if (row[i] !== '.') dot(x + i, y + j, row[i]);
      });
    }
    function line(x, y, endX, endY, col, width = 1) {
      const distance = Math.max(1, Math.abs(endX - x), Math.abs(endY - y));
      const half = width >> 1;
      for (let n = 0; n <= distance; n++)
        rect(
          x + Math.round(((endX - x) * n) / distance) - half,
          y + Math.round(((endY - y) * n) / distance) - half,
          width,
          width,
          col
        );
    }
    function offset(x, draw) {
      c.save();
      c.translate(x, 0);
      draw();
      c.restore();
    }
    // The item sprite is painted between the sleeve and the closing
    // fingers. It follows the same pixel grid and facing as the wrist.
    function carry(o, x, y, sign) {
      const ml = Stock.defs[o.i]?.v || 0;
      const size = ml > 1200 ? 16 : ml > 300 ? 14 : 12;
      Icons.draw(c, o, x + sign * 3 - size / 2, y - size + 4, size / 32);
    }
    return { rect, dot, line, stamp, offset, carry };
  }

  // The active area of the frame is 32×41. Leave 16px either side of
  // the shoulders for long tools and space below the boots for the shadow.
  function frame(key, mirror, flash, build, outfit) {
    // Identical garments share frames across item serials and saves.
    const id = key + (outfit ? ':' + outfitKey(outfit) : '') + (flash ? ':hit' : '');
    if (sprites.has(id)) return sprites.get(id);
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const c = canvas.getContext('2d');
    if (flash) {
      const base = frame(key, mirror, false, build, outfit);
      c.drawImage(base, 0, 0);
      canvas.torch = base.torch;
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = '#ff8c77b0';
      c.fillRect(0, 0, 64, 64);
    } else {
      c.translate(mirror ? 48 : 16, 8);
      if (mirror) c.scale(-1, 1);
      const b = brush(c);
      if (outfit) {
        b.body = outfit.body || 'shirt';
        b.fabric = dyedBrush(c, outfit.bodyColour, fabrics[b.body]);
        if (outfit.packColour !== null) {
          const ramp = Stock.shade(outfit.packColour)?.tones;
          b.pack = ramp ? brush(c, { g: ramp[0], m: ramp[2], M: ramp[3], L: ramp[4] }) : b;
        }
        b.feet = outfit.feet;
        b.shoes = Stock.shade(outfit.feetColour)?.tones;
        b.head = outfit.head;
        if (outfit.head) b.hat = dyedBrush(c, outfit.headColour, fabrics.cardigan);
        if (outfit.face === 'mask') b.mask = dyedBrush(c, outfit.faceColour, fabrics.shirt);
      }
      build(b, c);
      // Cache the attachment point with each pose. Account for the width
      // of the reflected pixel on the west-facing sprite.
      if (b.torch) canvas.torch = { x: mirror ? 47 - b.torch.x : 16 + b.torch.x, y: 8 + b.torch.y };
    }
    // Bound the canvas pool across outfit changes and long workshop sessions.
    if (sprites.size >= 768) sprites.delete(sprites.keys().next().value);
    sprites.set(id, canvas);
    return canvas;
  }

  function shadow(b, x, y, w) {
    b.rect(x + 3, y - 3, w - 6, 7, '#06111947');
    b.rect(x, y - 2, w, 5, '#0611194d');
    b.rect(x + 2, y - 1, w - 4, 3, '#06111961');
  }

  function tool(b, id, x, y, sign) {
    const line = (a, d, e, f, col, w) => b.line(x + sign * a, y + d, x + sign * e, y + f, col, w);
    const dot = (a, d, col) => b.dot(x + sign * a, y + d, col);
    const r = (a, d, w, h, col) => b.rect(x + (sign > 0 ? a : 1 - a - w), y + d, w, h, col);
    const staff = (up, down) => {
      line(-2, down, 4, -up, '#', 3);
      line(-2, down, 4, -up, 'B');
      line(1, -2, 3, -up + 2, 'A');
    };
    switch (id) {
      case 'torch':
        line(-2, 4, 8, -16, '#', 4);
        line(-2, 4, 8, -16, 'B', 2);
        line(1, -3, 5, -11, 'A');
        line(7, -13, 9, -18, '#', 7);
        line(7, -13, 9, -18, 't', 5);
        line(5, -15, 9, -13, 'Q', 2);
        line(6, -17, 10, -15, 'B');
        line(6, -18, 10, -16, 'w');
        line(4, -12, 9, -10, 'c');
        dot(5, -12, 'w');
        dot(8, -19, 'v');
        b.torch = { x: x + sign * 9, y: y - 19 };
        break;
      case 'spanner':
        line(-1, 3, 4, -10, '#', 4);
        line(-1, 3, 4, -10, 'v', 2);
        line(-2, 3, 3, -10, 'C');
        r(2, -12, 6, 5, '#');
        r(3, -11, 4, 3, 'V');
        r(3, -13, 1, 4, 'w');
        r(6, -12, 1, 3, 'C');
        r(4, -12, 2, 3, '#');
        break;
      case 'pan':
        line(-2, 3, 5, -9, '#', 4);
        line(-2, 3, 5, -9, 'R', 2);
        line(-2, 3, 4, -8, 'O');
        r(1, -13, 10, 6, '#');
        r(3, -15, 6, 10, '#');
        r(2, -13, 8, 6, 'v');
        r(3, -14, 6, 8, 'c');
        r(3, -12, 6, 5, 't');
        r(4, -13, 4, 6, 'k');
        r(3, -14, 4, 1, 'w');
        dot(2, -12, 'C');
        break;
      case 'bat':
      case 'nailbat': {
        const nails = id === 'nailbat';
        staff(15, 4);
        line(2, -5, 6, -16, '#', 6);
        line(2, -5, 6, -16, nails ? 'a' : 'q', 4);
        line(1, -5, 5, -16, nails ? 'B' : 'Q', 3);
        line(0, -6, 4, -17, nails ? 'A' : 'w');
        line(0, -7, 4, -6, nails ? 'k' : 'v');
        line(0, -8, 4, -7, 'Z');
        if (nails) {
          for (const [a, d, u, v] of [
            [3, -11, 0, -14],
            [6, -14, 10, -16],
            [5, -9, 9, -8],
            [5, -16, 4, -20],
          ]) {
            line(a, d, u, v, '#', 2);
            line(a, d, u, v, 'C');
          }
        }
        break;
      }
      case 'shiv':
        line(-1, 3, 6, -8, '#', 3);
        line(-1, 3, 2, -3, 'Z');
        line(2, -3, 6, -8, 'C', 2);
        line(3, -3, 6, -8, 'w');
        dot(2, -6, 'V');
        r(0, -3, 3, 1, 'q');
        break;
      case 'maul':
        staff(14, 5);
        line(-1, -15, 10, -11, '#', 7);
        line(-1, -15, 10, -11, 't', 5);
        line(-1, -16, 10, -12, 'v', 3);
        line(-1, -17, 10, -13, 'C');
        line(0, -17, -1, -13, 'c');
        line(9, -13, 8, -9, 'C');
        r(3, -14, 2, 2, 'R');
        dot(3, -14, 'Y');
        break;
      case 'flail':
        staff(14, 5);
        line(4, -14, 10, -12, '#', 3);
        line(10, -12, 13, -5, '#', 3);
        line(4, -14, 10, -12, 'v');
        line(10, -12, 13, -5, 'v');
        for (const [a, d] of [
          [5, -14],
          [8, -13],
          [10, -12],
          [11, -10],
          [12, -8],
        ])
          dot(a, d, 'w');
        r(10, -6, 7, 6, '#');
        r(11, -7, 5, 8, '#');
        r(11, -5, 5, 4, 'T');
        r(12, -6, 3, 6, 'v');
        r(12, -5, 2, 1, 'C');
        line(10, -3, 8, -3, 'C');
        line(15, -5, 17, -6, 'C');
        line(15, -1, 17, 1, 'V');
        dot(13, -2, 'w');
        break;
      case 'billhook':
        staff(9, 4);
        line(3, -7, 6, -14, '#', 4);
        line(6, -14, 10, -14, '#', 4);
        line(10, -14, 11, -10, '#', 3);
        line(3, -7, 6, -14, 'v', 2);
        line(6, -14, 10, -14, 'c', 2);
        line(10, -14, 11, -10, 'w');
        line(4, -7, 7, -13, 'w');
        line(2, -7, 4, -6, 'r');
        break;
      case 'staff':
        staff(20, 11);
        r(3, -20, 3, 2, 'c');
        dot(3, -20, 'w');
        line(3, -16, 7, -11, 'r', 2);
        line(3, -16, 7, -11, 'Z');
        line(7, -11, 6, -8, 'R');
        for (const d of [-3, -5, -7]) r(0, d, 3, 1, 'Q');
        break;
      case 'catapult':
        line(-1, 3, 3, -5, '#', 4);
        line(3, -5, 1, -11, '#', 3);
        line(3, -5, 8, -9, '#', 3);
        line(-1, 3, 3, -5, 'B', 2);
        line(3, -5, 1, -11, 'A');
        line(3, -5, 8, -9, 'A');
        line(1, -11, 8, -9, 'Q');
        r(0, -11, 3, 2, 'Z');
        r(7, -10, 3, 2, 'Z');
        r(4, -11, 2, 2, 'k');
        break;
      case 'spear':
        staff(14, 8);
        line(4, -14, 6, -21, '#', 3);
        line(4, -14, 6, -21, 'C');
        line(5, -14, 6, -19, 'v');
        dot(5, -20, 'w');
        dot(4, -17, 'w');
        line(2, -14, 5, -13, 'a');
        line(2, -13, 5, -12, 'A');
        r(3, -11, 2, 1, 'r');
        break;
      case 'club':
        staff(10, 4);
        line(3, -6, 5, -12, '#', 5);
        line(3, -6, 5, -12, 'a', 3);
        line(2, -6, 4, -12, 'A');
        line(2, -8, 5, -7, 't');
        line(3, -11, 6, -10, 'c');
        r(6, -9, 3, 1, '#');
        dot(8, -9, 'C');
        r(2, -13, 1, 3, 'c');
        break;
      case 'bar':
        line(-2, 4, 5, -11, '#', 3);
        line(-2, 4, 5, -11, 'Z');
        line(5, -11, 8, -9, '#', 3);
        line(4, -11, 7, -10, 'Z');
        r(7, -10, 1, 2, 'C');
        r(-2, 4, 2, 1, 'c');
        break;
      case 'axe':
        staff(11, 4);
        line(3, -11, 8, -10, '#', 4);
        line(2, -11, 8, -10, 't', 2);
        line(2, -12, 7, -11, 'v');
        r(6, -11, 4, 6, '#');
        r(6, -10, 3, 4, 'Z');
        r(7, -10, 2, 4, 'C');
        r(8, -10, 1, 3, 'w');
        r(5, -8, 2, 2, 'z');
        r(4, -11, 1, 2, 'A');
        break;
      case 'knife':
      case 'blade': {
        const length = id === 'knife' ? 6 : 12;
        line(-1, 2, 1, -2, '#', 3);
        line(0, 1, 1, -3, 'a');
        line(1, -3, length >> 1, -length, '#', 3);
        line(1, -3, length >> 1, -length, 'c');
        line(2, -3, (length >> 1) + 1, 1 - length, 'w');
        line(0, -4, 4, -2, 'A');
        break;
      }
      case 'bow':
        // A small winch crossbow with a heavy stock and a slanted limb.
        line(-3, 2, 8, -5, '#', 4);
        line(-3, 2, 7, -5, 'a', 2);
        line(-1, 0, 7, -5, 'A');
        line(1, -1, 8, -6, 'c');
        line(-2, -8, 6, -4, '#', 2);
        line(6, -4, 8, 4, '#', 2);
        line(-2, -8, 6, -4, 'T');
        line(6, -4, 8, 4, 'v');
        line(-2, -8, 1, -1, 'C');
        line(1, -1, 8, 4, 'C');
        r(3, -5, 4, 3, '#');
        r(4, -5, 3, 2, 'B');
        r(5, -6, 2, 1, 'A');
        dot(8, -6, 'w');
        break;
    }
  }

  function boots(b, dir, pose, near, dy, planted = false) {
    const { line, rect: r, dot } = b;
    const side = dir === 1 || dir === 3,
      north = dir === 0,
      walking = pose < 8;
    const step = near ? pose : (pose + 4) & 7;
    const hip = side ? 16 : near ? 12 : 20;
    const ankle = planted
      ? near
        ? 11
        : 21
      : side
        ? 16 + (walking ? [5, 3, 0, -3, -5, -6, -2, 2][step] : near ? -2 : 2)
        : hip;
    const knee = planted
      ? (near ? 14 : 21) + dy
      : side
        ? 16 + (walking ? [2, 2, 1, -1, -1, 1, 4, 5][step] : near ? 0 : 2)
        : hip;
    const y =
      37 +
      (walking
        ? (side
            ? [0, 0, 0, 0, -1, -3, -3, -1]
            : north
              ? [0, 0, 0, 0, 0, -2, -3, -1]
              : [0, 0, 0, 0, -1, -3, -2, -1])[step]
        : 0);
    const k = 32 + (planted ? Math.round(dy / 2) : dy) + (walking && step === 6 ? -1 : 0);
    const light = side && !near ? 't' : 'T';
    line(hip, 26 + dy, knee, k, '#', 7);
    line(knee, k, ankle, y, '#', 6);
    line(hip, 26 + dy, knee, k, 'k', 5);
    line(hip - 1, 26 + dy, knee - 1, k - 1, light, 3);
    r(knee - 2, k - 2, 3, 1, 't');
    r(knee - 1, k, 3, 1, 't');
    dot(knee - 2, k - 1, 'l');
    if (b.feet === 'socks') {
      // Keep the knitted cuff at the moving knee and the toe on the floor.
      const yarn = b.shoes || ['#544a50', '#897667', '#b9ab8a', '#e4d6b2', '#fff2c9'];
      line(knee, k + 1, ankle, y, yarn[2], 4);
      line(knee - 1, k + 1, ankle - 1, y, yarn[near ? 4 : 3], 2);
      r(knee - 2, k + 1, 4, 1, '#896099');
      r(ankle - 3, y, side ? 8 : 6, 4, '#');
      r(ankle - 2, y, side ? 6 : 4, 3, yarn[1]);
      r(ankle - 1, y, 3, side ? 3 : 1, yarn[3]);
      dot(ankle + (side ? 3 : 0), y + 1, '#c68eae');
      return;
    }
    const shoe = b.shoes || ['#17202a', '#2e393e', '#495654', '#717669', '#93a6a0'];
    const tall = b.feet === 'waders' || b.feet === 'snowboots';
    const cuff = tall ? k - 1 : k + 1;
    line(knee, cuff, ankle, y, b.feet ? shoe[1] : 'k', 4);
    line(knee - 1, cuff, ankle - 1, y, b.feet ? shoe[near ? 3 : 2] : light, 2);
    r(knee - 2, cuff, 4, 1, b.feet === 'snowboots' ? 'w' : '#');
    if (tall) dot(knee + 1, cuff + 1, shoe[4]);
    const toe = !b.feet ? 'S' : b.feet === 'boots' ? 'c' : shoe[4];
    if (side) {
      r(ankle - 3, y, 7, 4, '#');
      r(ankle + 3, y + 1, 2, 3, '#');
      r(ankle - 2, y, 5, 2, b.feet ? shoe[2] : 's');
      r(ankle + 1, y, 2, 1, toe);
      dot(ankle + 3, y + 1, b.feet ? shoe[1] : 's');
    } else {
      r(ankle - 3, y, 6, 4, '#');
      r(ankle - 2, y, 4, 2, b.feet ? shoe[2] : 's');
      r(ankle - 2, y, 3, 1, north ? (b.feet ? shoe[3] : 'b') : toe);
      if (!north) r(ankle - 2, y + 2, 3, 1, b.feet ? shoe[0] : 'b');
    }
  }

  function knit(b, dir, y) {
    const f = b.fabric;
    const side = dir === 1 || dir === 3;
    // A close waist and short ribbed hem leave the hip visible as Mae steps.
    f.stamp(
      side ? 10 : 8,
      y + 12,
      side
        ? [
            '..#########..',
            '.#YOOOOoooR#.',
            '#YOoooOooRrR#',
            '#OoggOOooRrr#',
            '#oomggoOOoRr#',
            '#RooggoOooRr#',
            '.#oooggoOoRr#',
            '.#ROoooOooRr#',
            '.#OooooooRor#',
            '.#RoooOooRor#',
            '.#oRoooooRr#.',
            '.#oORooroRr#.',
            '.#RoRoooRRr#.',
            '.#OoOoOoORr#.',
            '.#Rorororro#.',
            '..#########..',
          ]
        : [
            '..############..',
            '.#YOooooooooOR#.',
            '#YOggOorrrroggR#',
            '#OomggorrrRggmR#',
            '#oommgooooRgmor#',
            '#RooagOOooRgaor#',
            '#OoocgOOooRgcoR#',
            '.#OooOOoooRooR#.',
            '.#OoooOOooRooR#.',
            '.#RooOooooRooR#.',
            '.#oOooOoooRooR#.',
            '.#oRoOoooRoooR#.',
            '.#ROooOoRoooRr#.',
            '.#OoOoOoOoOoOR#.',
            '.#RorororororR#.',
            '..############..',
          ]
    );
    if (dir === 0) return;
    if (b.body === 'cardigan') {
      const seam = side ? 21 : 16;
      f.line(seam - 1, y + 17, seam - 1, y + 26, 'r');
      f.line(seam, y + 17, seam, y + 25, 'C');
      for (let j = 18; j <= 24; j += 3) f.dot(seam - 1, y + j, 'A');
      f.line(seam - 4, y + 15, seam - 1, y + 18, 'w', 2);
      if (!side) f.line(seam + 3, y + 15, seam, y + 18, 'C', 2);
    } else if (b.body === 'jumper') {
      const start = side ? 12 : 10;
      f.rect(start, y + 21, 11, 1, 'c');
      for (let j = 0; j < 11; j++) {
        const peak = j % 2 === 1;
        f.dot(start + j, y + (peak ? 19 : 18), 'C');
        f.dot(start + j, y + (peak ? 23 : 24), 'C');
      }
    }
  }

  function hood(b, dir, y, walk) {
    if (b.body === 'cardigan' || b.body === 'jumper' || b.body === 'shirt') {
      knit(b, dir, y);
      return;
    }
    oilskin(b.fabric, dir, y, walk);
    if (b.body === 'oilcoat') {
      const side = dir === 1 || dir === 3;
      b.stamp(side ? 12 : 10, y + 13, ['.QQC....CCQ.', '.wCCQ..QCcw.', '..CwCCCCCc..', '...QCwCCQ...']);
      b.rect(10, y + 25, 12, 2, 'k');
      b.rect(side ? 20 : 15, y + 25, 3, 2, 'c');
    } else if (b.body === 'vest' && dir === 2) {
      b.stamp(11, y + 19, ['#VVVV#VVV#', '#viii#iii#', '#TiiT#TiT#', '##########']);
    }
  }

  function oilskin(b, dir, y, walk) {
    if (dir === 2) {
      b.stamp(7, y + 11, [
        '..####......####..',
        '.#YOOR######OOoR#.',
        '#YOoORrddddrROooR#',
        '#OORRBRrbbrRaBRRo#',
        '#ORgmagRrrRamggRo#',
        '#O#gmtmoaaomgg#Rr#',
        '.#oatgoOYroaagor#.',
        '.#oOaRoOYrOBROor#.',
        '.#o#c#ORYrO#c#or#.',
        '.#oRRoORYroRROor#.',
        '..#oOooOYroooRo#..',
        '..#rRoRorrrRRrr#..',
        '..#oYooOYrOoooR#..',
        '.#oRrroOYrorrRoR#.',
        '.#oORroOYrORROoR#.',
        '.#oRRooOYrORRRoR#.',
        '.#RrRooO#rRooRRr#.',
        '..###RRr#rrRR###..',
        '.....###.####.....',
      ]);
    } else if (dir === 0) {
      b.stamp(7, y + 11, [
        '...############...',
        '..#OYYOOOOOoooR#..',
        '.#OOORYOOoooRorR#.',
        '#YOoRRoRRRoRrrRoR#',
        '#OORROoooRRRrrRor#',
        '.#OoORrrrrrrroRo#.',
        '.#ooOOoooRroRoRr#.',
        '.#ooRoRrooRRoRRr#.',
        '.#OoRoRRoOooRRRr#.',
        '..#oroORORroRor#..',
        '..#OooRRoOooORr#..',
        '..#oRroRrooRroR#..',
        '.#ooORoRRRoooRoR#.',
        '.#oORORoooOoooRR#.',
        '.#OorORROooOooRr#.',
        '.#oOooROooooRoRr#.',
        '.#ORRooRRoRRRorr#.',
        '..#RrrrRrrrrrrr#..',
        '...############...',
      ]);
    } else {
      b.stamp(7, y + 11, [
        '...##########.....',
        '..#OYYOOOORRR###..',
        '.#YOooOOoRrRROoo#.',
        '.#OORORRrRRRrROOr#',
        '..#RoRramggggrr##.',
        '..#ORrgmMMmgaRRr#.',
        '..#orrgMgaaaooRr#.',
        '..#ORgggaOYOOoRr#.',
        '..#oaggoROYOOoRr#.',
        '..#oogoROOOooRor#.',
        '..#orrRooRoRooRr#.',
        '..#oarrgrrrRrrr#..',
        '..#RgaagbRaRooR#..',
        '.#oOrRoROYOOoor#..',
        '.#oRoORYOOoooRr#..',
        '.#oRRoROoRoRRRr#..',
        '#oORRooOoRRrrr#...',
        '#RrrrrRrrr####....',
        '.#########........',
      ]);
      if (walk === 2 || walk === 3 || walk === 6 || walk === 7)
        b.stamp(5, y + 27, ['.#RoO#', '#oRRr#', '.####.']);
    }
  }

  function kit(b, side, y, swing) {
    if (!b.pack) return;
    if (!side) {
      b.pack.stamp(7, y + 14, [
        '.################.',
        '#CMLmBMMMMMMBMMmg#',
        '#MMMgaLLMLMMaMmmg#',
        '#MmmgBmmmmmmBmmgg#',
        '#gmgmammmmmmagggg#',
        '.#gggBggggggBggg#.',
        '..##############..',
        '..#aMmMCmmmmMma#..',
        '..#aLLmBmMMMMma#..',
        '.##gmmmaggggmg##..',
        '.#gm##mCmmm##mg#..',
        '.#gagggaggggagm#..',
        '.##aammBmMMmam##..',
        '..#ggggaggggagg#..',
        '...############...',
      ]);
      b.stamp(7 + swing, y + 23, ['.###.', '#BAA#', '#B#B#', '#A#B#', '#B#B#', '#BaB#', '.###.']);
      b.stamp(18 + swing, y + 25, ['.###..', '#CCc##', '#clt#c', '#cTt##', '.###..']);
    } else {
      b.pack.stamp(3, y + 14, [
        '..#######.',
        '.#MLMmmmg#',
        '#MmggMMmg#',
        '#MgmMggmg#',
        '#Mgmgggmg#',
        '#gmMMMggg#',
        '.#gggggg#.',
        '..###aam#.',
        '..#Mmcgm#.',
        '.#MMmagm#.',
        '.#ggmamg#.',
        '.#gmgamg#.',
        '.#mMmBmg#.',
        '.#mggcgg#.',
        '..######..',
      ]);
      b.stamp(3 + swing, y + 23, ['.###.', '#BAa#', '#B#B#', '#B#B#', '#BaB#', '.###.']);
      b.stamp(8 + swing, y + 25, ['.###..', '#CCc##', '#clt#c', '#cTt##', '.###..']);
    }
  }

  function face(b, dir, y, blink, wind) {
    const { stamp, dot, rect: r } = b;
    const side = dir === 1 || dir === 3;
    if (dir === 2) {
      stamp(9, y, [
        '....#####.....',
        '...#hHhdd#....',
        '...#ddKKK##...',
        '..##hHHhhhd#..',
        '.#hHhdddhhdd#.',
        '.#hdhhdhhddd#.',
        '#hdhhdhhddhdd#',
        '#hddhbSSsbddd#',
        '#ddhsFSFSSsdK#',
        '#dKbhhsSshhdK#',
        '#bdbwKSSsKwbK#',
        '.#bsSSSFSSsb#.',
        '..#bsSSbSsb#..',
        '...#bsSSsb#...',
        '....#bbbb#....',
      ]);
      if (blink) {
        r(13, y + 10, 3, 1, 's');
        r(18, y + 10, 2, 1, 's');
      }
    } else {
      const x = side ? 5 : 7;
      if (side)
        stamp(x, y + 4, ['..####..', '.#hHhd#.', '#hHhddK#', '#hddhdd#', '#hdhddK#', '.#ddKK#.', '..####..']);
      const a = y + (side ? 9 : 10) + wind;
      b.line(x + 2, a - 1, x - 2, a + 2, 'K');
      r(x - 4, a + 2, 3, 1, 'd');
      dot(x - 5, a + 3, 'K');
      b.line(x + 1, a - 2, x - 2, a, 'd');
      dot(x - 3, a, 'K');
      if (side) {
        stamp(11, y + 1, [
          '....#######..',
          '..##hHHhhhd#.',
          '.#hHhhhdddh#.',
          '#hhdddhhhhhK#',
          '#ddhHHhhddhh#',
          '#hdddhddhddS#',
          '#ddhhddhbsSS#',
          '#ddddddhsFhh#',
          '#KKdbbdsSsSK#',
          '.#KbsbdsSSSF#',
          '.#KddbsSSSsb#',
          '..#KdbssSSs#.',
          '...#bbbsss#..',
          '....######...',
        ]);
        dot(21, y + 9, blink ? 's' : '#');
        dot(22, y + 9, 'S');
        dot(22, y + 10, 's');
      } else {
        stamp(10, y + 1, [
          '...######...',
          '.##hHHhhh##.',
          '#hHhhhddhhh#',
          '#hhddhHHhhK#',
          '#ddhhhhhddh#',
          '#hdddhhhddK#',
          '#dhhhdddhdd#',
          '#dddhhhhddK#',
          '#KdddhdddKK#',
          '.#KdddddKK#.',
          '..#KKKKKK#..',
          '...######...',
        ]);
        stamp(8, y + 5, ['..####..', '.#hHhd#.', '#hHhddK#', '#hdhhdK#', '#hdhddK#', '.#ddKK#.', '..####..']);
      }
    }
    // The hood, lamp strap and respirator move with the head through
    // sneezes and work poses. Keep the eye line clear in every direction.
    if (b.head === 'hood') {
      if (side) {
        b.hat.stamp(9, y - 1, [
          '....#######....',
          '..##YOOoooR##..',
          '.#YOOoooRRrR#..',
          '#OOoooRrroooo#.',
          '#OoooRrOOOOOOO#',
          '#OooRr#########',
          '#OooRr#........',
          '#OooRr#........',
          '#ooRr#.........',
          '#oRRr#.........',
          '#oRRr#.........',
          '#RRrr#.........',
          '.#RRrr#........',
          '..#rrr##.......',
        ]);
      } else {
        b.hat.stamp(8, y - 1, [
          '....########....',
          '..##YOOORooR##..',
          '.#YOOOOORoooRR#.',
          '.#OOooooRoooRR#.',
          '#OOoooooRoooRRr#',
          '#OoooooooooRRRr#',
          '#YOOOOOOOOoooRr#',
          '#orr########rrr#',
        ]);
        if (dir === 0) {
          b.hat.stamp(8, y + 6, [
            '#OooooooRoooRRr#',
            '#OooooooRoooRRr#',
            '#oooooooRoooRRr#',
            '#ooRRoooRooRRrr#',
            '.#oRRooRRoRRrr#.',
            '.#RRRRRrRRrrrr#.',
            '..#rrrrrrrrrr#..',
            '...##########...',
          ]);
        } else {
          b.hat.rect(9, y + 7, 2, 6, 'R');
          b.hat.rect(21, y + 7, 2, 6, 'r');
        }
      }
    } else if (b.head === 'lamp') {
      const x = side ? 11 : 9;
      r(x, y + 5, 14, 4, '#');
      b.hat.rect(x, y + 6, 14, 2, 'o');
      b.hat.rect(x + 1, y + 6, 6, 1, 'O');
      if (dir !== 0) {
        b.hat.stamp(side ? 20 : 13, y + 4, ['.####.', '#ORRc#', '#o#ww#', '#R#Cw#', '.####.']);
      } else r(14, y + 6, 4, 2, 'v');
    }
    if (b.mask) {
      if (side) {
        b.mask.stamp(18, y + 11, ['..#####.', '.#OoooR#', '#TToRrr#', '#CToRr#.', '.#####..']);
      } else if (dir === 2) {
        b.mask.stamp(11, y + 11, ['..######..', '.#OooooR#.', '#TToooRvv#', '#CTRrrrCv#', '.########.']);
      } else if (!b.head) b.mask.rect(10, y + 8, 12, 1, 'R');
    }
  }

  function sleeve(b, dir, pose, near, dy, hand) {
    const { line, rect: r, dot } = b.fabric;
    const side = dir === 1 || dir === 3;
    const holding = !!(side && hand);
    const cargo = hand && typeof hand === 'object' && !hand.active;
    const flex = pose === 9 && !!hand ? 1 : 0;
    const swing = (pose < 8 ? [-4, -3, 0, 2, 4, 3, 0, -2][pose] : 0) * (near ? 1 : -1);
    const sign = near ? -1 : 1;
    const shoulder = side ? (near ? 16 : 18) : 16 + sign * 7;
    const elbow = side ? shoulder - 1 + Math.round(swing * (holding ? 0.25 : 0.6)) : 16 + 9 * sign;
    const ex = elbow;
    const ey = dy + 21;
    // When seen in profile the far arm reaches forward and the near
    // hand stays closer to the hip. Keep the two loads distinguishable.
    const reach = near ? (cargo ? 4 : 7) : 10;
    const hx = side
      ? holding
        ? shoulder + reach + Math.round(swing * 0.35) - flex
        : shoulder + 2 + swing
      : elbow + (hand ? sign * (1 + flex) : 0);
    const hy =
      dy +
      (holding ? (near ? 24 : 21) : 25) -
      flex +
      (side ? -Math.round(Math.abs(swing) * 0.3) : Math.round((dir === 2 ? swing : -swing) * 0.42)) -
      (hand ? 1 : 0);
    const light = near ? 'O' : 'o';
    line(shoulder, dy + 17, ex, ey, '#', 7);
    line(ex, ey, hx, hy - 1, '#', 6);
    line(shoulder, dy + 17, ex, ey, 'R', 5);
    line(shoulder - 1, dy + 16, ex - 1, ey, light, 3);
    line(shoulder - 1, dy + 15, shoulder + 1, dy + 15, near ? 'Y' : 'O');
    line(ex, ey, hx, hy - 1, 'r', 4);
    line(ex - 1, ey, hx - 1, hy - 2, 'o', 2);
    if (holding) line(ex - 1, ey + 1, hx - 2, hy - 1, 'O');
    const stripeX = Math.round((shoulder + elbow) / 2);
    r(stripeX - 2, dy + 19, 5, 2, 'c');
    r(stripeX - 2, dy + 19, 3, 2, near ? 'w' : 'C');
    r(ex - 2, ey + 1, 2, 1, 'Y');
    dot(ex + 1, ey + 1, 'R');
    if (hand) {
      const outward = side ? 1 : sign;
      if (cargo) b.carry(hand, hx, hy, outward);
      else {
        const kind = typeof hand === 'string' ? hand : hand.i;
        tool(b, { pike: 'spear', repeater: 'bow', cleaver: 'blade' }[kind] || kind, hx, hy + 1, outward);
      }
      // The thumb closes over the item and the palm turns on the
      // breathing pose. A glove with no load hangs open below the cuff.
      glove(b, hx, hy + 1);
      b.rect(hx + (outward < 0 ? -2 : 1), hy - 1 + flex, 2, 2, 'c');
      b.dot(hx + outward, hy - 1 + flex, 'C');
    } else {
      b.stamp(
        hx - 2,
        hy - 1,
        pose === 9
          ? ['.##..', '#ct#.', '#Ttt#', '#tk#.', '.##..']
          : ['.##..', '#ct#.', '#Ttt#', '#tk.#', '#t#..', '.#...']
      );
    }
  }

  // Keep each glove attached to its grip. The elbow bends away from the
  // shoulder-to-wrist line as the hand comes in. The reflective strip follows
  // the upper arm, and the dark cuff stays clear of the tool.
  function workArm(b, x, y, hx, hy, near, outward = false) {
    const dx = hx - x,
      dy = hy - y,
      reach = Math.max(1, Math.hypot(dx, dy));
    const side = dx < 0 ? -1 : 1;
    const bend = Math.sqrt(Math.max(0, 56 - (reach * reach) / 4)) * (outward ? -side : side);
    const ex = Math.round(x + dx / 2 - (dy * bend) / reach);
    const ey = Math.round(y + dy / 2 + (dx * bend) / reach);
    bentSleeve(b, x, y, ex, ey, hx, hy, near);
  }

  function bentSleeve(b, x, y, ex, ey, hx, hy, near) {
    const { line, dot } = b.fabric;
    const forearm = Math.max(1, Math.hypot(hx - ex, hy - ey));
    const cx = hx - Math.round(((hx - ex) * 2) / forearm);
    const cy = hy - Math.round(((hy - ey) * 2) / forearm);
    line(x, y, ex, ey, '#', 7);
    line(ex, ey, cx, cy, '#', 6);
    line(x, y, ex, ey, near ? 'o' : 'R', 5);
    line(x - 1, y - 1, ex - 1, ey - 1, near ? 'O' : 'o', 3);
    line(x - 2, y - 2, x + 1, y - 2, near ? 'Y' : 'O');
    const bx = Math.round((x + ex) / 2),
      by = Math.round((y + ey) / 2);
    const upper = Math.max(1, Math.hypot(ex - x, ey - y));
    const tx = Math.round(((ey - y) * 2) / upper);
    const ty = Math.round(((x - ex) * 2) / upper);
    line(bx - tx, by - ty, bx + tx, by + ty, near ? 'C' : 'c', 2);
    if (near) line(bx - tx, by - ty - 1, bx, by - 1, 'w');
    line(ex, ey, cx, cy, near ? 'R' : 'r', 4);
    line(ex - 1, ey - 1, cx - 1, cy - 1, near ? 'O' : 'o', 2);
    dot(ex - 1, ey - 1, 'Y');
    line(cx, cy, hx, hy, 'k', 4);
  }
  function glove(b, x, y) {
    b.stamp(x - 2, y - 2, ['.###.', '#cTT#', '#Ttt#', '#tk#.', '.##..']);
  }
  function sideBody(b, dip, lean, pose, wind, blink) {
    b.offset(Math.round(lean * 0.45), () => {
      hood(b, 1, dip, pose);
      kit(b, true, dip, wind);
    });
    b.offset(lean, () => face(b, 1, dip, blink, wind));
  }

  // The pose is centred at (16,31). At the bottom of the stroke the tool
  // meets the work surface twenty pixels forward and three pixels above it.
  function workPose(b, kind, pose, blink) {
    const { line, rect, stamp, dot } = b;
    const { round, sin, cos, PI } = Math;
    const phase = pose / 24;
    const angle = phase * 2 * PI;
    const push = (1 - cos(angle)) / 2;
    // A short, accelerating downstroke, a moment of contact, then a slower lift.
    const strike =
      phase < 0.5
        ? Math.max(0, (phase - 0.2) / 0.3) ** 2
        : phase < 0.56
          ? 1
          : (1 + cos((PI * (phase - 0.56)) / 0.44)) / 2;
    let dip = 1 + round(2 * push),
      lean = 2 + round(3 * push);
    let hx, hy, drawTool;
    let farX = 31,
      farY = 26;
    switch (kind) {
      case 'saw': {
        hx = 23 + round(push * 8);
        hy = 23 + round(push);
        // Taper the blade toward its toe. The teeth stay on the timber on
        // both strokes, while the elbow draws back past the jacket seam.
        drawTool = () => {
          stamp(hx + 1, 22, [
            '######..........',
            '#wCCCC######....',
            '#CCCCCCCCCCC###.',
            '#VVVVVVVVVVVVV#.',
            '#ccccccccccccc#.',
            '##C#C#C#C#C#C##.',
            '..#.#.#.#.#.#...',
          ]);
          line(hx + 6, 23, hx + 4, 26, 'w');
          stamp(hx - 3, hy - 4, [
            '.######.',
            '#AABBaa#',
            '#B###a#.',
            '#B#.#a#.',
            '#B##aa#.',
            '#BBaBa#.',
            '.#####..',
          ]);
        };
        break;
      }
      case 'stitch': {
        hx = 27 + round(8 * push);
        hy = 13 + round(11 * push);
        farX = 32;
        const slack = round(4 * sin(angle));
        drawTool = () => {
          const loop = hx + 4 + slack;
          line(32, 27, loop, hy + 6, 'B');
          line(loop, hy + 6, hx + 2, hy - 1, 'Y');
          line(hx + 2, hy - 1, hx, hy, 'w');
          line(hx, hy, hx + 1, hy + 4, '#', 2);
          line(hx, hy, hx + 1, hy + 4, 'C');
          dot(hx + 1, hy + 4, 'w');
        };
        break;
      }
      case 'stir': {
        hx = 29 + round(3 * sin(angle));
        hy = 16 - round(2 * cos(angle));
        const tip = 36 + round(4 * sin(angle));
        drawTool = () => {
          line(hx - 2, hy - 4, tip, 26, '#', 3);
          line(hx - 2, hy - 4, tip, 26, 'A');
          stamp(tip - 2, 24, ['.###.', '#QAa#', '#ABa#', '.Ba#.', '..#.']);
        };
        break;
      }
      case 'dig': {
        dip = round(4 * push);
        lean = 1 + round(5 * push);
        hx = 26 + round(2 * push);
        hy = 13 + round(5 * push);
        const tx = 39 - round(3 * push),
          ty = 16 + round(12 * push);
        farX = round(hx + 0.54 * (tx - hx));
        farY = round(hy + 0.54 * (ty - hy));
        drawTool = () => {
          const neckX = tx - 4,
            neckY = ty - 1 - round(push * 3);
          line(hx, hy, neckX, neckY, '#', 4);
          line(hx, hy, neckX, neckY, 'B', 2);
          line(hx, hy - 1, neckX, neckY - 1, 'A');
          stamp(hx - 3, hy - 3, ['.#####.', '#BAAAB#', '#a###a#', '.#a.a#.', '..#B#..']);
          line(neckX, neckY, tx - 2, ty - 2, '#', 7);
          line(neckX, neckY, tx - 2, ty - 2, 'v', 5);
          line(neckX - 1, neckY, tx, ty, 'C', 2);
          line(tx - 2, ty, tx + 1, ty - 3, 'w');
        };
        break;
      }
      case 'weld': {
        lean = 5;
        dip = 2 + round(push);
        hx = 28 + round(2 * push);
        hy = 22 - round(2 * push);
        farX = 33;
        farY = 23;
        drawTool = () => {
          // Insulated return lead and a short angled nozzle.
          line(14, 28, 21, 34, '#', 3);
          line(21, 34, hx - 2, hy, '#', 3);
          line(14, 28, 21, 34, 'T');
          line(21, 34, hx - 2, hy, 'v');
          line(hx - 2, hy - 3, hx + 3, hy + 3, '#', 5);
          line(hx - 2, hy - 3, hx + 3, hy + 3, 'T', 3);
          line(hx - 2, hy - 4, hx + 3, hy + 2, 'c');
          line(hx + 3, hy + 3, 36, 28, '#', 3);
          line(hx + 3, hy + 3, 36, 28, 'C');
          dot(36, 28, 'w');
        };
        break;
      }
      case 'turn': {
        // Ratchet about the spindle. The jaw stays fixed on the nut.
        const arc = 0.15 + push * 1.07;
        hx = 36 - round(10 * sin(arc));
        hy = 28 - round(10 * cos(arc));
        lean = 5 - round(2 * push);
        drawTool = () => {
          line(hx, hy, 36, 28, '#', 4);
          line(hx, hy, 36, 28, 'V', 2);
          line(hx, hy - 1, 36, 27, 'C');
          stamp(33, 25, ['..###..', '.#wCc#.', '#Cc#tV#', '#c#T#v#', '#Vt#tv#', '.#VVv#.', '..###..']);
        };
        break;
      }
      default: {
        dip = round(strike * 3);
        lean = 1 + round(strike * 4);
        hx = 26 + round(strike);
        hy = 11 + round(13 * strike);
        const tilt = (1 - strike) * 1.5;
        const tx = hx + round(9 * cos(tilt)),
          ty = hy - round(9 * sin(tilt));
        const dx = round(3 * sin(tilt)),
          dy = round(3 * cos(tilt));
        drawTool = () => {
          const endX = hx - round(3 * cos(tilt)),
            endY = hy + round(3 * sin(tilt));
          line(endX, endY, tx, ty, '#', 4);
          line(endX, endY, tx, ty, 'B', 2);
          line(hx, hy - 1, tx, ty - 1, 'A');
          line(tx - dx, ty - dy, tx + dx, ty + dy, '#', 5);
          line(tx - dx, ty - dy, tx + dx, ty + dy, 'v', 3);
          line(tx - dx - 1, ty - dy - 1, tx + dx - 1, ty + dy - 1, 'C');
          rect(tx - 1, ty - 1, 2, 2, 'a');
          dot(tx - 1, ty - 1, 'A');
          line(tx + dx - 1, ty + dy, tx + dx + 1, ty + dy, 'w');
        };
      }
    }
    shadow(b, 4, 38, 25);
    boots(b, 1, 8, false, dip, true);
    boots(b, 1, 8, true, dip, true);
    const sx = 16 + round(lean * 0.65),
      sy = 17 + dip;
    workArm(b, sx + 3, sy, farX, farY, false);
    if (kind !== 'dig') glove(b, farX, farY);
    sideBody(b, dip, lean, 8, round(sin(angle)), blink);
    if (kind === 'weld') {
      stamp(14 + lean, 5 + dip, [
        '.##########.',
        '#TccccccTT#.',
        '##tttTTTTT##',
        '..#t######v#',
        '..#t#CCCC#v#',
        '..#t#VVVC#v#',
        '..#t######T#',
        '..#tTTTTTTt#',
        '...#tttttt#.',
        '....#kkkk#..',
        '.....####...',
      ]);
      rect(19 + lean, 9 + dip, 4, 1, pose >= 10 && pose <= 14 ? '#ddffff' : '#67cddd');
    }
    workArm(b, sx, sy, hx, hy, true);
    drawTool();
    if (kind === 'dig') glove(b, farX, farY);
    glove(b, hx, hy);
  }

  function work(ctx, x, y, dir, kind, phase, progress, outfit) {
    // Quantise only the sprite key, never the action timer. Each cycle
    // includes a contact frame at exactly halfway.
    const pose = Math.round(phase * 24) % 24;
    const blink = progress >= 0.64 && progress < 0.665;
    const key = 'work:' + kind + ':' + dir + ':' + pose + (blink ? ':blink' : '');
    const sprite = frame(key, dir === 3, false, (b) => workPose(b, kind, pose, blink), outfit);
    ctx.drawImage(sprite, Math.round(x) - 32 + (dir === 3 ? 1 : 0), Math.round(y) - 39);
  }

  // Bend into the free sleeve. Keep the other hand on its tool, and let
  // the legs finish the current stride without restarting the walk cycle.
  function sneezePose(b, dir, pose, hand, stage, y) {
    const side = dir === 1 || dir === 3;
    const dip = y + [0, -1, 2, 1][stage];
    const lean = [0, -1, 4, 2][stage];
    if (side) {
      sleeve(b, dir, pose, false, dip, hand);
      sideBody(b, dip, lean, pose, 1, stage !== 1);
    } else {
      hood(b, dir, dip, pose);
      face(b, dir, dip + (stage === 2 ? 2 : 0), stage !== 1, 1);
      sleeve(b, dir, pose, dir === 2, dip, hand);
    }
    const hx = side ? 23 + lean : 17;
    const hy = dip + (stage === 2 ? 16 : stage === 1 ? 17 : 15);
    workArm(b, side ? 16 : dir === 2 ? 23 : 9, dip + 17, hx, hy, true);
    glove(b, hx, hy);
    if (dir === 0) kit(b, false, dip, 1);
    // A little breath escapes past the sleeve at the peak, even on mute.
    if (stage === 2) {
      const x = side ? 30 : 27;
      const y = dip + (dir === 0 ? 9 : 15);
      b.rect(x, y, 3, 1, '#e8f6fbbb');
      b.rect(x + 2, y - 2, 2, 1, '#d6e8f581');
      b.rect(x + 4, y + 2, 1, 1, '#e8f6fb89');
    }
  }

  function playerPose(b, dir, pose, hand, dragging, sneeze, left, right) {
    const side = dir === 1 || dir === 3,
      walking = pose < 8;
    const y = walking ? [0, 1, 0, -1, 0, 1, 0, -1][pose] : pose === 9 ? -1 : 0;
    const wind = walking ? [0, 1, 1, 0, -1, -1, 0, 0][pose] : pose === 9 ? 1 : 0;
    shadow(b, 5, 38, 23);
    boots(b, dir, pose, false, y);
    boots(b, dir, pose, true, y);
    const working = left?.active ? left : right?.active ? right : hand || right || left;
    if (sneeze && !dragging) return sneezePose(b, dir, pose, working, sneeze, y);
    if (dragging) {
      // Keep the towing grip fixed relative to the strap. The free hand
      // carries the active tool as Mae braces against the pull.
      const freeHand = working;
      if (side) {
        sleeve(b, dir, pose, false, y + 1, freeHand);
        sideBody(b, y + 1, walking ? 4 : 2, pose, wind, pose === 10);
        const hx = dir === 1 ? 6 : 5;
        workArm(b, 18, y + 18, hx, 25, true);
        glove(b, hx, 25);
      } else {
        const north = dir === 0,
          hx = north ? 7 : 25,
          hy = north ? 25 : 23;
        if (!north) workArm(b, 22, y + 18, hx, hy, false, true);
        hood(b, dir, y + 1, pose);
        face(b, dir, y + 2, pose === 10, wind);
        sleeve(b, dir, pose, !north, y + 1, freeHand);
        if (north) {
          kit(b, false, y + 1, wind);
          workArm(b, 9, y + 18, hx, hy, true, true);
        }
        glove(b, hx, hy);
      }
      return;
    }
    const rightIsNear = dir === 1 || dir === 2;
    const near = rightIsNear ? right : left;
    const far = rightIsNear ? left : right;
    if (side) sleeve(b, dir, pose, false, y, far);
    hood(b, dir, y, pose);
    if (side) kit(b, true, y, wind);
    face(b, dir, y, pose === 10, wind);
    if (!side) sleeve(b, dir, pose, false, y, far);
    sleeve(b, dir, pose, true, y, near);
    if (dir === 0) kit(b, false, y, wind);
  }

  function gripKey(o) {
    if (!o || typeof o === 'string') return o || '-';
    return o.i + ':' + (o.colour || '') + (o.active ? ':raised' : '');
  }
  function player(ctx, x, y, dir, t, moving, hand, flash = false, dragging = false, outfit = {}, sneeze = 0) {
    const phase = (t + 1.02) % 3.4;
    const pose = moving ? Math.floor(t * 13) % 8 : phase < 0.11 ? 10 : phase > 1.15 && phase < 2.63 ? 9 : 8;
    // A workshop or tent deliberately passes an empty string. A player
    // who only carries food has no active weapon but still holds the food.
    const left = hand !== '' ? outfit.leftGrip : null;
    const right = hand !== '' ? outfit.rightGrip || (!left && hand) : null;
    const key =
      (dragging ? 'drag:' : 'person:') +
      dir +
      ':' +
      pose +
      ':' +
      gripKey(left) +
      '|' +
      gripKey(right) +
      (sneeze ? ':s' + sneeze : '');
    const sprite = frame(
      key,
      dir === 3,
      flash,
      (b) => playerPose(b, dir, pose, hand, dragging, sneeze, left, right),
      outfit
    );
    const start = Math.round(x) - 32,
      top = Math.round(y) - 39;
    ctx.drawImage(sprite, start, top);
    if (sprite.torch) return { x: start + sprite.torch.x, y: top + sprite.torch.y };
  }

  // Diagonal pairs move together in a trot. The rear legs flex at the hock.
  function trot(b, dir, pose, boar, near, front, dy) {
    const { line, rect: r } = b,
      side = dir === 1 || dir === 3;
    const step = (pose + (near === front ? 0 : 4)) & 7;
    const stretch = pose < 8 ? [3, 2, 0, -2, -3, -2, 0, 2][step] : 0;
    const lift = pose < 8 ? [0, 0, 0, 0, 1, 2, 3, 2][step] : 0;
    const x = side ? (front ? 21 : 8) + (near ? -1 : 1) : 16 + (near ? -1 : 1) * (front ? 5 : 4);
    const y = side ? (near ? 36 : 34) : (dir === 2) === front ? 36 : 30;
    const foot = x + (side ? stretch : 0);
    const end = y - lift + (side ? 0 : Math.round(stretch * 0.35));
    const joint = x + (side ? Math.round(stretch * 0.6) + (front ? 1 : -2) : 0);
    const light = (near && side) || (!side && dir === 2);
    const col = light ? (boar ? 'h' : 'i') : 'k';
    const w = boar ? 5 : 4;
    line(x, dy + 25, joint, end - 4, '#', w);
    line(joint, end - 4, foot, end - 1, '#', 3);
    line(x, dy + 25, joint, end - 4, col, w - 2);
    line(joint, end - 4, foot, end - 1, light ? (boar ? 'a' : 'v') : 't');
    r(foot - 1, end - 1, 4, 2, '#');
    if (light) r(foot, end - 1, 2, 1, boar ? 'd' : 'i');
  }

  function hound(b, dir, pose) {
    const { stamp, line, dot } = b;
    const side = dir === 1 || dir === 3;
    const walk = pose < 8,
      stretch = walk ? [0, 1, 0, -1, 0, 1, 0, -1][pose] : 0;
    const breath = walk ? stretch : pose === 9 ? -1 : 0;
    const bob = walk ? stretch : pose === 10 ? 2 : pose === 9 ? -1 : 0;
    const wag = walk ? [0, 1, 1, 0, 0, -1, -1, 0][pose] : pose === 10 ? -2 : pose === 9 ? 1 : 0;
    const blink = pose === 11;
    if (side) {
      shadow(b, 4, 34, 24);
      trot(b, dir, pose, false, false, false, stretch);
      trot(b, dir, pose, false, false, true, stretch);
      line(6, 21 + stretch, 0, 19 + wag, '#', 3);
      line(0, 19 + wag, -2, 23 + wag, '#', 2);
      line(6, 21 + stretch, 0, 19 + wag, 'i');
      line(0, 19 + wag, -2, 23 + wag, 't');
      stamp(3, 19 + breath, [
        '..............######...',
        '...###########vviit##..',
        '..#vVVVvvvvvviikkkkti#.',
        '.#iVvvviitiitiikktikti#',
        '#tvviititittitttkttki#.',
        '#ivviikkitittitttktv#..',
        '#ivviitttkkkkkktttvV#..',
        '#tviikk########ktivc#..',
        '.#vvi##........#tiv#...',
        '..#ii#.........####....',
      ]);
      trot(b, dir, pose, false, true, false, stretch);
      trot(b, dir, pose, false, true, true, stretch);
      stamp(19, 14 + bob, [
        '..#.....##....',
        '..##...#i#....',
        '..#i###ti#....',
        '..#kivvii##...',
        '.#kiktttik#...',
        '.#ktkktkki##..',
        '#titkvtffiv###',
        '#kikktktvVcck#',
        '#aZtkkvVc####.',
        '.#rZktvcczw#..',
        '..#ra#icc###..',
        '...#A##ii#....',
        '....#..##.....',
      ]);
      if (blink) {
        dot(26, 20 + bob, 't');
        dot(27, 20 + bob, 'k');
      }
    } else {
      shadow(b, 8, 34, 16);
      for (const f of [false, true]) for (const n of [false, true]) trot(b, dir, pose, false, n, f, stretch);
      const front = dir === 2;
      if (front) {
        line(16, 20 + breath, 13 - wag, 15, '#', 3);
        line(13 - wag, 15, 10 - wag, 13, '#', 2);
        line(16, 20 + breath, 13 - wag, 15, 'i');
      }
      stamp(9, 16 + breath, [
        '....#####.....',
        '..##vViii##...',
        '.#vvVviitti#..',
        '.#vviittkkti#.',
        '.#vvitkkkktt#.',
        '.#iittktktti#.',
        '.#iivviitkit#.',
        '#viviittikkii#',
        '#viivtiittkti#',
        '#iitititttkti#',
        '#vttiikkkktvi#',
        '#vivtikktktii#',
        '.#iviiikttki#.',
        '.#titviitiit#.',
        '..#i##kk###i#.',
        '...#..##...#..',
      ]);
      if (front) {
        stamp(8, 18 + bob, [
          '.#............#.',
          '.##..........##.',
          '.#i##########i#.',
          '.#hitiivvviiiK#.',
          '..#htvvVVvvih#..',
          '..#itttvittti#..',
          '.#vktkkkikktki#.',
          '.#vifAivviffki#.',
          '..#vttivvittk#..',
          '...#vvVccVvi#...',
          '...#tcK##Kct#...',
          '....#wzzzzw#....',
          '....#rVccVz#....',
          '.....#rAZz#.....',
          '......####......',
        ]);
        if (blink) for (const x of [12, 13, 18, 19]) dot(x, 25 + bob, 't');
      } else {
        stamp(9, 12 + bob, [
          '#............#',
          '##..........##',
          '#i##.####.##i#',
          '#vi##vVvv##ii#',
          '.#vtkvvvitti#.',
          '.#tttiitttik#.',
          '.#iikkttktkk#.',
          '..#ittkktkk#..',
          '..#ZZtttitk#..',
          '...#rZZZrr#...',
          '....######....',
        ]);
        line(16, 27, 12 + wag, 31, '#', 3);
        line(12 + wag, 31, 14 + wag, 34, '#', 2);
        line(16, 27, 12 + wag, 31, 'i');
      }
    }
  }

  function tusker(b, dir, pose) {
    const { stamp, line, dot } = b,
      side = dir === 1 || dir === 3;
    const d = pose < 8 ? [0, 1, 0, -1, 0, 1, 0, -1][pose] : 0;
    const dy = pose < 8 ? d : pose === 9 ? -1 : 0;
    const head = pose < 8 ? d : pose === 10 ? 2 : 0;
    const blink = pose === 11;
    if (side) {
      shadow(b, 2, 34, 29);
      trot(b, dir, pose, true, false, false, d);
      trot(b, dir, pose, true, false, true, d);
      line(6, 21, -1, 21 + dy, '#', 2);
      line(-1, 21 + dy, 0, 25 + head, 'd', 2);
      stamp(2, 14 + dy, [
        '...........#..#..#.........',
        '.........##u##u##u##.......',
        '.......##huuuuUhuuuu##.....',
        '.....##uuUUqUuuUuUuhud#....',
        '...##uUqqUuUuUhhuhhuuh#....',
        '..#uUUqUuuUuuhhdhuhhdhh#...',
        '.#uUUuUuUuuhudhhddhhdhd#...',
        '#uUuuuUuuhudhhudhhddhhhd#..',
        '#uUuuuuhuhdhuhhhdhhhhddh#..',
        '#UuUuhuhdhhdhhhhdddhhdhd#..',
        '#uuuhhhhdhhhddhhdhdhhdhd#..',
        '#uhuhhhhdhdhhdddhhdddhd#...',
        '#huhhdhhdhddhdddhddddhd#...',
        '.#huhhhddhdddddKdhhddd#....',
        '.#uuhhddddddKKKKdhhdd#.....',
        '..#uh#ddddKKKKKKdhdd#......',
        '...##.#######KKKdhh#.......',
        '.............######........',
      ]);
      trot(b, dir, pose, true, true, false, d);
      trot(b, dir, pose, true, true, true, d);
      stamp(18, 15 + head, [
        '...........#.....',
        '..###.....##.....',
        '..#uU##..#u#.....',
        '...#huh###h#.....',
        '...#hddhuUU#.....',
        '....#duhhhuh#....',
        '....#dhhddhu#....',
        '....#dhhZfhuh#...',
        '.....ddhddhUhh#..',
        '....#.dhhhhhhh###',
        '....#C#dhhhhuHPP#',
        '....#wC#dhhuHhsd#',
        '.....#wCChhHhhrd#',
        '......#CChhh####.',
        '.......#####.....',
      ]);
      if (blink) {
        dot(26, 22 + head, 'd');
        dot(27, 22 + head, 'h');
      }
    } else {
      shadow(b, 6, 33, 21);
      for (const f of [false, true]) for (const n of [false, true]) trot(b, dir, pose, true, n, f, d);
      stamp(6, 13 + dy, [
        '........####........',
        '.....###huu###......',
        '...##uuUqUuhhu##....',
        '..#uUUqUqUUuuuhh#...',
        '.#uUUuUuUuUuUuuhh#..',
        '.#UuuUuUuuUuhhuhd#..',
        '#uUUuuuuuhuuuhuhhh#.',
        '#uUuuhuuhhuhhudhhh#.',
        '#Uuuhuuhuhhhhhhhdh#.',
        '#uuuhuhhhuhhuhhdhh#.',
        '#uuuhuuhhuhhuhhhdd#.',
        '#uhuhhhuhhhhhhhdhd#.',
        '#uuhuhhhuhhuhhddhd#.',
        '#huhdhhhhddhuhdhdh#.',
        '#uuuhuhdhhddhhhhhd#.',
        '.#uhuhdhhdddhdhhd#..',
        '.#uhuhdddddhdhhdd#..',
        '..#huhhddKddhhdd#...',
        '...#uhhdKKKdhdd#....',
        '....###########.....',
      ]);
      if (dir === 2) {
        stamp(6, 16 + head, [
          '.##..............##.',
          '.#u###..####..###h#.',
          '.#hhhu##uuuU##hhhd#.',
          '..#hdhhuuqUuuuhdd#..',
          '...#hdhuUUUuhhdd#...',
          '...#uhhhUuuhuhdh#...',
          '...#uhddUuuhddhh#...',
          '..#uhtZzhuuhzZhdh#..',
          '..#hhhdfhuuhfdhhd#..',
          '#.#dhhddhuuhddhdh#.#',
          '#C#dddhhUUUuhhddd#C#',
          '#wC#hdhHHHHHHhdh#Cw#',
          '.#wCChsPPPPPPshCCw#.',
          '..#CC#PhhsshhP#CC#..',
          '...##shddssddhs##...',
          '.....#hhsssshH#.....',
          '......########......',
        ]);
        if (blink)
          for (const x of [12, 13, 18, 19]) {
            dot(x, 23 + head, 'd');
            dot(x, 24 + head, 'd');
          }
      } else {
        stamp(6, 11 + head, [
          '.##...#.#.#.#....##.',
          '.#h###u#u#u#u####h#.',
          '.#hhuhhuUUUuuhhhhd#.',
          '..#hdhhuqUuuuhhdd#..',
          '...#hdhuuUuuhhhd#...',
        ]);
        line(16, 24, 18 + d, 27, '#', 2);
        line(18 + d, 27, 15 + d, 31, '#', 2);
        line(16, 24, 18 + d, 27, 'U');
        dot(15 + d, 31, 'B');
      }
    }
  }

  function hare(b, dir, pose) {
    const { stamp, line, dot } = b,
      side = dir === 1 || dir === 3;
    const hop = pose < 8 ? [0, 1, 0, -2, -4, -4, -2, -1][pose] : 0;
    const ears = pose >= 2 && pose < 7 ? 3 : pose === 10 ? 2 : pose === 9 ? 1 : 0;
    const twitch = pose === 9 ? -1 : 0;
    shadow(b, side ? 8 : 10, 35, side ? 16 : 12);
    if (side) {
      stamp(6, 25 + hop, [
        '.....######.......',
        '....#qqQqUu##.....',
        '...#qQUqqUUuq#....',
        '.##qQqQUqUuuQq#...',
        '#wCqqqqUqUuuUQ#...',
        '#wCQQuUqqUhhUC#...',
        '.##QqUuUuuhhQC#...',
        '...#QqUuuhhQC#....',
        '...#uQqUuQQC#.....',
        '....#######.......',
      ]);
      const foot = pose >= 3 && pose <= 6 ? -3 : 3;
      line(13, 33 + hop, 13 + foot, 35 + hop, '#', 3);
      line(13, 33 + hop, 13 + foot, 35 + hop, 'q');
      line(18, 33 + hop, 20, 35 + hop, '#', 3);
      line(18, 33 + hop, 20, 35 + hop, 'Q');
      line(20, 24 + hop, 17 - ears, 17 + hop + ears, '#', 4);
      line(20, 24 + hop, 17 - ears, 17 + hop + ears, 'q', 2);
      line(18, 24 + hop, 14 - ears, 18 + hop + ears, '#', 4);
      line(18, 24 + hop, 14 - ears, 18 + hop + ears, 'Q', 2);
      line(18, 23 + hop, 15 - ears, 19 + hop + ears, 'P');
      stamp(17, 22 + hop + twitch, [
        '.######...',
        '#QQqQqU#..',
        '#QqUqqU#..',
        '#qUu##Qq#.',
        '#uUq#KQQ#.',
        '.#uqqQQww#',
        '.#hQQCCP#.',
        '..#####...',
      ]);
      if (pose === 11) dot(21, 26 + hop, 'Q');
    } else {
      stamp(10, 24 + hop, [
        '...######...',
        '..#qQUqqU#..',
        '.#qQQqqUuu#.',
        '#QqqUqqqUuh#',
        '#UqqqUqUuuh#',
        '#UqqqUqUuuh#',
        '#qUUqqUuuhh#',
        '#qUhhqqUuhh#',
        '.#uUuhhuhh#.',
        '..#uuhhhh#..',
        '..#QQ##QQ#..',
        '..####.###..',
      ]);
      for (const a of [-1, 1]) {
        line(16 + a * 2, 24 + hop, 16 + a * (3 + ears), 17 + hop + ears, '#', 4);
        line(16 + a * 2, 24 + hop, 16 + a * (3 + ears), 17 + hop + ears, 'Q', 2);
        line(16 + a * 2, 23 + hop, 16 + a * (3 + ears), 18 + hop + ears, dir === 2 ? 'P' : 'q');
      }
      if (dir === 2) {
        stamp(10, 22 + hop + twitch, [
          '..########..',
          '.#qQqqqQqu#.',
          '#qQqQqQQqQu#',
          '#QQQqqqQqQq#',
          '#Q#kQqqQk#q#',
          '#Q##QQQQ##q#',
          '.#QCCPPCCQ#.',
          '..#ww##ww#..',
          '...#CCCC#...',
          '....####....',
        ]);
        if (pose === 11) for (const x of [12, 13, 18, 19]) dot(x, 27 + hop, 'Q');
      } else stamp(13, 30 + hop, ['.####.', '#wwCC#', '#wCCC#', '.####.']);
    }
  }
  const animals = { dog: hound, boar: tusker, hare };
  function animal(ctx, x, y, type, dir, t, moving, flash = false) {
    const render = animals[type];
    if (!render) return;
    const phase = (t + 1.04) % 3.73;
    const pose = moving
      ? Math.floor(t * 13) % 8
      : phase < 0.12
        ? 11
        : phase < 0.77
          ? 10
          : phase > 1.42 && phase < 2.61
            ? 9
            : 8;
    const sprite = frame(type + ':' + dir + ':' + pose, dir === 3, flash, (b) => render(b, dir, pose));
    ctx.drawImage(sprite, Math.round(x) - 32, Math.round(y) - 39);
  }

  // All these poses use the walking frame's pixel grid. The mattress runs
  // from x 6 to 25 and ends at y 35. Match the four bed variants in Props.
  const linen = [
    ['#24504d', '#3b7669', '#67a089', '#a6c69c'],
    ['#354259', '#526279', '#6f89a1', '#a8c2c6'],
    ['#873a32', '#bc4e35', '#ea7940', '#ffc078'],
  ];
  function covers(b, tent, fabric, hem) {
    const w = tent ? 7 : 10, x = 16 - w;
    const { rect, dot, line } = b;
    if (fabric === 'anchor' || fabric === 'damp') {
      // Fold the throw over the footboard or out over the tent skirt.
      const wool = fabric === 'damp' ? '#c4b9a6' : '#f6e8c7';
      const y = hem + 2;
      rect(x - 1, hem, 2 * w + 2, 12, '#');
      rect(x, hem + 1, 2 * w, 11, wool);
      rect(x, y, 2 * w, 8, '#214366');
      rect(x + 1, y, 2, 8, '#426487');
      rect(x + 2 * w - 2, y, 2, 8, '#172f49');
      rect(15, y + 1, 3, 1, '#f5cf72');
      rect(16, y + 2, 1, 5, 'Q');
      rect(14, y + 3, 5, 1, 'w');
      for (const s of [-1, 1]) {
        line(16, y + 6, 16 + s * 3, y + 4, 'Q');
        dot(16 + s * 3, y + 3, 'w');
      }
      for (let i = x + 1; i < x + 2 * w; i += 3) dot(i, y + 10, i % 2 ? wool : 'Q');
      return;
    }
    const end = tent ? 41 : 36;
    if (fabric === 'quilt') {
      for (let j = 0; hem + j < end; j += 5) {
        for (let i = 0; i < 5; i++) {
          rect(x + 4 * i, hem + j, 4, Math.min(5, end - hem - j), (i + j) % 2 ? '#b35d48' : '#d9ac70');
          if (hem + j + 2 < end) rect(x + 4 * i + 1, hem + j + 2, 2, 1, '#efdcb2');
        }
      }
      rect(x, hem, 2 * w, 1, '#803f34');
      return;
    }
    const [shadow, cloth, trim, light] = linen[fabric];
    rect(x, hem, 2 * w, end - hem, shadow);
    rect(x + 1, hem + 1, 2 * w - 2, end - hem - 2, cloth);
    rect(x + 1, hem, 2 * w - 2, 2, trim);
    rect(x + 2, hem, w, 1, light);
    rect(x + 1, hem + 2, 2 * w - 2, 1, shadow);
    if (end - hem >= 7) {
      line(x + 2, hem + 5, x + 5, hem + 3, shadow);
      line(x + 3, hem + 5, x + 6, hem + 3, trim);
      rect(x + 1, end - 2, 2 * w - 3, 1, '#d9d6b7');
    }
  }

  function mug(b, x, y, cup, brew, t) {
    // The same enamel mug as on the shelf. As it tips, the tea is hidden
    // behind the lip and the blue foot turns into view.
    const tip = Math.round(cup.tip * 2), bottom = y + 5 - tip;
    b.rect(x - 3, y, 7, 6 - tip, '#');
    b.rect(x - 2, y + 1, 5, 4 - tip, '#d4cead');
    b.rect(x - 3, y, 7, 1, '#467a92');
    b.rect(x - 2, y + 1, 4, 1, tip ? 'w' : t < 2.3 ? brew : 'T');
    b.rect(x - 2, y + 2, 1, 2, 'w');
    b.rect(x + 4, y + 1, 1, 2, '#c8c9af');
    if (tip) {
      b.rect(x - 2, bottom, 5, 1, '#467a92');
      b.rect(x - 1, bottom + 1, 3, 1, 'c');
    }
    // Loose pixels of steam stay outside the eye line at the top of the sip.
    for (const side of [-1, 1]) {
      const phase = (t * 1.45 + (side < 0 ? 0.5 : 0)) % 1;
      if (t > 2.45 + phase * 0.5) continue;
      const dx = Math.round(side * (1 + 3 * cup.lift) + Math.sin(8 * t + phase * 4));
      const dy = Math.round(2 + 6 * phase);
      b.rect(x + dx, y - dy, 1, 2, phase < 0.55 ? '#ebfff2ca' : '#e0f5ed76');
      b.dot(x + dx + side, y - dy - 1, '#e0f5ed63');
    }
  }

  function bedtime(ctx, x, y, n, seed) {
    const { view, down, t, cup } = n;
    const { tent, blanket, quilt, outfit } = view;
    const { round, sin, min, max } = Math;
    const lift = cup?.lift || 0, set = cup?.set || 0;
    const breath = sin(3.25 * t) > 0.4 ? 1 : 0;
    const seated = tent ? 19 : 5;
    const top = seated + round((tent ? 4 : 7) * down) + breath;
    const head = top + round(lift - (cup?.tip || 0));
    const closed = down > 0.4 || lift > 0.83 || (t > 0.95 && t < 1.03);
    const hem = (tent ? 37 : 28) - round((tent ? 2 : 4) * down) + breath;
    const fabric = blanket ? (blanket.w >= 35 ? 'damp' : 'anchor')
      : quilt ? 'quilt' : tent ? 0 : (seed & 3) % 3;
    const mx = round(16 + 2 * (1 - lift) + (tent ? 4 : 12) * set);
    const rim = head + 12 + (tent ? 4 : 7) * (1 - lift);
    const my = round(rim * (1 - set) + (tent ? 38 : 30) * set - 2 * sin(Math.PI * set));
    const tuck = round(2 * down);
    const hands = [];
    for (const sign of [-1, 1]) {
      const left = sign < 0;
      const grip = !cup ? 0 : min(1, max(0, ((left ? 3.23 : 3.89) - t) / 0.33));
      const hx = 16 + sign * (4 + down);
      const hy = hem - 1 + 2 * tuck;
      hands.push(
        round(hx + (mx + (left ? -4 : 4) - hx) * grip),
        round(hy + (my + (left ? 3 : 2) - hy) * grip)
      );
    }
    // Cache only discrete poses. The drink and its steam are drawn live.
    const key = ['bed', tent, fabric, top, head, closed, hem, tuck, ...hands].join(':');
    const sprite = frame(key, false, false, (b, c) => {
      c.save();
      c.beginPath();
      if (tent) {
        // Mirror the exact stepped gap between the rolled canvas flaps.
        for (let i = 4; i <= 25; i++) {
          const gap = min(8, round((i + 2) * 0.48) - 2);
          c.rect(17 - gap, i + 15, 2 * gap, 1);
        }
      } else c.rect(0, 0, 40, 36);
      c.clip();
      hood(b, 2, top, 8);
      // Leave the respirator off the face for the sip, without changing kit.
      face(b.mask ? { ...b, mask: null } : b, 2, head, closed, 0);
      if (closed) {
        b.rect(13, head + 10, 2, 1, 'd');
        b.rect(18, head + 10, 2, 1, 'd');
      }
      for (const j of [0, 2]) {
        const sign = j - 1, hx = hands[j], hy = hands[j + 1];
        const elbow = sign < 0 ? 7 + tuck : max(25 - tuck, hx - 4);
        bentSleeve(b, 16 + 7 * sign, top + 16, elbow, top + 21, hx, hy, sign < 0);
        glove(b, hx, hy);
      }
      c.restore();
      covers(b, tent, fabric, hem);
    }, outfit);
    const u = round(x) - (tent ? 2 : 0), v = round(y);
    ctx.drawImage(sprite, u - 32, v - 39);
    if (cup) mug(brush(ctx), u + mx - 16, v + my - 31, cup, view.brew, t);
  }
  return { player, animal, work, bedtime, outfitKey };
})();
