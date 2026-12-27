// SALTLINE • fittings, wreckage and salvage.
// A 32×32 floor square starts at (0,0) in each drawing. The cache has extra
// space on the north and east sides for tall fixtures and cast shadows.
const Props = (() => {
  'use strict';

  // Five shades per surface, from reflected shadow to a sunlit edge.
  const ink = '#101c23',
    black = '#0a141b',
    coal = '#1c2931',
    soft = '#304049';
  const iron = ['#24313c', '#40535f', '#627984', '#91a69f', '#c6d5c4'];
  const zinc = ['#233642', '#365767', '#557c8a', '#83abb0', '#bed9d0'];
  const sea = ['#1a3338', '#24504d', '#3b7669', '#67a089', '#a6c69c'];
  const pine = ['#393331', '#695142', '#947353', '#c69969', '#edd09a'];
  const oak = ['#3c2e2d', '#6b4134', '#975638', '#c67c45', '#f0ad67'];
  const salt = ['#38484a', '#71817a', '#a9b19e', '#d9d6b7', '#fff2d0'];
  const red = ['#46262b', '#873a32', '#bc4e35', '#ea7940', '#ffc078'];
  const gold = ['#492f28', '#945630', '#cc8131', '#f3b741', '#ffe894'];
  const rust = ['#3e2a2a', '#693632', '#9c4930', '#ca6c3e', '#ec965a'];
  const moss = ['#233333', '#435443', '#748055', '#a4a761', '#cec881'];
  const navy = ['#242534', '#354259', '#526279', '#6f89a1', '#a8c2c6'];
  const teal = '#87eed1',
    amber = '#ffe283',
    paper = '#fff2d0';
  const awnings = [sea, zinc, red, navy, gold, moss, rust];
  const cache = new Map();
  const pegs = [5, 12, 19, 26];
  const plum = ['#352741', '#4e3965', '#896099', '#c68eae', '#f7c7c4'];

  function paint(key, v, open, occupant) {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 88;
    const c = canvas.getContext('2d');
    c.translate(16, 48);
    let state = (v + key.length * 43 + key.charCodeAt(0) * 127) >>> 0;
    const rand = (n) => {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      return Math.floor((state / 4294967296) * n);
    };
    const wood = [pine, oak, pine, pine][v & 3];
    const stripe = awnings[v];

    function r(x, y, w, h, col) {
      if (w < 1 || h < 1) return;
      c.fillStyle = col;
      c.fillRect(x, y, w, h);
    }
    const dot = (x, y, col) => r(x, y, 1, 1, col);
    function line(x, y, u, t, col) {
      const n = Math.max(Math.abs(u - x), Math.abs(t - y), 1);
      for (let i = 0; i <= n; i++)
        dot(Math.round(x + ((u - x) * i) / n), Math.round(y + ((t - y) * i) / n), col);
    }
    function oval(x, y, w, h, col) {
      for (let i = 0; i < h; i++) {
        const skip = Math.round((w / 2) * (1 - Math.sqrt(1 - ((2 * i + 1) / h - 1) ** 2)));
        r(x + skip, y + i, w - 2 * skip, 1, col);
      }
    }
    function cut(x, y, w, h, col) {
      r(x + 1, y, w - 2, h, col);
      r(x, y + 1, w, h - 2, col);
    }
    function shade(x, y, w, d, height = 10) {
      const shift = Math.min(6, 1 + Math.floor(height / 6));
      oval(x - 1, y + 1, w + shift + 3, d + 2, '#08142038');
      oval(x + shift, y + 3, w - 1, d, '#08142037');
      oval(x, y + 2, w, d - 1, '#0b131b60');
    }
    function halo(x, y, radius, color) {
      const glow = c.createRadialGradient(x, y, 0, x, y, radius);
      glow.addColorStop(0, color);
      glow.addColorStop(1, '#00000000');
      r(x - radius, y - radius, 2 * radius, 2 * radius, glow);
    }

    // Front elevation with a foreshortened top.
    function box(x, y, w, h, d, p) {
      const end = x + w - 1,
        base = y + h - 1;
      cut(x, y, w, h, ink);
      r(x + 1, y + 1, w - 2, d, p[3]);
      r(x + 1, y + 1, w - 4, 1, p[4]);
      r(x + 1, y + 2, 1, d - 1, p[4]);
      r(end - 2, y + 1, 2, d, p[2]);
      r(x + 1, y + d, w - 2, h - d - 1, p[2]);
      r(x + 1, y + d, w - 4, 1, p[4]);
      r(x + 1, y + d + 1, 1, h - d - 3, p[3]);
      r(end - 2, y + d, 2, h - d - 1, p[1]);
      r(x + 1, base - 1, w - 3, 1, p[1]);
    }
    function trim(x, y, w, h, p) {
      r(x, y, w, h, p[0]);
      r(x + 1, y + 1, w - 2, h - 2, p[2]);
      r(x + 1, y + 1, w - 3, 1, p[3]);
      r(x + 1, y + 1, 1, h - 2, p[3]);
      r(x + w - 2, y + 1, 1, h - 2, p[1]);
      r(x + 1, y + h - 2, w - 2, 1, p[1]);
    }
    function chips(x, y, w, h, n, p = rust) {
      for (let i = 0; i < n; i++) {
        const a = x + rand(w),
          b = y + rand(h);
        r(a, b, 1 + rand(2), 1, p[1 + rand(2)]);
        if (!rand(3)) dot(a, b + 1, p[3]);
      }
    }
    function planks(x, y, w, h, p = wood, lit = 0) {
      r(x, y, w, h, p[2 + lit]);
      for (let i = 0; i < h; i += 4) {
        if (i) r(x, y + i, w, 1, p[1 + lit]);
        if (i + 1 < h) r(x + rand(2), y + i + 1, w - 2, 1, p[3 + lit]);
        if (i + 2 < h) r(x + rand(w - 3), y + i + 2, 3, 1, p[1 + lit]);
      }
    }
    function bolt(x, y, p = iron) {
      r(x, y, 1, 2, p[0]);
      dot(x, y, p[4]);
    }
    function latch(x, y) {
      r(x - 2, y, 5, 5, ink);
      r(x - 1, y + 1, 3, 3, gold[2]);
      r(x - 1, y + 1, 3, 1, amber);
      dot(x, y + 2, oak[0]);
    }
    function vents(x, y, w, n, p = iron) {
      for (let i = 0; i < n; i++) {
        r(x, y + 2 * i, w, 1, p[0]);
        r(x, y + 1 + 2 * i, w, 1, p[3]);
      }
    }
    function handle(x, y, w) {
      r(x, y, w, 3, ink);
      r(x + 1, y, w - 2, 1, iron[4]);
      r(x + 1, y + 1, w - 2, 1, iron[2]);
    }
    function post(x, y, h, p = wood) {
      r(x, y, 5, h, ink);
      r(x + 1, y + 1, 3, h - 2, p[1]);
      r(x + 1, y + 1, 2, h - 3, p[2]);
      r(x + 1, y + 1, 1, h - 6, p[3]);
      r(x + 1, y + 1, 3, 2, p[3]);
      r(x + 1, y + 1, 2, 1, p[4]);
    }
    function legs(x, y, w, h, p) {
      for (const a of [x, x + w - 4]) {
        r(a, y, 4, h, ink);
        r(a + 1, y, 2, h - 1, p[1]);
        r(a + 1, y + 2, 1, h - 4, p[3]);
      }
    }
    function drum(x, y, w, h, p) {
      const d = 6,
        base = y + h - 1;
      oval(x, base - d + 1, w, d, ink);
      r(x, y + 3, w, h - d, ink);
      oval(x + 1, base - d, w - 2, d, p[1]);
      r(x + 1, y + 3, w - 2, h - 6, p[1]);
      r(x + 2, y + 4, w - 6, h - 6, p[2]);
      r(x + 3, y + 4, 2, h - 7, p[3]);
      for (const a of [y + 8, base - 6]) {
        r(x + 1, a, w - 2, 1, p[0]);
        r(x + 2, a + 1, w - 4, 1, p[3]);
        r(x + 4, a + 1, 3, 1, p[4]);
      }
      oval(x, y, w, d, ink);
      oval(x + 1, y + 1, w - 2, d - 2, p[4]);
      oval(x + 2, y + 1, w - 4, d - 3, p[2]);
      r(x + 3, y + 2, w - 6, 2, p[3]);
      r(x + w - 6, y + 2, 3, 2, p[0]);
    }

    switch (key) {
      case 'cache':
      case 'chest': {
        const boards = key === 'cache' || v === 3 ? sea : oak;
        shade(3, 12, 26, 11);
        box(3, 3, 26, 21, 7, boards);
        planks(5, 10, 21, 12, boards);
        if (open) {
          box(3, -5, 26, 13, 3, boards);
          trim(5, -2, 22, 9, boards);
          r(7, 0, 18, 5, boards[1]);
          r(4, 6, 24, 8, boards[4]);
          r(5, 7, 22, 6, black);
          r(7, 11, 18, 2, pine[0]);
        } else {
          planks(5, 4, 22, 8, boards, 1);
          for (const a of [8, 20]) {
            r(a, 4, 3, 9, iron[0]);
            r(a, 4, 2, 8, iron[2]);
            r(a, 4, 1, 7, iron[3]);
            r(a, 10, 3, 1, iron[4]);
            bolt(a + 1, 11);
          }
        }
        r(4, 13, 24, 1, ink);
        for (const a of [5, 23]) {
          r(a, 14, 3, 9, iron[0]);
          r(a, 14, 2, 8, iron[2]);
          r(a, 14, 1, 7, iron[3]);
          bolt(a + 1, 18);
        }
        dot(10, 18, boards[4]);
        r(19, 17, 3, 1, boards[1]);
        r(18, 19, 2, 1, boards[4]);
        if (!open) latch(16, 12);
        else r(14, 14, 5, 2, iron[1]);
        break;
      }
      case 'clothesRack': {
        shade(0, 12, 31, 13, 39);
        // The diagonal stays show through gaps in the clothes.
        for (const x of [0, 27]) {
          box(x - 1, 13, 7, 13, 8, wood);
          post(x, -16, 38);
          r(x + 1, -8, 3, 4, wood[1]);
          trim(x, 12, 5, 5, iron);
          bolt(x + 2, 13);
        }
        for (const x of [3, 28]) {
          const end = x === 3 ? 11 : 20;
          line(x, 1, end, -9, ink);
          line(x, 0, end, -10, wood[2]);
          line(x, -1, end, -11, wood[4]);
          bolt(x, 0);
        }
        // A slatted drip tray spans the feet, below the rail.
        cut(1, 13, 30, 10, ink);
        for (let y = 14; y < 20; y += 2) {
          r(2, y, 28, 1, wood[3]);
          r(3, y, 24, 1, wood[4]);
          r(4, y + 1, 24, 1, wood[0]);
        }
        r(2, 20, 28, 2, wood[1]);
        r(2, 20, 28, 1, wood[2]);
        for (const x of [3, 28]) bolt(x, 20);
        box(-1, -15, 34, 7, 2, wood);
        r(2, -11, 28, 1, wood[1]);
        for (const x of pegs) {
          cut(x - 2, -13, 5, 5, ink);
          r(x - 1, -12, 3, 3, gold[1]);
          r(x - 1, -12, 3, 2, gold[3]);
          dot(x - 1, -12, paper);
        }
        break;
      }
      case 'locker': {
        const p = [sea, iron, zinc, sea][v];
        shade(6, 12, 20, 12, 35);
        legs(7, 17, 18, 7, iron);
        box(5, -17, 22, 39, 7, p);
        for (const x of [7, 16]) {
          if (open && x === 7) {
            r(x, -8, 9, 28, ink);
            r(x + 1, -7, 7, 26, coal);
            for (const y of [-1, 11, 17]) r(x, y, 8, 1, p[1]);
            r(0, -7, 8, 28, ink);
            r(1, -6, 6, 26, p[1]);
            vents(2, -4, 4, 3, p);
          } else {
            trim(x, -8, 9, 28, p);
            vents(x + 2, -5, 5, 3, p);
            vents(x + 2, 13, 5, 2, p);
            r(x + 2, 2, 3, 2, salt[3]);
            r(x + 2, 5, 1, 4, ink);
            r(x + 3, 5, 1, 3, iron[4]);
            chips(x + 3, 11, 4, 8, 4);
          }
        }
        chips(7, -15, 16, 4, 3, iron);
        break;
      }
      case 'cupboard': {
        shade(3, 12, 26, 12, 30);
        legs(4, 19, 24, 5, pine);
        box(3, -10, 26, 32, 7, wood);
        for (const x of [5, 16]) {
          if (open) {
            r(x, -2, 11, 22, wood[0]);
            r(x + 1, -1, 9, 20, ink);
            for (const y of [4, 11, 18]) r(x, y, 10, 1, wood[2]);
          } else {
            trim(x, -2, 11, 22, wood);
            trim(x + 2, 0, 7, 10, wood);
            trim(x + 2, 12, 7, 6, wood);
            const a = x === 5 ? 13 : 18;
            r(a - 1, 9, 2, 3, oak[0]);
            r(a - 1, 9, 2, 2, gold[2]);
            dot(a - 1, 9, amber);
          }
        }
        box(2, -11, 28, 11, 7, wood);
        r(3, -1, 26, 1, wood[1]);
        if (open) r(4, -1, 24, 1, ink);
        r(4, -9, 10, 1, wood[4]);
        r(16, -7, 8, 1, wood[2]);
        r(12, -6, 4, 1, wood[2]);
        if (v === 1 || v === 3) {
          r(5, -8, 8, 2, wood[0]);
          trim(6, -11, 6, 5, red);
          r(6, -11, 6, 1, red[4]);
          r(7, -14, 4, 3, moss[1]);
          r(8, -15, 1, 3, moss[3]);
          line(7, -12, 5, -14, moss[2]);
          line(10, -13, 13, -15, moss[2]);
        }
        break;
      }
      case 'fridge': {
        const p = v === 3 ? sea : salt;
        shade(5, 11, 22, 13, 36);
        box(5, -15, 22, 39, 9, p);
        r(6, 3, 20, 2, p[0]);
        r(6, 2, 20, 1, p[1]);
        r(8, -3, 2, 5, iron[1]);
        r(8, -3, 1, 4, p[4]);
        if (open) {
          r(6, 5, 20, 17, p[1]);
          r(7, 6, 18, 15, coal);
          for (const y of [10, 15, 20]) r(7, y, 18, 1, iron[2]);
          box(20, 5, 11, 19, 3, p);
          r(22, 9, 7, 12, p[1]);
          for (const y of [13, 18]) r(21, y, 8, 2, p[3]);
        } else {
          r(8, 6, 2, 8, iron[1]);
          r(8, 6, 1, 7, p[4]);
          r(17, 7, 6, 7, iron[1]);
          r(17, 7, 5, 6, paper);
          r(18, 9, 3, 1, salt[2]);
          r(18, 11, 2, 1, salt[2]);
          r(18, 6, 2, 2, red[2]);
          r(13, 4, 2, 2, sea[2]);
          chips(7, 18, 17, 4, 7);
        }
        if (!open) vents(10, 20, 12, 1, iron);
        r(8, -11, 9, 1, p[2]);
        r(10, -10, 6, 1, p[2]);
        r(9, -12, 5, 1, p[4]);
        r(17, -3, 3, 2, gold[2]);
        r(18, -3, 1, 2, gold[4]);
        chips(20, -12, 4, 10, 5);
        break;
      }
      case 'shelf': {
        shade(2, 13, 28, 10, 30);
        r(3, -6, 26, 25, ink);
        r(4, -5, 24, 23, coal);
        for (let i = 0; i < 3; i++) {
          const y = i * 9 + 2;
          r(3, y - 3, 26, 5, wood[1]);
          r(3, y, 26, 2, wood[3]);
          r(3, y + 2, 26, 1, ink);
          if (!open) {
            let a = 5;
            for (let j = 0; j < 4; j++) {
              const p = [red, zinc, pine, gold, sea, iron][rand(6)];
              const h = rand(4) + 3;
              if (rand(5)) {
                r(a, y - h, 4, h, ink);
                r(a, y - h, 3, h - 1, p[2]);
                r(a, y - h, 1, h - 2, p[3]);
                r(a, y - h + 1, 3, 1, salt[3]);
                if (h > 4) r(a + 1, y - h - 2, 1, 2, p[3]);
              }
              a += 5;
            }
          }
        }
        for (const x of [2, 27]) {
          r(x, -9, 3, 33, ink);
          r(x + 1, -8, 1, 31, iron[3]);
        }
        box(1, -14, 30, 9, 5, iron);
        chips(3, -12, 23, 4, 3);
        break;
      }
      case 'crates': {
        function crate(x, y, w, h, d, p) {
          box(x, y, w, h, d, p);
          planks(x + 2, y + 1, w - 4, d - 1, p, 1);
          if (open) {
            r(x + 1, y + 1, w - 2, d - 1, p[4]);
            r(x + 2, y + 2, w - 4, d - 2, ink);
          }
          const floor = y + h - 3,
            a = y + d + 2;
          r(x + 2, a, w - 4, h - d - 4, p[1]);
          for (let i = x + 3; i < x + w - 3; i += 4) r(i, a, 3, h - d - 4, p[2]);
          line(x + 2, floor, x + w - 4, a, p[0]);
          line(x + 2, floor - 1, x + w - 4, a - 1, p[3]);
          line(x + 3, floor, x + w - 3, a, p[3]);
          line(x + 2, floor - 2, x + w - 4, a - 2, p[4]);
          r(x + 1, floor, w - 2, 2, p[3]);
          r(x + 1, floor, w - 3, 1, p[4]);
          bolt(x + 1, floor);
          bolt(x + w - 3, floor);
        }
        shade(0, 6, 32, 18, 21);
        crate(5, -8, 20, 22, 8, oak);
        crate(14, 7, 18, 18, 6, pine);
        crate(0, 4, 17, 18, 6, wood);
        r(17, 14, 5, 4, salt[3]);
        r(18, 15, 3, 1, iron[1]);
        break;
      }
      case 'bin': {
        shade(7, 11, 18, 13, 20);
        legs(8, 19, 16, 6, iron);
        box(7, 0, 18, 23, 6, sea);
        for (const x of [10, 13, 16, 19]) {
          r(x, 10, 1, 10, sea[3]);
          r(x + 1, 11, 1, 9, sea[1]);
        }
        chips(9, 16, 10, 4, 3, sea);
        box(5, -1, 22, 11, 7, sea);
        if (open) {
          box(5, -8, 22, 10, 2, sea);
          r(6, 0, 20, 7, sea[3]);
          r(7, 1, 18, 5, black);
        } else handle(12, 1, 8);
        handle(11, 7, 10);
        break;
      }
      case 'medkit': {
        shade(4, 12, 24, 10);
        cut(11, 1, 10, 6, ink);
        r(12, 2, 8, 4, iron[3]);
        r(13, 3, 6, 3, ink);
        box(4, 5, 24, 17, 9, salt);
        if (open) {
          box(4, -4, 24, 11, 2, salt);
          r(6, 6, 20, 8, salt[4]);
          r(7, 7, 18, 6, coal);
        }
        const a = open ? -1 : 6;
        r(14, a, 4, 8, red[2]);
        r(11, a + 2, 10, 4, red[2]);
        r(11, a + 2, 10, 1, red[3]);
        r(5, 16, 22, 1, iron[1]);
        for (const x of [8, 21]) trim(x, 15, 3, 4, iron);
        break;
      }
      case 'toolbox': {
        shade(2, 12, 28, 11);
        box(3, 5, 26, 18, 7, red);
        r(4, 15, 24, 1, ink);
        trim(6, 17, 20, 5, red);
        handle(12, 18, 8);
        if (open) {
          box(3, -1, 26, 8, 2, red);
          r(4, 6, 24, 6, red[3]);
          r(5, 6, 22, 5, coal);
          r(7, 7, 2, 4, iron[2]);
          r(10, 7, 7, 2, red[1]);
        } else {
          cut(9, 2, 14, 7, ink);
          r(10, 3, 12, 5, iron[2]);
          r(11, 5, 10, 3, red[2]);
          r(11, 3, 9, 1, iron[4]);
        }
        for (const x of [7, 22]) {
          r(x, 13, 3, 4, ink);
          r(x, 13, 2, 3, iron[3]);
          bolt(x + 1, 14);
        }
        chips(6, 9, 16, 4, 4, red);
        break;
      }
      case 'drum':
      case 'barrel': {
        const p = key === 'drum' ? [red, gold, red, zinc][v] : iron;
        shade(6, 15, 20, 8, 19);
        drum(6, -1, 20, 25, p);
        if (open) oval(8, 0, 16, 4, black);
        chips(8, 17, 14, 4, 6);
        chips(9, 4, 12, 4, 5);
        if (key === 'drum') {
          for (let i = 0; i <= 3; i++) r(15 - i, 9 + i, 1 + i * 2, 1, gold[3]);
          for (let i = 1; i < 4; i++) r(12 + i, 12 + i, 7 - i * 2, 1, gold[3]);
          r(15, 10, 1, 3, ink);
          dot(15, 14, ink);
        }
        break;
      }
      case 'car': {
        // A tide-stranded estate car. Rain tracks on the windows, flaking
        // sills, and one flat tyre.
        const p = [zinc, red, sea, salt][v];
        shade(-8, 9, 47, 16, 19);
        cut(-8, 6, 47, 16, ink);
        cut(-9, 10, 49, 12, ink);
        cut(5, -5, 28, 16, ink);
        r(3, -2, 31, 14, ink);
        r(1, 0, 34, 9, ink);
        cut(5, -4, 27, 16, p[2]);
        r(6, -4, 24, 1, p[4]);
        r(7, -3, 24, 5, p[3]);
        line(4, -3, -1, 6, ink);
        line(5, -3, 0, 6, ink);
        r(0, 3, 34, 7, p[2]);
        r(2, 0, 31, 7, p[2]);
        r(5, 1, 27, 1, p[4]);
        r(10, 2, 22, 8, coal);
        for (const x of [12, 22, 27]) {
          const w = x === 12 ? 8 : x === 22 ? 4 : 5;
          r(x, 3, w, 6, zinc[1]);
          r(x, 3, w - 1, 2, black);
          line(x, 9, x + 3, 5, zinc[2]);
        }
        r(21, 1, 1, 16, p[1]);
        r(20, 2, 1, 8, p[2]);
        r(26, 2, 1, 8, p[2]);
        for (let i = 0; i < 8; i++) {
          const a = i >> 1;
          r(5 - a, i - 1, 5, 1, ink);
          r(6 - a, i - 1, 3, 1, i < 3 ? zinc[1] : zinc[2]);
          dot(5 - a, i - 1, zinc[3]);
        }
        line(9, 0, 4, 9, p[3]);
        line(10, 0, 5, 9, p[2]);
        line(5, 0, 1, 6, zinc[4]);
        r(-4, 6, 8, 4, p[3]);
        r(-7, 8, 45, 3, p[2]);
        r(-6, 7, 10, 2, p[3]);
        r(-7, 9, 11, 1, p[4]);
        r(-8, 10, 46, 10, p[2]);
        r(-8, 10, 44, 1, p[3]);
        r(-8, 18, 46, 3, p[1]);
        r(2, 13, 33, 1, p[1]);
        r(2, 14, 33, 1, p[3]);
        r(10, 14, 1, 6, p[1]);
        r(20, 11, 1, 9, p[1]);
        for (const x of [16, 23]) {
          r(x, 11, 4, 2, p[0]);
          r(x, 11, 3, 1, iron[3]);
        }
        r(-8, 12, 6, 6, ink);
        r(-8, 13, 5, 1, iron[2]);
        r(-8, 15, 5, 1, iron[2]);
        r(-9, 11, 2, 4, gold[3]);
        r(-3, 11, 4, 4, iron[1]);
        r(-3, 11, 3, 3, salt[3]);
        r(-3, 11, 3, 1, paper);
        r(-8, 18, 8, 2, iron[2]);
        r(-8, 18, 7, 1, salt[3]);
        r(35, 11, 3, 5, red[1]);
        r(35, 11, 3, 2, gold[3]);
        r(35, 18, 4, 2, iron[2]);
        r(8, 8, 4, 3, ink);
        r(8, 8, 3, 1, iron[3]);
        chips(4, 14, 31, 6, 30);
        chips(28, 5, 8, 6, 8);
        chips(14, -2, 13, 3, 5);
        for (const x of [7, 29]) {
          oval(x - 6, 14, 12, 12, ink);
          oval(x - 5, 16, 10, 10, black);
          oval(x - 4, 16, 8, 8, soft);
          oval(x - 3, 17, 6, 6, iron[2]);
          oval(x - 2, 18, 5, 5, iron[0]);
          r(x - 1, 19, 2, 2, rust[3]);
          r(x - 2, 17, 3, 1, iron[3]);
          dot(x + 2, 21, iron[3]);
        }
        if (open) {
          cut(11, 2, 11, 18, black);
          r(12, 12, 8, 5, pine[0]);
          r(17, 7, 3, 6, pine[1]);
          trim(9, 7, 7, 16, p);
          r(10, 8, 5, 7, ink);
          r(11, 9, 3, 6, zinc[1]);
          r(10, 16, 5, 1, p[4]);
        } else {
          line(16, 5, 19, 7, iron[3]);
          line(19, 7, 17, 9, iron[2]);
          line(18, 6, 19, 4, iron[2]);
        }
        r(3, 25, 7, 1, moss[1]);
        r(4, 24, 3, 1, moss[2]);
        line(4, 23, 2, 21, moss[3]);
        break;
      }
      case 'dinghy': {
        const p = [red, zinc, sea, red][v];
        shade(-6, 7, 44, 15);
        for (let i = 0; i < 10; i++) {
          const j = i >> 1;
          r(-6 + i, 12 + i, 44 - i - j, 2, ink);
          r(-5 + i, 12 + i, 42 - i - j, 1, i < 7 ? p[2] : p[1]);
        }
        oval(-7, 2, 43, 16, ink);
        r(10, 2, 29, 16, ink);
        oval(-6, 3, 42, 14, salt[3]);
        r(10, 3, 28, 14, salt[3]);
        oval(-4, 4, 41, 12, wood[0]);
        r(10, 4, 26, 12, wood[0]);
        oval(-3, 6, 38, 9, ink);
        r(12, 6, 24, 9, ink);
        oval(2, 8, 30, 7, oak[1]);
        r(12, 8, 23, 7, oak[1]);
        for (let i = 0; i < 2; i++) r(5, 10 + i * 3, 30, 1, oak[0]);
        for (const x of [6, 17, 28]) {
          r(x, 4, 5, 12, wood[0]);
          r(x, 4, 4, 11, pine[2]);
          r(x, 4, 1, 9, pine[4]);
          r(x + 1, 5, 2, 9, pine[3]);
        }
        r(8, 16, 29, 1, paper);
        r(8, 19, 27, 1, salt[2]);
        r(8, 18, 28, 1, p[3]);
        chips(6, 19, 23, 2, 6);
        oval(9, 14, 9, 10, ink);
        oval(10, 15, 7, 8, iron[0]);
        oval(11, 16, 5, 6, ink);
        r(12, 17, 3, 4, p[1]);
        r(12, 17, 3, 2, salt[2]);
        r(12, 13, 2, 3, pine[3]);
        if (!open) {
          cut(20, 7, 9, 8, navy[0]);
          r(21, 8, 7, 5, navy[2]);
          r(22, 8, 5, 2, navy[3]);
        }
        line(0, 13, 29, 2, wood[0]);
        line(0, 12, 29, 1, pine[4]);
        line(1, 11, 9, 8, pine[3]);
        line(0, 10, 8, 7, pine[3]);
        break;
      }
      case 'net': {
        shade(2, 9, 28, 14);
        for (const [x, y] of [
          [7, 0],
          [1, 6],
        ]) {
          box(x, y, 23, 16, 7, pine);
          r(x + 2, y + 1, 19, 13, coal);
          for (let i = 0; i < 19; i++) {
            for (let j = 0; j < 13; j++) {
              if ((i + j) % 5 === 0 || (19 - i + j) % 5 === 0)
                dot(x + 2 + i, y + 1 + j, j < 6 ? sea[3] : sea[2]);
            }
          }
          r(x + 1, y + 7, 21, 1, pine[3]);
          for (let i = 0; i < 3; i++) r(x + 5 + i * 6, y + 1, 1, 14, pine[2]);
          if (open) {
            r(x + 6, y + 1, 11, 6, pine[2]);
            r(x + 7, y + 2, 9, 4, ink);
            r(x + 6, y + 6, 11, 1, pine[0]);
          }
        }
        for (const [x, y] of [
          [2, 14],
          [7, 16],
          [12, 16],
          [17, 15],
          [21, 13],
        ]) {
          oval(x, y, 5, 5, ink);
          oval(x, y, 4, 4, red[2]);
          r(x + 1, y, 2, 2, red[4]);
        }
        for (let i = 0; i < 3; i++) {
          oval(20, 20 - i * 2, 12, 6, oak[0]);
          oval(21, 20 - i * 2, 10, 5, pine[3]);
          oval(23, 21 - i * 2, 6, 3, oak[1]);
        }
        break;
      }
      case 'rubble': {
        shade(1, 10, 29, 13);
        for (let i = 0; i < 32; i++) {
          const x = rand(27),
            y = 9 + rand(14),
            p = [iron, pine, rust][rand(3)];
          const w = 2 + rand(4);
          cut(x, y, w + 2, 4, p[0]);
          r(x + 1, y, w, 2, p[2]);
          r(x + 1, y, w - 1, 1, p[3]);
        }
        for (let i = 0; i < 4; i++) line(2, 16 + i, 21, 6 + i, [ink, pine[3], pine[2], pine[1]][i]);
        oval(16, 8, 13, 12, ink);
        oval(17, 9, 11, 10, rust[2]);
        oval(18, 10, 9, 9, coal);
        oval(20, 12, 6, 6, iron[2]);
        oval(21, 13, 4, 4, ink);
        r(20, 9, 5, 1, iron[3]);
        for (let i = 0; i < 3; i++) line(7, 7 + i, 21, 21 + i, [iron[3], iron[2], ink][i]);
        if (!open) {
          trim(8, 13, 9, 7, gold);
          vents(10, 15, 5, 2, gold);
        }
        chips(4, 18, 18, 5, 7, moss);
        break;
      }
      case 'desk': {
        shade(1, 9, 30, 14, 16);
        legs(3, 11, 26, 13, wood);
        legs(4, 6, 24, 12, wood);
        r(5, 9, 20, 7, wood[0]);
        box(18, 7, 12, 17, 5, wood);
        for (const y of [13, 18]) {
          trim(19, y, 10, 5, wood);
          r(22, y + 1, 4, 1, gold[3]);
        }
        box(1, 0, 30, 14, 10, wood);
        planks(3, 1, 25, 9, wood, 1);
        if (open) {
          r(19, 14, 10, 4, black);
          box(18, 16, 12, 6, 2, wood);
          r(21, 19, 5, 1, gold[3]);
        }
        r(10, 5, 9, 6, pine[0]);
        r(10, 4, 9, 6, salt[3]);
        r(12, 3, 9, 6, paper);
        for (const y of [4, 6, 7]) r(13, y, y === 7 ? 4 : 7, 1, salt[2]);
        r(22, 1, 6, 5, ink);
        r(22, 1, 5, 3, iron[1]);
        r(22, 1, 5, 1, iron[3]);
        r(23, 3, 1, 1, teal);
        oval(3, 3, 7, 4, coal);
        r(5, -5, 2, 10, iron[1]);
        r(5, -5, 1, 9, iron[4]);
        cut(4, -8, 8, 6, ink);
        cut(5, -7, 6, 5, sea[2]);
        r(5, -6, 5, 1, sea[4]);
        r(5, -3, 6, 1, amber);
        halo(9, 0, 8, '#ffce5736');
        break;
      }
      case 'suitcase': {
        shade(4, 12, 24, 10);
        const p = [oak, pine, sea, navy][v];
        box(4, 5, 24, 17, 10, p);
        r(5, 17, 22, 1, p[0]);
        if (open) {
          box(4, -4, 24, 11, 2, p);
          trim(6, -1, 20, 7, p);
          r(5, 6, 22, 9, p[3]);
          r(6, 7, 20, 7, ink);
        } else {
          r(14, 8, 6, 5, paper);
          r(15, 9, 4, 2, red[2]);
          r(15, 12, 2, 1, sea[1]);
        }
        for (const x of [8, 22]) {
          r(x, open ? 15 : 6, 2, open ? 6 : 15, oak[0]);
          r(x, 15, 1, 5, oak[2]);
          r(x, 16, 2, 3, gold[3]);
          dot(x, 17, oak[0]);
        }
        handle(12, 17, 8);
        break;
      }
      case 'machinery': {
        const p = [gold, red, sea, gold][v];
        shade(1, 10, 30, 14, 21);
        post(20, -11, 17, iron);
        r(18, -12, 9, 3, ink);
        r(19, -12, 7, 1, iron[3]);
        r(21, -6, 3, 2, rust[2]);
        post(5, -5, 9, iron);
        box(1, 8, 30, 16, 9, iron);
        vents(4, 19, 24, 2, iron);
        box(2, -2, 28, 21, 8, p);
        trim(4, 7, 12, 11, iron);
        vents(6, 9, 8, 4, iron);
        r(17, 7, 10, 10, ink);
        r(18, 8, 8, 8, iron[1]);
        if (!open) {
          r(19, 9, 6, 3, salt[3]);
          line(21, 11, 23, 9, red[1]);
          r(19, 14, 2, 1, teal);
          r(22, 14, 2, 1, red[3]);
        } else {
          r(18, 8, 8, 8, black);
          line(18, 10, 22, 15, red[2]);
          line(24, 9, 23, 13, sea[3]);
        }
        oval(6, 0, 8, 4, ink);
        r(7, 0, 6, 2, iron[2]);
        r(8, 0, 4, 1, iron[4]);
        for (const x of [15, 19, 23]) r(x, 0, 2, 4, p[1]);
        chips(6, 5, 21, 2, 7);
        chips(4, 17, 23, 2, 8);
        for (const x of [0, 29]) {
          r(x, 2, 3, 20, ink);
          r(x + 1, 3, 1, 18, iron[3]);
        }
        break;
      }
      case 'bench': {
        shade(0, 9, 32, 15, 22);
        legs(2, 10, 28, 14, iron);
        r(3, 12, 25, 9, wood[0]);
        r(4, 18, 24, 3, wood[2]);
        r(5, 16, 9, 4, ink);
        r(6, 16, 7, 3, red[2]);
        r(6, 16, 6, 1, red[3]);
        box(1, -10, 30, 17, 3, wood);
        r(3, -6, 26, 11, pine[1]);
        for (let x = 4; x < 29; x += 3) for (let y = -6; y < 5; y += 3) dot(x, y, pine[0]);
        r(5, -4, 3, 8, ink);
        r(6, -4, 1, 7, pine[4]);
        r(3, -5, 7, 3, ink);
        r(4, -5, 5, 2, iron[2]);
        r(4, -5, 4, 1, iron[4]);
        for (const [x, y] of [
          [13, -4],
          [17, -3],
          [21, -2],
        ]) {
          r(x, y, 1, 6, iron[4]);
          r(x - 1, y - 1, 3, 2, iron[3]);
          dot(x, y - 1, pine[1]);
          r(x + 1, y, 1, 6, iron[1]);
        }
        r(25, -5, 2, 5, red[2]);
        r(25, 0, 1, 4, iron[4]);
        box(0, 3, 32, 12, 8, oak);
        planks(1, 4, 30, 7, pine, 1);
        r(4, 5, 10, 5, zinc[1]);
        r(4, 5, 9, 4, zinc[3]);
        r(5, 6, 7, 1, zinc[4]);
        line(16, 9, 22, 6, iron[0]);
        line(16, 8, 22, 5, iron[4]);
        r(9, 7, 2, 1, teal);
        dot(12, 6, teal);
        r(5, 7, 1, 2, zinc[4]);
        r(5, 12, 7, 2, iron[1]);
        r(5, 12, 7, 1, iron[3]);
        r(7, 13, 2, 1, iron[0]);
        r(14, 14, 4, 5, red[1]);
        r(14, 14, 3, 3, red[2]);
        r(14, 14, 3, 1, salt[3]);
        r(15, 17, 2, 1, red[3]);
        trim(22, 7, 8, 7, iron);
        r(21, 6, 10, 3, iron[0]);
        r(21, 6, 9, 1, iron[4]);
        r(25, 11, 2, 6, iron[2]);
        r(23, 16, 6, 2, ink);
        r(23, 16, 5, 1, iron[4]);
        break;
      }
      case 'stove': {
        shade(5, 11, 22, 13, 19);
        legs(7, 17, 18, 7, iron);
        post(18, -20, 23, iron);
        r(17, -21, 8, 3, ink);
        r(18, -21, 6, 1, iron[3]);
        r(18, -14, 6, 2, rust[1]);
        r(18, -14, 6, 1, rust[3]);
        box(6, 0, 20, 21, 8, iron);
        trim(8, 9, 13, 10, iron);
        r(10, 11, 9, 6, ink);
        if (!open) {
          oval(11, 13, 7, 4, red[2]);
          r(12, 13, 2, 3, red[3]);
          r(16, 12, 1, 4, red[3]);
          r(12, 15, 5, 2, gold[3]);
          r(14, 14, 2, 2, amber);
        } else {
          r(11, 15, 7, 1, iron[1]);
          r(13, 14, 3, 1, iron[2]);
        }
        r(21, 13, 3, 2, ink);
        dot(22, 13, iron[4]);
        r(5, 7, 22, 2, ink);
        r(5, 7, 21, 1, iron[3]);
        r(5, 20, 22, 2, ink);
        r(6, 20, 20, 1, rust[2]);
        cut(9, -4, 10, 9, ink);
        r(10, -3, 8, 7, sea[2]);
        r(10, -3, 2, 6, sea[3]);
        oval(9, -5, 10, 5, sea[0]);
        oval(10, -4, 8, 3, iron[3]);
        r(13, -6, 3, 3, ink);
        r(7, -3, 3, 2, ink);
        r(18, -3, 3, 2, ink);
        if (!open) halo(14, 15, 13, '#ff832f54');
        break;
      }
      case 'bed': {
        const p = [sea, navy, red, sea][v];
        shade(5, 3, 22, 22);
        legs(5, 10, 22, 15, pine);
        box(5, -6, 22, 12, 3, wood);
        r(6, -2, 20, 4, wood[1]);
        box(5, 0, 22, 23, 16, pine);
        box(6, -1, 20, 22, 16, salt);
        cut(8, 1, 15, 7, iron[1]);
        cut(8, 0, 15, 7, salt[2]);
        cut(9, 0, 13, 6, salt[3]);
        r(10, 1, 8, 1, salt[4]);
        r(11, 5, 9, 1, salt[2]);
        cut(6, 7, 20, 14, p[1]);
        r(7, 7, 17, 12, p[2]);
        r(7, 7, 2, 11, p[3]);
        r(7, 15, 17, 1, p[3]);
        r(7, 7, 18, 3, p[3]);
        r(8, 7, 14, 1, p[4]);
        r(7, 10, 17, 1, p[1]);
        line(9, 14, 12, 12, p[1]);
        line(10, 14, 13, 12, p[3]);
        line(20, 11, 23, 15, p[1]);
        r(7, 17, 19, 1, salt[2]);
        r(7, 17, 14, 1, salt[3]);
        r(7, 20, 18, 1, p[0]);
        break;
      }
      case 'pump': {
        // A filtered rain barrel, with an iron tap and a short, broken downpipe.
        shade(5, 13, 23, 11, 27);
        box(5, 13, 22, 11, 6, iron);
        const p = [sea, zinc, zinc, sea][v];
        drum(6, -4, 21, 26, p);
        oval(7, -3, 19, 5, p[4]);
        oval(8, -3, 17, 4, ink);
        oval(9, -2, 15, 3, zinc[1]);
        r(11, -1, 11, 1, '#65bfc1');
        r(15, -1, 4, 1, '#bff6dd');
        r(21, -9, 6, 9, ink);
        r(22, -8, 4, 7, iron[2]);
        r(22, -8, 1, 6, iron[4]);
        r(20, -9, 8, 3, iron[0]);
        r(21, -9, 6, 2, iron[3]);
        r(17, -3, 8, 3, iron[1]);
        r(17, -3, 7, 1, iron[4]);
        dot(18, 0, teal);
        r(10, 7, 2, 7, p[3]);
        r(10, 7, 1, 7, p[4]);
        // Droplet stencil.
        r(15, 5, 1, 6, '#bff6dd');
        r(14, 7, 3, 5, '#bff6dd');
        r(13, 9, 5, 2, '#bff6dd');
        dot(14, 10, paper);
        chips(19, 11, 4, 5, 3, rust);
        r(3, 12, 7, 4, ink);
        r(3, 12, 7, 2, gold[1]);
        r(4, 12, 5, 1, gold[3]);
        r(3, 13, 3, 5, ink);
        r(3, 13, 2, 4, gold[2]);
        r(3, 13, 1, 3, gold[4]);
        r(6, 10, 2, 3, iron[1]);
        r(5, 9, 5, 2, iron[0]);
        r(5, 9, 4, 1, red[3]);
        r(4, 19, 1, 2, zinc[4]);
        r(3, 20, 2, 1, teal);
        oval(0, 22, 12, 5, zinc[1]);
        r(3, 23, 5, 1, zinc[3]);
        r(6, 25, 4, 1, zinc[4]);
        break;
      }
      case 'radio': {
        shade(3, 11, 26, 11);
        for (let i = 0; i < 2; i++) line(24 + i, 10, 28 + i, -13, [iron[4], ink][i]);
        r(28, -14, 3, 3, ink);
        dot(29, -13, red[3]);
        r(8, -1, 14, 6, ink);
        r(9, 0, 12, 4, iron[2]);
        r(10, 1, 10, 3, ink);
        box(3, 3, 26, 19, 6, sea);
        r(5, 10, 11, 10, ink);
        for (let i = 0; i < 4; i++) r(6, 11 + i * 2, 9, 1, iron[1]);
        r(17, 10, 10, 5, ink);
        r(18, 11, 8, 3, sea[1]);
        r(18, 12, 8, 1, teal);
        r(20, 11, 1, 3, amber);
        for (const x of [17, 23]) {
          oval(x, 16, 4, 4, ink);
          oval(x, 16, 3, 3, iron[2]);
          dot(x + 1, 16, iron[4]);
        }
        r(6, 5, 5, 2, iron[1]);
        r(6, 5, 5, 1, iron[4]);
        r(22, 6, 3, 2, sea[1]);
        r(22, 6, 2, 1, amber);
        halo(21, 12, 11, '#6adbbe44');
        break;
      }
      case 'fire': {
        shade(4, 10, 24, 13);
        oval(5, 10, 22, 14, coal);
        for (let i = 0; i < 12; i++) {
          const x = 14 + Math.round(10 * Math.cos((i * Math.PI) / 6)),
            y = 15 + Math.round(6 * Math.sin((i * Math.PI) / 6));
          cut(x, y, 6, 5, iron[0]);
          cut(x + 1, y, 4, 4, iron[1]);
          r(x + 1, y, 3, 1, iron[3]);
        }
        for (let i = 0; i < 4; i++) {
          const p = [pine[3], oak[2], oak[1], ink][i];
          line(8, 12 + i, 22, 19 + i, p);
          line(8, 19 + i, 22, 12 + i, p);
        }
        if (open) {
          oval(10, 13, 12, 6, iron[1]);
          line(11, 14, 19, 18, ink);
          line(12, 18, 18, 13, coal);
          dot(14, 16, salt[2]);
          dot(17, 15, salt[3]);
          dot(19, 17, salt[1]);
          break;
        }
        oval(9, 10, 14, 11, red[1]);
        for (const [x, y, w, h] of [
          [10, 6, 4, 11],
          [14, -2, 6, 21],
          [19, 3, 4, 14],
        ]) {
          const flicker = [0, 2, 1, -1][(v + x) & 3];
          for (let i = 0; i < h + flicker; i++) {
            const a = Math.min(w, Math.round(i / 3) + 1);
            r(x + Math.round(1.3 * Math.cos(i * 0.55 + v * 1.54)), y + i - flicker, a, 1, red[3]);
          }
        }
        oval(11, 8, 10, 10, gold[3]);
        line(15, 10, 15 + (v & 1), 4 - v, gold[3]);
        r(14, 7, 2, 7, gold[3]);
        line(19, 7, 18, 10, gold[3]);
        oval(14, 11, 5, 7, amber);
        r(15, 10 + (v & 1), 2, 6, paper);
        dot(11, 3 - v, gold[3]);
        r(20 + v, -3 - v, 1, 2, gold[3]);
        r(13 - v, -6 - v * 2, 1, 2, gold[3]);
        halo(16, 13, 22 + (v % 3), '#ff8b2266');
        break;
      }
      case 'buoy': {
        shade(6, 14, 20, 10, 24);
        for (let i = 0; i < 2; i++) {
          line(9 + i, 14, 14 + i, -3, [ink, red[3]][i]);
          line(21 + i, 14, 16 + i, -3, [red[2], ink][i]);
        }
        r(14, -6, 4, 21, ink);
        r(15, -6, 2, 21, red[2]);
        r(15, -4, 1, 20, red[3]);
        oval(5, 10, 22, 14, ink);
        r(5, 14, 22, 5, ink);
        oval(6, 11, 20, 12, red[1]);
        oval(6, 9, 20, 12, red[2]);
        oval(6, 8, 20, 10, salt[3]);
        oval(7, 8, 18, 8, red[3]);
        oval(10, 8, 12, 6, red[2]);
        r(14, 6, 4, 6, red[1]);
        r(10, 11, 2, 1, red[4]);
        cut(11, -7, 10, 9, ink);
        r(12, -6, 8, 7, red[2]);
        r(13, -6, 6, 4, gold[3]);
        r(14, -6, 3, 3, amber);
        r(10, -7, 12, 2, ink);
        r(11, -8, 10, 2, red[3]);
        chips(16, 16, 6, 4, 4);
        halo(16, -4, 12, '#ffd24655');
        break;
      }
      case 'chair': {
        shade(9, 12, 14, 10, 17);
        legs(9, 10, 14, 14, wood);
        for (const x of [9, 20]) r(x, -1, 3, 17, wood[0]);
        trim(9, -1, 14, 8, wood);
        box(8, 10, 16, 8, 5, wood);
        planks(9, 11, 14, 4, wood, 1);
        break;
      }
      case 'table': {
        shade(1, 9, 30, 15, 14);
        legs(3, 4, 26, 13, wood);
        legs(3, 13, 26, 12, wood);
        box(1, 0, 30, 17, 12, wood);
        planks(2, 1, 28, 11, wood, 1);
        chips(4, 3, 23, 7, 3, wood);
        if (v === 1) {
          oval(7, 4, 10, 6, salt[1]);
          oval(7, 3, 10, 6, salt[3]);
          oval(9, 4, 6, 4, salt[2]);
        }
        if (v === 2) {
          r(11, 4, 8, 6, salt[3]);
          r(13, 5, 5, 1, iron[2]);
          r(13, 7, 4, 1, iron[3]);
        }
        break;
      }
      case 'sofa': {
        const p = [sea, red, navy, moss][v];
        shade(0, 9, 32, 15, 16);
        legs(2, 18, 28, 7, wood);
        box(1, 0, 30, 22, 5, p);
        for (const x of [5, 16]) {
          trim(x, 5, 11, 10, p);
          box(x, 11, 11, 9, 5, p);
        }
        for (const x of [0, 26]) box(x, 7, 6, 15, 9, p);
        chips(7, 7, 4, 6, 4, oak);
        chips(19, 14, 4, 3, 3, p);
        break;
      }
      case 'toilet': {
        shade(8, 9, 16, 15);
        box(8, 0, 16, 13, 4, salt);
        r(10, 5, 3, 1, iron[1]);
        cut(10, 14, 12, 10, salt[0]);
        cut(11, 15, 10, 8, salt[2]);
        oval(7, 9, 18, 12, ink);
        oval(8, 9, 16, 11, salt[2]);
        oval(8, 8, 16, 10, salt[4]);
        oval(10, 9, 12, 8, salt[1]);
        oval(11, 10, 10, 6, zinc[1]);
        r(12, 11, 4, 1, zinc[3]);
        break;
      }
      case 'bath': {
        shade(1, 10, 30, 14);
        legs(5, 18, 22, 6, iron);
        cut(2, 7, 28, 15, ink);
        cut(3, 8, 26, 13, salt[2]);
        r(5, 11, 5, 9, salt[3]);
        box(0, 3, 32, 15, 11, salt);
        cut(2, 4, 28, 10, salt[0]);
        cut(3, 5, 26, 8, salt[1]);
        cut(4, 7, 24, 6, salt[2]);
        r(6, 9, 3, 2, iron[1]);
        chips(5, 8, 21, 3, 4, rust);
        r(2, 2, 3, 8, ink);
        r(2, 2, 2, 7, iron[3]);
        r(2, 2, 6, 3, iron[1]);
        r(2, 2, 5, 1, iron[4]);
        break;
      }
      case 'rug': {
        const p = v === 1 ? sea : red;
        for (let y = 7; y < 25; y += 2) r(0, y, 32, 1, pine[4]);
        r(2, 6, 28, 20, p[0]);
        r(3, 7, 26, 18, p[2]);
        r(5, 9, 22, 14, pine[4]);
        r(6, 10, 20, 12, p[1]);
        for (let i = -5; i <= 5; i++) {
          const w = 5 - Math.abs(i);
          r(15 - w * 2, 16 + i, 1 + w * 4, 1, p[2]);
          dot(15 - w * 2, 16 + i, pine[4]);
          dot(15 + w * 2, 16 + i, pine[4]);
        }
        r(14, 14, 3, 5, pine[4]);
        r(12, 15, 7, 3, pine[4]);
        break;
      }
      case 'pallet': {
        shade(2, 6, 28, 19);
        for (let i = 0; i < 3; i++) r(3 + i * 10, 5, 5, 20, wood[0]);
        for (let i = 0; i < 4; i++) {
          const y = 4 + i * 5;
          r(2, y, 28, 5, oak[0]);
          r(2, y, 28, 3, wood[2]);
          r(2, y, 28, 1, wood[4]);
          r(2 + rand(16), y + 1, 7, 1, wood[3]);
          for (let j = 0; j < 3; j++) dot(5 + j * 10, y + 1, wood[0]);
        }
        break;
      }
      case 'tyre': {
        shade(6, 12, 20, 10);
        oval(6, 9, 20, 14, ink);
        r(6, 13, 20, 4, ink);
        for (let i = 0; i < 5; i++) line(7 + i * 4, 13, 9 + i * 4, 19, soft);
        oval(6, 7, 20, 12, coal);
        oval(7, 8, 18, 10, iron[1]);
        oval(8, 9, 17, 9, soft);
        oval(10, 10, 12, 7, black);
        oval(11, 13, 10, 4, iron[0]);
        break;
      }
      case 'plank': {
        shade(2, 13, 28, 7);
        for (let i = 0; i < 6; i++)
          line(2, 16 + i, 29, 9 + i, [wood[4], wood[3], wood[2], wood[3], wood[1], wood[0]][i]);
        bolt(5, 17);
        bolt(26, 11);
        line(11, 16, 19, 14, wood[1]);
        break;
      }
      case 'fence': {
        shade(0, 18, 32, 5, 16);
        for (const y of [6, 15]) {
          r(0, y, 32, 5, wood[0]);
          r(0, y, 32, 3, wood[2]);
          r(0, y, 32, 1, wood[4]);
          chips(1, y + 1, 28, 2, 5, wood);
        }
        for (const x of [4, 23]) {
          post(x, 3, 21);
          bolt(x + 2, 7);
          bolt(x + 2, 16);
        }
        break;
      }
      case 'post': {
        shade(11, 16, 11, 8);
        box(12, 0, 8, 24, 3, wood);
        r(15, 5, 1, 14, wood[1]);
        for (let i = 0; i < 3; i++) {
          r(11, 7 + 2 * i, 10, 2, oak[1]);
          r(11, 7 + 2 * i, 9, 1, pine[4]);
        }
        r(13, 14, 6, 2, moss[1]);
        r(12, 17, 8, 3, moss[1]);
        break;
      }
      case 'lamp': {
        shade(10, 16, 12, 7, 50);
        post(14, -30, 53, iron);
        drum(11, 8, 11, 16, iron);
        r(14, -9, 5, 5, salt[2]);
        r(15, -8, 3, 1, ink);
        r(15, -6, 2, 1, iron[1]);
        chips(14, -22, 3, 9, 5);
        for (let i = 0; i < 3; i++) line(14, -30 + i, 8, -34 + i, [iron[3], iron[1], ink][i]);
        cut(1, -35, 11, 7, ink);
        r(2, -34, 9, 2, iron[2]);
        r(3, -34, 6, 1, iron[4]);
        r(3, -31, 7, 2, amber);
        r(4, -31, 4, 1, paper);
        halo(6, -30, 18, '#ffdb6166');
        break;
      }
      case 'bollard': {
        shade(6, 13, 20, 10);
        box(6, 12, 20, 11, 7, iron);
        drum(10, 3, 12, 16, gold);
        oval(7, 1, 18, 9, ink);
        oval(7, 0, 18, 8, gold[1]);
        oval(7, -1, 18, 7, gold[3]);
        r(10, 0, 7, 1, gold[4]);
        chips(11, 0, 9, 4, 4);
        chips(10, 13, 8, 4, 5);
        break;
      }
      case 'pipe': {
        shade(0, 12, 32, 11);
        for (let i = 0; i < 2; i++) {
          const x = 1 + i * 19;
          cut(x, 5, 11, 18, rust[0]);
          r(x + 1, 6, 8, 16, rust[1]);
          r(x + 2, 6, 2, 16, rust[2]);
        }
        r(0, 6, 32, 15, ink);
        r(0, 7, 32, 12, iron[1]);
        r(0, 7, 32, 9, iron[2]);
        r(0, 8, 32, 4, iron[3]);
        r(0, 9, 32, 1, iron[4]);
        chips(1, 13, 28, 6, 11);
        for (const x of [5, 23]) {
          r(x, 5, 4, 17, ink);
          r(x, 5, 3, 16, rust[1]);
          r(x, 6, 2, 12, rust[2]);
          r(x, 8, 2, 4, rust[3]);
          bolt(x, 10);
        }
        break;
      }
      case 'anchor': {
        shade(4, 8, 23, 15);
        oval(10, 0, 11, 10, ink);
        oval(11, 1, 9, 8, iron[2]);
        oval(13, 3, 5, 4, coal);
        r(13, 7, 6, 18, ink);
        r(14, 7, 4, 17, iron[1]);
        r(14, 8, 2, 14, iron[3]);
        r(7, 10, 18, 4, ink);
        r(7, 10, 17, 2, iron[2]);
        r(8, 10, 14, 1, iron[4]);
        for (let i = 0; i < 4; i++) {
          const col = [iron[3], iron[1], iron[1], ink][i];
          line(5, 16 + i, 15, 22 + i, col);
          line(16, 22 + i, 26, 16 + i, col);
          r(3 + i, 14 + i, 5 - i, 2, col);
          r(24, 14 + i, 5 - i, 2, col);
        }
        chips(10, 15, 9, 6, 5);
        r(2, 12, 2, 6, ink);
        r(4, 13, 2, 4, iron[3]);
        dot(3, 13, iron[4]);
        r(6, 14, 1, 2, iron[2]);
        r(28, 12, 2, 6, ink);
        r(26, 13, 2, 4, iron[2]);
        dot(28, 13, iron[3]);
        r(25, 14, 1, 2, iron[2]);
        break;
      }
      case 'wheel': {
        shade(4, 7, 24, 17);
        oval(5, 3, 22, 21, wood[0]);
        oval(6, 4, 20, 18, wood[3]);
        oval(8, 6, 16, 15, ink);
        oval(9, 7, 14, 13, wood[0]);
        for (let i = 0; i < 8; i++) {
          const x = 16 + Math.round(13 * Math.cos((i * Math.PI) / 4)),
            y = 13 + Math.round(12 * Math.sin((i * Math.PI) / 4));
          line(16, 14, x, y + 1, wood[1]);
          line(16, 13, x, y, wood[3]);
          r(x - 1, y - 1, 3, 3, wood[2]);
          dot(x - 1, y - 1, wood[4]);
        }
        oval(12, 9, 8, 8, ink);
        oval(13, 10, 6, 6, gold[2]);
        r(15, 12, 2, 2, iron[1]);
        break;
      }
      case 'tank': {
        shade(2, 9, 28, 15, 30);
        legs(5, 17, 22, 7, iron);
        drum(2, -8, 28, 29, zinc);
        for (const y of [5, 9]) {
          r(3, y, 26, 1, zinc[1]);
          r(4, y + 1, 23, 1, zinc[3]);
        }
        oval(10, -11, 12, 6, ink);
        oval(11, -11, 10, 5, iron[1]);
        oval(11, -11, 10, 3, iron[3]);
        r(9, 0, 2, 17, zinc[3]);
        r(10, 1, 1, 12, zinc[4]);
        chips(5, 13, 19, 5, 9);
        r(13, 3, 7, 9, salt[3]);
        r(15, 6, 3, 4, zinc[2]);
        r(16, 4, 1, 6, zinc[2]);
        post(23, -4, 23, iron);
        r(22, 14, 7, 3, rust[1]);
        r(22, 14, 6, 1, rust[3]);
        break;
      }
      case 'tent': {
        // Olive fly over a shorter ochre inner tent. The ridge recedes
        // towards the back peg and the front hem sits on a tarred skirt.
        shade(1, 7, 29, 19, 31);
        line(19, -7, 31, 15, ink);
        line(20, -7, 32, 15, salt[2]);
        r(31, 13, 2, 5, ink);
        r(31, 13, 2, 1, iron[3]);
        for (let y = -8; y <= 25; y++) {
          const left = Math.max(14, 11 - y),
            right = Math.min(19 + Math.round((y + 8) * 0.41), 51 - y);
          r(left, y, right - left + 1, 1, ink);
          r(left + 1, y, right - left - 1, 1, moss[1]);
        }
        line(14, -3, 19, -8, ink);
        line(14, -2, 19, -7, gold[4]);
        line(15, -1, 19, -5, moss[3]);
        line(18, -2, 26, 21, moss[2]);
        line(20, 1, 26, 17, moss[3]);
        line(22, 4, 28, 20, moss[0]);
        line(24, 17, 27, 20, moss[2]);
        line(26, 24, 29, 19, moss[3]);

        // A recessed bedroll behind the rolled door flaps.
        for (let y = 0; y <= 24; y++) {
          const a = Math.round((y + 2) * 0.48);
          r(14 - a, y, 2 * a + 1, 1, black);
        }
        cut(1, 23, 25, 5, ink);
        r(5, 22, 17, 4, oak[1]);
        r(6, 22, 15, 2, pine[2]);
        cut(8, 20, 12, 6, ink);
        cut(9, 20, 10, 5, sea[1]);
        r(10, 21, 8, 1, sea[3]);
        r(9, 22, 9, 2, sea[2]);
        r(11, 22, 1, 2, sea[3]);
        r(16, 22, 1, 2, sea[1]);
        r(4, 26, 20, 1, iron[1]);
        if (v === 1 || v === 2) {
          // Reuse Mae's south-facing sprite in both cached occupied frames.
          c.save();
          c.beginPath();
          c.rect(7, 7, 14, 15);
          c.clip();
          Actors.player(c, 14, 38, 2, v === 2 ? 2.4 : 0, false, '', false, false, occupant || {});
          c.restore();
        }

        // The fly curls away on each side, tying the door back at the waist.
        for (let y = -2; y <= 25; y++) {
          const a = Math.round((y + 2) * 0.48),
            gap = Math.max(0, Math.min(8, a - 2));
          const left = 14 - a,
            right = 14 + a;
          r(left - 1, y, a - gap + 1, 1, ink);
          r(left, y, a - gap, 1, moss[3]);
          r(left, y, 1, 1, moss[4]);
          r(15 + gap, y, a - gap + 1, 1, moss[0]);
          r(15 + gap, y, a - gap, 1, moss[2]);
          r(right, y, 1, 1, moss[3]);
          if (y < 2) r(left, y, a * 2 + 1, 1, moss[3]);
          if (y < 1) continue;
          const roll = y < 14 ? 2 : y < 18 ? 1 : 3;
          r(14 - gap - roll, y, roll, 1, rust[2]);
          r(14 - gap, y, 1, 1, gold[3]);
          r(15 + gap, y, roll, 1, rust[1]);
          r(15 + gap, y, 1, 1, rust[4]);
        }
        for (const x of [4, 20]) {
          r(x, 15, 4, 2, oak[0]);
          r(x, 15, 3, 1, salt[2]);
          dot(x + 1, 15, paper);
        }
        line(5, 17, 3, 24, rust[3]);
        line(7, 19, 7, 24, rust[1]);
        line(23, 17, 25, 24, rust[2]);
        r(3, 25, 5, 1, oak[1]);
        r(23, 25, 4, 1, moss[0]);
        dot(5, 25, iron[3]);
        dot(24, 25, iron[2]);
        line(11, 3, 0, 23, ink);
        line(10, 3, -1, 23, salt[3]);
        line(21, 10, 30, 27, ink);
        line(22, 10, 31, 27, salt[2]);
        for (const [x, y] of [
          [-1, 22],
          [30, 26],
        ]) {
          r(x, y, 2, 4, ink);
          r(x, y, 2, 1, iron[4]);
          dot(x, y + 1, iron[2]);
        }
        r(13, -4, 3, 4, ink);
        r(13, -4, 2, 1, salt[4]);
        r(13, -3, 1, 3, pine[2]);
        break;
      }
      case 'flag': {
        // The pivot and the mouth stay fixed. A ripple travels down the
        // fabric with increasing amplitude towards the open end.
        shade(4, 15, 18, 9, 60);
        box(4, 13, 18, 11, 6, iron);
        for (const x of [6, 18]) bolt(x, 16);
        r(10, -40, 5, 60, ink);
        r(11, -39, 3, 57, iron[2]);
        r(11, -39, 1, 56, iron[4]);
        for (const y of [-26, -12, 2]) {
          r(11, y, 3, 7, red[1]);
          r(11, y, 2, 7, red[3]);
          r(11, y - 7, 3, 7, salt[2]);
          r(11, y - 7, 1, 7, paper);
        }
        cut(8, -41, 9, 5, ink);
        r(9, -40, 7, 3, iron[1]);
        r(9, -40, 5, 1, iron[4]);
        r(10, -38, 4, 1, iron[3]);
        oval(10, -45, 5, 5, ink);
        oval(10, -45, 4, 4, red[3]);
        dot(11, -44, amber);
        line(14, -37, 19, -43, ink);
        line(14, -36, 19, -42, pine[4]);
        line(14, -36, 19, -30, ink);
        line(14, -37, 19, -31, pine[3]);
        for (let i = 0; i < 27; i++) {
          const x = 19 + i,
            u = i / 26;
          const sag = Math.round(3 * u + u * 2.8 * Math.sin(i * 0.29 - v * Math.PI * 0.5));
          const top = -43 + sag + Math.floor(3 * u);
          const h = 14 - Math.floor(6 * u);
          const orange = !(Math.floor(i / 5.5) % 2);
          const p = orange ? ['#772825', '#d4471c', '#ff681e', '#ff9b37', '#ffd567'] : salt;
          r(x, top, 1, h, ink);
          if (i === 26) continue;
          r(x, top + 1, 1, h - 2, p[1]);
          r(x, top + 1, 1, h - 4, p[2]);
          r(x, top + 1, 1, 2, p[3]);
          dot(x, top + 1, p[4]);
          if (i === 11 || i === 21) r(x, top + 3, 1, h - 6, p[1]);
        }
        oval(17, -44, 6, 15, ink);
        oval(18, -43, 4, 13, red[1]);
        r(18, -40, 1, 7, red[3]);
        r(21, -40, 1, 9, red[2]);
        for (const y of [-18, 7, 15]) {
          r(9, y, 7, 3, ink);
          r(10, y, 5, 1, iron[3]);
          r(11, y + 1, 3, 1, iron[1]);
        }
        line(7, -34, 7, 5, pine[2]);
        line(7, -34, 10, -37, pine[4]);
        line(7, 5, 11, 10, pine[4]);
        r(6, 0, 3, 4, ink);
        r(6, 1, 2, 2, pine[3]);
        r(7, 7, 3, 2, oak[1]);
        r(8, 10, 3, 2, rust[3]);
        r(9, 20, 8, 1, rust[1]);
        r(10, 21, 2, 1, rust[2]);
        break;
      }
      case 'lifering': {
        shade(6, 16, 20, 7, 31);
        box(11, -12, 10, 36, 5, wood);
        for (const x of [14, 17]) r(x, -5, 1, 28, wood[1]);
        trim(4, -6, 24, 8, wood);
        for (const x of [6, 24]) bolt(x, -4);
        // Two loops of a faded line are wound around the frame.
        for (let k = 0; k < 2; k++) {
          for (let a = 0; a < 80; a++) {
            const angle = (a * Math.PI) / 40;
            const x = 16 + Math.round((13 - k) * Math.cos(angle)),
              y = 4 + Math.round((12 + k) * Math.sin(angle));
            r(x, y, 2, 2, oak[0]);
            dot(x, y, a % 3 === 0 ? pine[2] : pine[4]);
          }
        }
        line(10, 13, 6, 22, oak[0]);
        line(11, 13, 7, 22, pine[4]);
        r(5, 21, 4, 2, oak[1]);
        r(6, 21, 2, 1, pine[3]);
        for (let j = -12; j <= 12; j++)
          for (let i = -12; i <= 12; i++) {
            const d = Math.sqrt(i * i + j * j);
            if (d > 12 || d < 5.5) continue;
            const x = 16 + i,
              y = 3 + j;
            const p = Math.abs(i) < 3 || Math.abs(j) < 3 ? salt : red;
            const back = i + j > 1;
            let shade = back ? 2 : 3;
            if (d > 10 || d < 7.5) shade = back ? 1 : 2;
            if (d > 9 && d < 10 && i + j < -3) shade = 4;
            dot(x, y, d > 11 || d < 6.5 ? ink : p[shade]);
          }
        for (const x of [11, 20]) r(x, 16, 1, 5, oak[0]);
        r(12, 19, 8, 2, oak[0]);
        r(12, 19, 7, 1, pine[4]);
        r(13, 21, 6, 1, pine[3]);
        break;
      }
      case 'quay': {
        shade(0, 13, 32, 10, 16);
        for (const y of [7, 15]) {
          r(0, y, 32, 6, ink);
          r(0, y + 1, 32, 4, wood[1]);
          r(0, y + 1, 32, 2, wood[2]);
          r(0, y + 1, 29, 1, wood[4]);
          chips(4, y + 2, 23, 2, 6, wood);
        }
        for (const x of [1, 23]) {
          box(x, 2, 8, 22, 4, wood);
          r(x + 3, 7, 1, 15, wood[1]);
          r(x + 5, 6, 1, 16, wood[1]);
          r(x + 1, 20, 6, 3, moss[1]);
          r(x, 8, 8, 3, iron[0]);
          r(x + 1, 8, 6, 1, iron[2]);
          bolt(x + 2, 9);
          r(x, 4, 8, 2, ink);
          oval(x, 1, 8, 5, ink);
          oval(x + 1, 2, 6, 3, pine[3]);
          r(x + 2, 2, 3, 1, pine[4]);
          r(x + 3, 3, 3, 1, pine[1]);
          dot(x + 5, 4, pine[4]);
        }
        for (let i = 0; i < 3; i++) {
          const y = 8 + i * 2;
          line(0, y, 9, y + 1, oak[0]);
          line(0, y - 1, 9, y, pine[4]);
        }
        line(10, 9, 17, 18, oak[0]);
        line(9, 9, 16, 18, pine[3]);
        for (let i = 0; i < 4; i++) {
          const y = 20 - i * 2;
          oval(9, y, 19, 8, ink);
          oval(10, y, 17, 7, oak[1]);
          oval(10, y, 17, 6, pine[3]);
          oval(13, y + 1, 11, 4, oak[0]);
          r(14, y, 7, 1, pine[4]);
          for (let j = 11 + (i % 2); j < 26; j += 4) dot(j, y + 5, pine[1]);
        }
        for (let i = 0; i < 3; i++) {
          r(12, 21 + i * 2, 12, 1, pine[2]);
          for (let j = 13 + (i % 2); j < 24; j += 4) r(j, 21 + i * 2, 2, 1, pine[3]);
        }
        line(22, 17, 26, 22, oak[1]);
        line(23, 17, 27, 22, pine[4]);
        r(25, 22, 7, 1, pine[2]);
        dot(30, 23, pine[4]);
        break;
      }
      case 'reeds': {
        // Bunches of marram lean inland, with seed heads above the blades.
        for (const [x, y] of [
          [21, 16],
          [10, 18],
          [16, 23],
        ]) {
          const n = 7 + rand(5);
          oval(x - 8, y - 2, 18, 5, '#11292152');
          for (let i = 0; i < n; i++) {
            const a = x + rand(7) - 3;
            const lean = rand(15) - 6,
              h = rand(9) + 4;
            line(a, y, a + Math.round(lean * 0.4), y - Math.round(h * 0.7), moss[1]);
            line(a + 1, y, a + lean, y - h, moss[1]);
            line(a, y - 1, a + lean, y - h, moss[2]);
            line(a + Math.round(lean * 0.6), y - Math.round(h * 0.7), a + lean, y - h, moss[3]);
            if (i % 4 === 0) {
              line(a, y - 4, a + lean, y - h - 2, moss[3]);
              r(a + lean, y - h - 5, 2, 5, pine[2]);
              r(a + lean, y - h - 5, 1, 4, pine[4]);
              dot(a + lean + 1, y - h - 6, salt[3]);
            }
          }
          r(x - 3, y, 7, 1, moss[1]);
          r(x - 2, y - 1, 4, 1, moss[2]);
        }
        break;
      }
      case 'wreck': {
        // The aft end of the van has settled in deeper silt. Shear the
        // body while keeping the lower edge of the water perfectly level.
        const van = ['#152d31', '#1c5456', '#287e79', '#4bad99', '#9cdab8'];
        const slope = (x) => Math.floor((x + 12) / 9);
        function panel(x, y, w, h, col) {
          for (let i = x; i < x + w; i++) {
            const top = y + slope(i);
            r(i, top, 1, Math.min(20 - top, h), col);
          }
        }
        oval(-12, 12, 56, 14, '#0e2e3c70');
        panel(-12, 5, 56, 17, ink);
        panel(-11, 5, 54, 17, van[1]);
        panel(-10, 4, 53, 12, van[2]);
        panel(-9, 3, 52, 2, van[4]);
        panel(-2, -13, 45, 29, ink);
        panel(-1, -12, 43, 27, van[1]);
        panel(-1, -12, 43, 25, van[2]);
        panel(-1, -12, 42, 5, van[3]);
        panel(0, -12, 39, 1, van[4]);
        panel(-1, -7, 42, 1, van[4]);
        // Chipped luggage rack and a loose strap.
        for (const x of [11, 32]) panel(x, -15, 3, 7, iron[0]);
        panel(7, -15, 31, 2, ink);
        panel(8, -15, 28, 1, iron[3]);
        panel(7, -9, 31, 2, iron[0]);
        panel(8, -9, 30, 1, iron[3]);
        panel(29, -15, 2, 8, oak[1]);
        panel(30, -15, 1, 6, pine[4]);
        panel(30, -8, 1, 7, pine[2]);
        for (let i = 0; i < 15; i++) {
          const x = -2 - Math.floor(i * 0.48),
            y = -12 + i;
          panel(x, y, 10, 1, ink);
          panel(x + 1, y, 8, 1, van[2]);
          panel(x + 2, y, 5, 1, zinc[1]);
          panel(x + 2, y, 1, 1, zinc[3]);
          if (i > 7) panel(x + 3, y, 3, 1, coal);
        }
        // Cab, cracked glass, and mirror.
        panel(2, -5, 10, 10, ink);
        panel(3, -4, 8, 8, zinc[1]);
        panel(4, -4, 6, 5, coal);
        panel(3, -3, 1, 5, zinc[3]);
        panel(6, 2, 4, 2, van[0]);
        panel(8, -2, 3, 2, zinc[2]);
        panel(9, 0, 1, 2, zinc[3]);
        panel(-2, 1, 6, 4, ink);
        panel(-1, 1, 4, 2, iron[2]);
        panel(-1, 1, 3, 1, iron[4]);
        panel(13, -5, 1, 19, van[1]);
        panel(14, -5, 1, 17, van[3]);
        panel(8, 5, 4, 2, van[0]);
        panel(8, 5, 3, 1, iron[3]);
        // A fish merchant's insignia, faded above the safety stripe.
        panel(16, -5, 23, 10, van[1]);
        panel(17, -4, 21, 9, van[3]);
        panel(17, -4, 21, 8, van[2]);
        panel(19, -1, 9, 2, salt[3]);
        panel(20, -2, 6, 4, salt[3]);
        panel(22, -3, 3, 6, salt[3]);
        panel(21, -1, 1, 1, van[1]);
        panel(27, -2, 2, 4, salt[3]);
        panel(28, -3, 1, 6, salt[3]);
        for (let i = 0; i < 3; i++) panel(30, -2 + i * 2, 6, 1, van[0]);
        panel(4, 8, 36, 2, salt[3]);
        panel(4, 10, 36, 1, van[1]);
        panel(40, 2, 3, 7, red[1]);
        panel(40, 2, 2, 2, gold[3]);
        panel(40, 5, 2, 2, red[2]);
        panel(-12, 9, 8, 6, ink);
        panel(-11, 10, 6, 1, iron[2]);
        panel(-11, 12, 6, 1, iron[2]);
        panel(-11, 6, 5, 3, iron[1]);
        panel(-11, 6, 4, 2, salt[3]);
        panel(-10, 6, 3, 1, paper);
        panel(-12, 15, 8, 3, iron[1]);
        panel(-12, 15, 8, 1, iron[3]);
        for (let j = 0; j < 48; j++) {
          const x = rand(37) + 4,
            y = rand(4) === 0 ? rand(4) - 12 : rand(5) + 7;
          panel(x, y, 1 + rand(3), 1 + rand(3), rust[1 + rand(2)]);
          panel(x, y, 1, 1, rust[3]);
        }
        c.save();
        c.beginPath();
        c.rect(-12, 0, 56, 21);
        c.clip();
        for (const x of [1, 32]) {
          oval(x - 6, 12 + slope(x), 13, 12, ink);
          oval(x - 5, 13 + slope(x), 11, 9, black);
          oval(x - 4, 14 + slope(x), 9, 8, iron[1]);
          oval(x - 3, 15 + slope(x), 7, 6, rust[2]);
          oval(x - 2, 16 + slope(x), 5, 4, iron[0]);
          r(x - 2, 15 + slope(x), 3, 1, rust[3]);
        }
        c.restore();
        r(-12, 19, 56, 5, '#245565cf');
        r(-12, 20, 56, 2, '#236575');
        for (let i = 0; i < 22; i++) {
          const x = rand(52) - 12,
            y = 19 + rand(8);
          r(x, y, 2 + rand(5), 1, [zinc[1], sea[3], zinc[3], zinc[2]][rand(4)]);
        }
        for (const [x, y] of [
          [-12, 20],
          [2, 21],
          [19, 20],
          [32, 22],
          [37, 19],
        ])
          r(x, y, 6, 1, '#bde4c9');
        chips(22, 16, 16, 3, 9, moss);
        chips(6, 17, 10, 2, 6, moss);
        break;
      }
      case 'marker': {
        shade(4, 13, 24, 10, 35);
        box(4, 12, 24, 12, 7, iron);
        chips(6, 15, 18, 6, 6, moss);
        r(9, 16, 14, 3, iron[0]);
        r(10, 16, 12, 1, iron[3]);
        bolt(11, 16);
        bolt(20, 16);
        post(14, -18, 36, iron);
        const enamel = ['#55212b', '#8d302e', '#c73b29', '#f05a33', '#ffb278'];
        for (const y of [3, 8, 13]) {
          r(15, y, 3, 3, red[1]);
          r(15, y, 2, 3, red[3]);
          r(15, y + 3, 3, 2, salt[3]);
        }
        cut(12, -25, 9, 7, ink);
        r(13, -24, 7, 5, red[1]);
        r(13, -24, 6, 3, red[3]);
        r(14, -24, 2, 2, amber);
        r(11, -20, 11, 2, ink);
        r(12, -20, 9, 1, iron[3]);
        for (let i = 0; i < 23; i++) {
          const w = 1 + Math.floor(i * 0.58),
            y = -19 + i;
          r(16 - w, y, w * 2 + 1, 1, ink);
          if (i < 2 || i === 22) continue;
          const p = i >= 9 && i < 15 ? salt : enamel;
          r(17 - w, y, w * 2 - 1, 1, p[2]);
          r(17 - w, y, w, 1, p[3]);
          dot(17 - w, y, p[4]);
          dot(15 + w, y, p[1]);
        }
        r(4, 1, 25, 2, red[1]);
        r(5, 1, 21, 1, red[3]);
        bolt(16, -13);
        bolt(8, -1);
        bolt(24, -1);
        chips(11, -3, 11, 3, 3);
        halo(16, -23, 10, '#ff762a52');
        break;
      }
      case 'windmill': {
        // Three blades give one revolution every twelve frames. Sample
        // along the pitch of each blade, so the tips stay sharp at 1×.
        shade(4, 13, 24, 11, 62);
        for (const a of [2, 29]) {
          line(16, -13, a, 20, iron[0]);
          line(16, -14, a, 19, iron[3]);
          r(a - 1, 16, 4, 6, ink);
          r(a, 16, 2, 4, rust[2]);
          dot(a, 16, pine[4]);
        }
        box(7, 12, 18, 12, 7, iron);
        for (const x of [9, 21]) bolt(x, 16);
        r(12, 1, 8, 17, ink);
        r(13, 1, 6, 16, iron[2]);
        r(14, 1, 2, 16, iron[3]);
        r(13, -24, 6, 40, ink);
        r(14, -24, 4, 39, salt[1]);
        r(14, -24, 3, 37, salt[3]);
        r(14, -24, 1, 38, paper);
        for (const y of [-17, -3, 6]) {
          r(14, y, 4, 3, rust[2]);
          r(14, y, 1, 3, red[3]);
          r(14, y + 2, 4, 1, red[1]);
        }
        r(18, -19, 1, 27, iron[0]);
        r(17, -12, 1, 3, rust[1]);
        dot(16, -9, rust[3]);
        trim(10, 6, 12, 11, zinc);
        r(12, 8, 8, 4, iron[0]);
        r(13, 9, 6, 2, teal);
        vents(13, 13, 6, 1, iron);
        box(9, -30, 16, 11, 4, iron);
        r(22, -27, 4, 6, rust[1]);
        r(23, -27, 2, 2, red[3]);
        for (let j = 0; j < 3; j++) {
          const angle = ((4 * j + v) * Math.PI) / 6;
          const a = Math.sin(angle),
            d = Math.cos(angle);
          for (let y = -21; y <= 21; y++)
            for (let x = -21; x <= 21; x++) {
              const u = Math.round(x * a - y * d),
                z = x * d + y * a + u * 0.06;
              const width = u > 14 ? 1.1 : u < 5 ? 1.4 : 2;
              if (u < 3 || u > 21 || Math.abs(z) > width + 0.9) continue;
              const p = u >= 17 ? red : salt;
              const col = Math.abs(z) > width || u === 21 ? ink : z < -0.5 ? p[4] : z > 0.5 ? p[2] : p[3];
              dot(16 + x, -24 + y, col);
            }
        }
        oval(11, -29, 10, 10, ink);
        oval(12, -28, 8, 8, iron[2]);
        oval(12, -28, 7, 7, salt[3]);
        oval(13, -27, 6, 6, red[2]);
        r(14, -26, 3, 2, red[3]);
        r(14, -26, 2, 1, amber);
        break;
      }
      case 'solar': {
        // A pair of blue-glass modules in a bolted frame, tilted off the wall.
        shade(1, 11, 30, 12, 18);
        for (const x of [3, 25]) {
          box(x, 1, 5, 26, 2, iron);
          bolt(x + 2, 23);
        }
        line(6, 16, 14, 22, ink);
        line(25, 17, 19, 21, rust[2]);
        for (const x of [0, 16]) {
          for (let j = 0; j < 23; j++) {
            const i = x + 2 - Math.floor(j / 5);
            r(i, j - 5, 16, 1, ink);
            if (j === 0 || j === 22) continue;
            r(i + 1, j - 5, 14, 1, j < 2 ? salt[4] : j > 19 ? iron[1] : zinc[4]);
            if (j < 2 || j >= 20) continue;
            const cells = open ? ['#162639', '#1b3048', '#263950'] : ['#203758', '#294f82', '#355f8b'];
            r(i + 2, j - 5, 12, 1, '#6789a4');
            if (j % 6 === 1) continue;
            for (let col = 0; col < 3; col++) {
              const cell = i + 2 + 4 * col;
              r(cell, j - 5, 3, 1, cells[(col + Math.floor(j / 6)) % 3]);
              if (!open && j + 2 * col === 9) r(cell, j - 5, 3, 1, '#90d2ed');
            }
          }
        }
        box(9, 18, 14, 9, 2, iron);
        r(11, 21, 10, 4, coal);
        r(12, 22, 3, 2, open ? rust[1] : teal);
        if (!open) halo(13, 23, 7, '#64f3d754');
        vents(17, 22, 3, 1, iron);
        break;
      }
      case 'charger': {
        // A salvaged twin cradle. Each well has a brass contact at the
        // top and a coil spring visible only when the cell is removed.
        shade(2, 8, 28, 16, 20);
        for (const j of [0, 1]) {
          const col = j ? iron[2] : ink;
          line(21, j, 24, -8 + j, col);
          line(24, -8 + j, 28, -8 + j, col);
          line(28, -8 + j, 31, -5 + j, col);
          line(31 - j, -5 + j, 31 - j, 9 + j, col);
          line(31, 9 + j, 28, 12 + j, col);
        }
        legs(3, 17, 26, 8, iron);
        box(2, -5, 28, 28, 4, sea);
        for (const x of [3, 27]) {
          r(x, -1, 2, 21, sea[1]);
          bolt(x, 0);
          bolt(x, 18);
        }
        vents(12, -4, 8, 1, sea);
        for (const x of [10, 22]) {
          const status = x === 10 ? v & 7 : v >> 3;
          cut(x - 5, 0, 10, 16, ink);
          r(x - 4, 1, 7, 14, black);
          r(x - 4, 2, 1, 12, iron[1]);
          r(x - 2, 0, 4, 2, gold[2]);
          r(x - 2, 1, 3, 1, gold[4]);
          if (status) {
            r(x - 1, 1, 2, 2, iron[4]);
            r(x - 3, 3, 6, 12, iron[1]);
            r(x - 3, 3, 4, 11, coal);
            r(x - 2, 3, 1, 11, iron[2]);
            r(x - 3, 3, 6, 4, rust[1]);
            r(x - 3, 3, 5, 4, red[2]);
            r(x - 2, 4, 1, 3, red[4]);
            r(x - 3, 3, 5, 1, red[3]);
            r(x, 4, 1, 3, paper);
            r(x - 1, 5, 3, 1, paper);
            line(x + 1, 8, x - 1, 10, amber);
            line(x + 1, 10, x - 1, 12, gold[3]);
            dot(x, 10, amber);
            r(x - 3, 14, 5, 1, iron[3]);
          } else {
            r(x - 2, 5, 4, 1, iron[1]);
            r(x - 1, 4, 1, 3, iron[1]);
            for (const y of [10, 12, 14]) line(x - 2, y + 1, x + 1, y, iron[3]);
          }
          // A dark bezel keeps the two colours distinct at low zoom. Only
          // the lens dims during a flash, so the seated cell stays visible.
          r(x - 5, 16, 10, 6, ink);
          const lens = [coal, '#ff5145', '#ffb332', '#43e784', '#64ff98', '#195337'][status];
          r(x - 4, 17, 8, 4, lens);
          if (status && status !== 5) {
            halo(x, 19, status === 4 ? 10 : 7, lens + (status === 4 ? 'aa' : '77'));
            r(x - 3, 17, 4, 1, paper);
            if (status === 4) r(x - 3, 18, 6, 2, '#d5ffe1');
          }
        }
        r(15, 17, 2, 3, sea[0]);
        r(15, 17, 1, 3, salt[2]);
        break;
      }
      case 'battery': {
        shade(1, 8, 30, 16, 24);
        legs(1, 14, 30, 11, iron);
        box(0, 13, 32, 10, 6, iron);
        box(1, -8, 30, 22, 4, zinc);
        r(3, -3, 26, 14, ink);
        for (const y of [-4, 6]) {
          for (const x of [2, 16]) {
            const p = [navy, zinc, sea, navy][v];
            box(x, y, 14, 14, 5, p);
            r(x + 1, y + 4, 12, 1, iron[0]);
            r(x + 2, y + 5, 10, 1, iron[3]);
            r(x + 2, y + 7, 10, 4, coal);
            r(x + 3, y + 8, 4, 2, gold[3]);
            r(x + 8, y + 8, 3, 1, salt[3]);
            r(x + 2, y, 3, 3, red[1]);
            r(x + 2, y, 3, 1, red[3]);
            r(x + 9, y, 3, 3, iron[0]);
            r(x + 9, y, 3, 1, iron[4]);
            handle(x + 5, y + 1, 4);
          }
        }
        for (const x of [5, 19]) {
          r(x - 1, -6, 2, 6, red[1]);
          r(x - 1, -6, 1, 6, red[3]);
          r(x + 6, -6, 2, 6, black);
          r(x + 6, -6, 1, 6, iron[3]);
        }
        r(11, 6, 10, 2, ink);
        r(12, 6, 8, 1, red[3]);
        for (const x of [0, 29]) {
          r(x, 1, 3, 21, ink);
          r(x + 1, 2, 1, 19, iron[2]);
          bolt(x + 1, 18);
        }
        box(9, -11, 14, 9, 2, iron);
        r(11, -8, 10, 4, coal);
        for (let i = 0; i < 4; i++) r(12 + 2 * i, -7, 1, 2, i === 3 ? gold[3] : teal);
        vents(4, 20, 24, 1, iron);
        halo(15, -6, 8, '#42e5c336');
        break;
      }
      case 'kiln': {
        // Hand-laid courses on a round firing chamber.
        shade(0, 10, 32, 15, 31);
        box(0, 13, 32, 11, 7, iron);
        box(17, -19, 10, 16, 3, rust);
        for (let i = 0; i < 3; i++) {
          r(18, -13 + i * 4, 8, 1, rust[0]);
          r(20 + 3 * (i % 2), -12 + i * 4, 1, 3, rust[1]);
        }
        box(16, -21, 12, 6, 3, oak);
        r(18, -20, 8, 2, black);
        for (let j = 0; j < 30; j++) {
          const y = j - 8;
          const w = Math.round(j >= 14 ? 14 : 14 * Math.sqrt(1 - ((j - 14) / 14) ** 2));
          r(15 - w, y, 2 * w + 2, 1, ink);
          for (let x = 16 - w; x <= 15 + w; x++) {
            const seam = (x + 4 * Math.floor(j / 4)) % 8 === 0;
            const shade = x > 22 ? 1 : x < 14 ? 3 : 2;
            let i = seam || j % 4 === 3 ? 0 : j % 4 === 0 ? Math.min(4, shade + 1) : shade;
            if (!seam && j % 4 !== 3 && (x === 16 - w || x === 15 + w)) i = 1;
            dot(x, y, rust[i]);
          }
        }
        chips(8, 0, 14, 5, 6, oak);
        for (const y of [1, 18]) {
          r(2, y, 28, 2, ink);
          r(3, y, 26, 1, iron[1]);
          bolt(5, y);
          bolt(25, y);
        }
        oval(7, 3, 18, 17, oak[0]);
        r(7, 10, 18, 11, oak[0]);
        oval(8, 4, 16, 15, pine[3]);
        r(8, 10, 16, 11, pine[3]);
        oval(10, 6, 12, 13, black);
        r(10, 11, 12, 10, black);
        r(11, 14, 10, 6, red[1]);
        r(12, 16, 8, 4, red[2]);
        r(12, 17, 6, 2, gold[3]);
        for (let j = 0; j < 2; j++)
          for (let x = 0; x < 2; x++) {
            const a = x * 5 + 11 + j,
              y = 16 - j * 3;
            r(a, y, 4, 3, red[1]);
            r(a, y, 4, 2, red[3]);
            r(a, y, 3, 1, amber);
          }
        r(13, 8, 5, 4, red[2]);
        r(14, 7, 3, 2, red[3]);
        r(13, 7, 5, 1, gold[3]);
        r(14, 9, 2, 2, gold[3]);
        r(6, 20, 20, 3, ink);
        r(7, 20, 18, 1, pine[4]);
        r(7, 21, 18, 1, rust[2]);
        halo(16, 14, 16, '#fb732968');
        break;
      }
      case 'mill': {
        shade(-2, 8, 36, 16, 16);
        legs(1, 11, 30, 13, iron);
        legs(3, 8, 26, 12, wood);
        r(3, 12, 25, 8, oak[0]);
        box(15, 9, 14, 14, 6, sea);
        vents(17, 16, 9, 3, sea);
        r(16, 17, 2, 3, red[3]);
        box(-2, 0, 36, 15, 10, oak);
        planks(-1, 1, 34, 9, pine, 1);
        r(11, 5, 18, 2, ink);
        r(12, 7, 16, 1, iron[2]);
        for (let i = 0; i < 8; i++) {
          const a = ((i + 0.5) * Math.PI) / 8;
          const x = 20 + Math.round(Math.cos(a) * 12),
            y = 5 - Math.round(Math.sin(a) * 12);
          const u = 20 + Math.round(Math.cos(a + 0.1) * 9),
            t = 5 - Math.round(Math.sin(a + 0.1) * 9);
          line(x - 1, y, u - 1, t, ink);
          line(x + 1, y, u + 1, t, ink);
          line(x, y - 1, u, t - 1, ink);
          line(x, y, u, t, iron[3]);
          dot(x, y, iron[4]);
        }
        for (let i = 0; i < 10; i++) {
          const w = Math.round(Math.sqrt(100 - i * i));
          r(20 - w, 5 - i, 2 * w + 1, 1, iron[0]);
          r(21 - w, 5 - i, 2 * w - 1, 1, iron[2]);
          r(21 - w, 5 - i, w - 1, 1, iron[3]);
          r(21 - w, 5 - i, 1, 1, iron[4]);
        }
        for (let j = 0; j < 4; j++) line(19 - j, 4, 13 - j, -1 + j, iron[4]);
        oval(17, 1, 7, 7, ink);
        oval(18, 2, 5, 5, iron[2]);
        r(19, 3, 2, 2, gold[3]);
        r(12, 6, 17, 2, iron[0]);
        // Log on the feed carriage.
        r(-2, 1, 14, 8, oak[0]);
        r(-2, 2, 13, 6, oak[2]);
        r(-2, 2, 13, 1, pine[3]);
        r(-2, 5, 12, 1, oak[1]);
        oval(-5, 1, 9, 9, ink);
        oval(-4, 2, 7, 7, pine[4]);
        oval(-3, 3, 5, 5, oak[2]);
        oval(-2, 4, 3, 3, pine[3]);
        dot(-1, 5, oak[0]);
        for (let i = 0; i < 3; i++) {
          const x = 1 + i * 5;
          oval(x, 15, 9, 10, wood[0]);
          oval(x + 1, 16, 7, 8, wood[2]);
          oval(x + 1, 17, 6, 6, pine[3]);
          r(x + 3, 19, 2, 2, oak[1]);
        }
        chips(0, 23, 18, 4, 11, pine);
        r(-1, 11, 34, 2, iron[0]);
        r(1, 11, 29, 1, gold[3]);
        for (let i = 0; i < 5; i++) r(3 + i * 6, 11, 3, 1, ink);
        break;
      }
      case 'loom': {
        const cloth = [sea, red, navy, gold][v];
        shade(2, 12, 28, 12, 29);
        for (const x of [1, 24]) {
          box(x, 11, 7, 14, 8, wood);
          post(x + 1, -15, 37, oak);
          bolt(x + 3, -8);
          bolt(x + 3, 14);
        }
        box(1, -13, 30, 7, 3, pine);
        planks(3, -12, 25, 4, pine);
        for (let i = 0; i < 17; i++) {
          const x = 8 + i;
          r(x, -8, 1, 21, i % 4 === 1 ? cloth[3] : i % 2 ? pine[4] : oak[1]);
          if (i % 3 === 0) r(x, -11, 1, 5, paper);
        }
        r(5, 1, 22, 4, oak[0]);
        r(5, 1, 21, 1, pine[4]);
        r(5, 2, 21, 1, oak[2]);
        trim(3, 12, 26, 6, wood);
        r(7, 5, 18, 17, cloth[0]);
        r(7, 5, 17, 15, cloth[2]);
        for (let i = 0; i < 17; i++) {
          const x = 7 + i,
            d = Math.abs((i % 8) - 4);
          r(x, 11 - d, 1, 2, salt[3]);
          r(x, 13 - d, 1, 2, cloth[1]);
          r(x, 16, 1, 1, cloth[4]);
          if (i % 2 === 0) r(x, 20, 1, 2 + (i % 3), pine[4]);
        }
        r(8, 17, 15, 1, paper);
        r(7, 19, 17, 1, cloth[1]);
        r(6, 7, 1, 12, pine[4]);
        r(24, 7, 1, 12, pine[4]);
        line(1, 10, 9, 4, ink);
        line(1, 9, 9, 3, oak[3]);
        line(2, 10, 10, 4, pine[4]);
        for (const [x, p] of [
          [25, cloth],
          [29, pine],
        ]) {
          r(x, 15, 5, 9, ink);
          r(x, 17, 5, 5, p[2]);
          r(x + 1, 17, 2, 5, p[3]);
          r(x, 15, 5, 1, pine[4]);
        }
        break;
      }
      case 'heater': {
        shade(3, 11, 26, 13, 29);
        legs(5, 16, 22, 9, iron);
        box(9, -23, 8, 26, 3, iron);
        r(11, -17, 2, 14, iron[3]);
        r(14, -17, 1, 14, iron[0]);
        for (const y of [-20, -12]) {
          r(8, y, 10, 4, ink);
          r(9, y, 8, 3, rust[1]);
          r(9, y, 6, 2, rust[2]);
          r(10, y, 2, 1, rust[4]);
        }
        box(7, -26, 12, 7, 4, iron);
        oval(8, -25, 10, 3, ink);
        for (const x of [1, 26]) {
          cut(x, -4, 5, 21, ink);
          r(x + 1, -3, 3, 19, rust[2]);
          r(x + 1, -3, 1, 19, rust[4]);
          r(x, 3, 5, 3, iron[0]);
          r(x + 1, 3, 3, 1, iron[3]);
        }
        box(4, -8, 24, 30, 7, iron);
        box(3, -9, 26, 8, 5, iron);
        r(5, 2, 22, 15, ink);
        r(6, 3, 20, 13, iron[1]);
        for (let i = 0; i < 5; i++) {
          const x = 7 + i * 4;
          r(x, 4, 3, 11, iron[0]);
          r(x, 4, 2, 10, red[1]);
          r(x, 6, 2, 8, red[3]);
          r(x, 8, 2, 5, gold[3]);
          r(x, 10, 2, 2, amber);
        }
        r(4, 17, 24, 3, ink);
        r(5, 17, 22, 1, iron[2]);
        handle(12, 18, 8);
        oval(18, -12, 10, 11, ink);
        oval(19, -11, 8, 9, iron[2]);
        oval(20, -10, 6, 7, salt[3]);
        line(22, -6, 24, -9, red[1]);
        r(21, -6, 3, 2, iron[0]);
        chips(9, -7, 7, 4, 4);
        halo(15, 10, 21, '#ff813f61');
        break;
      }
      case 'beehive': {
        shade(3, 12, 26, 11, 24);
        legs(5, 16, 22, 9, pine);
        box(3, 12, 26, 9, 5, pine);
        for (let i = 0; i < 3; i++) {
          const y = 10 - 7 * i,
            p = i === 1 ? salt : gold;
          box(5, y - 3, 22, 11, 4, p);
          r(8, y + 3, 16, 1, p[3]);
          r(12, y + 3, 8, 2, p[1]);
          r(13, y + 3, 6, 1, p[0]);
          bolt(7, y + 4);
          bolt(23, y + 4);
        }
        box(2, -12, 28, 11, 6, sea);
        for (let i = 0; i < 6; i++) {
          const x = 3 + i;
          r(x, -7 - i, 26 - 2 * i, 1, i === 5 ? iron[4] : zinc[2]);
          r(x, -7 - i, 9, 1, zinc[3]);
        }
        r(1, -6, 30, 2, iron[0]);
        r(2, -6, 27, 1, zinc[4]);
        r(8, 16, 15, 3, ink);
        r(5, 18, 22, 2, pine[3]);
        r(7, 18, 17, 1, pine[4]);
        for (const [x, y] of [
          [0, 7],
          [29, 11],
          [25, -11],
        ]) {
          r(x, y, 4, 2, ink);
          r(x + 1, y, 1, 2, gold[3]);
          r(x + 1, y - 2, 2, 2, salt[3]);
          dot(x + 3, y - 1, salt[4]);
        }
        for (const x of [3, 25, 28]) {
          line(x, 23, x - 2, 19, moss[1]);
          line(x, 23, x + 2, 19, moss[2]);
          r(x, 19, 1, 5, moss[3]);
          dot(x, 19, paper);
        }
        break;
      }
      case 'dryer': {
        shade(0, 14, 32, 10, 26);
        for (const x of [4, 27]) {
          for (let i = -1; i <= 1; i++) {
            line(x + i, -3, x - 4 + i, 23, [ink, pine[3], pine[1]][i + 1]);
            line(x + i, -3, x + 4 + i, 22, [ink, oak[3], oak[1]][i + 1]);
          }
          r(x - 2, -7, 4, 9, oak[0]);
          r(x - 1, -7, 2, 9, wood[3]);
          r(x - 3, 21, 6, 2, oak[0]);
          r(x - 3, 21, 5, 1, pine[3]);
        }
        box(-1, -5, 34, 6, 2, wood);
        for (const x of [2, 25]) {
          r(x, -5, 5, 6, oak[1]);
          for (let i = 0; i < 3; i++) line(x + i * 2, -4, x + i * 2 + 1, 0, pine[4]);
        }
        for (const [i, x] of [7, 13, 19, 24].entries()) {
          const y = i % 2 === 1 ? 2 : 0;
          r(x, -4, 1, 8, pine[0]);
          r(x + 1, -3, 1, 7, pine[4]);
          if (i % 2) {
            cut(x - 2, y + 2, 5, 13, ink);
            r(x - 1, y + 2, 3, 12, red[1]);
            r(x - 1, y + 3, 2, 10, red[2]);
            r(x - 1, y + 4, 1, 4, red[4]);
            r(x, y + 10, 2, 1, pine[4]);
          } else {
            line(x - 2, y + 2, x + 1, y + 5, iron[0]);
            line(x + 2, y + 2, x - 1, y + 5, iron[0]);
            r(x - 1, y + 2, 3, 3, zinc[3]);
            oval(x - 3, y + 4, 7, 12, ink);
            oval(x - 2, y + 5, 5, 10, zinc[1]);
            oval(x - 1, y + 5, 3, 9, zinc[3]);
            r(x, y + 7, 1, 6, zinc[4]);
            r(x + 1, y + 9, 1, 3, paper);
            dot(x, y + 12, ink);
          }
        }
        r(5, 19, 22, 2, oak[1]);
        r(7, 19, 16, 1, pine[4]);
        break;
      }
      case 'still': {
        const copper = ['#462b29', '#834731', '#c67742', '#eaa45d', '#ffd28b'];
        shade(0, 10, 32, 14, 22);
        box(1, 13, 19, 11, 6, iron);
        trim(4, 19, 13, 4, iron);
        r(6, 20, 9, 1, red[3]);
        r(8, 20, 4, 1, amber);
        oval(0, -2, 20, 22, ink);
        oval(1, -1, 18, 20, copper[1]);
        oval(2, -1, 15, 18, copper[2]);
        oval(3, 1, 9, 13, copper[3]);
        r(4, 5, 2, 7, copper[4]);
        r(5, 3, 2, 2, copper[4]);
        r(6, 2, 3, 1, copper[4]);
        r(15, 10, 1, 5, copper[1]);
        r(16, 11, 1, 2, copper[1]);
        r(7, -3, 7, 2, copper[1]);
        r(5, -3, 6, 1, copper[3]);
        r(1, 9, 18, 2, copper[1]);
        r(1, 9, 13, 1, copper[4]);
        bolt(3, 10);
        bolt(11, 10);
        cut(5, -8, 11, 10, ink);
        r(6, -7, 9, 8, copper[1]);
        r(6, -7, 7, 8, copper[2]);
        r(7, -6, 2, 6, copper[4]);
        for (let i = 0; i < 4; i++) {
          r(9, -12 + i, 18, 1, [ink, copper[4], copper[2], ink][i]);
          r(8 + i, -10, 1, 5, [ink, copper[4], copper[2], ink][i]);
        }
        r(22, -11, 5, 16, ink);
        r(23, -11, 3, 16, copper[2]);
        r(23, -11, 1, 15, copper[4]);
        drum(18, -2, 13, 17, zinc);
        for (let i = 0; i < 4; i++) {
          line(18, i * 3, 31, i * 3 + 2, ink);
          line(18, i * 3 - 1, 31, i * 3 + 1, copper[1]);
          line(18, i * 3 - 2, 31, i * 3, copper[3]);
        }
        r(21, 10, 6, 4, ink);
        r(21, 10, 5, 2, copper[2]);
        r(21, 10, 3, 1, paper);
        drum(18, 16, 14, 9, sea);
        oval(19, 16, 12, 5, ink);
        oval(20, 17, 10, 3, zinc[2]);
        r(21, 17, 6, 1, teal);
        r(22, 12, 2, 4, zinc[3]);
        dot(22, 15, teal);
        halo(10, 20, 9, '#fd852732');
        break;
      }
      case 'forge': {
        shade(-1, 10, 34, 14, 22);
        box(0, 4, 32, 16, 7, iron);
        box(0, -2, 32, 14, 7, rust);
        r(2, -1, 28, 8, ink);
        r(3, 1, 26, 5, red[1]);
        for (let i = 0; i < 25; i++) {
          const x = 3 + rand(24),
            y = rand(5);
          cut(x, y, 4, 3, coal);
          r(x + 1, y + 1, 2, 1, [red[2], red[3], amber, black][rand(4)]);
        }
        for (const [x, y] of [
          [3, -6],
          [7, -11],
          [12, -4],
          [23, -6],
        ]) {
          for (let i = y; i < 4; i++) {
            const a = x + 1 + Math.round(Math.sin(i * 0.63) * 1.3);
            const w = Math.min(2, Math.floor((i - y) / 3));
            r(a - w, i, 2 * w + 1, 1, red[2]);
            if (w) r(a - w + 1, i, 2 * w - 1, 1, red[3]);
            if (w === 2) r(a, i, 2, 1, gold[3]);
          }
          dot(x + 3, y - 2, gold[3]);
          r(x + 2, 1, 2, 2, amber);
        }
        for (let i = 0; i < 5; i++) r(3 + i * 6, 8, 4, 2, oak[1]);
        r(3, 4, 9, 1, red[3]);
        r(5, 3, 5, 1, ink);
        dot(6, 4, amber);
        dot(11, 3, red[3]);
        halo(10, 1, 13, '#ff854f55');
        drum(7, 11, 20, 15, oak);
        for (let i = 0; i < 6; i++) {
          r(8 + i, 20 - i, 18 - 2 * i, 1, iron[0]);
          r(9 + i, 20 - i, 15 - 2 * i, 1, iron[2]);
        }
        for (let i = 0; i < 6; i++) {
          r(i, 8 + i, 18 - i, 1, ink);
          r(2 + i, 8 + i, 15 - i, 1, i < 2 ? iron[3] : iron[2]);
        }
        box(10, 5, 20, 11, 4, iron);
        r(0, 8, 14, 1, iron[4]);
        r(27, 7, 5, 4, iron[0]);
        bolt(26, 11);
        bolt(13, 11);
        line(24, 10, 32, 0, ink);
        line(23, 10, 31, 0, pine[3]);
        r(18, 8, 9, 6, ink);
        r(19, 8, 7, 4, iron[1]);
        r(19, 8, 7, 1, iron[4]);
        r(20, 10, 2, 3, iron[3]);
        break;
      }
      case 'relay': {
        // The caller sets the opened flag when this repeater is off.
        shade(3, 11, 26, 13, 42);
        const led = open ? red[3] : teal;
        box(2, 12, 28, 12, 7, iron);
        for (const x of [4, 25]) bolt(x, 19);
        for (let i = 0; i < 4; i++) {
          const y = 8 - i * 9;
          line(10, y, 21, y - 9, iron[0]);
          line(10, y + 1, 21, y - 8, iron[3]);
          line(21, y, 10, y - 9, iron[1]);
          line(21, y + 1, 10, y - 8, iron[2]);
          r(10, y - 8, 12, 2, ink);
          r(11, y - 8, 10, 1, rust[2]);
        }
        for (const x of [9, 20]) {
          r(x, -29, 3, 43, ink);
          r(x + 1, -28, 1, 41, iron[3]);
          for (const y of [-25, -8, 9]) r(x + 1, y, 1, 6, red[2]);
        }
        post(14, -34, 23, iron);
        r(5, -25, 22, 2, ink);
        r(5, -25, 19, 1, salt[3]);
        r(2, -19, 28, 2, ink);
        r(2, -19, 26, 1, salt[3]);
        r(7, -21, 2, 7, ink);
        r(7, -20, 1, 5, iron[3]);
        r(22, -21, 2, 7, ink);
        r(22, -20, 1, 5, iron[3]);
        cut(12, -36, 9, 7, ink);
        r(13, -35, 7, 4, iron[1]);
        r(14, -35, 5, 4, led);
        r(14, -35, 3, 2, paper);
        halo(16, -33, 10, open ? '#ec552f67' : '#49ffac73');
        box(4, 3, 20, 18, 6, zinc);
        vents(7, 12, 7, 3, zinc);
        trim(15, 10, 7, 7, iron);
        r(17, 12, 3, 2, led);
        box(19, 9, 11, 13, 4, navy);
        r(21, 8, 2, 3, red[2]);
        r(26, 8, 2, 3, iron[4]);
        r(21, 15, 6, 3, gold[3]);
        r(23, 15, 1, 3, ink);
        break;
      }
      case 'crop': {
        // The six planting holes stay fixed across the four growth stages.
        shade(0, 5, 32, 22);
        box(0, 2, 32, 25, 20, pine);
        r(2, 4, 28, 18, oak[0]);
        r(3, 5, 26, 16, oak[1]);
        for (const x of [3, 12, 21]) {
          r(x + 1, 5, 6, 16, '#835334');
          r(x + 1, 5, 1, 16, pine[2]);
          for (const y of [10, 19]) {
            oval(x, y - 3, 8, 5, '#563f2e');
            r(x + 1, y - 1, 6, 1, oak[0]);
            dot(x + 5, y - 4, pine[3]);
            dot(x + 2, y + 2, pine[2]);
            dot(x + 1, y + 1, oak[2]);
          }
        }
        for (const y of [4, 23]) for (const x of [1, 29]) bolt(x, y);
        r(3, 23, 13, 1, pine[4]);
        r(13, 25, 8, 1, pine[1]);
        post(25, -4, 11, pine);
        trim(20, -4, 11, 7, salt);
        r(22, -2, 6, 1, iron[1]);
        r(22, 0, 4, 1, iron[1]);
        if (v === 0) break;
        for (const y of [10, 19]) {
          for (const x of [7, 16, 25]) {
            line(x, y - 1, x, y - 5, moss[2]);
            if (v === 1) {
              line(x, y - 3, x - 2, y - 5, moss[4]);
              r(x + 1, y - 4, 2, 2, moss[3]);
            } else {
              const greens = ['#1b3d34', '#2f613e', '#579446', '#91bb4e', '#d1df6b'];
              for (const [dx, dy] of [
                [-3, -4],
                [2, -5],
                [0, -7],
              ]) {
                cut(x + dx - 2, y + dy - 2, 5, 6, greens[0]);
                cut(x + dx - 2, y + dy - 2, 4, 5, greens[2]);
                r(x + dx - 1, y + dy - 2, 2, 2, greens[3]);
                dot(x + dx - 1, y + dy - 2, greens[4]);
                line(x, y - 1, x + dx, y + dy, greens[1]);
              }
              if (v === 3) {
                const root = x === 16 ? red : gold;
                oval(x - 3, y - 4, 7, 6, root[0]);
                oval(x - 2, y - 4, 5, 5, root[2]);
                r(x - 1, y - 4, 3, 2, root[3]);
                dot(x - 1, y - 3, root[4]);
                dot(x, y - 5, greens[2]);
              }
            }
          }
        }
        break;
      }
      case 'marketOffice':
      case 'marketBerth': {
        // Open cutaway from the quay. The shared zinc roof and back wall
        // span both rooms, above the striped awning on the public side.
        const office = key === 'marketOffice';
        r(0, -24, 32, 56, ink);
        planks(1, -16, 30, 47, pine);
        r(1, -16, 30, 22, '#2a17297d');
        post(office ? 0 : 28, -17, 49, oak);
        post(office ? 29 : 0, -17, 49, pine);
        for (let i = 0; i < 32; i += 4) {
          r(i, -23, 4, 6, zinc[1]);
          r(i, -23, 3, 5, zinc[2]);
          r(i, -23, 1, 5, zinc[4]);
        }
        r(0, -18, 32, 3, ink);
        r(0, -18, 32, 1, zinc[3]);
        r(1, -15, 30, 2, '#2515238a');
        if (office) {
          // Invoices filed by colour, a radio and a lit green desk lamp.
          r(5, -14, 23, 9, ink);
          for (let i = 0; i < 4; ++i) {
            const x = 6 + i * 3;
            r(x, -13, 2, 6, [red, sea, gold, navy][i][2]);
            r(x, -12, 2, 1, salt[3]);
          }
          r(19, -12, 8, 5, iron[1]);
          r(20, -11, 6, 2, coal);
          r(21, -11, 4, 1, teal);
          dot(25, -8, amber);
          r(5, -7, 23, 1, pine[4]);
          box(4, -5, 25, 13, 9, oak);
          r(5, -4, 22, 7, pine[2]);
          r(7, -5, 13, 8, oak[0]);
          for (let i = 0; i < 2; i++) {
            const x = 7 + i * 7;
            r(x, -5, 6, 7, salt[4]);
            for (let y = -4; y < 2; y += 2) r(x + 1, y, 3 + rand(2), 1, zinc[2]);
          }
          line(19, 1, 22, -4, red[1]);
          oval(22, -1, 5, 3, sea[0]);
          r(24, -7, 1, 7, iron[0]);
          oval(21, -8, 7, 5, sea[1]);
          r(22, -7, 5, 2, sea[3]);
          r(21, -5, 7, 1, amber);
          halo(24, -4, 10, '#ffb83572');
        } else {
          // Porthole and tied curtains over the keeper's plaid bunk.
          oval(11, -14, 11, 10, ink);
          oval(12, -13, 9, 8, gold[2]);
          oval(13, -12, 7, 6, zinc[0]);
          r(14, -11, 5, 4, zinc[3]);
          line(14, -9, 16, -11, paper);
          for (const x of [5, 23]) {
            r(x, -13, 4, 12, stripe[1]);
            r(x + 1, -13, 2, 12, stripe[3]);
            r(x, -7, 4, 1, amber);
          }
          box(4, -3, 25, 20, 14, oak);
          cut(5, -2, 22, 13, salt[1]);
          cut(5, -2, 22, 11, salt[3]);
          cut(6, -1, 7, 10, salt[2]);
          cut(6, -1, 6, 9, paper);
          r(7, 6, 4, 1, salt[3]);
          r(13, -2, 14, 16, stripe[1]);
          r(13, -2, 14, 12, stripe[2]);
          for (const x of [14, 22]) r(x, -2, 2, 16, stripe[3]);
          for (const y of [0, 7]) r(13, y, 14, 1, salt[3]);
          r(13, -2, 3, 16, salt[3]);
          r(13, -2, 1, 16, salt[4]);
          r(14, 10, 13, 1, '#30132672');
          for (const x of [4, 26]) post(x, 8, 10, pine);
        }
        break;
      }
      case 'marketDoor': {
        // The front wall has one private entrance with a brass padlock.
        shade(1, 13, 31, 13, 30);
        r(0, -13, 32, 38, ink);
        planks(1, -12, 30, 36, oak);
        post(28, -13, 37, pine);
        trim(5, -8, 20, 32, pine);
        r(7, -6, 16, 29, ink);
        for (let i = 0; i < 5; i++) {
          r(8 + i * 3, -5, 3, 27, stripe[1]);
          r(8 + i * 3, -5, 2, 27, stripe[2]);
        }
        trim(9, -4, 12, 9, iron);
        r(10, -3, 10, 7, gold[1]);
        for (const x of [11, 16]) {
          r(x, -3, 3, 7, amber);
          r(x, -3, 3, 2, gold[3]);
        }
        r(10, 0, 10, 1, oak[2]);
        r(8, 7, 14, 2, stripe[3]);
        r(8, 19, 14, 2, stripe[3]);
        r(17, 10, 9, 3, ink);
        r(18, 10, 7, 1, iron[3]);
        cut(18, 8, 5, 7, ink);
        r(19, 9, 3, 4, iron[4]);
        r(20, 10, 1, 3, ink);
        latch(20, 12);
        box(3, 21, 25, 6, 3, pine);
        r(0, -13, 33, 4, ink);
        r(0, -12, 32, 2, zinc[2]);
        for (let x = 1; x < 32; x += 4) r(x, -12, 2, 1, zinc[4]);
        halo(15, 0, 12, '#ffae3655');
        break;
      }
      case 'trader': {
        // Josie, Len, Kit, Dot, Arif, Val and Sid in district order.
        const coat = [navy, sea, iron, salt, sea, moss, zinc][v];
        const hair = [iron, oak, navy, pine, navy, oak, iron][v];
        const skin = [
          ['#884e3c', '#bd7753', '#edab77', '#ffd4a0'],
          ['#70372f', '#b86945', '#db8850', '#fdbc80'],
          ['#552724', '#874633', '#b86b40', '#df965d'],
          ['#8e503c', '#ca8059', '#efa876', '#ffdca7'],
          ['#5f2e25', '#93482b', '#ce7840', '#f1a464'],
          ['#763d2d', '#b76744', '#e09761', '#ffcc86'],
          ['#80402e', '#b67053', '#df9666', '#fdc28a'],
        ][v];
        shade(-2, 9, 36, 16, 45);
        for (const x of [0, 28]) {
          post(x, -21, 46, oak);
          r(x, -7, 5, 2, iron[1]);
          bolt(x + 2, -7);
        }
        // Coat, collar and apron.
        cut(5, 2, 22, 12, ink);
        cut(6, 2, 20, 11, coat[1]);
        r(7, 3, 17, 8, coat[2]);
        r(7, 3, 4, 6, coat[3]);
        r(21, 4, 3, 6, coat[3]);
        r(10, 3, 12, 8, coat[0]);
        cut(11, 2, 10, 8, coat[3]);
        r(12, 3, 8, 6, stripe[2]);
        r(12, 2, 8, 2, skin[0]);
        r(13, 4, 6, 1, skin[2]);
        r(15, 5, 2, 1, skin[1]);
        r(15, 7, 1, 3, pine[4]);
        // Face and ears.
        cut(9, -11, 14, 15, ink);
        cut(10, -11, 12, 14, hair[1]);
        cut(11, -9, 10, 13, skin[0]);
        r(11, -7, 10, 9, skin[1]);
        r(12, -7, 8, 8, skin[2]);
        r(13, 1, 6, 2, skin[2]);
        r(12, -6, 4, 2, skin[3]);
        for (const x of [10, 21]) {
          r(x, -3, 1, 3, skin[2]);
          if (v === 2 || v === 3 || v === 5) dot(x, 0, amber);
        }
        for (const x of [12, 17]) {
          r(x, -5, 3, 1, hair[0]);
          r(x, -3, 3, 1, salt[3]);
          r(x + 1, -3, 1, 2, ink);
        }
        r(15, -2, 1, 2, skin[3]);
        dot(16, -1, skin[0]);
        r(14, 1, 4, 1, skin[0]);
        if (v === 0 || v === 3 || v === 5) {
          const p = v === 0 ? iron : v === 3 ? gold : rust;
          oval(11, -15, 10, 6, p[0]);
          cut(9, -13, 14, 6, p[0]);
          cut(10, -13, 12, 5, p[2]);
          r(13, -14, 6, 2, p[2]);
          r(11, -12, 5, 2, p[3]);
          r(17, -13, 2, 3, p[3]);
          r(10, -10, 3, 4, p[2]);
          r(12, -9, 2, 2, p[3]);
          r(18, -10, 4, 3, p[2]);
          r(20, -8, 2, 3, p[1]);
          dot(11, -11, p[4]);
          if (v === 0) {
            // Steel-rimmed reading glasses.
            for (const x of [11, 17]) {
              r(x, -4, 4, 1, iron[0]);
              r(x, -1, 4, 1, iron[1]);
              r(x, -3, 1, 2, iron[1]);
              r(x + 3, -3, 1, 2, iron[1]);
              dot(x + 1, -3, iron[4]);
            }
            r(15, -3, 2, 1, iron[1]);
            r(11, 3, 10, 1, red[2]);
          }
          if (v === 3) {
            cut(10, -15, 12, 7, iron[0]);
            cut(11, -15, 10, 6, salt[3]);
            r(15, -14, 2, 4, red[2]);
            r(14, -13, 4, 2, red[2]);
          }
          if (v === 5) {
            for (const x of [10, 17]) {
              cut(x, -11, 6, 5, ink);
              r(x + 1, -10, 4, 3, zinc[1]);
              r(x + 1, -10, 2, 1, teal);
            }
            r(15, -9, 3, 1, iron[1]);
          }
        } else {
          const p = v === 1 ? sea : v === 2 ? gold : v === 4 ? red : navy;
          cut(9, -13, 14, 6, ink);
          cut(10, -13, 12, 5, p[2]);
          r(11, -12, 5, 3, p[3]);
          r(9, -10, 14, 3, p[0]);
          r(9, -10, 13, 2, p[3]);
          r(9, -10, 5, 1, p[4]);
          if (v === 2) {
            oval(11, -15, 10, 5, p[0]);
            r(12, -14, 8, 4, p[3]);
            r(8, -9, 16, 2, ink);
            r(8, -9, 15, 1, p[4]);
            cut(13, -13, 6, 5, iron[0]);
            r(14, -12, 4, 3, amber);
            r(15, -12, 2, 2, paper);
          }
          if (v === 6) {
            r(10, -8, 12, 2, ink);
            r(15, -12, 2, 3, gold[3]);
          }
          if (v === 1 || v === 4 || v === 6) {
            const p = v === 4 ? navy : hair;
            cut(11, 0, 10, 5, p[0]);
            r(12, 0, 8, 4, p[1]);
            r(14, 1, 4, 1, skin[0]);
            r(11, -1, 2, 2, p[1]);
            r(19, -1, 2, 2, p[1]);
            r(13, 3, 5, 1, p[2]);
            if (v === 6) r(12, 2, 7, 1, p[3]);
          }
        }
        // Canvas canopy, alternating stripes and matching valance.
        for (let i = 0; i < 10; i++) {
          const x = -4 + i * 4,
            p = i % 2 === 0 ? stripe : salt;
          r(x, -27, 4, 10, ink);
          r(x, -26, 4, 7, p[2]);
          r(x, -25, 3, 5, p[3]);
          r(x, -26, 4, 1, p[4]);
          r(x, -21, 4, 1, p[4]);
          r(x + 1, -18, 2, 1, p[1]);
        }
        r(-5, -24, 1, 7, ink);
        r(36, -24, 1, 7, ink);
        box(-2, 9, 36, 15, 7, oak);
        planks(0, 10, 32, 6, pine, 1);
        r(0, 17, 32, 5, stripe[1]);
        r(1, 17, 30, 1, stripe[3]);
        for (let i = 0; i < 4; i++) bolt(3 + i * 8, 19);
        for (const x of [7, 21]) {
          cut(x, 8, 5, 4, skin[0]);
          r(x + 1, 8, 3, 3, skin[2]);
          dot(x + 1, 9, skin[3]);
        }
        if (v === 0) {
          // A fish and Josie's old Post Office scales.
          oval(6, 11, 13, 5, iron[0]);
          oval(7, 11, 11, 4, zinc[3]);
          r(8, 13, 9, 1, salt[3]);
          dot(9, 12, ink);
          line(17, 13, 21, 11, zinc[1]);
          line(17, 13, 21, 15, zinc[1]);
          trim(23, 10, 9, 6, sea);
          r(25, 11, 5, 3, salt[3]);
          line(27, 13, 29, 11, red[2]);
          r(26, 6, 3, 4, iron[0]);
          oval(22, 4, 11, 4, iron[0]);
          oval(22, 4, 11, 3, iron[3]);
        } else if (v === 1 || v === 5) {
          for (const x of [1, 6, 23, 28]) {
            const p = v === 1 ? sea : x < 10 ? red : zinc;
            const y = x % 2 ? 5 : 7;
            r(x + 1, y - 2, 3, 6, p[0]);
            r(x + 1, y - 2, 3, 1, p[3]);
            r(x + 2, y - 1, 1, 5, p[3]);
            cut(x, y + 2, 5, 13 - y, ink);
            r(x + 1, y + 3, 3, 11 - y, p[2]);
            r(x + 1, y + 3, 1, 9 - y, p[4]);
            r(x + 1, 11, 3, 2, paper);
          }
        } else if (v === 2) {
          for (const x of [1, 5, 9]) {
            trim(x, 10, 6, 5, iron);
            r(x + 1, 11, 4, 1, iron[4]);
          }
          line(19, 14, 27, 8, ink);
          line(19, 13, 27, 7, pine[4]);
          trim(24, 6, 7, 6, iron);
        } else if (v === 3) {
          box(19, 5, 12, 10, 4, salt);
          r(24, 7, 2, 6, red[2]);
          r(22, 9, 6, 2, red[2]);
          for (const x of [1, 6]) {
            trim(x, 8, 5, 7, sea);
            r(x + 1, 11, 3, 2, paper);
          }
        } else if (v === 4) {
          for (const y of [11, 9, 7]) {
            oval(0, y, 10, 5, pine[3]);
            oval(2, y + 1, 6, 3, oak[0]);
          }
          planks(20, 8, 12, 7, oak, 1);
          r(25, 7, 2, 8, iron[1]);
          bolt(25, 12);
        } else {
          line(3, 5, 1, 0, iron[3]);
          box(0, 4, 13, 11, 4, sea);
          vents(2, 9, 5, 2, iron);
          r(8, 9, 3, 2, teal);
          trim(22, 8, 9, 7, iron);
          r(23, 7, 2, 2, red[2]);
          r(28, 7, 2, 2, iron[4]);
          r(24, 11, 5, 1, amber);
        }
        break;
      }
      default:
        return null;
    }
    return canvas;
  }

  // Cache each piece separately so four changing garments never need a
  // new rack image for every combination. A rail slot is seven pixels wide.
  function hanging(item) {
    const k = item.i;
    const wet = Stock.wetLabel(item.w);
    const dye = Stock.shade(item);
    const key = 'hanger:' + k + ':' + wet + ':' + (dye?.id || '');
    if (cache.has(key)) return cache.get(key);
    const sprite = document.createElement('canvas');
    sprite.width = 7;
    sprite.height = 30;
    const c = sprite.getContext('2d');
    const r = (x, y, w, h, colour) => {
      c.fillStyle = colour;
      c.fillRect(x, y, w, h);
    };
    const palette =
      dye?.tones ||
      {
        coat: red,
        oilcoat: red,
        vest: moss,
        poncho: gold,
        jumper: salt,
        cardigan: plum,
        socks: salt,
        hood: plum,
        boots: oak,
        waders: sea,
        snowboots: iron,
        mask: iron,
        lamp: gold,
      }[k] ||
      zinc;
    const shades = [ink, ...palette];
    const stamp = (y, rows) => {
      for (let j = 0; j < rows.length; j++)
        for (let x = 0; x < rows[j].length; x++) {
          const pixel = rows[j][x];
          if (pixel !== '.') r(x, y + j, 1, 1, shades[pixel]);
        }
    };
    // The drip must start at the actual outline, including the longer sock.
    const boots = ['boots', 'waders', 'snowboots'].includes(k);
    const spout = boots || k === 'socks' ? 5 : 3;
    let hem = boots ? 28 : k === 'lamp' || k === 'mask' ? 13 : 17;
    if (boots) {
      // Each pair sits toe-out, resting on the front slat.
      const y = k === 'boots' ? 19 : 15;
      for (const x of [1, 4]) {
        r(x - 1, y, 4, 28 - y, ink);
        r(x, y + 1, 2, 26 - y, palette[2]);
        r(x, y + 1, 1, 25 - y, palette[3]);
        r(x, y + 1, 2, 1, k === 'snowboots' ? salt[4] : palette[4]);
        r(x, y + 3, 2, 1, palette[0]);
      }
      stamp(25, ['0200020', '0430340', '0320230', '0000000']);
    } else {
      // Brass hook, bent wire hanger and a darker fold at the neck.
      r(3, 0, 1, 2, gold[2]);
      r(2, 2, 3, 1, iron[2]);
      r(1, 3, 5, 1, iron[3]);
      if (k === 'socks') {
        stamp(4, [
          '0520520',
          '0430430',
          '0430430',
          '0430430',
          '0430430',
          '0430430',
          '0430430',
          '0520430',
          '5300430',
          '3300520',
          '00..035',
          '....033',
          '.....00',
        ]);
        for (const x of [1, 4]) {
          r(x, 5, 2, 1, plum[2]);
          r(x, 8, 1, 2, paper);
        }
        r(0, 13, 2, 1, plum[2]);
        r(5, 15, 2, 1, plum[2]);
      } else if (k === 'hood') {
        stamp(4, [
          '..000..',
          '.04430.',
          '0444420',
          '0455540',
          '0450050',
          '0450050',
          '0350050',
          '0355550',
          '0223320',
          '0321120',
          '0422320',
          '0022000',
          '..00...',
        ]);
        r(2, 7, 3, 1, paper);
      } else if (k === 'lamp' || k === 'mask') {
        stamp(4, [
          '.0...0.',
          '.1...1.',
          '.2...2.',
          '0122210',
          '0234320',
          '0333320',
          '0222210',
          '.01110.',
          '..000..',
        ]);
        if (k === 'lamp') r(2, 8, 3, 2, paper);
        else for (const x of [0, 5]) r(x, 9, 2, 3, sea[3]);
      } else {
        const knit = k === 'jumper' || k === 'cardigan';
        hem = knit ? 18 : k === 'vest' ? 16 : 22;
        stamp(4, ['.04130.', '0451240', '0431320', '0313120']);
        r(0, 8, 7, hem - 11, ink);
        r(1, 8, 5, hem - 7, ink);
        r(2, 8, 3, hem - 8, palette[2]);
        r(2, 8, 1, hem - 10, palette[3]);
        r(1, 8, 1, hem - 13, palette[3]);
        r(5, 8, 1, hem - 13, palette[1]);
        r(2, hem - 1, 3, 1, palette[1]);
        if (k === 'cardigan') {
          r(2, 6, 3, 1, salt[4]);
          r(3, 7, 1, 10, plum[1]);
          for (const y of [8, 11, 14]) r(3, y, 1, 1, gold[4]);
          r(2, 16, 3, 1, salt[3]);
        } else if (k === 'jumper') {
          for (const y of [9, 12]) r(1, y, 5, 1, sea[2]);
          for (const x of [2, 4]) r(x, 10, 1, 1, sea[1]);
        } else if (k === 'vest') {
          for (const y of [9, 12]) r(2, y, 3, 2, iron[2]);
        } else {
          r(3, 8, 1, hem - 9, palette[0]);
          for (const x of [1, 4]) r(x, 11, 2, 1, salt[4]);
          if (k === 'oilcoat') r(1, 6, 5, 2, salt[3]);
          if (k === 'poncho') stamp(16, ['0431320', '0431320', '0431320', '0431320', '0221220', '0000000']);
        }
      }
    }
    if (wet !== 'Dry') {
      c.globalCompositeOperation = 'source-atop';
      r(0, 8, 7, 22, wet === 'Damp' ? '#163c542b' : wet === 'Wet' ? '#163c545e' : '#163c548c');
      c.globalCompositeOperation = 'source-over';
    }
    const piece = { sprite, spout, hem, dripping: wet === 'Wet' || wet === 'Soaked' };
    cache.set(key, piece);
    return piece;
  }

  // A bead collects, stretches, falls under gravity and splits on impact.
  // Logical pixels only. No per-frame canvases or persistent particle lists.
  function drip(c, x, top, floor, age) {
    if (age < 0 || age >= 0.55) return;
    if (age < 0.39) {
      const t = Math.max(0, (age - 0.16) / 0.23);
      const y = top + Math.round((floor - top) * t * t);
      c.fillStyle = '#325b72';
      c.fillRect(x - 1, y, 2, 2);
      c.fillStyle = '#68bdd7';
      c.fillRect(x, y - (age > 0.09 ? 1 : 0), 1, 2);
      c.fillStyle = '#c4f6ff';
      c.fillRect(x, y, 1, 1);
    } else {
      const t = (age - 0.39) / 0.16;
      const dx = 1 + Math.round(t * 2);
      c.fillStyle = t < 0.6 ? '#8ed5eda8' : '#8ed5ed55';
      c.fillRect(x - 1, floor + 1, 3, 1);
      c.fillRect(x - dx, floor - Math.round(6 * t * (1 - t)), 1, 1);
      c.fillRect(x + dx, floor - Math.round(9 * t * (1 - t)), 1, 1);
    }
  }

  // Three bits per socket. The cache stores only the visible combinations,
  // independent of time, serial numbers and fractional charge.
  const lampStates = { red: 1, amber: 2, green: 3, full: 4 };
  function chargerLights(items, time) {
    let variant = 0;
    for (const o of items || []) {
      if (o.i !== 'cell' || (o.socket !== 1 && o.socket !== 2)) continue;
      let status = lampStates[Stock.cellLight(o)];
      // A null clock means reduced motion or a still preview. Show the bright phase.
      if (status === 4 && time != null && time % 1.2 >= 0.72) status = 5;
      variant |= o.socket === 1 ? status : status << 3;
    }
    return variant;
  }

  function draw(ctx, key, x, y, seed = 0, opened = false, items, time = null, occupant = null) {
    if (!key) return;
    if (key === 'piano') return HistoryBook.upright(ctx, x, y);
    if (key === 'mantel') key = 'shelf';
    // Most props have four visual states. Trader seeds are district numbers.
    const market = key === 'trader' || key.startsWith('market');
    let variant = market ? Math.abs(seed | 0) % awnings.length : seed & 3;
    if (key === 'charger') {
      variant = chargerLights(items, time);
      opened = false;
    }
    const index = key + (variant + (opened ? 8 : 0));
    // Keep at most two occupied tent frames. A wardrobe change replaces
    // the old frames instead of growing the prop cache with every outfit.
    const look = occupant ? Actors.outfitKey(occupant) : '';
    if (!cache.has(index) || (key === 'tent' && cache.get(index).look !== look)) {
      const sprite = paint(key, variant, opened, occupant);
      if (key === 'tent') sprite.look = look;
      cache.set(index, sprite);
    }
    const canvas = cache.get(index);
    if (canvas) ctx.drawImage(canvas, Math.round(x) - 32, Math.round(y) - 64);
    if (key === 'clothesRack' && items) {
      for (let i = 0; i < pegs.length && i < items.length; i++) {
        const item = items[i],
          piece = hanging(item);
        const left = Math.round(x) - 19 + pegs[i],
          top = Math.round(y) - 27;
        ctx.drawImage(piece.sprite, left, top);
        if (!piece.dripping) continue;
        const phase = Coast.hash(item.n ?? seed + i) / 4294967296;
        const period = (item.w >= 70 ? 1.32 : 2.9) + phase * 0.74;
        const age = time == null ? 0 : (time + phase * 5) % period;
        drip(ctx, left + piece.spout, top + piece.hem, top + 33, age);
      }
    }
  }
  return { draw, drip };
})();
