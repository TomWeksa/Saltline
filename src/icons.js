// Saltline • Field inventory, hand-pixelled at 32 × 32.
// All brushes use integer coordinates. Colour ramps go from deep shade to glint.
const Icons = (() => {
  'use strict';
  const ink = '#0b141d',
    glint = '#fff9da';
  const ramp = (s) => s.split(' ').map((c) => '#' + c);
  const Iron = ramp('233343 435163 718699 abc0c5 e0e9dc');
  const Salt = ramp('544a50 897667 b9ab8a e4d6b2 fff2c9');
  const Tar = ramp('171f2b 263442 455460 6d8087 a2b2af');
  const Wood = ramp('432c2a 723f2b a45e36 cd8749 f4bb6a');
  const Sun = ramp('653624 a45926 d99027 f4bb39 fce883');
  const Rust = ramp('5c2527 9d3926 d95621 f98332 ffc268');
  const Red = ramp('512132 942939 d9483c fb7b50 ffc481');
  const Sea = ramp('163341 1d5562 258381 57bb9e a6e0bb');
  const Blue = ramp('1b3854 275979 368fb2 61c6d6 b0f6f2');
  const Moss = ramp('283b33 456043 758847 a5b852 d8de84');
  const Olive = ramp('363835 5d5b41 848359 aca775 d6ce8c');
  const Dusk = ramp('352741 4e3965 896099 c68eae f7c7c4');

  // Four-neighbour silhouette keeps diagonals thin enough for a knife edge.
  // Each layer inks just its own contour before compositing with the last.
  let pixels;
  function layer(paint) {
    const under = pixels;
    pixels = new Array(1024);
    paint();
    for (let i = 0; i < 1024; i++) {
      if (pixels[i]) under[i] = pixels[i];
      else if (pixels[i - 1] || pixels[i + 1] || pixels[i - 32] || pixels[i + 32]) under[i] = ink;
    }
    pixels = under;
  }
  function dot(c, x, y) {
    pixels[x + (y << 5)] = c;
  }
  function box(c, x, y, w, h) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) dot(c, i, j);
  }
  // Thin polylines, with a repeatable pixel staircase on every machine.
  function line(c, x, y, ...pts) {
    for (let i = 0; i < pts.length; i += 2) {
      const x2 = pts[i],
        y2 = pts[i + 1];
      const n = Math.max(1, Math.abs(x2 - x), Math.abs(y2 - y));
      for (let k = 0; k <= n; k++)
        dot(c, Math.round(x + ((x2 - x) * k) / n), Math.round(y + ((y2 - y) * k) / n));
      x = x2;
      y = y2;
    }
  }
  // Endpoints are inclusive, even for the smallest metal pins and bottle caps.
  function poly(c, ...p) {
    const ys = p.filter((_, i) => i % 2);
    for (let y = Math.min(...ys); y <= Math.max(...ys); y++) {
      const cuts = [];
      for (let i = 0; i < p.length; i += 2) {
        const j = (i + 2) % p.length,
          a = p[i + 1],
          b = p[j + 1];
        if (a > y !== b > y) cuts.push(p[i] + ((p[j] - p[i]) * (y - a)) / (b - a));
      }
      cuts.sort((a, b) => a - b);
      for (let k = 0; k < cuts.length; k += 2)
        for (let x = Math.ceil(cuts[k]); x <= cuts[k + 1]; x++) dot(c, x, y);
    }
    line(c, ...p, p[0], p[1]);
  }
  function oval(c, x, y, rx, ry) {
    for (let j = -ry; j <= ry; j++) {
      const n = Math.round(rx * Math.sqrt(1 - (j / (ry + 0.25)) ** 2));
      box(c, x - n, y + j, 2 * n + 1, 1);
    }
  }
  function spots(c, ...coords) {
    for (let i = 0; i < coords.length; i += 2) dot(c, coords[i], coords[i + 1]);
  }
  function pin(x, y, p = Iron) {
    box(p[0], x - 1, y - 1, 3, 3);
    box(p[2], x - 1, y - 1, 2, 2);
    dot(p[4], x - 1, y - 1);
  }
  function cross(x, y, p = Red) {
    box(p[1], x - 1, y - 3, 3, 7);
    box(p[1], x - 3, y - 1, 7, 3);
    box(p[2], x - 1, y - 3, 2, 6);
    box(p[2], x - 3, y - 1, 6, 2);
    line(p[3], x - 3, y - 1, x - 1, y - 1, x - 1, y - 3);
  }
  function sheen(x, y) {
    box(glint, x - 1, y, 3, 1);
    box(glint, x, y - 1, 1, 3);
  }
  function bottle(liquid, cap) {
    layer(() => {
      poly(liquid[0], 12, 5, 19, 5, 19, 8, 23, 12, 23, 25, 21, 27, 10, 27, 8, 25, 8, 12, 12, 8);
      poly(Iron[2], 12, 6, 18, 6, 18, 9, 22, 12, 22, 24, 20, 26, 10, 26, 9, 24, 9, 12, 12, 9);
      poly(Iron[3], 13, 7, 16, 7, 16, 11, 10, 13, 13, 9);
      poly(liquid[1], 9, 14, 12, 13, 19, 14, 22, 13, 22, 24, 20, 26, 10, 26, 9, 24);
      poly(liquid[2], 9, 14, 13, 14, 18, 15, 19, 24, 16, 25, 10, 24, 9, 23);
      line(liquid[3], 9, 14, 12, 13, 18, 14, 21, 13);
      box(liquid[3], 10, 15, 3, 7);
      box(liquid[3], 11, 23, 2, 2);
      line(liquid[0], 9, 16, 11, 17, 19, 17, 22, 16);
      line(liquid[0], 9, 21, 11, 22, 19, 22, 22, 21);
      box(liquid[4], 10, 18, 1, 3);
      line(glint, 10, 14, 10, 12, 12, 10);
      line(Iron[3], 11, 26, 15, 26);
      dot(glint, 15, 9);
      box(ink, 11, 5, 9, 2);
      box(cap[1], 11, 3, 9, 3);
      box(cap[2], 11, 3, 6, 3);
      box(cap[3], 11, 3, 8, 1);
      box(cap[4], 12, 3, 1, 3);
      box(cap[1], 15, 4, 1, 2);
    });
  }
  function steam() {
    line(Salt[2], 11, 9, 9, 6, 10, 4);
    line(Salt[3], 16, 9, 15, 7, 17, 5, 16, 3);
    spots(glint, 9, 6, 15, 7);
  }
  function tin(c, fishLabel) {
    layer(() => {
      oval(Iron[0], 15, 23, 9, 3);
      box(Iron[1], 6, 9, 19, 15);
      oval(Iron[3], 15, 22, 9, 3);
      box(c[1], 6, 11, 19, 12);
      oval(c[1], 15, 21, 9, 3);
      box(c[2], 7, 11, 12, 12);
      box(c[3], 8, 11, 2, 12);
      line(c[4], 7, 12, 7, 20);
      if (fishLabel) {
        poly(Salt[3], 8, 17, 11, 15, 15, 15, 19, 17, 22, 15, 22, 20, 19, 18, 15, 20, 11, 19);
        line(glint, 10, 16, 14, 15, 16, 16);
        dot(ink, 11, 17);
        line(c[1], 13, 16, 14, 17, 13, 19);
      }
      oval(Iron[0], 15, 9, 9, 3);
      oval(Iron[4], 15, 8, 9, 3);
      oval(Iron[1], 15, 8, 8, 2);
      oval(Iron[2], 15, 9, 6, 1);
      box(Iron[4], 10, 7, 6, 2);
      box(Iron[1], 11, 8, 3, 1);
      line(glint, 8, 7, 11, 6, 15, 6);
      dot(glint, 8, 24);
      line(Iron[2], 20, 25, 23, 24);
    });
  }
  function wholeFish(p, q, cooked) {
    layer(() => {
      poly(
        q[2],
        4,
        19,
        10,
        21,
        12,
        16,
        13,
        13,
        12,
        10,
        18,
        9,
        24,
        6,
        28,
        6,
        27,
        13,
        23,
        18,
        23,
        21,
        19,
        20,
        15,
        21,
        11,
        23,
        11,
        28,
        8,
        26,
        8,
        23,
        4,
        22
      );
      poly(p[1], 9, 21, 12, 16, 16, 12, 23, 8, 28, 6, 26, 13, 21, 18, 14, 21, 11, 23);
      poly(p[2], 10, 21, 15, 14, 24, 9, 26, 10, 22, 16, 18, 18, 11, 23);
      poly(p[3], 11, 22, 16, 17, 20, 16, 24, 13, 21, 17, 18, 19, 14, 20);
      line(p[4], 14, 20, 20, 17);
      line(p[3], 13, 15, 18, 11, 23, 9);
      line(p[0], 20, 10, 20, 14, 23, 16);
      if (cooked) {
        for (let i = 0; i < 3; i++) {
          line(p[0], 12 + i * 3, 17 - i * 2, 15 + i * 3, 20 - i * 2);
          line(q[3], 12 + i * 3, 18 - i * 2, 14 + i * 3, 20 - i * 2);
        }
        line(Rust[3], 5, 20, 10, 22, 10, 26);
      } else {
        spots(p[4], 15, 15, 18, 15, 20, 12, 16, 17, 16, 13, 23, 9);
        poly(q[3], 16, 16, 18, 15, 17, 18, 14, 18);
      }
      box(p[4], 22, 9, 3, 3);
      box(ink, 23, 10, 2, 2);
      line(ink, 26, 12, 27, 11);
    });
  }
  function leaf(x, y, p = Moss) {
    poly(p[1], x, y, x + 1, y - 5, x + 5, y - 7, x + 9, y - 8, x + 8, y - 4, x + 4, y - 1);
    poly(p[3], x, y - 1, x + 1, y - 5, x + 5, y - 7, x + 8, y - 8, x + 5, y - 5);
    line(p[4], x + 2, y - 5, x + 6, y - 7);
    line(p[0], x - 2, y + 2, x + 5, y - 4);
    line(p[2], x + 4, y - 2, x + 6, y - 3);
  }

  function wound(p, rollColor, tab = false) {
    layer(() => {
      if (tab) {
        poly(p[0], 8, 12, 14, 20, 7, 26, 3, 22);
        poly(p[2], 7, 14, 12, 19, 6, 24, 3, 21);
        line(p[4], 3, 21, 9, 15);
      }
      oval(p[0], 16, 19, 10, 7);
      box(p[1], 6, 11, 21, 9);
      oval(p[1], 16, 18, 10, 7);
      box(p[2], 6, 11, 14, 12);
      oval(p[2], 13, 21, 5, 3);
      box(p[3], 7, 15, 5, 7);
      box(p[4], 8, 16, 2, 5);
      line(p[0], 21, 14, 21, 23);
      line(p[2], 23, 14, 23, 22);
      oval(p[0], 16, 12, 10, 6);
      oval(p[3], 16, 11, 10, 6);
      oval(p[2], 16, 11, 9, 5);
      oval(p[4], 16, 12, 8, 4);
      oval(rollColor[0], 16, 11, 6, 4);
      oval(rollColor[1], 16, 12, 5, 3);
      oval(Tar[0], 16, 13, 5, 2);
      oval(null, 16, 14, 4, 1);
      line(glint, 8, 8, 13, 6, 17, 6);
    });
  }
  function fold(p, dx, dy, ragged = false) {
    layer(() => {
      const x = dx,
        y = dy;
      poly(p[0], x, y, x + 13, y - 6, x + 21, y - 2, x + 21, y + 1, x + 8, y + 7, x + 1, y + 4);
      poly(p[2], x + 1, y, x + 13, y - 6, x + 21, y - 2, x + 9, y + 4);
      poly(p[1], x + 8, y + 3, x + 21, y - 2, x + 21, y, x + 8, y + 6);
      poly(p[3], x, y, x + 6, y + 2, x + 8, y + 6, x + 1, y + 3);
      line(p[4], x, y, x + 13, y - 6, x + 18, y - 4);
      line(p[4], x + 1, y + 1, x + 6, y + 3, x + 7, y + 5);
      line(p[3], x + 6, y, x + 14, y - 4, x + 10, y - 1, x + 8, y + 2);
      line(p[0], x + 9, y + 5, x + 9, y + 3, x + 12, y + 1);
      if (ragged) {
        poly(p[2], x + 12, y + 1, x + 17, y - 1, x + 16, y + 5, x + 14, y + 4, x + 12, y + 6);
        line(p[3], x + 12, y + 1, x + 12, y + 6);
        line(p[1], x + 14, y + 1, x + 14, y + 4);
      }
    });
  }
  function loop(x, y, p, rx, ry, rope = false, d = 2) {
    layer(() => {
      oval(p[0], x, y + 1, rx, ry);
      oval(p[2], x, y, rx, ry);
      oval(p[3], x - 1, y - 1, rx - 1, ry - 1);
      oval(p[1], x, y - 1, rx - d, ry - d);
      oval(null, x, y, rx - d, ry - d);
      line(p[4], x - rx + 1, y - 1, x - rx + 2, y - ry + 2, x - 1, y - ry + 1);
      if (rope) {
        for (let j = 0; j < 16; j++) {
          const a = (j * Math.PI) / 8;
          const u = x + Math.round((rx - 0.9) * Math.cos(a)),
            v = y + Math.round((ry - 0.9) * Math.sin(a));
          dot(p[1], u, v);
          dot(p[4], u - 1, v);
        }
      }
    });
  }
  function gear(x, y, r, p) {
    layer(() => {
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const u = x + Math.round(r * Math.cos(a)),
          v = y + Math.round(r * Math.sin(a));
        box(p[1], u - 1, v - 1, 4, 4);
        box(p[3], u - 1, v - 1, 3, 3);
      }
      oval(p[1], x, y + 1, r, r);
      oval(p[2], x, y, r, r);
      oval(p[3], x - 1, y - 1, r - 1, r - 2);
      line(p[4], x - r, y, x - r + 2, y - r + 2, x, y - r, x + 3, y - r + 1);
      oval(p[1], x, y, r - 3, r - 3);
      oval(p[0], x, y - 1, r - 4, r - 4);
      oval(null, x, y + 1, r - 4, r - 4);
      line(p[4], x - 2, y + r - 3, x + 1, y + r - 3);
    });
  }
  function diagonal(p, x0, y0, x1, y1, width) {
    for (let i = width - 1; i >= 0; i--)
      line(p[Math.floor(((width - 1 - i) * 4) / width) + 1], x0, y0 + i, x1, y1 + i);
  }
  function grip(x, y, len, p = Wood, ring = Iron) {
    layer(() => {
      poly(p[0], x, y, x + len, y - len, x + len + 3, y - len + 3, x + 3, y + 3, x + 1, y + 3, x, y + 2);
      diagonal(p, x, y, x + len, y - len, 4);
      for (let i = 3; i < len; i += 3) line(p[0], x + i, y - i + 1, x + i + 2, y - i + 2);
      line(ring[2], x, y, x + 3, y + 3);
      line(ring[4], x + len - 1, y - len + 1, x + len + 2, y - len + 4);
      dot(glint, x, y);
    });
  }
  function arcHook(x, y, p) {
    layer(() => {
      line(
        p[1],
        x + 3,
        y - 9,
        x + 6,
        y,
        x + 5,
        y + 4,
        x + 2,
        y + 6,
        x - 2,
        y + 6,
        x - 5,
        y + 4,
        x - 6,
        y,
        x - 5,
        y - 2
      );
      line(
        p[3],
        x + 2,
        y - 9,
        x + 5,
        y,
        x + 4,
        y + 3,
        x + 2,
        y + 5,
        x - 2,
        y + 5,
        x - 4,
        y + 3,
        x - 5,
        y,
        x - 5,
        y - 2
      );
      line(p[4], x + 1, y - 9, x + 4, y, x + 3, y + 3, x + 1, y + 4);
      poly(p[4], x - 6, y, x - 5, y - 5, x - 3, y);
    });
  }
  function dial(x, y, r, p) {
    oval(ink, x, y, r + 1, r + 1);
    oval(p[1], x, y, r, r);
    oval(p[3], x - 1, y - 1, r - 1, r - 1);
    oval(Tar[0], x, y, r - 2, r - 2);
    line(p[4], x - r + 1, y - 2, x - 2, y - r + 1, x, y - r + 1);
  }
  function boot(x, y, p) {
    layer(() => {
      poly(
        Tar[0],
        x + 5,
        y,
        x + 13,
        y,
        x + 12,
        y + 12,
        x + 13,
        y + 16,
        x + 13,
        y + 19,
        x + 8,
        y + 19,
        x + 7,
        y + 18,
        x + 5,
        y + 20,
        x,
        y + 20,
        x - 2,
        y + 18,
        x - 2,
        y + 15,
        x + 3,
        y + 12
      );
      poly(
        p[1],
        x + 5,
        y,
        x + 13,
        y,
        x + 12,
        y + 12,
        x + 13,
        y + 16,
        x + 7,
        y + 16,
        x + 5,
        y + 17,
        x - 2,
        y + 17,
        x - 2,
        y + 15,
        x + 3,
        y + 12
      );
      poly(
        p[2],
        x + 5,
        y + 3,
        x + 11,
        y + 2,
        x + 9,
        y + 13,
        x + 5,
        y + 16,
        x - 1,
        y + 16,
        x - 1,
        y + 14,
        x + 4,
        y + 12
      );
      poly(p[3], x + 5, y + 3, x + 8, y + 3, x + 6, y + 13, x + 4, y + 15, x - 1, y + 15, x + 3, y + 13);
      line(p[0], x + 3, y + 12, x + 8, y + 13, x + 12, y + 10);
      box(p[0], x + 4, y, 10, 4);
      box(p[3], x + 4, y + 1, 10, 2);
      box(p[4], x + 4, y + 1, 4, 1);
      box(p[1], x + 11, y + 1, 2, 2);
      for (let i = 0; i < 3; i++) {
        line(p[0], x + 4, y + 5 + i * 2, x + 9, y + 6 + i * 2);
        box(Salt[2], x + 4, y + 5 + i * 2, 4, 1);
      }
      line(Iron[2], x - 2, y + 17, x + 5, y + 17, x + 8, y + 16, x + 12, y + 16);
      box(p[4], x, y + 14, 4, 1);
      for (let i = 0; i < 5; i++) dot(ink, x + 3 * i, y + 18);
    });
  }
  function jacket(p, kind) {
    const plate = kind === 'vest',
      hood = kind === 'coat',
      knit = kind === 'jumper';
    layer(() => {
      poly(p[0], 4, 11, 10, 7, 21, 7, 27, 11, 28, 21, 23, 23, 20, 14, 11, 14, 8, 23, 3, 21);
      poly(p[1], 4, 11, 10, 7, 21, 7, 26, 11, 27, 20, 24, 21, 20, 13, 10, 13, 7, 21, 3, 21);
      poly(p[2], 4, 11, 11, 7, 9, 12, 7, 18, 3, 19);
      poly(p[3], 4, 11, 11, 7, 6, 13, 4, 18);
      poly(p[2], 24, 10, 26, 11, 27, 19, 25, 18);
      for (const x of [4, 24]) {
        box(p[0], x, 16, 4, 1);
        line(p[4], x, 19, x + 3, 20);
        box(p[1], x, 21, 3, 1);
        if (hood) {
          box(Salt[2], x, 13, 4, 2);
          box(Salt[4], x, 13, 2, 2);
        }
      }
    });
    layer(() => {
      poly(p[0], 9, 8, 21, 8, 23, 12, 22, 19, 23, 26, 8, 26, 9, 16);
      poly(p[1], 9, 8, 21, 8, 22, 11, 21, 19, 22, 25, 9, 25, 10, 16);
      poly(p[2], 10, 8, 21, 8, 20, 16, 21, 23, 10, 24, 10, 17);
      poly(p[3], 9, 9, 13, 10, 14, 23, 10, 22, 10, 15);
      line(p[4], 9, 9, 10, 15, 10, 12, 12, 12);
      if (knit) {
        for (let i = 10; i < 22; i += 2) {
          box(p[0], i, 23, 1, 3);
          box(p[3], i, 24, 1, 2);
        }
        for (let y = 13; y <= 19; y += 3)
          for (let x = 10; x < 21; x++) dot(y === 16 ? Sea[1] : Sea[2], x, y + (x % 3 === 0 ? 0 : 1));
      } else {
        box(p[0], 15, 10, 2, 16);
        box(p[4], 15, 11, 1, 14);
        box(Tar[0], 15, 14, 2, 2);
        for (const x of [10, 17]) {
          box(p[0], x, 18, 5, 5);
          box(p[2], x, 18, 4, 4);
          box(p[1], x, 19, 4, 1);
          box(p[4], x, 18, 4, 1);
        }
      }
      if (hood) {
        poly(p[0], 8, 8, 10, 4, 13, 3, 19, 3, 22, 6, 23, 8, 16, 14);
        poly(p[3], 8, 8, 10, 4, 13, 3, 19, 3, 22, 6, 21, 9, 16, 13);
        poly(ink, 11, 7, 13, 5, 19, 5, 21, 8, 16, 12);
        poly(p[1], 11, 6, 13, 5, 19, 5, 20, 7, 16, 6, 12, 8);
        line(p[4], 9, 7, 12, 4, 17, 4);
        line(p[2], 17, 13, 21, 8, 22, 6);
        box(Salt[3], 10, 14, 5, 1);
        box(Salt[3], 17, 14, 5, 1);
      } else {
        box(p[0], 11, 5, 10, 4);
        box(p[1], 10, 6, 12, 3);
        box(p[3], 11, 6, 10, 1);
        box(ink, 13, 6, 6, 1);
        line(p[4], 11, 6, 11, 8, 14, 10, 18, 10, 20, 8);
      }
      if (plate) {
        for (const x of [9, 17]) {
          box(Tar[0], x, 11, 6, 7);
          box(Iron[2], x, 11, 5, 5);
          box(Iron[3], x, 11, 5, 2);
          box(Iron[4], x, 11, 3, 1);
          spots(Tar[0], x + 1, 12, x + 4, 15);
        }
        for (const x of [4, 21]) {
          poly(Iron[0], x, 9, x + 6, 7, x + 7, 12, x, 14);
          poly(Iron[2], x, 9, x + 6, 7, x + 6, 11, x, 13);
          line(Iron[4], x, 9, x + 5, 7);
          pin(x + 3, 11);
        }
        box(Tar[0], 9, 22, 14, 3);
        box(Sun[3], 14, 22, 4, 3);
        box(Tar[0], 15, 23, 2, 1);
      }
    });
  }
  function pouch(x, y, w, h, p, buckle = Sun) {
    box(ink, x, y, w, h);
    box(p[1], x, y, w - 1, h - 1);
    box(p[2], x, y + 1, w - 2, h - 3);
    box(p[3], x + 1, y + 1, 1, h - 3);
    box(p[0], x, y + 2, w - 1, 2);
    box(p[3], x, y, w - 1, 2);
    box(p[4], x, y, w - 2, 1);
    const k = x + (w >> 1) - 1;
    box(p[0], k, y + 1, 2, 4);
    box(buckle[3], k, y + 2, 2, 2);
    dot(buckle[4], k, y + 2);
  }
  function rucksack(frame) {
    const p = frame ? Sea : Olive;
    layer(() => {
      box(Tar[0], 11, 4, 9, 5);
      box(null, 13, 5, 5, 3);
      poly(p[0], 7, 9, 11, 6, 20, 6, 24, 9, 25, 25, 22, 27, 9, 27, 6, 25);
      box(p[1], 8, 9, 16, 17);
      box(p[2], 9, 9, 13, 16);
      box(Wood[0], 8, 21, 16, 5);
      box(Wood[1], 9, 22, 13, 3);
      box(Wood[3], 9, 24, 10, 1);
      box(p[3], 10, 11, 9, 7);
      box(p[0], 8, 10, 16, 4);
      box(p[2], 7, 7, 17, 5);
      box(p[3], 8, 7, 13, 4);
      line(p[4], 8, 11, 8, 7, 19, 7);
      line(p[0], 9, 12, 12, 13, 20, 13, 22, 12);
      for (const x of [10, 19]) {
        box(Wood[0], x, 8, 3, 16);
        box(Wood[2], x, 8, 2, 13);
        box(Sun[1], x, 11, 3, 3);
        box(Sun[4], x, 11, 2, 2);
      }
      pouch(10, 16, 12, 9, frame ? Rust : Wood);
      pouch(4, 15, 5, 10, p);
      pouch(23, 15, 5, 10, p);
    });
    if (frame)
      layer(() => {
        for (const x of [5, 25]) {
          box(Iron[0], x, 6, 2, 22);
          box(Iron[3], x, 6, 1, 22);
          box(Tar[1], x, 16, 2, 2);
          box(Tar[1], x, 23, 2, 2);
        }
        box(Tar[0], 5, 3, 21, 7);
        box(Salt[1], 6, 3, 19, 6);
        box(Salt[3], 7, 3, 18, 4);
        box(Salt[4], 7, 4, 17, 1);
        oval(Salt[1], 6, 6, 3, 3);
        oval(Salt[3], 6, 6, 2, 2);
        box(Wood[0], 6, 5, 2, 2);
        for (const x of [10, 20]) {
          box(Tar[0], x, 3, 3, 6);
          box(Tar[2], x, 3, 2, 4);
        }
        box(Salt[4], 13, 12, 4, 1);
      });
  }
  function pitchTorch(lit) {
    layer(() => {
      diagonal(Wood, 5, 23, 17, 11, 6);
      box(Wood[2], 4, 24, 2, 2);
      dot(Wood[4], 4, 24);
      line(Wood[0], 4, 26, 6, 28, 18, 16);
      line(Wood[3], 5, 26, 7, 24, 12, 20);
      for (const x of [6, 9, 12]) {
        line(Wood[0], x, 28 - x, x + 3, 31 - x);
        line(Salt[2], x, 27 - x, x + 2, 29 - x);
        dot(Salt[4], x, 27 - x);
      }
    });
    layer(() => {
      // Cloth wound around a split end and bound with a wire collar.
      poly(Tar[0], 12, 11, 19, 5, 25, 4, 28, 8, 27, 14, 20, 20, 16, 18);
      for (const x of [13, 16, 19]) {
        const y = 24 - x;
        line(Salt[1], x + 1, y, x + 4, y + 5, x + 7, y + 7);
        line(Salt[3], x + 2, y - 1, x + 5, y + 4, x + 8, y + 6);
        line(Salt[4], x + 2, y - 1, x + 4, y + 2);
      }
      poly(Tar[1], 17, 8, 20, 4, 25, 4, 28, 8, 27, 14, 25, 12, 24, 15, 23, 10, 20, 10, 20, 13);
      line(Tar[3], 18, 8, 20, 5, 24, 5);
      line(Tar[2], 21, 9, 25, 7, 26, 8);
      line(Tar[0], 19, 9, 22, 6, 24, 6);
      line(Tar[0], 24, 11, 27, 9);
      spots(Tar[4], 20, 6, 26, 8, 23, 8, 24, 11);
      dot(glint, 21, 5);
      line(Iron[0], 12, 12, 14, 17, 19, 20);
      line(Iron[3], 12, 11, 15, 16, 20, 19);
      line(glint, 12, 11, 14, 14);
      if (!lit) return;
      poly(Rust[2], 16, 10, 14, 5, 19, 8, 20, 5, 19, 1, 24, 4, 25, 9, 29, 5, 29, 11, 24, 16, 19, 14);
      poly(Rust[3], 17, 10, 21, 8, 21, 4, 24, 8, 24, 11, 28, 8, 26, 13, 22, 15, 19, 13);
      poly(Sun[4], 18, 11, 21, 12, 22, 7, 25, 13, 23, 15, 20, 14);
      poly(glint, 20, 13, 22, 10, 23, 14);
      spots(Rust[4], 15, 2, 27, 3, 12, 7, 28, 15);
    });
  }
  const drawings = {
    pocket() {
      layer(() => {
        poly(Tar[0], 4, 6, 27, 6, 26, 23, 16, 29, 5, 23);
        poly(Sea[1], 5, 7, 26, 7, 25, 22, 16, 27, 6, 22);
        poly(Sea[2], 6, 8, 23, 9, 22, 22, 16, 26, 7, 21);
        line(Sea[3], 6, 12, 7, 21, 15, 25);
        line(Sea[0], 8, 21, 15, 24, 23, 20);
        for (let i = 0; i < 4; i++) spots(Salt[2], 8, 13 + i * 2, 22, 13 + i * 2);
        poly(Tar[1], 4, 5, 27, 5, 27, 12, 16, 16, 4, 12);
        poly(Sea[2], 4, 4, 27, 4, 27, 10, 16, 14, 4, 10);
        line(Sea[4], 5, 4, 26, 4);
        line(Sea[3], 5, 5, 5, 9, 15, 13, 25, 10);
        box(Wood[0], 14, 9, 5, 5);
        box(Sun[2], 15, 9, 3, 4);
        box(Sun[4], 15, 9, 2, 2);
      });
    },
    leftHand(flex = 0, holding = false) {
      layer(() => {
        poly(Wood[0], 6, 17, 10, 10, 22, 11, 25, 16, 22, 25, 11, 26);
        poly(Wood[2], 6, 17, 10, 11, 22, 12, 23, 17, 20, 24, 11, 25);
        for (const [x, tip] of [
          [6, 8],
          [10, 4],
          [14, 3],
          [18, 5],
        ]) {
          const y = tip + (holding ? 3 : 0) + Math.round(flex * (x === 6 ? 0.6 : 1));
          box(Wood[1], x, y + 1, 4, 13 - y + 1);
          box(Wood[3], x, y + 1, 3, 14 - y);
          box(Salt[3], x + 1, y, 2, 1);
          box(Wood[4], x, y + 2, 1, 12 - y);
          dot(Wood[2], x + 1, y + 4);
        }
        poly(Wood[3], 6, 13, 21, 13, 20, 20, 12, 22, 7, 18);
        line(Wood[4], 7, 14, 8, 18, 13, 22);
        line(Wood[2], 12, 16, 16, 15, 19, 15);
        const thumb = Math.round(flex * 0.7);
        line(Wood[1], 20, 16, 24 - thumb, 11, 26 - thumb, 10, 27 - thumb, 12, 23, 19, 21, 22);
        poly(Wood[3], 17, 19, 24 - thumb, 11, 26 - thumb, 11, 26 - thumb, 13, 20, 22);
        line(Salt[3], 18, 18, 25 - thumb, 11);
        box(Tar[0], 10, 23, 13, 6);
        box(Sea[2], 10, 24, 12, 4);
        box(Sea[3], 11, 24, 7, 1);
        box(Sun[2], 14, 26, 5, 2);
      });
    },
    rightHand() {
      drawings.leftHand();
      for (let y = 0; y < 32; y++)
        for (let i = 0; i < 16; i++) {
          const a = y * 32 + i,
            b = y * 32 + 31 - i;
          [pixels[a], pixels[b]] = [pixels[b], pixels[a]];
        }
    },
    torch() {
      pitchTorch(false);
    },
    litTorch() {
      pitchTorch(true);
    },
    water() {
      bottle(Blue, Blue);
      sheen(18, 18);
    },
    brine() {
      bottle(Olive, Wood);
      spots(Wood[0], 16, 24, 18, 23, 19, 25, 13, 20, 17, 15, 21, 19, 13, 23);
      box(Wood[1], 14, 18, 3, 2);
      line(Moss[4], 12, 13, 15, 13);
    },
    tea() {
      layer(() => {
        oval(Iron[1], 22, 18, 6, 6);
        oval(Salt[3], 22, 17, 6, 5);
        oval(Iron[2], 22, 18, 4, 4);
        oval(null, 22, 18, 4, 3);
      });
      layer(() => {
        oval(Sea[0], 13, 24, 8, 3);
        box(Sea[1], 5, 13, 17, 12);
        oval(Sea[2], 12, 23, 7, 3);
        box(Sea[2], 5, 13, 14, 11);
        box(Sea[3], 6, 16, 5, 8);
        line(Sea[4], 7, 16, 7, 22, 8, 24);
        box(Sea[1], 15, 19, 3, 4);
        line(Salt[3], 12, 21, 13, 21, 14, 19, 15, 22, 16, 20, 17, 21);
        oval(ink, 13, 13, 8, 3);
        oval(Salt[3], 13, 12, 8, 3);
        oval(Wood[0], 13, 12, 7, 2);
        oval(Wood[1], 13, 13, 5, 1);
        box(Sun[3], 9, 12, 3, 1);
        steam();
      });
    },
    tins() {
      tin(Rust, true);
    },
    apple() {
      layer(() => {
        poly(
          Red[0],
          6,
          10,
          11,
          9,
          16,
          11,
          21,
          9,
          25,
          11,
          27,
          15,
          25,
          22,
          21,
          27,
          16,
          26,
          12,
          27,
          7,
          23,
          4,
          17,
          4,
          13
        );
        oval(Red[1], 16, 17, 10, 8);
        oval(Red[2], 13, 17, 9, 7);
        oval(Red[2], 21, 15, 4, 5);
        oval(Red[3], 10, 15, 5, 5);
        line(Red[1], 17, 11, 21, 10, 22, 10);
        line(Red[0], 14, 13, 16, 12, 17, 13);
        line(Wood[0], 16, 12, 15, 7, 12, 5);
        line(Wood[3], 15, 11, 14, 7, 12, 6);
        leaf(16, 11);
        line(Red[4], 8, 16, 8, 13, 11, 12);
        box(glint, 9, 13, 2, 2);
        spots(Red[3], 19, 20, 14, 23, 10, 21, 21, 17);
      });
    },
    bread() {
      layer(() => {
        poly(Wood[1], 3, 19, 5, 14, 12, 9, 20, 6, 24, 6, 27, 9, 28, 14, 25, 19, 18, 23, 10, 25, 5, 24);
        poly(Sun[1], 3, 19, 7, 13, 17, 8, 21, 6, 25, 7, 27, 11, 26, 15, 21, 20, 12, 23, 5, 23);
        poly(Sun[2], 4, 18, 8, 12, 19, 7, 23, 6, 26, 9, 25, 14, 18, 19, 8, 22, 5, 21);
        poly(Wood[4], 5, 18, 11, 11, 21, 7, 24, 8, 21, 11, 16, 15, 10, 18);
        for (let n = 0; n < 3; n++) {
          const x = 8 + n * 5,
            y = 13 - n * 2;
          poly(Wood[1], x, y, x + 3, y, x + 6, y + 6, x + 2, y + 3);
          line(Salt[4], x - 1, y, x + 2, y - 1, x + 5, y + 2);
          line(Wood[0], x + 2, y, x + 5, y + 4);
        }
        spots(Salt[4], 6, 18, 7, 16, 10, 19, 21, 17, 23, 10, 8, 20);
        spots(Wood[1], 9, 21, 6, 19, 20, 19, 23, 16, 17, 20);
      });
    },
    biscuit() {
      for (const [x, y] of [
        [12, 14],
        [19, 18],
      ])
        layer(() => {
          oval(Wood[1], x, y + 2, 8, 7);
          oval(Sun[2], x, y, 8, 7);
          oval(Wood[4], x, y - 1, 8, 6);
          line(Salt[4], x - 7, y, x - 6, y - 4, x - 3, y - 6, x + 1, y - 6, x + 4, y - 5);
          for (let i = -4; i <= 4; i += 4)
            for (let j = -4; j <= 2; j += 3) {
              box(Sun[1], x + i, y + j, 2, 2);
              dot(Wood[0], x + i, y + j);
              box(Salt[4], x + i, y + j + 2, 2, 1);
            }
          line(Wood[2], x + 4, y + 5, x + 7, y + 2);
        });
    },
    supper() {
      drawings.stew();
    },
    stew() {
      layer(() => {
        box(Tar[3], 3, 13, 26, 3);
        box(Iron[4], 3, 13, 26, 1);
        oval(Iron[0], 16, 21, 9, 6);
        box(Iron[1], 6, 13, 21, 10);
        oval(Iron[2], 14, 21, 8, 5);
        box(Iron[2], 6, 14, 17, 9);
        box(Iron[3], 7, 17, 4, 6);
        line(Iron[4], 8, 17, 8, 21, 10, 24);
        line(Rust[0], 6, 19, 10, 21, 20, 21, 26, 19);
        line(Rust[3], 8, 19, 12, 20, 20, 20);
        oval(ink, 16, 13, 11, 4);
        oval(Iron[4], 16, 12, 11, 4);
        oval(Wood[0], 16, 12, 10, 3);
        oval(Rust[1], 16, 13, 9, 2);
        for (const [x, y, c] of [
          [9, 11, Sun],
          [13, 12, Moss],
          [19, 12, Wood],
          [17, 10, Rust],
          [21, 11, Moss],
          [15, 13, Sun],
        ]) {
          box(c[2], x, y, 3, 2);
          box(c[4], x, y, 2, 1);
        }
        line(Wood[0], 20, 13, 27, 4, 27, 7, 22, 13);
        line(Wood[4], 20, 12, 26, 4);
        steam();
      });
    },
    fish() {
      wholeFish(Blue, Rust, false);
    },
    smoked() {
      wholeFish(Wood, Sun, true);
    },
    berries() {
      layer(() => {
        leaf(8, 13);
        leaf(16, 14, Sea);
        line(Wood[2], 10, 18, 16, 10, 15, 4);
      });
      for (const [x, y] of [
        [8, 15],
        [22, 15],
        [15, 14],
        [11, 21],
        [19, 22],
        [15, 18],
      ])
        layer(() => {
          oval(Dusk[0], x, y, 4, 4);
          oval(Dusk[1], x, y - 1, 4, 3);
          oval(Dusk[2], x - 1, y - 1, 3, 2);
          box(Dusk[4], x - 2, y - 2, 2, 1);
          box(ink, x + 1, y + 1, 2, 2);
        });
    },
    mushroom() {
      for (const [x, y, n] of [
        [13, 13, 10],
        [22, 20, 6],
      ]) {
        const bottom = y + n + 2;
        layer(() => {
          poly(
            Salt[1],
            x - 2,
            y,
            x + 3,
            y,
            x + 4,
            bottom - 2,
            x + 2,
            bottom,
            x - 4,
            bottom,
            x - 5,
            bottom - 2
          );
          poly(Salt[3], x - 2, y, x + 1, y, x + 2, bottom - 2, x - 4, bottom - 1);
          line(Salt[4], x - 2, y + 3, x - 3, bottom - 3);
          line(Wood[2], x + 2, y + 5, x + 3, bottom - 2);
          oval(Wood[0], x, y, n, 2);
          oval(Wood[1], x, y - 1, n, 2);
          oval(Wood[1], x, y - 3, n, n - 5);
          oval(Wood[2], x, y - 3, n - 1, n - 5);
          oval(Wood[3], x - 2, y - 4, n - 3, n - 6 || 1);
          box(Salt[3], x - n + 3, y - n + 5, 3, 1);
          line(Salt[2], x - n, y - 1, x - 1, y - 2, x + n - 2, y - 1);
          spots(Sun[4], x - n + 2, y - 3, x - 2, y - 4, x + 3, y - 3);
        });
      }
    },
    herb() {
      layer(() => {
        line(Moss[4], 9, 27, 19, 9);
        line(Moss[2], 11, 27, 21, 13);
      });
      for (const [x, y] of [
        [7, 7],
        [5, 13],
        [4, 19],
      ])
        layer(() => {
          poly(Moss[1], x, y, x + 7, y + 2, x + 9, y + 8, x + 2, y + 6);
          poly(Moss[3], x, y, x + 6, y + 2, x + 9, y + 8);
          line(Moss[4], x + 1, y, x + 6, y + 2);
        });
      for (const [x, y] of [
        [16, 11],
        [18, 16],
        [14, 22],
      ])
        layer(() => leaf(x, y));
      layer(() => {
        line(Red[1], 10, 22, 15, 25);
        line(Rust[3], 10, 21, 15, 24);
        box(Sun[4], 11, 22, 2, 2);
      });
    },
    meat() {
      layer(() => {
        poly(Red[0], 4, 16, 10, 10, 19, 6, 24, 7, 28, 11, 28, 17, 24, 22, 15, 25, 7, 25, 3, 22);
        oval(Red[1], 18, 16, 9, 6);
        poly(Salt[2], 4, 16, 10, 10, 19, 6, 24, 7, 28, 11, 26, 16, 19, 21, 11, 23, 5, 22, 3, 20);
        poly(Red[2], 4, 17, 11, 10, 18, 7, 23, 7, 27, 11, 25, 15, 16, 20, 9, 21, 5, 20);
        oval(Red[1], 19, 12, 6, 4);
        oval(Red[1], 11, 17, 5, 3);
        line(Salt[4], 6, 15, 11, 11, 14, 12, 16, 16, 20, 17);
        oval(Salt[3], 20, 12, 3, 2);
        box(Wood[1], 19, 11, 3, 2);
        line(Red[3], 8, 19, 12, 18, 13, 15);
        spots(Salt[4], 12, 15, 10, 17, 16, 10, 22, 9, 23, 13, 25, 11);
      });
    },
    jerky() {
      for (const [x, y] of [
        [4, 18],
        [8, 24],
        [4, 22],
      ])
        layer(() => {
          poly(
            Wood[0],
            x,
            y,
            x + 4,
            y - 5,
            x + 12,
            y - 9,
            x + 17,
            y - 14,
            x + 20,
            y - 12,
            x + 18,
            y - 7,
            x + 10,
            y - 1,
            x + 3,
            y + 4,
            x,
            y + 3
          );
          poly(
            Red[1],
            x,
            y,
            x + 5,
            y - 5,
            x + 12,
            y - 9,
            x + 17,
            y - 13,
            x + 19,
            y - 12,
            x + 16,
            y - 8,
            x + 8,
            y - 2,
            x + 3,
            y + 2,
            x,
            y + 2
          );
          line(Wood[4], x + 1, y, x + 5, y - 4, x + 10, y - 6, x + 16, y - 12);
          line(Wood[1], x + 2, y + 2, x + 11, y - 6, x + 14, y - 6, x + 17, y - 10);
          spots(Red[3], x + 6, y - 3, x + 10, y - 5, x + 14, y - 8, x + 1, y + 1);
        });
    },
    bandage() {
      wound(Salt, Salt, true);
      layer(() => {
        poly(Salt[2], 12, 17, 22, 17, 21, 26, 17, 28, 12, 26);
        poly(Salt[4], 12, 17, 20, 17, 20, 25, 16, 27, 12, 25);
        cross(16, 22);
      });
    },
    salve() {
      layer(() => {
        oval(Sea[0], 16, 22, 10, 4);
        box(Sea[1], 6, 10, 21, 13);
        oval(Sea[2], 14, 21, 8, 4);
        box(Sea[2], 6, 12, 16, 11);
        box(Sea[4], 7, 14, 3, 7);
        oval(Salt[2], 16, 19, 7, 5);
        oval(Salt[3], 15, 19, 6, 5);
        cross(15, 19, Sea);
        oval(ink, 16, 10, 11, 5);
        oval(Sun[1], 16, 9, 11, 5);
        oval(Sun[3], 16, 8, 11, 4);
        oval(Wood[0], 16, 8, 9, 3);
        oval(Moss[3], 16, 9, 9, 2);
        oval(Moss[4], 14, 9, 6, 1);
        line(glint, 11, 9, 14, 8, 17, 8);
        box(Salt[4], 8, 11, 3, 2);
      });
    },
    pills() {
      layer(() => {
        poly(Iron[1], 4, 18, 17, 4, 28, 12, 28, 15, 15, 28, 4, 21);
        poly(Iron[3], 4, 18, 17, 4, 28, 12, 15, 26, 4, 20);
        line(Iron[4], 5, 18, 18, 5, 25, 10);
        line(Iron[2], 10, 22, 22, 9);
        for (let i = 0; i < 3; i++)
          for (let j = 0; j < 2; j++) {
            const x = 9 + i * 4 + j * 6,
              y = 18 - i * 4 + j * 4;
            oval(Iron[1], x, y + 1, 2, 2);
            if (i === 0 && j === 1) {
              oval(Tar[1], x, y, 2, 2);
              line(Iron[2], x - 2, y - 1, x + 1, y);
              continue;
            }
            oval(Blue[1], x, y, 2, 2);
            oval(Blue[2], x, y - 1, 2, 1);
            line(Blue[4], x - 2, y, x, y - 2);
            dot(glint, x - 1, y - 1);
          }
      });
    },
    tonic() {
      layer(() => {
        poly(Wood[0], 12, 5, 19, 5, 20, 11, 25, 15, 25, 23, 22, 27, 9, 27, 6, 23, 6, 15, 12, 10);
        poly(Wood[1], 13, 6, 18, 6, 19, 11, 24, 15, 23, 23, 20, 26, 10, 26, 7, 22, 7, 15, 13, 10);
        oval(Rust[2], 14, 18, 7, 7);
        line(Sun[3], 8, 22, 8, 15, 13, 11, 13, 8);
        box(Salt[2], 7, 16, 17, 7);
        box(Salt[3], 8, 16, 12, 7);
        box(Salt[4], 9, 16, 3, 7);
        cross(15, 19, Moss);
        box(ink, 10, 6, 12, 3);
        box(Iron[2], 11, 6, 10, 2);
        box(Salt[4], 12, 6, 4, 2);
        box(Wood[1], 12, 3, 8, 3);
        box(Wood[3], 12, 3, 6, 2);
        box(Wood[4], 13, 3, 4, 1);
        spots(glint, 8, 15, 9, 14, 10, 13, 11, 24, 13, 10);
      });
    },
    cloth(dyed) {
      // Both folds belong to one physical strip.
      fold(dyed ? Salt : Sea, 4, 20);
      fold(Salt, 6, 14, true);
    },
    scrap() {
      layer(() => {
        poly(Iron[0], 4, 10, 11, 5, 23, 10, 26, 16, 23, 20, 10, 15);
        poly(Iron[2], 4, 10, 11, 5, 23, 10, 24, 14, 18, 12, 11, 13);
        line(Iron[4], 4, 10, 11, 5, 17, 8);
        poly(Wood[2], 12, 10, 14, 6, 21, 10, 20, 13);
        box(Rust[1], 10, 8, 3, 2);
        pin(15, 9);
      });
      layer(() => {
        poly(Iron[1], 9, 21, 22, 10, 25, 6, 28, 7, 25, 15, 26, 20, 18, 22, 14, 27);
        poly(Iron[3], 9, 21, 22, 10, 25, 6, 27, 7, 23, 14, 16, 18);
        line(Iron[4], 13, 18, 24, 8);
        pin(22, 18);
        box(Rust[1], 17, 19, 3, 2);
      });
      layer(() => {
        poly(Wood[0], 3, 25, 6, 14, 12, 11, 21, 16, 16, 19, 16, 23, 10, 26);
        poly(Wood[2], 3, 24, 6, 14, 12, 11, 20, 16, 15, 18, 14, 22, 9, 25);
        poly(Rust[3], 3, 24, 6, 14, 10, 13, 9, 19);
        line(Salt[3], 4, 21, 6, 14, 12, 11, 17, 14);
        box(Wood[1], 9, 18, 5, 4);
        pin(12, 16);
      });
    },
    wood() {
      for (const [x, y] of [
        [4, 17],
        [11, 22],
        [6, 20],
      ])
        layer(() => {
          poly(
            Wood[0],
            x - 1,
            y - 2,
            x + 10,
            y - 11,
            x + 14,
            y - 11,
            x + 17,
            y - 8,
            x + 17,
            y - 5,
            x + 5,
            y + 5
          );
          poly(Wood[1], x, y - 2, x + 10, y - 11, x + 14, y - 11, x + 17, y - 8, x + 17, y - 6, x + 4, y + 4);
          poly(Wood[2], x, y - 2, x + 11, y - 11, x + 14, y - 11, x + 16, y - 9, x + 4, y + 1);
          line(Wood[4], x, y - 2, x + 11, y - 11, x + 13, y - 11);
          line(Wood[3], x + 3, y - 2, x + 11, y - 8);
          line(Wood[0], x + 9, y - 1, x + 13, y - 4, x + 14, y - 6);
          oval(Wood[0], x + 2, y + 1, 3, 4);
          oval(Wood[3], x + 2, y + 1, 3, 3);
          oval(Salt[3], x + 2, y, 2, 2);
          box(Wood[1], x + 2, y, 2, 2);
        });
    },
    wire() {
      layer(() => {
        line(Rust[1], 9, 15, 4, 10, 7, 6, 13, 4);
        line(Sun[3], 9, 14, 5, 10, 7, 7, 13, 5);
      });
      for (let i = 0; i < 3; i++) loop(15, 13 + i * 3, Rust, 10, 5);
      layer(() => {
        line(Rust[3], 11, 23, 16, 26, 23, 25, 26, 20, 28, 19);
        line(Sun[4], 11, 22, 16, 25, 23, 24, 25, 20, 27, 18);
      });
    },
    tape() {
      wound(Tar, Sun, true);
      line(Tar[3], 9, 18, 20, 18);
      line(Rust[2], 16, 19, 20, 19, 20, 24);
    },
    cord() {
      for (let i = 0; i < 4; i++) loop(13 + i, 13 + i * 2, Salt, 8, 6, true);
      layer(() => {
        box(Wood[0], 13, 7, 7, 18);
        box(Rust[2], 14, 7, 5, 18);
        box(Rust[4], 15, 7, 2, 18);
        line(Rust[1], 14, 22, 18, 17);
      });
    },
    resin() {
      layer(() => {
        poly(Sun[0], 4, 19, 8, 10, 13, 8, 18, 4, 24, 7, 27, 16, 23, 25, 13, 27, 7, 25);
        poly(Sun[1], 4, 19, 9, 10, 14, 8, 18, 5, 24, 8, 26, 16, 22, 24, 13, 26, 7, 24);
        poly(Sun[2], 5, 19, 9, 10, 15, 8, 21, 11, 23, 19, 16, 24, 10, 22);
        poly(Sun[3], 9, 11, 15, 8, 18, 5, 21, 8, 15, 14, 14, 22, 7, 18);
        poly(Sun[4], 9, 11, 17, 6, 12, 13, 7, 16);
        line(Salt[4], 6, 18, 10, 11, 14, 9);
        line(Wood[1], 15, 19, 17, 13, 20, 12, 18, 18, 16, 18, 14, 15);
        spots(Sun[4], 10, 20, 15, 24, 20, 21, 14, 18, 21, 9);
        sheen(12, 11);
      });
    },
    leather() {
      layer(() => {
        poly(
          Wood[0],
          4,
          8,
          10,
          5,
          14,
          9,
          18,
          8,
          22,
          4,
          26,
          9,
          22,
          15,
          23,
          20,
          27,
          23,
          21,
          27,
          17,
          23,
          13,
          24,
          9,
          27,
          4,
          22,
          8,
          16
        );
        poly(
          Wood[2],
          4,
          8,
          10,
          5,
          14,
          9,
          18,
          8,
          22,
          4,
          25,
          9,
          21,
          15,
          22,
          20,
          26,
          23,
          21,
          25,
          17,
          22,
          13,
          22,
          9,
          25,
          4,
          22,
          8,
          16
        );
        poly(Wood[3], 5, 8, 10, 5, 13, 10, 19, 9, 22, 5, 21, 10, 16, 15, 11, 16, 6, 22, 9, 15);
        line(Wood[4], 5, 8, 10, 5, 14, 9, 18, 8, 22, 4);
        line(Wood[1], 7, 9, 10, 15, 8, 21, 13, 19, 18, 20, 21, 22, 19, 16, 21, 11);
        line(Wood[4], 13, 13, 16, 11);
        line(Wood[1], 12, 17, 18, 14, 14, 17);
        spots(Wood[0], 9, 8, 13, 11, 19, 10, 22, 8, 9, 22, 13, 21, 21, 23);
      });
    },
    rubber() {
      loop(14, 15, Tar, 10, 11, false, 5);
      for (let i = 0; i < 3; i++) line(Tar[0], 5, 11 + i * 4, 9, 12 + i * 4);
      loop(18, 16, Tar, 10, 11, false, 5);
      line(Tar[4], 10, 12, 12, 8, 16, 6, 21, 6);
      line(Tar[2], 25, 23, 27, 17, 26, 12);
      line(Tar[0], 9, 18, 11, 22, 15, 25, 21, 26);
      line(Tar[3], 12, 19, 14, 22, 18, 23);
    },
    glass() {
      layer(() => {
        poly(Sea[1], 5, 24, 4, 8, 12, 13, 20, 3, 16, 22, 11, 27);
        poly(Blue[3], 5, 23, 4, 8, 12, 13, 20, 3, 12, 22, 10, 25);
        poly(Sea[3], 6, 14, 11, 17, 19, 6, 12, 19, 8, 22);
        line(Sea[4], 4, 8, 12, 13, 20, 3);
        line(glint, 6, 12, 6, 19, 8, 20);
        sheen(12, 16);
      });
      layer(() => {
        poly(Blue[1], 13, 27, 17, 16, 26, 10, 23, 20, 25, 23);
        poly(Sea[3], 13, 27, 17, 16, 26, 10, 21, 20);
        line(Blue[4], 14, 25, 17, 16, 26, 10);
        line(glint, 17, 17, 20, 15);
      });
    },
    nails() {
      for (const [x, y, w, h, p] of [
        [10, 8, 10, 19, Wood],
        [25, 12, -19, 12, Iron],
        [20, 6, -13, 21, Iron],
      ])
        layer(() => {
          line(p[0], x + 1, y, x + w + 1, y + h);
          line(p[2], x, y, x + w, y + h);
          line(p[4], x - 1, y, x + w, y + h - 2);
          oval(p[0], x, y, 3, 2);
          oval(p[3], x, y - 1, 3, 1);
          box(p[4], x - 2, y - 2, 3, 1);
        });
    },
    charcoal() {
      for (const [x, y] of [
        [6, 10],
        [16, 14],
        [4, 20],
      ])
        layer(() => {
          poly(
            Tar[0],
            x,
            y,
            x + 4,
            y - 5,
            x + 9,
            y - 4,
            x + 12,
            y + 2,
            x + 10,
            y + 7,
            x + 5,
            y + 8,
            x,
            y + 5
          );
          poly(Tar[1], x, y, x + 5, y - 4, x + 9, y - 4, x + 11, y + 2, x + 6, y + 6, x + 2, y + 5);
          poly(Tar[2], x, y, x + 4, y - 5, x + 9, y - 4, x + 7, y + 1, x + 1, y + 4);
          line(Tar[3], x, y, x + 4, y - 5, x + 8, y - 4);
          line(Tar[0], x + 2, y + 2, x + 6, y - 1, x + 7, y - 3);
          dot(Tar[4], x + 3, y - 3);
          line(Tar[0], x + 9, y - 2, x + 6, y + 2, x + 5, y + 6);
        });
    },
    spring() {
      for (let i = 0; i < 5; i++) loop(15, 6 + i * 4, Iron, 9, 3);
      layer(() => {
        line(Iron[2], 22, 23, 17, 27, 8, 26);
        line(Iron[4], 22, 22, 17, 26, 8, 25);
      });
    },
    oil() {
      layer(() => {
        poly(Olive[0], 6, 12, 13, 6, 23, 6, 26, 9, 26, 26, 24, 27, 6, 27);
        poly(Olive[2], 6, 12, 13, 6, 22, 6, 24, 9, 24, 25, 6, 25);
        box(Tar[1], 14, 8, 8, 3);
        box(null, 15, 9, 6, 2);
        box(Olive[3], 6, 12, 18, 2);
        box(Olive[3], 6, 14, 3, 10);
        line(Olive[4], 6, 22, 6, 12, 13, 6, 22, 6);
        line(Olive[1], 9, 14, 21, 23);
        line(Olive[1], 9, 23, 21, 14);
        line(Olive[3], 9, 13, 21, 22);
        line(Olive[3], 9, 22, 21, 13);
        poly(ink, 12, 19, 15, 14, 18, 19, 17, 22, 13, 22);
        line(Iron[3], 13, 19, 14, 17);
        poly(Tar[0], 4, 7, 9, 3, 12, 6, 6, 11);
        line(Rust[3], 4, 6, 9, 3);
        line(Rust[2], 5, 7, 10, 4);
        box(Tar[1], 6, 25, 20, 2);
        box(Tar[3], 7, 25, 12, 1);
      });
    },
    cell() {
      layer(() => {
        box(Iron[2], 13, 3, 5, 3);
        box(Iron[4], 14, 3, 2, 2);
        oval(Tar[0], 15, 25, 7, 2);
        box(Tar[1], 8, 7, 15, 18);
        oval(Iron[2], 15, 24, 7, 2);
        oval(Tar[1], 15, 22, 7, 2);
        box(Tar[2], 9, 10, 4, 13);
        box(Iron[3], 10, 11, 1, 12);
        oval(Rust[0], 15, 11, 7, 2);
        oval(Rust[2], 15, 10, 7, 2);
        box(Rust[2], 8, 7, 15, 4);
        oval(Rust[3], 15, 7, 7, 2);
        box(Sun[4], 10, 7, 2, 5);
        line(Rust[1], 20, 11, 20, 8, 22, 7);
        box(Salt[4], 16, 7, 1, 4);
        box(Salt[4], 15, 8, 3, 1);
        poly(Sun[3], 17, 13, 13, 18, 16, 18, 14, 23, 20, 16, 17, 16, 19, 13);
        line(glint, 17, 13, 13, 18);
        box(Iron[4], 10, 24, 3, 2);
      });
    },
    parts() {
      gear(18, 12, 8, Iron);
      gear(11, 19, 7, Wood);
      pin(23, 23, Iron);
    },
    circuit() {
      layer(() => {
        box(Sea[0], 4, 6, 24, 19);
        box(Sea[1], 4, 6, 23, 18);
        box(Sea[2], 4, 6, 23, 16);
        line(Sea[3], 4, 22, 4, 6, 26, 6);
        line(Sea[0], 6, 14, 9, 14, 11, 12, 20, 12, 24, 8);
        line(Sea[4], 8, 9, 10, 9, 13, 12, 22, 12, 25, 15, 25, 18);
        line(Sea[3], 7, 19, 12, 14, 15, 14, 21, 20, 24, 20);
        line(Sea[0], 6, 21, 10, 21, 16, 15);
        line(Sea[4], 10, 19, 17, 19, 20, 22);
        for (let x = 7; x < 24; x += 3) {
          box(Sun[2], x, 22, 2, 4);
          box(Sun[4], x, 22, 2, 2);
        }
        for (let x = 11; x < 21; x += 2) box(Iron[3], x, 9, 1, 10);
        box(ink, 10, 10, 11, 8);
        box(Tar[1], 11, 11, 9, 5);
        line(Tar[3], 11, 15, 11, 11, 18, 11);
        pin(7, 9, Sun);
        pin(23, 9);
        pin(23, 17, Red);
        pin(7, 17, Iron);
        spots(glint, 17, 8, 24, 12, 14, 19, 7, 13);
      });
    },
    filter() {
      layer(() => {
        oval(Tar[0], 15, 21, 10, 6);
        oval(Tar[2], 15, 20, 10, 6);
        box(Iron[3], 7, 22, 2, 2);
        box(Tar[0], 5, 10, 21, 11);
        oval(Sun[1], 15, 18, 9, 5);
        box(Sun[2], 6, 10, 18, 9);
        for (let i = -8; i <= 8; i += 2) {
          const h = 10 - Math.floor((i * i) / 17);
          box(Wood[1], 15 + i, 12, 1, h);
          box(Sun[4], 14 + i, 12, 1, h);
        }
        oval(Tar[0], 15, 11, 10, 5);
        oval(Tar[3], 15, 9, 10, 5);
        oval(Tar[1], 15, 9, 8, 4);
        oval(Iron[2], 15, 9, 6, 3);
        oval(ink, 15, 9, 4, 2);
        oval(Iron[1], 15, 10, 3, 1);
        line(Iron[4], 7, 8, 10, 6, 15, 5);
        box(Sea[3], 17, 24, 4, 1);
      });
    },
    bolt() {
      layer(() => {
        poly(Rust[1], 3, 23, 9, 17, 12, 18, 14, 21, 8, 28, 8, 24);
        poly(Rust[3], 3, 23, 9, 17, 11, 17, 9, 22);
        line(Rust[4], 4, 23, 10, 17);
        line(Rust[2], 8, 26, 13, 21);
        diagonal(Wood, 4, 26, 23, 7, 3);
        line(Salt[2], 10, 19, 13, 22);
        line(Iron[0], 20, 9, 23, 12);
        poly(Iron[1], 18, 7, 28, 3, 25, 13, 23, 10);
        poly(Iron[3], 18, 7, 28, 3, 22, 9);
        line(glint, 18, 7, 26, 4);
        line(Iron[0], 22, 9, 27, 4);
      });
    },
    flare() {
      layer(() => {
        poly(Red[0], 5, 22, 20, 7, 25, 12, 10, 27, 7, 27, 4, 24);
        diagonal(Red, 5, 22, 20, 7, 6);
        poly(Red[2], 6, 23, 20, 9, 23, 12, 9, 26);
        line(Red[3], 6, 23, 20, 9);
        line(Red[1], 10, 26, 24, 12);
        for (const t of [0, 9, 11, 14]) {
          line(Iron[1], 5 + t, 22 - t, 10 + t, 27 - t);
          line(Salt[4], 6 + t, 21 - t, 10 + t, 25 - t);
        }
        poly(Sun[1], 20, 6, 26, 3, 28, 5, 26, 12, 21, 11);
        poly(Sun[3], 20, 6, 27, 3, 26, 9, 23, 11);
        oval(glint, 24, 7, 2, 2);
        spots(Rust[3], 20, 3, 28, 9, 18, 5, 28, 13);
      });
    },
    hook() {
      arcHook(14, 20, Iron);
      layer(() => {
        line(Iron[3], 16, 11, 15, 8);
        line(Iron[1], 17, 11, 16, 8);
      });
      loop(15, 7, Iron, 4, 4);
      box(Rust[2], 14, 10, 5, 2);
      box(Rust[4], 14, 10, 2, 1);
    },
    knife() {
      layer(() => {
        poly(Iron[1], 11, 17, 24, 5, 28, 4, 26, 12, 16, 22);
        poly(Iron[3], 12, 17, 24, 5, 28, 4, 23, 11, 15, 20);
        line(Iron[4], 15, 21, 25, 11, 28, 5);
        line(Iron[0], 13, 17, 21, 10);
        line(glint, 14, 16, 23, 7);
      });
      grip(4, 24, 8, Wood, Sun);
      line(Iron[0], 10, 15, 17, 22);
      line(Iron[4], 10, 14, 18, 22);
      spots(Salt[4], 7, 24, 12, 19);
    },
    club() {
      layer(() => {
        poly(Wood[0], 4, 24, 13, 14, 19, 5, 23, 3, 28, 7, 26, 12, 16, 18, 7, 27);
        poly(Wood[2], 4, 24, 13, 14, 19, 5, 23, 3, 27, 7, 24, 12, 15, 18, 6, 26);
        poly(Wood[3], 4, 24, 13, 14, 19, 5, 23, 3, 24, 5, 16, 16, 6, 24);
        line(Wood[4], 8, 19, 13, 14, 19, 5, 22, 4);
        line(Wood[1], 14, 16, 17, 14, 23, 8);
        line(Wood[1], 18, 10, 21, 7);
        spots(Wood[0], 22, 11, 20, 9, 25, 6, 15, 15);
        line(Iron[0], 14, 7, 24, 16);
        line(Iron[3], 14, 6, 23, 14);
        box(Iron[4], 23, 13, 3, 2);
        line(Iron[0], 26, 3, 24, 8);
        line(Iron[3], 25, 3, 23, 7);
        pin(23, 8);
      });
      grip(4, 24, 6, Tar, Salt);
    },
    axe() {
      layer(() => {
        poly(Wood[0], 4, 25, 11, 16, 22, 5, 25, 7, 12, 21, 7, 28, 4, 27);
        poly(Wood[2], 4, 25, 11, 16, 22, 5, 24, 7, 11, 20, 6, 27);
        line(Wood[4], 4, 25, 11, 16, 22, 5);
        line(Wood[3], 6, 26, 10, 20, 13, 17);
        line(Wood[1], 8, 25, 13, 19, 19, 13);
      });
      layer(() => {
        poly(Tar[0], 11, 7, 15, 3, 23, 10, 28, 12, 26, 17, 22, 21, 17, 22, 18, 16);
        poly(Rust[2], 11, 7, 15, 3, 22, 10, 27, 12, 23, 17, 18, 19, 18, 15);
        line(Rust[4], 14, 4, 20, 9, 26, 12);
        poly(Rust[1], 17, 11, 21, 8, 23, 11, 19, 14);
        line(Iron[1], 12, 8, 16, 4);
        line(Iron[4], 11, 7, 15, 3);
        poly(Iron[3], 17, 19, 22, 17, 27, 12, 26, 16, 22, 20, 17, 22);
        line(glint, 17, 22, 22, 20, 26, 16, 27, 12);
        pin(19, 11);
      });
    },
    spear() {
      layer(() => {
        diagonal(Wood, 3, 26, 22, 7, 3);
        line(Wood[1], 4, 28, 23, 9);
        poly(Iron[1], 19, 7, 28, 3, 25, 12, 20, 12);
        poly(Iron[3], 19, 7, 28, 3, 21, 11);
        line(glint, 19, 7, 27, 3);
        line(Iron[4], 25, 11, 28, 3);
        line(Iron[0], 21, 11, 24, 8);
        poly(Red[1], 18, 11, 21, 14, 18, 22, 16, 20);
        line(Red[3], 18, 11, 17, 19);
        box(Rust[3], 18, 14, 2, 3);
        for (const x of [14, 16, 18]) {
          line(Wood[0], x, 27 - x, x + 4, 31 - x);
          line(Salt[3], x, 26 - x, x + 4, 30 - x);
        }
        box(Salt[4], 18, 9, 2, 2);
      });
    },
    bow() {
      layer(() => {
        line(Salt[3], 9, 3, 11, 20, 28, 22);
        poly(Wood[0], 3, 22, 11, 18, 23, 5, 26, 8, 15, 21, 8, 28, 4, 26);
        poly(Wood[2], 3, 22, 11, 18, 23, 5, 25, 7, 13, 21, 7, 27);
        line(Wood[4], 3, 22, 10, 18, 22, 6);
        line(Iron[0], 14, 22, 14, 24, 18, 23, 18, 19);
        box(Tar[1], 11, 17, 4, 4);
        pin(13, 19, Sun);
        line(Wood[1], 6, 23, 12, 20);
        line(Iron[2], 10, 18, 15, 22);
      });
      layer(() => {
        poly(Tar[0], 7, 3, 15, 5, 24, 12, 27, 17, 28, 23, 25, 21, 21, 15, 15, 10, 9, 7);
        poly(Wood[2], 7, 3, 15, 5, 24, 12, 27, 17, 28, 22, 24, 16, 15, 9);
        line(Wood[4], 8, 3, 14, 5, 22, 11, 26, 16, 28, 21);
        pin(9, 5);
        pin(26, 20);
        diagonal(Iron, 10, 19, 24, 5, 2);
        poly(Iron[4], 21, 5, 27, 3, 25, 9);
        line(Red[2], 11, 14, 17, 20);
        box(Sun[3], 14, 15, 2, 3);
      });
    },
    blade() {
      layer(() => {
        poly(Iron[1], 10, 17, 23, 4, 28, 3, 28, 9, 25, 14, 15, 22);
        poly(Iron[2], 11, 17, 23, 4, 27, 3, 27, 8, 23, 14, 14, 20);
        poly(Iron[3], 13, 18, 26, 5, 27, 4, 26, 10, 22, 15, 15, 21);
        line(glint, 15, 22, 25, 13, 28, 7, 28, 4);
        line(Iron[4], 11, 16, 23, 4, 27, 3);
        line(Tar[1], 13, 17, 23, 7);
        box(Rust[1], 21, 8, 3, 1);
        spots(Wood[2], 20, 9, 23, 6, 16, 16, 19, 12, 26, 11);
      });
      grip(3, 25, 8, Tar, Rust);
      line(Rust[3], 10, 15, 16, 21);
      line(Tar[0], 10, 14, 17, 21);
      pin(6, 25, Sun);
    },
    bar() {
      layer(() => {
        poly(Red[0], 3, 23, 12, 17, 21, 5, 24, 4, 28, 7, 27, 13, 24, 16, 24, 9, 15, 19, 9, 25, 4, 28);
        poly(Red[2], 3, 23, 12, 17, 21, 5, 24, 4, 27, 7, 26, 12, 24, 15, 24, 8, 14, 19, 8, 25, 4, 26);
        line(Red[3], 3, 23, 12, 17, 21, 5, 24, 4, 27, 7, 26, 11);
        line(Red[1], 11, 21, 23, 7, 25, 8, 25, 12);
        line(Salt[3], 18, 9, 21, 5, 24, 4);
        poly(Iron[2], 3, 23, 8, 20, 10, 24, 4, 28);
        line(Iron[4], 3, 23, 8, 20);
        line(ink, 3, 26, 6, 24);
        line(Iron[3], 24, 12, 27, 11, 24, 15);
      });
    },
    saw() {
      layer(() => {
        poly(Iron[1], 8, 16, 25, 4, 28, 7, 14, 24);
        poly(Iron[3], 8, 16, 25, 4, 27, 6, 13, 22);
        line(Iron[4], 9, 15, 25, 4, 26, 5);
        line(Iron[2], 13, 17, 24, 9);
        for (let i = 0; i < 7; i++)
          poly(Iron[4], 13 + 2 * i, 22 - 2 * i, 16 + 2 * i, 19 - 2 * i, 16 + 2 * i, 22 - 2 * i);
        spots(Wood[2], 15, 14, 16, 13, 20, 12, 24, 7);
      });
      layer(() => {
        poly(Wood[0], 3, 17, 8, 13, 18, 22, 12, 27, 8, 27, 3, 22);
        poly(Rust[2], 3, 17, 8, 13, 17, 22, 12, 26, 8, 26, 3, 21);
        poly(Wood[1], 5, 18, 8, 15, 14, 22, 10, 25);
        poly(null, 6, 18, 8, 17, 13, 22, 10, 24);
        line(Rust[4], 3, 17, 8, 13, 15, 19);
        pin(6, 16);
        pin(14, 23);
      });
    },
    pick() {
      layer(() => {
        line(Iron[2], 8, 26, 14, 17, 21, 7, 19, 4);
        line(Iron[4], 7, 26, 13, 17, 20, 7, 18, 4);
        box(Tar[1], 17, 3, 3, 2);
        line(Iron[4], 17, 3, 19, 3);
      });
      layer(() => {
        line(Iron[2], 8, 23, 21, 19, 26, 15, 24, 13);
        line(Iron[4], 8, 22, 21, 18, 26, 14, 24, 12);
        diagonal(Wood, 4, 22, 13, 19, 4);
        line(Rust[3], 5, 25, 13, 22);
      });
      layer(() => {
        line(Sun[2], 5, 23, 15, 15, 24, 9, 27, 10);
        line(Salt[4], 5, 22, 15, 14, 24, 8, 27, 9);
        diagonal(Rust, 4, 23, 14, 14, 4);
        line(Rust[1], 5, 26, 15, 17);
        pin(6, 24);
        pin(13, 17);
      });
    },
    rod() {
      layer(() => {
        line(Wood[1], 6, 25, 12, 12, 19, 6, 25, 4);
        line(Wood[3], 5, 25, 11, 12, 19, 5, 25, 3);
        line(Salt[4], 6, 21, 10, 12, 16, 7);
        line(Iron[3], 13, 16, 25, 4, 26, 21);
        pin(24, 5);
        line(Sun[2], 24, 21, 28, 21);
        oval(Red[2], 26, 19, 2, 3);
        box(Salt[4], 24, 18, 5, 2);
        line(Iron[3], 26, 22, 26, 26, 24, 28, 22, 26, 22, 24);
        line(Rust[3], 10, 12, 13, 14);
        line(Rust[3], 16, 7, 18, 9);
      });
      layer(() => {
        poly(Wood[0], 3, 26, 7, 16, 11, 18, 6, 28);
        line(Wood[3], 3, 26, 7, 16);
        line(Wood[2], 5, 26, 9, 17);
        dial(12, 19, 4, Iron);
        box(Rust[3], 11, 18, 3, 3);
        line(Iron[4], 12, 19, 15, 22);
        pin(16, 22);
      });
    },
    lamp() {
      layer(() => {
        oval(Tar[2], 15, 13, 12, 8);
        oval(Tar[1], 15, 14, 12, 8);
        oval(null, 15, 14, 10, 5);
        line(Rust[3], 4, 14, 8, 9, 14, 7, 21, 8, 26, 12);
        poly(Tar[0], 4, 15, 27, 15, 26, 20, 18, 23, 8, 21, 4, 19);
        line(Iron[3], 4, 15, 11, 17, 18, 18, 26, 15);
        line(Rust[3], 4, 18, 11, 20, 19, 20, 26, 18);
      });
      layer(() => {
        box(Tar[0], 9, 14, 18, 9);
        box(Tar[2], 10, 15, 16, 7);
        box(Rust[2], 18, 13, 6, 9);
        box(Rust[3], 19, 14, 3, 6);
        box(Tar[0], 21, 14, 1, 8);
        dial(13, 18, 7, Sun);
        oval(Salt[4], 13, 18, 4, 4);
        oval(Sun[4], 13, 18, 3, 3);
        oval(glint, 12, 17, 2, 2);
        line(Salt[2], 11, 21, 15, 21, 17, 18);
      });
      layer(() => {
        sheen(6, 10);
        dot(Sun[3], 4, 7);
      });
    },
    mask() {
      layer(() => {
        poly(Tar[0], 6, 9, 10, 5, 21, 5, 25, 9, 24, 19, 19, 26, 12, 26, 7, 19);
        poly(Tar[2], 6, 9, 10, 5, 21, 5, 25, 9, 21, 18, 17, 24, 12, 24, 8, 17);
        line(Tar[4], 7, 10, 11, 5, 20, 5, 24, 9);
        line(Tar[1], 16, 14, 21, 20, 18, 23);
        for (const x of [11, 20]) {
          dial(x, 12, 5, Tar);
          oval(Blue[0], x, 12, 3, 3);
          oval(Blue[2], x - 1, 11, 2, 2);
          line(Blue[4], x - 2, 12, x, 10);
          dot(glint, x - 1, 10);
        }
        dial(16, 21, 4, Iron);
        line(Iron[2], 15, 19, 15, 22);
        line(Iron[2], 17, 19, 17, 22);
      });
      for (const x of [8, 23])
        layer(() => {
          dial(x, 21, 4, Sun);
          box(Tar[2], x - 2, 19, 4, 1);
          box(Tar[2], x - 2, 21, 5, 1);
          box(Tar[2], x - 1, 23, 3, 1);
        });
    },
    boots() {
      boot(5, 5, Wood);
      boot(15, 8, Wood);
    },
    clothesRack() {
      // Brass pegs above a slatted tray. Hang one oilskin and a matched
      // pair of turned socks where the silhouette still reads at toolbar size.
      layer(() => {
        for (const x of [3, 26]) {
          box(Wood[1], x, 3, 3, 25);
          box(Wood[3], x, 3, 1, 24);
          box(Wood[4], x, 3, 2, 1);
          box(Wood[1], x - 1, 26, 5, 3);
          box(Wood[3], x - 1, 26, 5, 1);
        }
        line(Wood[2], 5, 13, 11, 7);
        line(Wood[2], 26, 13, 20, 7);
        box(Wood[1], 2, 4, 28, 4);
        box(Wood[4], 2, 4, 28, 1);
        box(Wood[3], 2, 5, 27, 1);
        for (const x of [7, 12, 18, 23]) pin(x, 6, Sun);
        box(Wood[0], 4, 23, 24, 4);
        for (const y of [23, 25]) box(Wood[3], 4, y, 24, 1);
        for (const x of [4, 27]) pin(x, 25, Iron);
      });
      layer(() => {
        line(Iron[4], 12, 6, 12, 8, 8, 10, 16, 10, 12, 8);
        poly(Rust[1], 7, 11, 11, 9, 14, 9, 17, 11, 18, 17, 16, 18, 16, 22, 9, 22, 9, 18, 7, 17);
        poly(Rust[2], 8, 11, 11, 9, 14, 9, 16, 11, 17, 16, 15, 16, 15, 21, 10, 21, 10, 17, 8, 16);
        line(Rust[3], 8, 15, 8, 11, 11, 10, 11, 20);
        line(Rust[0], 12, 11, 12, 21);
        line(Rust[4], 9, 10, 12, 12, 15, 10);
        for (const x of [7, 15]) box(Salt[4], x, 14, 3, 1);
        box(Rust[1], 9, 18, 3, 1);
      });
      for (const [x, y] of [
        [19, 10],
        [23, 8],
      ]) {
        layer(() => {
          line(Iron[4], x + 1, 7, x + 1, y);
          box(Salt[2], x, y, 3, 8);
          box(Salt[4], x, y, 2, 7);
          box(Dusk[2], x, y + 1, 3, 1);
          box(Salt[3], x - 1, y + 6, 4, 2);
          box(Dusk[2], x - 2, y + 7, 2, 2);
        });
      }
    },
    socks() {
      for (const [x, y] of [
        [3, 4],
        [14, 8],
      ]) {
        layer(() => {
          // Turned cuffs and a rounded, reinforced heel and toe.
          poly(
            Salt[1],
            x + 6,
            y,
            x + 15,
            y,
            x + 15,
            y + 14,
            x + 13,
            y + 16,
            x + 4,
            y + 20,
            x + 1,
            y + 19,
            x,
            y + 17,
            x + 1,
            y + 15,
            x + 6,
            y + 11
          );
          poly(
            Salt[2],
            x + 6,
            y + 1,
            x + 13,
            y + 1,
            x + 13,
            y + 14,
            x + 4,
            y + 19,
            x + 1,
            y + 17,
            x + 6,
            y + 11
          );
          box(Salt[3], x + 6, y + 2, 6, 10);
          line(Salt[4], x + 7, y + 7, x + 7, y + 11, x + 3, y + 15);
          line(Salt[3], x + 10, y + 11, x + 4, y + 17);
          line(Salt[3], x + 10, y + 12, x + 5, y + 17);
          poly(Dusk[1], x + 11, y + 14, x + 12, y + 11, x + 15, y + 11, x + 15, y + 14, x + 13, y + 16);
          box(Dusk[2], x + 12, y + 12, 2, 3);
          poly(Dusk[1], x, y + 16, x + 2, y + 14, x + 6, y + 19, x + 4, y + 20, x + 1, y + 19, x, y + 17);
          poly(Dusk[2], x, y + 16, x + 2, y + 14, x + 5, y + 18, x + 2, y + 18);
          line(Dusk[4], x + 1, y + 16, x + 2, y + 15);
          box(Dusk[1], x + 6, y + 5, 10, 2);
          box(Dusk[2], x + 6, y + 5, 6, 2);
          box(Dusk[3], x + 6, y + 5, 3, 1);
          box(Salt[1], x + 5, y, 12, 4);
          box(Salt[3], x + 5, y, 10, 3);
          for (let i = 6; i < 15; i += 2) box(i < 11 ? Salt[4] : Salt[2], x + i, y, 1, 3);
          box(Salt[4], x + 5, y, 7, 1);
        });
      }
    },
    waders() {
      layer(() => {
        box(Olive[1], 10, 3, 3, 7);
        box(Olive[4], 10, 3, 1, 7);
        box(Olive[1], 20, 3, 3, 7);
        box(Olive[4], 20, 3, 1, 7);
        poly(Sea[0], 8, 7, 24, 7, 25, 24, 18, 24, 16, 15, 14, 24, 7, 24);
        poly(Sea[2], 8, 7, 23, 7, 24, 22, 18, 22, 16, 13, 13, 22, 7, 22);
        box(Sea[3], 9, 8, 3, 12);
        box(Sea[3], 19, 8, 2, 12);
        box(Sea[1], 8, 7, 16, 4);
        box(Sea[4], 9, 7, 14, 1);
        pin(11, 9, Sun);
        pin(21, 9, Sun);
        box(Tar[1], 8, 13, 16, 2);
        box(Sun[4], 15, 13, 3, 2);
        for (const x of [7, 18]) {
          line(Sea[1], x + 1, 19, x + 5, 17);
          line(Sea[4], x + 1, 20, x + 4, 19);
          poly(Tar[0], x, 20, x + 6, 20, x + 6, 27, x - 3, 27, x - 3, 24, x, 23);
          poly(Tar[2], x, 20, x + 5, 20, x + 5, 25, x - 3, 25, x - 3, 24, x, 23);
          box(Sun[3], x, 20, 6, 1);
          box(Iron[3], x - 2, 24, 4, 1);
          box(Tar[1], x + 2, 21, 2, 3);
        }
      });
    },
    coat() {
      jacket(Rust, 'coat');
    },
    vest() {
      jacket(Olive, 'vest');
    },
    jumper() {
      jacket(Salt, 'jumper');
    },
    cardigan() {
      jacket(Dusk, 'cardigan');
      // Shawl collar, ribbed welt and a row of brass buttons.
      layer(() => {
        poly(Dusk[0], 8, 8, 11, 4, 20, 4, 23, 8, 16, 16, 14, 16);
        poly(Dusk[3], 8, 8, 11, 4, 20, 4, 22, 8, 16, 14, 14, 14);
        poly(Dusk[1], 11, 6, 20, 6, 16, 13, 15, 13);
        poly(ink, 12, 6, 19, 6, 16, 10, 15, 10);
        line(Salt[4], 9, 7, 11, 5, 20, 5, 22, 7);
        line(Salt[3], 9, 8, 15, 14);
        line(Salt[2], 22, 8, 16, 14);
        spots(Dusk[2], 10, 7, 11, 8, 12, 9, 13, 10, 21, 7, 20, 8, 19, 9, 18, 10);
      });
      for (const x of [4, 24]) {
        box(Dusk[1], x, 16, 4, 3);
        box(Salt[3], x, 17, 4, 1);
      }
      box(Dusk[0], 9, 23, 14, 4);
      box(Dusk[2], 9, 23, 13, 3);
      for (let x = 9; x < 22; x += 2) box(Dusk[3], x, 24, 1, 2);
      box(Salt[3], 9, 23, 13, 1);
      box(Dusk[1], 14, 14, 4, 12);
      box(Dusk[3], 14, 14, 1, 11);
      for (const y of [15, 19, 23]) pin(16, y, Sun);
    },
    sling() {
      layer(() => {
        poly(Wood[0], 8, 18, 11, 6, 15, 4, 19, 4, 23, 7, 25, 19);
        poly(Wood[2], 9, 17, 12, 6, 15, 4, 18, 4, 22, 7, 24, 19);
        poly(null, 11, 16, 14, 8, 18, 7, 20, 10, 21, 18);
        line(Wood[4], 9, 14, 12, 6, 16, 4, 18, 4);
        pin(12, 9, Sun);
      });
      layer(() => {
        poly(Wood[0], 5, 14, 25, 13, 27, 24, 23, 27, 6, 26, 4, 23);
        box(Olive[1], 5, 14, 20, 11);
        box(Salt[2], 6, 14, 16, 11);
        box(Salt[3], 7, 14, 5, 11);
        box(Wood[1], 7, 13, 3, 13);
        box(Wood[1], 19, 14, 3, 12);
        poly(Wood[0], 4, 13, 24, 13, 22, 20, 14, 22, 5, 20);
        poly(Salt[3], 4, 13, 24, 13, 22, 18, 14, 20, 5, 19);
        box(Salt[4], 5, 13, 15, 2);
        box(Wood[1], 12, 17, 5, 7);
        box(Sun[3], 13, 18, 3, 3);
        box(Sun[4], 13, 18, 3, 1);
        line(Salt[1], 5, 17, 12, 18);
        line(Salt[1], 17, 18, 22, 17);
      });
    },
    house() {
      layer(() => {
        box(Wood[0], 5, 14, 22, 14);
        for (let y = 15; y < 27; y += 3) {
          box(Wood[3], 6, y, 20, 2);
          box(Wood[2], 20, y, 6, 2);
        }
        box(Salt[2], 22, 5, 4, 9);
        box(Iron[4], 21, 4, 6, 2);
        box(Wood[0], 9, 18, 7, 10);
        box(Sea[2], 10, 19, 5, 9);
        box(Sea[3], 10, 19, 1, 9);
        dot(Sun[4], 14, 23);
        box(Wood[0], 18, 17, 7, 7);
        box(Sun[3], 19, 18, 5, 5);
        line(Sun[4], 19, 21, 19, 18, 23, 18);
        box(Wood[0], 21, 18, 1, 5);
        box(Wood[0], 19, 20, 5, 1);
        box(Salt[3], 8, 28, 9, 1);
      });
      layer(() => {
        poly(Sea[0], 2, 14, 15, 3, 17, 3, 29, 14, 29, 16, 16, 6, 2, 16);
        line(Sea[3], 2, 14, 15, 3, 17, 3, 29, 14);
        line(Sea[4], 3, 13, 15, 3);
        box(Sun[3], 15, 11, 3, 3);
      });
    },
    storeBox() {
      layer(() => {
        box(Wood[0], 3, 9, 26, 17);
        box(Wood[1], 4, 10, 24, 14);
        for (let y = 10; y < 24; y += 5) {
          box(Wood[2], 4, y, 24, 4);
          box(Wood[3], 5, y, 22, 1);
        }
        for (const x of [5, 24]) {
          box(Iron[1], x, 10, 3, 15);
          box(Iron[3], x, 11, 2, 12);
          spots(Iron[0], x, 12, x, 22);
        }
        box(Wood[0], 3, 14, 26, 2);
      });
      layer(() => {
        poly(Wood[2], 3, 9, 6, 6, 25, 6, 28, 9, 28, 11, 3, 11);
        line(Wood[4], 3, 9, 28, 9);
        line(Wood[3], 6, 6, 25, 6);
        box(Iron[3], 5, 8, 3, 3);
        box(Iron[3], 24, 8, 3, 3);
      });
      layer(() => {
        box(Sun[1], 13, 12, 6, 7);
        box(Sun[3], 13, 12, 5, 6);
        box(Sun[4], 13, 12, 5, 1);
        box(Wood[0], 15, 14, 2, 3);
      });
    },
    pack() {
      rucksack(false);
    },
    frame() {
      rucksack(true);
    },
    rope() {
      for (let i = 0; i < 3; i++) loop(14 + i, 14 + i, Wood, 10, 10, true, 3);
      layer(() => {
        poly(Wood[0], 14, 9, 19, 8, 25, 17, 28, 19, 26, 22, 22, 20, 16, 14, 11, 13, 7, 18, 4, 17, 8, 11);
        line(Wood[2], 5, 17, 10, 12, 16, 11, 23, 19, 27, 21);
        line(Wood[3], 4, 16, 10, 11, 16, 10, 23, 18, 27, 20);
        line(Wood[4], 8, 12, 12, 10, 16, 10, 21, 15);
        for (let i = 0; i < 4; i++) line(Wood[1], 18 + 2 * i, 10 + 2 * i, 16 + 2 * i, 12 + 2 * i);
        for (let i = 0; i < 3; i++) line(Wood[1], 11 + 2 * i, 10, 9 + 2 * i, 13);
      });
      layer(() => {
        line(Salt[3], 11, 21, 11, 25, 14, 27);
        line(Salt[2], 14, 21, 14, 25, 16, 27);
      });
    },
    raft() {
      layer(() => {
        oval(Tar[0], 15, 17, 12, 10);
        oval(Tar[2], 15, 15, 12, 10);
        oval(Tar[1], 15, 14, 11, 9);
        oval(Tar[3], 14, 14, 11, 9);
        oval(Tar[0], 15, 15, 9, 7);
        oval(Sea[1], 15, 16, 7, 6);
        for (let i = 0; i < 4; i++) line(Sea[0], 11 + 2 * i, 13, 11 + 2 * i, 20);
        box(Wood[1], 7, 14, 17, 4);
        box(Wood[3], 7, 14, 17, 3);
        box(Wood[4], 7, 14, 15, 1);
        line(Iron[3], 4, 14, 6, 10, 11, 6, 19, 6, 23, 9);
        line(Tar[1], 5, 17, 8, 22, 15, 24, 22, 22, 26, 17);
        for (const x of [6, 21]) {
          line(Rust[3], x, 21, x + 2, 19);
          box(Sun[3], x + 1, 8, 2, 2);
        }
        pin(15, 23);
      });
      layer(() => {
        line(Wood[1], 9, 27, 27, 6);
        line(Wood[4], 8, 27, 26, 6);
        poly(Sun[1], 23, 6, 26, 3, 28, 4, 28, 7, 24, 11, 21, 10);
        line(Sun[3], 23, 7, 26, 4, 28, 5);
        line(Salt[4], 22, 9, 27, 3);
      });
    },
    motor() {
      layer(() => {
        poly(Tar[0], 11, 12, 22, 12, 21, 17, 17, 21, 17, 25, 20, 28, 12, 27, 12, 24, 8, 19);
        poly(Tar[2], 11, 13, 21, 13, 18, 19, 16, 21, 16, 25, 12, 25);
        box(Iron[3], 12, 13, 2, 12);
        box(Iron[1], 8, 17, 9, 4);
        box(Iron[3], 9, 18, 6, 1);
        pin(12, 19);
        box(Tar[1], 7, 13, 5, 6);
        box(Iron[3], 7, 14, 3, 3);
        line(Iron[4], 7, 13, 11, 13);
        box(Iron[1], 10, 23, 11, 3);
        box(Iron[3], 10, 23, 8, 1);
        poly(Iron[2], 20, 21, 26, 19, 24, 23, 21, 24, 26, 26, 25, 28, 19, 26);
        line(Iron[4], 20, 22, 26, 19);
        pin(21, 24, Sun);
      });
      layer(() => {
        poly(Tar[0], 4, 6, 10, 4, 24, 5, 26, 8, 24, 14, 8, 14, 4, 11);
        poly(Rust[1], 4, 6, 10, 4, 24, 5, 26, 8, 23, 12, 8, 12, 4, 11);
        poly(Rust[2], 4, 6, 10, 4, 24, 5, 25, 8, 23, 10, 8, 10, 4, 9);
        line(Rust[4], 4, 6, 10, 4, 22, 5);
        box(Rust[3], 5, 6, 9, 2);
        box(Salt[3], 7, 9, 11, 2);
        line(glint, 7, 9, 17, 9);
        for (let i = 0; i < 3; i++) box(Tar[0], 19 + 2 * i, 7, 1, 3);
        box(Tar[0], 6, 12, 17, 2);
        line(Tar[2], 7, 12, 14, 12);
        pin(7, 12);
      });
    },
    tent() {
      // A bundled fly and a pair of jointed poles, held by two buckles.
      layer(() => {
        line(Olive[1], 10, 10, 12, 5, 14, 4, 19, 4, 22, 9);
        line(Olive[3], 9, 10, 11, 5, 13, 3, 19, 3, 23, 9);
        line(Salt[4], 12, 4, 14, 3, 17, 3);
        box(Wood[1], 2, 9, 27, 3);
        box(Wood[4], 2, 9, 26, 1);
        box(Iron[1], 25, 9, 3, 3);
        box(Iron[3], 25, 9, 2, 1);
        box(Wood[2], 3, 6, 25, 2);
        box(Salt[3], 4, 6, 23, 1);
        box(Iron[3], 5, 6, 2, 2);
      });
      layer(() => {
        poly(Olive[0], 3, 13, 5, 11, 23, 11, 27, 15, 27, 22, 24, 26, 5, 26, 3, 24);
        box(Olive[1], 4, 12, 20, 13);
        box(Olive[2], 4, 12, 18, 9);
        box(Olive[3], 5, 12, 17, 4);
        box(Olive[4], 5, 12, 18, 1);
        line(Olive[1], 4, 18, 7, 17, 12, 18, 21, 18);
        line(Olive[0], 4, 23, 7, 24, 20, 23);
        box(Rust[1], 11, 17, 6, 6);
        box(Rust[2], 11, 17, 6, 5);
        poly(Salt[4], 12, 21, 14, 18, 16, 21);
        line(Rust[0], 14, 20, 14, 21);
        for (const x of [7, 18]) {
          box(Wood[0], x, 6, 3, 21);
          box(Wood[2], x, 6, 2, 4);
          box(Wood[4], x, 6, 2, 1);
          box(Wood[2], x, 11, 2, 12);
          box(Wood[3], x, 11, 2, 5);
          box(Wood[4], x, 11, 2, 1);
          box(ink, x - 1, 16, 5, 5);
          box(Iron[2], x, 16, 3, 4);
          box(Iron[4], x, 16, 3, 1);
          box(Iron[3], x, 17, 1, 3);
          box(Wood[0], x + 1, 17, 1, 2);
          dot(Salt[3], x, 21);
        }
      });
      layer(() => {
        oval(Rust[0], 25, 19, 4, 7);
        oval(Rust[2], 25, 18, 4, 6);
        oval(Rust[1], 25, 19, 3, 5);
        oval(Sun[2], 25, 18, 2, 4);
        line(Rust[0], 24, 21, 25, 22, 26, 20, 26, 17, 25, 16, 24, 18, 24, 19);
        line(Sun[4], 21, 17, 22, 14, 24, 12, 26, 12);
        line(Rust[4], 24, 15, 25, 14, 26, 15);
        line(Rust[3], 28, 17, 28, 21);
      });
    },
    pitchedTent() {
      layer(() => {
        poly(Olive[0], 3, 22, 10, 6, 22, 8, 28, 22, 15, 26, 3, 24);
        poly(Olive[1], 4, 22, 10, 6, 22, 8, 28, 22, 15, 25, 4, 23);
        poly(Olive[3], 10, 6, 22, 8, 27, 21, 16, 24);
        poly(Olive[2], 12, 8, 21, 11, 22, 16, 26, 20, 17, 22);
        poly(Tar[0], 4, 23, 10, 9, 15, 24);
        poly(Rust[1], 5, 23, 10, 9, 10, 21);
        poly(Wood[1], 10, 9, 14, 23, 10, 21);
        line(Rust[3], 4, 22, 10, 7, 16, 24);
        line(Sun[4], 4, 21, 10, 6, 22, 8, 27, 21);
        line(Olive[1], 17, 9, 21, 18, 20, 23);
        line(Salt[3], 11, 7, 16, 10, 20, 11);
        line(Salt[3], 28, 23, 22, 8, 27, 17);
        line(Salt[4], 4, 23, 10, 7, 18, 25);
        box(Tar[1], 17, 24, 3, 3);
        box(Iron[4], 17, 24, 2, 1);
      });
    },
    trap() {
      loop(15, 12, Iron, 10, 8);
      layer(() => {
        line(Iron[4], 5, 11, 7, 7, 12, 5, 18, 5);
        line(Iron[2], 21, 19, 14, 22, 8, 24, 5, 26);
        line(Iron[3], 22, 6, 25, 4, 26, 6, 25, 10);
      });
      layer(() => {
        poly(Wood[0], 3, 22, 19, 16, 28, 22, 28, 25, 10, 28, 3, 26);
        poly(Wood[2], 3, 22, 19, 16, 28, 22, 10, 26, 3, 25);
        line(Wood[4], 3, 22, 19, 16, 27, 21);
        line(Wood[3], 5, 23, 13, 20, 25, 22);
        box(Tar[1], 10, 21, 13, 4);
        for (let i = 0; i < 4; i++) {
          box(Iron[3], 11 + 3 * i, 19, 2, 6);
          box(Iron[4], 11 + 3 * i, 19, 1, 4);
        }
        pin(7, 23, Sun);
        pin(25, 22, Iron);
        line(Tar[0], 13, 20, 11, 11, 13, 9, 17, 17, 15, 20);
        line(Iron[3], 14, 19, 12, 11, 15, 14);
        line(Iron[4], 11, 10, 12, 9, 13, 9);
        box(Rust[2], 16, 16, 6, 3);
        line(Rust[4], 16, 16, 20, 16);
      });
    },
    cable() {
      layer(() => {
        poly(Tar[0], 3, 22, 16, 10, 22, 16, 10, 28, 6, 27);
        poly(Tar[2], 3, 22, 16, 10, 21, 15, 9, 27, 5, 25);
        poly(Tar[1], 6, 25, 18, 13, 21, 16, 9, 27);
        line(Tar[4], 4, 22, 16, 10);
        line(Tar[3], 8, 26, 20, 14);
        for (let i = 0; i < 3; i++) line(Tar[0], 5 + i * 3, 20 - i * 3, 11 + i * 3, 26 - i * 3);
        for (let i = 0; i < 3; i++) line(Sun[i + 1], 12 + i, 13 - i, 18 + i, 19 - i);
        oval(Tar[0], 18, 13, 4, 4);
        oval(Wood[2], 19, 12, 3, 3);
        oval(Tar[0], 19, 12, 2, 2);
        line(Red[2], 17, 11, 20, 6, 24, 5);
        line(Red[3], 17, 10, 20, 5, 23, 4);
        line(Blue[2], 20, 13, 24, 12, 26, 9);
        line(Blue[3], 20, 12, 23, 11, 25, 8);
        line(Sun[3], 24, 4, 27, 3);
        line(Sun[4], 26, 8, 28, 6);
        line(Salt[4], 19, 11, 22, 9);
      });
    },
    fuse() {
      layer(() => {
        poly(Iron[0], 4, 21, 21, 4, 25, 4, 28, 8, 27, 11, 11, 27, 7, 27, 4, 24);
        poly(Iron[2], 4, 21, 21, 4, 25, 4, 28, 8, 26, 11, 11, 26, 7, 26, 4, 24);
        poly(Salt[2], 8, 17, 17, 8, 24, 14, 14, 24);
        poly(Salt[3], 8, 17, 17, 8, 22, 13, 12, 22);
        line(Salt[4], 9, 18, 18, 9);
        line(glint, 10, 19, 19, 10);
        line(Wood[1], 9, 16, 15, 22);
        line(Wood[1], 17, 8, 23, 14);
        line(Sun[2], 8, 17, 14, 23);
        line(Sun[2], 18, 7, 24, 13);
        line(Iron[4], 4, 22, 8, 18);
        line(Iron[4], 19, 7, 23, 4);
        line(Iron[1], 23, 11, 27, 8);
        line(Iron[1], 9, 25, 13, 22);
        box(glint, 6, 22, 3, 1);
        box(glint, 22, 6, 3, 1);
        line(Red[2], 14, 16, 17, 13);
      });
    },
    coil() {
      layer(() => {
        box(Tar[1], 5, 6, 21, 19);
        box(Iron[2], 6, 7, 20, 17);
        box(Rust[0], 7, 8, 17, 15);
        box(Wood[1], 9, 8, 13, 15);
        line(Iron[4], 5, 6, 25, 6, 25, 11);
        line(Tar[0], 8, 24, 24, 24);
        box(Tar[3], 8, 4, 15, 23);
        box(Tar[1], 9, 5, 13, 21);
        box(Iron[4], 10, 4, 3, 23);
        for (let i = 0; i < 5; i++) {
          const y = 8 + i * 3;
          oval(Rust[0], 15, y, 10, 2);
          box(Rust[1], 5, y - 1, 21, 3);
          box(Rust[2], 6, y - 1, 17, 2);
          box(Rust[3], 7, y - 1, 11, 2);
          box(Rust[4], 8, y - 1, 4, 1);
          box(Salt[3], 10, y - 1, 2, 1);
        }
        line(Wood[1], 12, 23, 8, 27, 4, 27);
        line(Sun[3], 12, 22, 8, 26, 4, 26);
        line(Wood[1], 21, 7, 25, 5, 28, 6);
        line(Sun[3], 21, 6, 25, 4, 28, 5);
      });
    },
    lens() {
      layer(() => {
        oval(Sea[0], 16, 16, 12, 12);
        oval(Sea[1], 16, 15, 12, 12);
        for (let r = 11; r >= 2; r -= 3) {
          oval(Blue[3], 16, 15, r, r);
          oval(Blue[2], 16, 16, r - 1, r - 1);
          oval(Blue[0], 16, 16, r - 2, r - 2);
          line(Blue[4], 16 - r, 15, 17 - r, 17 - Math.floor(r * 0.7), 16, 15 - r, 19, 17 - r);
        }
        line(Sea[3], 8, 22, 23, 8);
        line(Blue[4], 10, 23, 22, 9);
        oval(Blue[3], 16, 15, 3, 3);
        oval(Blue[4], 16, 15, 2, 2);
        sheen(16, 15);
        sheen(9, 9);
        sheen(22, 21);
      });
    },
    key() {
      layer(() => {
        poly(Sun[0], 4, 23, 18, 9, 22, 13, 8, 27, 4, 26);
        diagonal(Sun, 4, 23, 20, 7, 4);
        line(Sun[1], 6, 27, 21, 12);
        for (const [x, y] of [
          [6, 25],
          [11, 20],
          [16, 15],
        ]) {
          line(Sun[1], x, y, x + 3, y + 3);
          line(Sun[3], x + 1, y - 1, x + 4, y + 2);
          line(Sun[4], x + 2, y - 2, x + 5, y + 1);
        }
        line(Wood[0], 14, 12, 19, 17);
        line(Salt[4], 15, 11, 20, 16);
      });
      loop(22, 9, Sun, 6, 6, false, 4);
      line(Salt[4], 18, 6, 21, 4, 24, 4, 26, 6);
      spots(Sun[1], 21, 12, 24, 12, 26, 9);
    },
    chart() {
      layer(() => {
        poly(Salt[0], 4, 8, 11, 4, 20, 7, 26, 5, 28, 23, 20, 27, 12, 23, 3, 26);
        poly(Salt[2], 4, 8, 11, 4, 20, 7, 26, 5, 28, 22, 20, 26, 12, 22, 3, 25);
        poly(Salt[3], 4, 8, 11, 4, 12, 22, 3, 25);
        poly(Salt[3], 20, 7, 26, 5, 28, 22, 20, 26);
        line(Salt[4], 3, 24, 4, 8, 11, 4, 20, 7, 26, 5);
        poly(Sea[2], 4, 18, 11, 15, 14, 17, 19, 16, 23, 12, 26, 12, 27, 21, 20, 25, 12, 21, 4, 24);
        line(Sea[3], 4, 19, 10, 16, 15, 18, 21, 16, 24, 13, 26, 13);
        line(Salt[1], 11, 4, 12, 22);
        line(Salt[1], 20, 7, 20, 25);
        for (const [x, y] of [
          [6, 15],
          [8, 12],
          [11, 12],
          [14, 13],
          [17, 13],
          [19, 11],
        ])
          box(Wood[1], x, y, 2, 1);
        line(Red[2], 21, 8, 25, 12);
        line(Red[2], 21, 12, 25, 8);
        line(Sea[4], 22, 19, 23, 18, 25, 18);
        line(Sea[4], 6, 21, 9, 20);
      });
    },
    log() {
      layer(() => {
        box(Wood[0], 6, 4, 20, 23);
        box(Wood[1], 6, 4, 19, 23);
        box(Salt[2], 8, 6, 16, 20);
        box(Salt[4], 8, 6, 14, 19);
        box(Wood[0], 6, 4, 18, 20);
        box(Wood[2], 6, 4, 17, 18);
        box(Wood[3], 6, 4, 16, 2);
        box(Wood[1], 6, 4, 5, 19);
        box(Wood[3], 7, 4, 1, 19);
        box(Wood[0], 10, 4, 1, 19);
        for (const y of [7, 13, 19]) box(Sun[3], 6, y, 5, 1);
        box(Salt[2], 12, 8, 10, 7);
        box(Salt[3], 12, 8, 9, 6);
        line(Wood[1], 13, 11, 16, 10, 19, 12);
        box(Wood[3], 14, 13, 4, 1);
        box(Tar[0], 18, 16, 8, 4);
        box(Sun[2], 18, 16, 4, 3);
        pin(20, 17, Sun);
        box(Red[2], 14, 23, 3, 5);
        box(Red[3], 14, 23, 1, 5);
      });
    },
    radio() {
      layer(() => {
        box(Tar[2], 8, 3, 3, 14);
        box(Iron[3], 8, 4, 1, 12);
        box(ink, 8, 3, 3, 2);
        box(Tar[0], 14, 7, 5, 5);
        box(Rust[3], 14, 7, 4, 2);
        box(Tar[1], 20, 6, 4, 6);
        box(Iron[3], 20, 6, 2, 3);
        box(Tar[0], 6, 10, 19, 18);
        box(Tar[2], 6, 10, 18, 17);
        box(Tar[1], 8, 12, 15, 15);
        line(Iron[3], 6, 25, 6, 10, 23, 10);
        box(ink, 8, 12, 14, 6);
        box(Sea[2], 9, 13, 12, 4);
        box(Sea[3], 10, 14, 9, 2);
        line(Sea[4], 9, 15, 12, 15, 13, 13, 15, 16, 17, 14, 20, 14);
        for (let i = 0; i < 3; i++) {
          box(Tar[0], 9, 19 + i * 2, 8, 1);
          box(Tar[3], 9, 20 + i * 2, 8, 1);
        }
        pin(20, 21, Rust);
        pin(20, 25, Iron);
        box(Tar[0], 5, 15, 2, 7);
        box(Rust[2], 5, 16, 2, 4);
      });
    },
    phone() {
      layer(() => {
        // Telescopic aerial, rubber collar and a bone-coloured moulded case.
        box(Tar[2], 19, 2, 2, 6);
        box(Iron[3], 19, 2, 1, 4);
        box(Tar[0], 18, 5, 4, 3);
        box(Salt[0], 9, 7, 14, 21);
        box(Salt[1], 9, 8, 13, 21);
        box(Salt[2], 9, 6, 12, 22);
        box(Salt[3], 8, 7, 12, 20);
        line(Salt[4], 8, 25, 8, 7, 9, 6, 18, 6);
        box(Salt[2], 10, 9, 8, 1);
        box(Tar[1], 11, 8, 6, 1);
        box(ink, 9, 10, 10, 6);
        box(Blue[2], 10, 11, 8, 4);
        box(Blue[3], 10, 12, 8, 3);
        line(Blue[4], 10, 14, 13, 11, 15, 11, 12, 14);
        for (let i = 0; i < 3; i++) box(Blue[0], 15 + i, 14 - i, 1, 1 + i);
        box(Sea[2], 10, 16, 3, 1);
        box(Red[2], 15, 16, 3, 1);
        for (let x = 10; x <= 16; x += 3) {
          for (let y = 18; y <= 24; y += 2) box(Tar[1], x, y, 2, 1);
        }
        box(Salt[0], 12, 26, 4, 1);
        box(Salt[0], 21, 12, 2, 6);
        box(Rust[3], 21, 13, 1, 3);
        line(Salt[4], 9, 27, 16, 27);
      });
    },
    laptop() {
      layer(() => {
        box(Tar[0], 4, 5, 24, 14);
        box(Iron[2], 5, 4, 22, 15);
        line(Iron[4], 5, 16, 5, 5, 6, 4, 24, 4);
        box(Tar[1], 6, 6, 20, 12);
        box(ink, 7, 6, 18, 11);
        box(Sea[1], 8, 7, 16, 9);
        poly(Sea[0], 8, 14, 15, 7, 23, 7, 23, 15, 8, 15);
        line(Sea[4], 9, 9, 11, 10, 9, 11);
        box(Sea[4], 13, 10, 6, 1);
        box(Sea[3], 20, 10, 2, 1);
        box(Sea[3], 9, 13, 7, 1);
        box(Moss[4], 17, 12, 2, 2);
        for (const x of [4, 25]) {
          box(Tar[1], x, 5, 3, 3);
          dot(Iron[3], x + 1, 6);
          box(Tar[1], x, 16, 3, 3);
        }
        box(Rust[3], 14, 4, 4, 1);
      });
      layer(() => {
        poly(Tar[0], 5, 19, 26, 19, 29, 25, 29, 27, 2, 27, 2, 25);
        poly(Iron[2], 5, 19, 26, 19, 29, 25, 2, 25);
        line(Iron[4], 2, 25, 5, 19, 25, 19);
        for (let row = 0; row < 3; row++) {
          const y = 20 + 2 * row;
          for (let x = 7 - row; x < 25 + row; x += 3) box(Tar[0], x, y, 2, 1);
        }
        box(Tar[0], 11, 24, 10, 1);
        box(Iron[3], 3, 25, 24, 1);
        box(Iron[1], 3, 26, 25, 1);
        box(Tar[2], 12, 26, 8, 2);
        box(Tar[0], 13, 26, 6, 1);
        box(Rust[3], 5, 26, 3, 1);
        spots(Sea[4], 24, 26, 26, 26);
      });
    },
    toolkit() {
      layer(() => {
        poly(Wood[0], 4, 9, 24, 10, 28, 18, 28, 24, 8, 25, 3, 22);
        poly(Olive[1], 4, 9, 24, 10, 27, 18, 26, 23, 8, 24, 3, 21);
        box(Olive[3], 7, 10, 17, 12);
        for (let i = 0; i < 3; i++) {
          const x = 10 + i * 5;
          box(Tar[0], x, 8, 4, 12);
          box(Iron[3], x, 7, 3, 13);
          box(Iron[4], x, 6, 1, 11);
          if (i === 0) {
            box(Iron[2], x - 1, 5, 5, 5);
            box(Tar[0], x, 5, 2, 2);
            box(Iron[4], x - 1, 5, 1, 3);
          }
          if (i === 1) {
            box(ink, x - 1, 5, 5, 7);
            box(Rust[2], x, 6, 3, 5);
            box(Rust[4], x, 6, 1, 4);
          }
          if (i === 2) {
            box(Iron[3], x, 4, 3, 4);
            box(Tar[0], x, 5, 2, 1);
          }
          pouch(x - 1, 15, 5, 9, Wood);
        }
        oval(Wood[0], 6, 16, 3, 9);
        oval(Wood[2], 6, 16, 3, 8);
        oval(Wood[3], 5, 15, 2, 7);
        box(Tar[0], 3, 14, 6, 4);
        pin(6, 16, Sun);
        box(Wood[4], 4, 10, 2, 3);
      });
    },
    watch() {
      layer(() => {
        // Saddle leather, pale edge stitching and steel lugs.
        box(Wood[0], 10, 1, 12, 30);
        box(Wood[2], 11, 1, 9, 29);
        box(Wood[3], 11, 1, 7, 2);
        for (const y of [2, 5, 25, 28]) {
          box(Wood[4], 12, y, 1, 2);
          box(Wood[1], 19, y, 1, 2);
        }
        for (const y of [3, 27, 30]) box(Wood[0], 15, y, 2, 1);
        for (const x of [9, 21]) {
          box(Iron[1], x, 5, 2, 22);
          box(Iron[4], x, 5, 1, 20);
        }
        box(Iron[1], 25, 14, 4, 5);
        box(Iron[3], 27, 14, 2, 4);
        box(Iron[4], 27, 14, 2, 1);
        box(Iron[0], 27, 16, 2, 1);
      });
      layer(() => {
        dial(16, 16, 10, Iron);
        oval(Sea[0], 16, 16, 7, 7);
        for (const i of [-1, 1]) {
          box(Salt[4], 15, 16 + i * 6, 3, 1);
          box(Salt[4], 16 + i * 6, 15, 1, 3);
          spots(Sea[3], 16 + i * 5, 13, 16 + i * 5, 19, 16 + i * 3, 11, 16 + i * 3, 21);
        }
        line(Salt[4], 12, 14, 16, 16, 20, 12);
        line(Rust[3], 16, 16, 18, 21);
        pin(16, 16, Sun);
        sheen(9, 10);
      });
    },
    compass() {
      loop(16, 6, Sun, 4, 3);
      layer(() => {
        dial(16, 17, 10, Sun);
        oval(Salt[2], 16, 17, 8, 8);
        oval(Salt[3], 15, 16, 7, 7);
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          line(
            Wood[1],
            16 + Math.round(7 * Math.cos(a)),
            17 + Math.round(7 * Math.sin(a)),
            16 + Math.round(6 * Math.cos(a)),
            17 + Math.round(6 * Math.sin(a))
          );
        }
        poly(Sea[0], 13, 16, 18, 19, 10, 23);
        poly(Sea[2], 13, 16, 16, 17, 10, 23);
        poly(Red[1], 13, 16, 22, 10, 18, 19);
        poly(Red[2], 13, 16, 22, 10, 16, 17);
        line(Red[3], 14, 16, 21, 11);
        pin(16, 17, Sun);
        line(glint, 9, 14, 11, 11, 13, 10);
        box(Sun[4], 21, 24, 2, 1);
      });
    },
    bone() {
      layer(() => {
        diagonal(Salt, 7, 21, 22, 6, 5);
        line(Salt[1], 9, 25, 23, 11);
        for (const [x, y] of [
          [7, 20],
          [11, 24],
          [20, 7],
          [24, 11],
        ]) {
          oval(Salt[1], x, y, 4, 4);
          oval(Salt[3], x - 1, y - 1, 3, 3);
          box(Salt[4], x - 2, y - 3, 2, 2);
        }
        line(Salt[3], 7, 21, 20, 8);
        line(Salt[3], 10, 23, 23, 10);
        line(Salt[2], 9, 23, 22, 10);
        spots(Salt[1], 7, 18, 6, 20, 18, 7, 12, 24, 25, 10, 24, 12);
      });
    },
    brick() {
      layer(() => {
        poly(Red[0], 4, 14, 19, 6, 28, 11, 28, 18, 13, 26, 4, 21);
        poly(Rust[1], 4, 14, 19, 6, 28, 11, 28, 17, 13, 25, 4, 20);
        poly(Rust[2], 4, 14, 13, 19, 13, 25, 4, 20);
        poly(Rust[3], 4, 14, 19, 6, 28, 11, 13, 19);
        line(Rust[4], 4, 14, 19, 6, 27, 11);
        line(Red[3], 4, 15, 13, 20, 27, 12);
        for (let i = 0; i < 3; i++) {
          oval(Wood[0], 11 + i * 4, 15 - i * 2, 2, 1);
          box(Rust[1], 10 + i * 4, 15 - i * 2, 3, 1);
        }
        line(Wood[0], 7, 16, 8, 19, 6, 21);
        line(Rust[4], 4, 15, 4, 19);
        spots(Wood[1], 14, 22, 21, 17, 18, 20, 26, 17, 10, 20);
        spots(Rust[3], 16, 20, 19, 19, 22, 15, 24, 16, 26, 14);
      });
    },
    // Workshop materials, provisions and power components.
    ingot() {
      layer(() => {
        poly(Iron[0], 3, 19, 6, 12, 20, 6, 26, 9, 28, 17, 12, 25, 3, 22);
        poly(Iron[1], 4, 19, 6, 13, 23, 8, 26, 9, 28, 16, 12, 24, 3, 21);
        poly(Iron[2], 12, 16, 26, 9, 27, 13, 13, 21);
        poly(Iron[3], 3, 19, 6, 12, 12, 16, 12, 24, 3, 20);
        poly(Iron[4], 6, 12, 20, 6, 26, 9, 12, 16);
        poly(Iron[2], 13, 9, 16, 8, 21, 11, 18, 13);
        poly(Iron[3], 17, 8, 19, 7, 24, 10, 22, 11);
        line(glint, 3, 19, 6, 12, 12, 16, 25, 9);
        line(Iron[2], 5, 19, 10, 21, 11, 18);
        line(Iron[4], 13, 17, 13, 21);
        line(Iron[0], 17, 19, 23, 16);
        spots(Iron[4], 20, 14, 24, 12, 7, 17);
        sheen(11, 14);
      });
    },
    plank() {
      for (const [x, y] of [
        [3, 17],
        [12, 21],
        [7, 16],
      ])
        layer(() => {
          poly(Wood[0], x, y, x + 11, y - 9, x + 16, y - 6, x + 16, y - 2, x + 5, y + 7, x, y + 4);
          poly(Wood[2], x, y, x + 11, y - 9, x + 16, y - 6, x + 16, y - 3, x + 5, y + 6, x, y + 3);
          poly(Wood[4], x, y, x + 11, y - 9, x + 16, y - 6, x + 5, y + 3);
          line(Wood[3], x + 2, y + 1, x + 12, y - 7, x + 8, y - 3, x + 5, y);
          line(Salt[4], x, y, x + 11, y - 9);
          line(Wood[1], x + 5, y + 3, x + 5, y + 6, x + 14, y - 1);
          line(Wood[3], x + 6, y + 3, x + 14, y - 4);
          line(Wood[1], x + 1, y + 2, x + 3, y + 3, x + 3, y + 4);
        });
    },
    wool() {
      layer(() => {
        line(Dusk[2], 16, 23, 9, 26, 5, 25, 3, 27);
        line(Dusk[3], 16, 24, 9, 27, 5, 26, 3, 28);
        oval(Dusk[0], 16, 15, 11, 11);
        oval(Dusk[1], 16, 14, 11, 10);
        oval(Dusk[2], 15, 13, 9, 9);
        line(Dusk[4], 7, 14, 9, 9, 14, 5, 19, 5);
        for (let i = 0; i < 4; i++) {
          line(Dusk[1], 7 + 3 * i, 11, 12 + 2 * i, 7, 15 + 2 * i, 5);
          line(Dusk[3], 7 + 3 * i, 13, 12 + 2 * i, 8, 15 + 2 * i, 6);
        }
        for (let i = 0; i < 4; i++) {
          line(Dusk[0], 14 + 2 * i, 23, 19 + 2 * i, 19, 24 + i, 11 + i);
          line(Dusk[2], 14 + 2 * i, 22, 19 + 2 * i, 18, 24 + i, 10 + i);
        }
        poly(Dusk[2], 5, 14, 12, 8, 19, 9, 25, 13, 20, 20, 12, 23, 7, 20);
        for (let i = 0; i < 4; i++) {
          line(Dusk[1], 7 + 2 * i, 11 - i, 13 + 2 * i, 14 - i, 18 + 2 * i, 21 - i);
          line(Dusk[3], 7 + 2 * i, 12 - i, 13 + 2 * i, 15 - i, 18 + 2 * i, 22 - i);
        }
        line(Dusk[4], 9, 10, 14, 12, 19, 17);
        line(Dusk[1], 6, 16, 10, 20, 14, 21);
        line(Dusk[4], 7, 15, 11, 19);
      });
    },
    fabric() {
      layer(() => {
        poly(Blue[0], 7, 16, 19, 6, 26, 7, 28, 14, 27, 25, 15, 28);
        poly(Salt[1], 8, 16, 21, 6, 26, 8, 27, 15, 26, 23, 15, 27);
        poly(Salt[3], 9, 16, 23, 6, 26, 11, 26, 19, 16, 25);
        poly(Sea[2], 15, 22, 26, 17, 26, 20, 15, 25);
        line(Salt[4], 18, 13, 24, 9, 26, 16, 17, 20);
        for (let i = 0; i < 3; i++) box(Sea[0], 19 + 3 * i, 24 - i, 2, 1);
        pin(24, 22, Sun);
      });
      layer(() => {
        poly(Salt[1], 5, 16, 17, 5, 23, 5, 26, 10, 25, 14, 14, 25);
        poly(Salt[3], 5, 16, 17, 5, 23, 5, 25, 8, 10, 22);
        poly(Salt[4], 5, 16, 18, 4, 21, 4, 8, 18);
        line(Salt[2], 12, 22, 25, 9);
        for (const n of [0, 3]) {
          poly(Sea[1], 9 + n, 12 - n, 11 + n, 10 - n, 20 + n, 18 - n, 18 + n, 20 - n);
          line(Sea[3], 10 + n, 11 - n, 15 + n, 14 - n);
        }
        oval(Salt[0], 9, 20, 6, 6);
        oval(Salt[3], 9, 19, 6, 6);
        oval(Salt[1], 9, 19, 4, 5);
        oval(Salt[4], 9, 20, 4, 4);
        oval(Salt[1], 9, 19, 3, 3);
        oval(Salt[3], 9, 19, 2, 2);
        oval(ink, 9, 19, 1, 1);
        line(glint, 4, 18, 7, 14, 10, 14);
      });
    },
    pot() {
      layer(() => {
        oval(Wood[0], 9, 13, 6, 6);
        oval(Wood[3], 9, 12, 6, 6);
        oval(Wood[1], 9, 13, 5, 5);
        oval(null, 9, 13, 4, 4);
        oval(Wood[0], 22, 13, 6, 6);
        oval(Wood[2], 22, 12, 6, 6);
        oval(Wood[1], 22, 13, 5, 5);
        oval(null, 22, 13, 4, 4);
      });
      layer(() => {
        poly(
          Wood[0],
          9,
          6,
          22,
          6,
          21,
          10,
          25,
          14,
          25,
          19,
          20,
          25,
          21,
          28,
          10,
          28,
          11,
          25,
          6,
          19,
          6,
          14,
          10,
          10
        );
        oval(Wood[1], 15, 17, 10, 9);
        oval(Wood[2], 14, 17, 8, 9);
        oval(Wood[3], 12, 16, 6, 7);
        line(Wood[4], 7, 17, 8, 13, 12, 10);
        box(Wood[2], 9, 7, 14, 4);
        line(Wood[1], 9, 9, 21, 9);
        oval(Salt[2], 15, 6, 8, 3);
        oval(Wood[0], 15, 6, 7, 2);
        oval(ink, 15, 7, 5, 1);
        line(glint, 8, 6, 10, 4, 15, 3);
        for (const y of [14, 19]) line(Sea[1], 6, y - 1, 11, y, 19, y, 24, y - 1);
        for (let i = 0; i < 4; i++) line(Salt[4], 7 + 4 * i, 16, 9 + 4 * i, 18, 11 + 4 * i, 16);
        box(Wood[3], 10, 26, 10, 1);
        box(Wood[4], 11, 26, 4, 1);
      });
    },
    honey() {
      layer(() => {
        poly(Sun[0], 9, 6, 22, 6, 22, 10, 25, 13, 25, 24, 22, 27, 9, 27, 6, 24, 6, 13, 9, 10);
        poly(Sun[1], 9, 7, 21, 7, 21, 10, 24, 13, 24, 23, 22, 26, 10, 26, 7, 24, 7, 13, 9, 10);
        oval(Sun[2], 15, 16, 8, 7);
        box(Sun[2], 7, 14, 13, 10);
        line(Sun[3], 8, 23, 8, 13, 11, 10, 18, 10);
        box(Sun[4], 8, 13, 2, 9);
        oval(Sun[3], 15, 13, 8, 2);
        box(glint, 8, 13, 2, 4);
        line(Iron[3], 7, 24, 10, 26, 22, 26, 24, 24);
        box(glint, 10, 25, 5, 1);
        poly(Salt[3], 10, 17, 15, 14, 21, 17, 21, 21, 15, 24, 10, 21);
        oval(Sun[2], 15, 19, 3, 2);
        box(Tar[0], 14, 17, 1, 5);
        box(Tar[0], 16, 17, 1, 5);
        box(Wood[0], 18, 18, 2, 2);
        box(glint, 13, 16, 2, 2);
        box(glint, 16, 16, 2, 2);
        box(Wood[0], 8, 4, 15, 5);
        box(Red[2], 7, 4, 17, 4);
        box(Red[3], 8, 3, 15, 2);
        for (let i = 0; i < 4; i++) box(Salt[3], 9 + i * 4, 5, 2, 2);
        box(glint, 9, 3, 5, 1);
      });
    },
    wax() {
      for (const [x, y] of [
        [5, 13],
        [14, 10],
        [9, 19],
      ])
        layer(() => {
          poly(Sun[0], x, y, x + 6, y - 4, x + 12, y - 1, x + 12, y + 5, x + 6, y + 9, x, y + 5);
          poly(Sun[2], x, y, x + 6, y - 4, x + 12, y - 1, x + 12, y + 4, x + 6, y + 8, x, y + 4);
          poly(Sun[3], x, y, x + 6, y - 4, x + 6, y + 8, x, y + 4);
          poly(Sun[4], x, y, x + 6, y - 4, x + 12, y - 1, x + 6, y + 3);
          line(glint, x, y, x + 6, y - 4, x + 9, y - 3);
          line(Sun[1], x + 7, y + 7, x + 11, y + 4);
          line(Wood[4], x + 3, y, x + 6, y - 2, x + 9, y - 1, x + 6, y + 1, x + 3, y);
          box(Salt[4], x + 1, y + 1, 1, 3);
        });
    },
    salt() {
      layer(() => {
        poly(Salt[0], 6, 9, 14, 6, 22, 8, 25, 12, 23, 15, 26, 23, 22, 27, 9, 27, 5, 24, 7, 15);
        poly(Salt[1], 6, 9, 14, 6, 22, 8, 24, 12, 22, 16, 25, 23, 22, 26, 9, 26, 5, 23, 7, 15);
        poly(Salt[2], 6, 9, 14, 6, 20, 8, 21, 15, 22, 24, 13, 26, 7, 24, 10, 19, 7, 15);
        poly(Salt[3], 8, 13, 13, 14, 11, 21, 13, 25, 6, 24, 8, 20);
        line(Salt[4], 8, 23, 9, 19, 8, 15);
        line(Salt[1], 18, 16, 21, 20, 18, 24);
        oval(Wood[0], 15, 10, 10, 4);
        oval(Salt[3], 15, 9, 10, 4);
        oval(Salt[1], 15, 9, 9, 3);
        poly(Iron[3], 7, 10, 10, 6, 14, 4, 18, 5, 23, 9, 19, 11, 12, 11);
        poly(Salt[4], 7, 10, 12, 5, 16, 4, 20, 7, 15, 9);
        spots(glint, 11, 7, 15, 6, 9, 9, 15, 10, 21, 9);
        sheen(17, 6);
        line(Sea[1], 6, 12, 13, 14, 18, 14, 24, 12);
        line(Sea[2], 6, 13, 14, 15, 19, 15, 24, 13);
        poly(Salt[4], 12, 20, 15, 17, 18, 20, 15, 23);
        line(Iron[3], 15, 18, 15, 22, 17, 20);
        box(Salt[4], 23, 25, 3, 2);
        spots(glint, 27, 24, 24, 23, 21, 26);
      });
    },
    ration() {
      layer(() => {
        poly(Olive[0], 4, 10, 7, 7, 24, 7, 27, 10, 27, 23, 24, 26, 6, 26, 4, 23);
        box(Olive[2], 5, 10, 21, 14);
        box(Olive[3], 6, 10, 13, 12);
        box(Olive[0], 4, 15, 24, 3);
        box(Iron[3], 4, 16, 24, 1);
        box(Olive[1], 4, 7, 23, 8);
        box(Olive[3], 5, 6, 21, 7);
        box(Olive[4], 6, 6, 16, 2);
        box(Olive[2], 6, 11, 19, 2);
        box(Salt[3], 11, 8, 10, 6);
        box(Salt[4], 12, 9, 7, 3);
        for (const x of [7, 22]) {
          box(Tar[0], x, 6, 3, 19);
          box(Wood[2], x, 6, 2, 18);
          box(Wood[4], x, 7, 1, 8);
          box(Tar[0], x - 1, 14, 5, 5);
          box(Sun[3], x, 14, 3, 4);
          box(Wood[1], x + 1, 15, 1, 2);
        }
        box(Wood[1], 13, 9, 1, 4);
        box(Wood[1], 15, 9, 1, 4);
        box(Wood[1], 17, 9, 2, 4);
        box(Salt[4], 13, 11, 3, 1);
        line(Olive[4], 10, 22, 13, 20, 18, 21, 21, 19);
        box(Sun[1], 14, 18, 4, 2);
      });
    },
    brickwork() {
      for (const [x, y] of [
        [3, 16],
        [15, 16],
        [9, 8],
      ])
        layer(() => {
          poly(Salt[0], x, y + 3, x + 5, y - 1, x + 12, y - 1, x + 12, y + 6, x + 7, y + 10, x, y + 10);
          box(Salt[2], x, y + 3, 8, 7);
          box(Salt[3], x, y + 4, 6, 5);
          poly(Wood[1], x + 7, y + 3, x + 12, y - 1, x + 12, y + 5, x + 7, y + 9);
          poly(Wood[4], x, y + 3, x + 5, y - 1, x + 12, y - 1, x + 7, y + 3);
          line(Salt[4], x, y + 8, x, y + 3, x + 5, y - 1, x + 11, y - 1);
          box(Salt[4], x + 1, y + 3, 7, 1);
          line(Wood[2], x + 8, y + 4, x + 11, y + 2);
          line(Wood[2], x + 8, y + 7, x + 11, y + 5);
          spots(Salt[1], x + 2, y + 6, x + 4, y + 7);
          box(Salt[1], x + 5, y + 1, 3, 1);
        });
    },
    rotor() {
      layer(() => {
        poly(Iron[1], 14, 15, 16, 6, 20, 3, 19, 13, 16, 16);
        poly(Iron[3], 14, 15, 16, 6, 20, 3, 17, 12);
        line(Iron[4], 14, 14, 16, 6, 20, 3);
        line(Rust[3], 16, 6, 20, 5);
        poly(Iron[1], 15, 13, 23, 16, 28, 22, 18, 20, 15, 17);
        poly(Iron[3], 15, 13, 23, 16, 27, 21, 18, 17);
        line(Iron[4], 16, 14, 23, 16, 27, 20);
        line(Rust[2], 24, 18, 23, 21);
        poly(Iron[2], 15, 17, 5, 21, 3, 19, 12, 14, 16, 14);
        poly(Iron[4], 14, 16, 4, 19, 12, 14, 15, 14);
        line(Rust[2], 6, 17, 8, 20);
        poly(Iron[1], 14, 16, 17, 16, 18, 28, 13, 28);
        box(Iron[3], 14, 17, 2, 11);
        box(Rust[2], 13, 25, 6, 2);
        box(Rust[4], 14, 25, 2, 1);
        dial(15, 15, 4, Iron);
        oval(Rust[2], 15, 15, 2, 2);
        box(Salt[4], 14, 14, 2, 2);
      });
    },
    belt() {
      layer(() => {
        poly(Tar[0], 3, 18, 12, 8, 19, 5, 24, 6, 28, 11, 27, 16, 17, 25, 10, 27, 5, 25, 3, 23);
        poly(Tar[2], 3, 18, 12, 8, 19, 5, 24, 6, 28, 11, 26, 14, 17, 21, 10, 24, 5, 22);
        poly(Tar[0], 6, 18, 15, 9, 20, 7, 24, 8, 26, 11, 24, 13, 15, 20, 10, 21);
        poly(Tar[1], 6, 18, 15, 10, 20, 8, 23, 9, 24, 12, 19, 16);
        poly(null, 7, 19, 15, 13, 21, 11, 24, 12, 15, 20, 10, 21);
        line(Tar[4], 3, 18, 12, 8, 19, 5, 23, 6);
        line(Tar[3], 4, 20, 9, 23, 16, 21, 25, 14);
        line(Tar[1], 6, 24, 11, 25, 17, 23, 26, 16);
        for (let i = 0; i < 5; i++) line(Tar[3], 9 + 2 * i, 17 - 2 * i, 10 + 2 * i, 18 - 2 * i);
        line(Sun[2], 17, 21, 18, 24);
        line(Sun[3], 18, 20, 19, 23);
      });
    },
    bearings() {
      layer(() => {
        dial(14, 14, 10, Iron);
        oval(Tar[1], 14, 14, 8, 8);
        oval(Iron[0], 14, 14, 5, 5);
        oval(Iron[3], 14, 14, 4, 4);
        oval(Tar[0], 14, 14, 3, 3);
        oval(null, 14, 15, 2, 2);
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4,
            x = 14 + Math.round(Math.cos(a) * 7),
            y = 14 + Math.round(Math.sin(a) * 7);
          oval(Tar[0], x, y, 2, 2);
          box(Iron[2], x - 1, y - 1, 3, 3);
          box(Iron[4], x - 1, y - 1, 2, 2);
          dot(glint, x - 1, y - 1);
        }
      });
      for (const [x, y] of [
        [25, 20],
        [21, 25],
      ])
        layer(() => {
          oval(Iron[1], x, y, 3, 3);
          oval(Iron[3], x - 1, y - 1, 2, 2);
          box(glint, x - 1, y - 2, 2, 2);
          line(Blue[2], x + 1, y + 2, x + 2, y);
        });
    },
    panel() {
      layer(() => {
        poly(Iron[0], 7, 6, 28, 6, 25, 23, 3, 23);
        poly(Iron[2], 7, 5, 28, 5, 24, 22, 3, 22);
        poly(Blue[0], 8, 6, 27, 6, 23, 21, 4, 21);
        for (let y = 0; y < 3; y++)
          for (let x = 0; x < 4; x++) {
            const i = 8 + x * 5 - y,
              j = 7 + y * 5;
            poly(Blue[1], i, j, i + 3, j, i + 2, j + 3, i - 1, j + 3);
            line(Blue[2], i, j, i + 2, j);
            if (x + y === 1 || x + y === 3) line(Blue[3], i, j + 3, i + 3, j);
          }
        for (let i = 1; i < 4; i++) line(Blue[2], 7 + 5 * i, 6, 4 + 5 * i, 21);
        for (let i = 1; i < 3; i++) line(Blue[2], 7 - i, 6 + 5 * i, 25 - i, 6 + 5 * i);
        line(Iron[4], 3, 21, 7, 5, 27, 5);
        line(Tar[1], 8, 24, 8, 26, 21, 26, 21, 23);
        box(Iron[3], 13, 23, 4, 3);
        box(Sun[2], 14, 25, 2, 2);
        sheen(20, 9);
      });
    },
    accumulator() {
      layer(() => {
        box(Tar[0], 4, 10, 24, 16);
        box(Tar[2], 4, 11, 21, 14);
        box(Tar[1], 7, 14, 18, 11);
        box(Tar[3], 4, 12, 2, 11);
        box(Blue[1], 6, 14, 18, 9);
        box(Blue[2], 6, 14, 16, 8);
        box(Blue[3], 6, 14, 3, 8);
        box(Tar[0], 3, 9, 26, 4);
        box(Tar[2], 3, 8, 26, 3);
        box(Iron[4], 4, 8, 18, 1);
        for (const [x, p] of [
          [6, Red],
          [21, Iron],
        ]) {
          box(Tar[0], x, 5, 6, 4);
          box(p[1], x, 6, 6, 2);
          box(p[3], x + 1, 4, 4, 3);
          box(p[4], x + 1, 4, 2, 2);
        }
        box(Tar[1], 13, 7, 6, 2);
        box(Tar[3], 13, 6, 6, 2);
        box(Salt[4], 7, 17, 4, 1);
        box(Salt[4], 8, 16, 1, 3);
        box(Salt[4], 19, 17, 3, 1);
        poly(Sun[3], 16, 13, 12, 19, 15, 19, 14, 23, 19, 17, 16, 17, 18, 13);
        line(Salt[4], 16, 13, 12, 19);
        line(Iron[3], 4, 24, 22, 24);
        box(Tar[0], 4, 25, 5, 2);
        box(Tar[0], 23, 25, 5, 2);
      });
    },
    dynamo() {
      layer(() => {
        line(Rust[1], 17, 12, 15, 6, 19, 4, 24, 5, 27, 9, 25, 13);
        line(Rust[3], 18, 12, 16, 6, 20, 3, 25, 4, 28, 9);
        box(Iron[0], 7, 23, 19, 3);
        box(Iron[2], 7, 23, 16, 2);
        box(Tar[0], 8, 25, 5, 2);
        box(Tar[0], 22, 25, 4, 2);
        box(Tar[1], 9, 8, 13, 15);
        oval(Tar[1], 22, 15, 5, 7);
        oval(Sea[2], 21, 15, 5, 7);
        line(Sea[4], 21, 8, 24, 10, 25, 13);
        for (let i = 0; i < 4; i++) {
          const x = 11 + 3 * i;
          oval(Wood[0], x, 15, 3, 7);
          oval(Rust[2], x, 15, 2, 7);
          box(Sun[3], x - 1, 10, 2, 5);
          box(Sun[4], x - 1, 11, 2, 2);
          box(Rust[1], x - 1, 19, 2, 2);
        }
        box(Tar[0], 10, 14, 16, 3);
        box(Iron[3], 10, 14, 15, 1);
        pin(23, 15);
        dial(10, 15, 6, Sea);
        oval(Iron[2], 10, 15, 4, 5);
        oval(Iron[1], 10, 15, 3, 4);
        oval(Tar[0], 9, 15, 2, 3);
        box(Tar[0], 3, 14, 7, 4);
        box(Iron[2], 3, 14, 6, 3);
        box(Iron[4], 3, 14, 5, 1);
        box(Tar[1], 3, 15, 1, 2);
        box(Tar[1], 10, 6, 7, 4);
        box(Iron[3], 10, 6, 6, 2);
        pin(13, 7, Sun);
      });
    },
    harness() {
      layer(() => {
        poly(Wood[0], 4, 11, 9, 7, 20, 7, 26, 10, 27, 18, 24, 22, 6, 22, 4, 19);
        box(Wood[2], 8, 8, 13, 5);
        box(Wood[3], 8, 8, 13, 1);
        poly(null, 6, 13, 9, 12, 21, 12, 25, 14, 21, 16, 10, 16);
        line(Wood[3], 4, 15, 11, 17, 20, 17, 27, 14);
        for (let x = 11; x < 21; x += 3) dot(Wood[0], x, 10);
      });
      layer(() => {
        pouch(3, 13, 8, 11, Olive);
        pouch(21, 13, 8, 11, Olive);
        box(Wood[2], 11, 17, 10, 6);
        box(Wood[4], 12, 17, 8, 1);
        box(ink, 12, 16, 8, 8);
        box(Sun[2], 13, 17, 6, 6);
        box(Wood[0], 14, 18, 4, 4);
        box(Sun[4], 13, 17, 6, 1);
        box(Sun[3], 15, 19, 4, 2);
        dot(glint, 13, 18);
        box(Iron[3], 10, 16, 1, 7);
        box(Iron[3], 20, 16, 1, 7);
      });
    },
    cleaver() {
      layer(() => {
        poly(Iron[0], 9, 15, 19, 4, 22, 4, 28, 10, 27, 15, 18, 23, 13, 18);
        poly(Iron[2], 9, 15, 19, 4, 22, 4, 28, 10, 26, 14, 17, 22);
        poly(Iron[3], 11, 15, 20, 4, 22, 4, 27, 9, 15, 19);
        poly(Iron[4], 13, 14, 17, 9, 21, 14, 17, 18);
        line(glint, 9, 15, 19, 4, 22, 4);
        line(glint, 18, 22, 27, 14, 28, 10);
        line(Iron[1], 12, 14, 19, 7);
        oval(Tar[1], 21, 7, 1, 1);
        dot(ink, 21, 7);
        line(Wood[1], 11, 17, 15, 20);
        sheen(23, 15);
      });
      grip(3, 24, 8, Wood, Sun);
      pin(6, 24, Sun);
      pin(10, 20, Sun);
    },
    pike() {
      layer(() => {
        diagonal(Tar, 3, 25, 22, 6, 4);
        line(Iron[4], 4, 25, 22, 7);
        line(Sea[2], 5, 27, 23, 9);
        line(Iron[0], 8, 21, 11, 24);
        for (const t of [0, 3, 6, 9]) {
          line(Sun[1], 4 + t, 24 - t, 8 + t, 28 - t);
          line(Sun[3], 4 + t, 23 - t, 8 + t, 27 - t);
        }
        line(Rust[3], 15, 17, 12, 12, 8, 13, 7, 18);
        line(Rust[2], 17, 18, 20, 21, 17, 26, 12, 26, 10, 24);
        poly(Iron[2], 15, 10, 28, 3, 23, 15, 22, 11, 17, 15, 16, 13, 20, 9);
        poly(Iron[4], 14, 10, 28, 3, 21, 9, 19, 8);
        line(Iron[1], 16, 15, 28, 3);
        poly(Iron[3], 12, 13, 17, 9, 19, 9, 17, 13, 16, 12);
        poly(Iron[3], 18, 17, 22, 11, 22, 15, 18, 20);
        line(glint, 12, 12, 16, 9, 20, 8);
        line(glint, 18, 18, 22, 12);
        box(Rust[3], 15, 13, 4, 4);
        pin(16, 14, Sun);
      });
    },
    repeater() {
      layer(() => {
        line(Iron[3], 7, 5, 10, 20, 26, 24);
        line(Sea[3], 8, 5, 11, 19, 26, 23);
        poly(Tar[0], 3, 22, 11, 17, 22, 5, 26, 8, 15, 21, 7, 28, 4, 25);
        poly(Tar[2], 4, 22, 11, 17, 22, 5, 25, 8, 14, 20, 7, 27);
        line(Tar[4], 4, 22, 11, 17, 22, 5);
        line(Wood[3], 5, 22, 12, 17, 16, 20, 10, 24);
        line(Wood[1], 6, 25, 13, 18);
        box(Rust[2], 5, 23, 3, 3);
        pin(8, 23, Sun);
        line(Iron[2], 13, 21, 14, 25, 18, 22, 17, 18);
      });
      layer(() => {
        poly(Tar[1], 5, 3, 11, 3, 20, 8, 26, 15, 28, 22, 27, 25, 20, 14, 16, 10, 6, 6);
        poly(Sea[2], 6, 4, 11, 3, 20, 8, 26, 15, 27, 21, 22, 14, 16, 9);
        line(Iron[3], 4, 4, 10, 3, 20, 8, 26, 15, 28, 21);
        line(Iron[4], 6, 3, 10, 3, 15, 6);
        pin(6, 5, Sun);
        pin(26, 22, Sun);
        for (let i = 0; i < 3; i++) {
          const x = 9 + 2 * i,
            y = 16 + 2 * i;
          line(Tar[0], x, y, x + 12, y - 12);
          line(Iron[3], x + 1, y, x + 13, y - 12);
          box(Rust[2], x, y - 1, 3, 3);
          box(Rust[4], x, y - 1, 2, 1);
          pin(x + 12, y - 12, Iron);
        }
        line(Tar[0], 13, 11, 20, 18);
        line(Sun[3], 13, 10, 21, 18);
        pin(17, 14, Rust);
        box(glint, 18, 11, 2, 1);
      });
    },
    oilcoat() {
      jacket(Rust, 'coat');
      layer(() => {
        poly(Salt[1], 7, 7, 10, 4, 15, 11, 21, 4, 24, 8, 16, 15);
        poly(Salt[3], 7, 7, 10, 5, 15, 11, 21, 5, 24, 7, 16, 13);
        line(glint, 8, 7, 10, 5, 13, 10, 15, 10, 16, 12, 21, 5);
        spots(Salt[4], 9, 9, 11, 9, 12, 11, 18, 10, 20, 9, 23, 7);
      });
      for (const x of [4, 21]) {
        poly(Tar[0], x, 10, x + 5, 8, x + 6, 13, x, 13);
        poly(Tar[2], x, 10, x + 4, 9, x + 5, 11, x, 12);
        line(Iron[3], x, 10, x + 4, 9);
        pin(x + 2, 11);
      }
      for (const x of [4, 23]) {
        box(Tar[0], x, 20, 5, 3);
        box(Sun[3], x, 18, 5, 2);
        box(Salt[4], x, 18, 3, 1);
      }
      for (const x of [10, 17]) pouch(x, 17, 6, 7, Rust, Iron);
      box(Tar[0], 9, 24, 14, 3);
      box(Iron[3], 14, 24, 4, 3);
      box(Tar[0], 15, 25, 2, 1);
      box(Sun[3], 10, 15, 12, 1);
    },
    snowboots() {
      for (const [x, y] of [
        [5, 5],
        [15, 8],
      ]) {
        boot(x, y, Tar);
        layer(() => {
          box(Salt[1], x + 3, y - 1, 11, 5);
          box(Salt[2], x + 3, y - 2, 11, 5);
          box(Salt[3], x + 3, y - 2, 8, 4);
          box(glint, x + 4, y - 2, 6, 1);
          for (let i = 0; i < 4; i++) {
            const u = x + 4 + i * 2;
            box(Salt[3], u, y + 1, 1, (i % 2) + 2);
            dot(Salt[4], u, y);
            dot(Salt[1], u + 1, y + 2);
          }
          box(Tar[1], x + 5, y + 4, 7, 6);
          for (let i = 0; i < 3; i++) line(Rust[3], x + 5, y + 4 + i * 2, x + 9, y + 5 + i * 2);
          box(Iron[3], x + 10, y + 4, 1, 6);
          box(Rust[1], x + 3, y + 10, 9, 2);
          box(Rust[3], x + 3, y + 10, 5, 1);
          pin(x + 10, y + 10, Sun);
        });
        line(Salt[3], x - 1, y + 14, x + 3, y + 13, x + 5, y + 15);
        line(Sun[3], x - 1, y + 17, x + 4, y + 17, x + 6, y + 16, x + 12, y + 16);
      }
    },
    satchel() {
      layer(() => {
        box(Tar[0], 6, 5, 20, 22);
        box(Iron[3], 6, 6, 2, 21);
        box(Iron[3], 24, 6, 2, 21);
        poly(Moss[0], 8, 4, 23, 4, 25, 26, 22, 28, 9, 28, 6, 25);
        box(Moss[1], 8, 6, 16, 21);
        box(Moss[2], 9, 6, 12, 19);
        box(Moss[3], 9, 9, 4, 14);
        box(Moss[4], 9, 8, 2, 13);
        box(Tar[0], 8, 23, 15, 3);
        box(Tar[2], 8, 24, 13, 2);
        for (const x of [10, 20]) {
          box(Rust[1], x, 5, 3, 20);
          box(Rust[3], x, 5, 2, 18);
          box(Sun[4], x, 5, 1, 13);
        }
        pouch(3, 14, 6, 12, Moss, Iron);
        pouch(23, 14, 6, 12, Moss, Iron);
        box(Rust[2], 3, 20, 5, 2);
        box(Rust[2], 23, 20, 5, 2);
      });
      layer(() => {
        poly(Moss[1], 7, 6, 11, 3, 21, 3, 24, 6, 24, 10, 21, 12, 10, 12, 7, 10);
        box(Moss[2], 8, 5, 16, 5);
        box(Moss[3], 10, 4, 11, 4);
        line(Moss[4], 8, 7, 11, 4, 18, 4);
        box(Tar[0], 8, 9, 16, 2);
        box(Rust[3], 9, 8, 14, 2);
        box(Salt[4], 12, 8, 7, 1);
        for (const x of [10, 20]) pin(x, 10, Iron);
      });
      layer(() => {
        pouch(10, 15, 13, 10, Moss, Sun);
        line(Salt[3], 11, 19, 20, 23);
        line(Salt[3], 20, 19, 11, 23);
        pin(16, 21, Sun);
      });
      box(Rust[2], 10, 26, 12, 2);
      box(Rust[4], 11, 26, 6, 1);
    },
    sextant() {
      layer(() => {
        poly(Wood[0], 5, 8, 9, 6, 14, 21, 11, 26, 6, 24);
        box(Wood[2], 7, 11, 3, 12);
        line(Sun[3], 6, 10, 9, 22, 12, 21);
        line(Sun[1], 5, 7, 8, 22, 17, 14, 12, 7, 25, 14, 14, 19, 6, 7);
        line(Salt[3], 6, 7, 10, 22);
        line(Sun[3], 6, 7, 20, 21);
        line(Sun[4], 8, 8, 22, 18);
        line(Sun[4], 10, 20, 16, 14);
      });
      layer(() => {
        poly(Sun[1], 5, 23, 13, 21, 19, 18, 25, 10, 28, 12, 26, 20, 19, 25, 12, 27, 6, 27);
        poly(Sun[3], 5, 23, 13, 21, 19, 18, 25, 10, 27, 12, 22, 20, 15, 24, 7, 26);
        line(Salt[4], 5, 23, 14, 21, 19, 18, 25, 10);
        for (const [x, y] of [
          [9, 24],
          [13, 23],
          [17, 21],
          [20, 19],
          [23, 16],
          [25, 13],
        ])
          line(Wood[1], x, y, x + 1, y + 2);
      });
      layer(() => {
        box(Tar[0], 5, 6, 17, 5);
        box(Tar[2], 5, 6, 16, 4);
        box(Iron[4], 6, 6, 14, 1);
        box(Sun[2], 8, 5, 3, 6);
        box(Sun[4], 8, 5, 1, 5);
        box(Sun[3], 17, 5, 2, 6);
        oval(Sea[0], 21, 8, 2, 4);
        oval(Blue[3], 21, 7, 1, 2);
        dot(glint, 21, 6);
        dial(7, 8, 3, Sun);
        pin(7, 8);
        box(Iron[1], 14, 10, 3, 5);
        pin(15, 11, Sun);
      });
    },
    manual() {
      layer(() => {
        poly(Tar[0], 5, 6, 22, 3, 26, 6, 26, 25, 9, 28, 5, 25);
        poly(Salt[2], 6, 7, 24, 4, 25, 24, 9, 27, 6, 25);
        line(Salt[4], 8, 26, 23, 23);
        poly(Sea[0], 5, 6, 21, 3, 25, 5, 25, 22, 8, 25, 5, 23);
        poly(Sea[1], 7, 6, 21, 3, 24, 5, 24, 21, 8, 24);
        poly(Sea[2], 8, 6, 21, 3, 24, 5, 10, 8);
        line(Sea[3], 6, 6, 21, 3);
        box(Tar[0], 6, 6, 3, 18);
        box(Sun[3], 6, 8, 3, 1);
        box(Sun[3], 6, 20, 3, 1);
        line(Salt[3], 11, 9, 22, 7);
        line(Salt[2], 11, 21, 22, 19);
        poly(Rust[2], 19, 23, 22, 23, 22, 28, 20, 27, 19, 28);
      });
      gear(16, 14, 5, Salt);
      for (let x = 12; x < 21; x += 8) for (let y = 10; y < 19; y += 8) dot(Sea[1], x, y);
      box(Sea[1], 14, 12, 5, 5);
      box(Sun[4], 15, 13, 3, 3);
      pin(16, 14, Sun);
    },
    // Garden harvests and the tideline.
    bait() {
      layer(() => {
        poly(Tar[0], 4, 8, 27, 8, 27, 20, 23, 25, 8, 25, 4, 21);
        poly(Sea[1], 4, 8, 27, 8, 26, 20, 23, 24, 9, 24, 5, 20);
        box(Sea[2], 7, 14, 16, 9);
        box(Sea[3], 7, 15, 3, 7);
        box(Sea[0], 12, 20, 8, 2);
        box(Sea[4], 14, 20, 4, 1);
        box(Tar[0], 5, 14, 22, 4);
        box(Iron[3], 4, 8, 24, 8);
        box(Wood[0], 5, 9, 22, 6);
        box(Wood[1], 6, 10, 20, 5);
        for (const [x, y] of [
          [6, 13],
          [13, 13],
          [19, 12],
        ]) {
          line(Red[0], x, y, x + 2, y - 3, x + 5, y - 2, x + 6, y + 2);
          line(Red[3], x, y - 1, x + 2, y - 4, x + 5, y - 3, x + 6, y + 1);
          line(Dusk[4], x + 1, y - 3, x + 2, y - 4, x + 4, y - 3);
        }
        line(glint, 4, 14, 4, 8, 18, 8);
        line(Iron[4], 6, 15, 22, 15);
      });
      layer(() => {
        line(Red[1], 7, 7, 9, 5, 13, 7, 13, 11, 17, 13, 19, 18, 22, 20);
        line(Red[3], 7, 6, 10, 4, 14, 6, 14, 10, 18, 12, 20, 17, 23, 19);
        line(Dusk[4], 9, 4, 11, 4, 13, 5);
        line(Dusk[4], 18, 12, 19, 15);
        spots(Dusk[3], 14, 8, 15, 11, 20, 16, 22, 18);
      });
    },
    seeds() {
      for (const [x, y, p] of [
        [5, 18, Sun],
        [8, 9, Wood],
        [16, 12, Olive],
        [22, 9, Sun],
        [13, 19, Sun],
        [20, 21, Wood],
        [8, 25, Olive],
        [18, 26, Sun],
      ]) {
        layer(() => {
          poly(p[0], x - 1, y + 1, x - 1, y - 3, x + 5, y - 6, x + 4, y - 1, x + 1, y + 2);
          poly(p[2], x - 1, y, x - 1, y - 3, x + 5, y - 6, x + 3, y - 2, x + 1, y + 1);
          poly(p[4], x - 1, y - 1, x, y - 4, x + 4, y - 6);
          line(p[1], x + 1, y, x + 3, y - 4);
          dot(Salt[3], x, y);
        });
      }
      layer(() => {
        spots(Salt[4], 6, 12, 25, 25, 23, 14);
        spots(Sun[2], 7, 12, 25, 26, 24, 15);
      });
    },
    potato() {
      for (const [x, y] of [
        [12, 12],
        [19, 18],
        [11, 21],
      ])
        layer(() => {
          poly(
            Wood[0],
            x - 7,
            y - 1,
            x - 1,
            y - 6,
            x + 4,
            y - 6,
            x + 7,
            y - 2,
            x + 7,
            y + 3,
            x + 3,
            y + 5,
            x - 5,
            y + 5,
            x - 7,
            y + 2
          );
          oval(Wood[2], x, y, 7, 5);
          oval(Wood[3], x + 1, y - 1, 6, 5);
          oval(Wood[4], x - 2, y - 2, 5, 3);
          line(Salt[3], x - 6, y - 2, x - 3, y - 4, x + 2, y - 5);
          box(Wood[1], x - 4, y - 1, 2, 1);
          box(Wood[2], x + 2, y - 3, 1, 2);
          line(Wood[1], x + 1, y + 2, x + 2, y + 1);
          spots(Wood[1], x + 5, y, x - 1, y - 3, x - 4, y + 3);
          spots(Salt[3], x - 4, y, x, y - 1, x + 3, y - 2);
        });
    },
    carrot() {
      layer(() => {
        poly(
          Moss[1],
          16,
          12,
          13,
          6,
          16,
          4,
          18,
          9,
          21,
          3,
          24,
          4,
          21,
          9,
          27,
          6,
          28,
          9,
          22,
          12,
          27,
          13,
          25,
          16,
          19,
          15
        );
        poly(Moss[3], 16, 12, 14, 6, 16, 4, 18, 9, 21, 3, 23, 4, 19, 11, 26, 7, 28, 8, 20, 13);
        line(Moss[4], 15, 5, 17, 10);
        line(Moss[4], 20, 10, 26, 7);
        line(Moss[2], 20, 13, 21, 8, 23, 5);
        line(Moss[3], 22, 13, 26, 14);
      });
      layer(() => {
        poly(Rust[0], 4, 27, 8, 19, 13, 11, 17, 9, 22, 13, 21, 17, 13, 23);
        poly(Rust[2], 4, 27, 8, 19, 14, 11, 17, 9, 21, 13, 20, 17, 12, 23);
        poly(Rust[3], 5, 25, 9, 18, 14, 11, 18, 10, 17, 15, 12, 20);
        line(Rust[4], 9, 20, 14, 12, 17, 10, 20, 12);
        for (const [x, y] of [
          [12, 14],
          [17, 16],
          [9, 19],
          [9, 23],
        ]) {
          line(Rust[1], x, y, x + 2, y + 2);
          dot(Sun[4], x + 1, y);
        }
        line(Wood[2], 4, 26, 3, 28);
        spots(Sun[3], 8, 22, 13, 18, 14, 13, 16, 18, 10, 20);
      });
    },
    kale() {
      layer(() => {
        box(Moss[1], 13, 4, 7, 22);
        box(Moss[4], 14, 13, 2, 15);
        line(Sea[2], 15, 21, 7, 14);
        line(Moss[3], 15, 24, 23, 16);
        for (const [x, y, p] of [
          [16, 7, Moss],
          [12, 11, Moss],
          [19, 12, Moss],
          [16, 15, Moss],
          [7, 14, Sea],
          [8, 18, Sea],
          [24, 10, Sea],
          [22, 16, Sea],
          [20, 20, Moss],
        ]) {
          oval(p[0], x, y, 4, 4);
          oval(p[1], x, y - 1, 4, 3);
          oval(p[2], x - 1, y - 2, 2, 2);
          oval(p[2], x + 2, y - 1, 2, 2);
          line(p[3], x - 3, y - 1, x - 2, y - 3, x, y - 3);
          box(p[3], x + 2, y - 2, 2, 1);
        }
        line(Moss[2], 13, 27, 16, 11, 15, 7);
        line(Moss[4], 14, 28, 17, 12, 16, 8);
        line(Moss[3], 15, 19, 9, 12, 13, 17, 7, 15);
        line(Sea[4], 9, 21, 15, 24, 22, 18);
        line(Moss[4], 16, 20, 23, 12);
        line(Moss[3], 18, 18, 24, 15);
        line(Moss[4], 14, 26, 11, 20, 9, 18);
        line(Moss[2], 16, 27, 19, 22);
      });
    },
    wheat() {
      layer(() => {
        for (const [x, y] of [
          [8, 8],
          [21, 6],
          [15, 3],
        ]) {
          line(Sun[2], 15, 26, x, y + 3);
          line(Sun[4], 14, 26, x - 1, y + 3);
          box(Sun[3], x - 1, y, 2, 4);
          for (let i = 0; i < 3; i++)
            for (const d of [-1, 1]) {
              const u = x + 3 * d,
                v = y + 2 + i * 3;
              line(Wood[1], u, v, x, v + 4);
              line(Sun[2], u, v - 1, x, v + 3);
              line(Sun[4], u, v - 2, x, v + 2);
              box(Sun[3], Math.min(u, x + 2 * d), v, 2, 2);
            }
        }
        line(Olive[3], 15, 21, 22, 15, 26, 9);
        line(Olive[2], 15, 22, 24, 14, 26, 9);
        line(Olive[2], 15, 23, 8, 16, 4, 11);
        line(Olive[4], 15, 22, 10, 16, 4, 11);
        line(Wood[2], 11, 28, 17, 21, 18, 27);
        line(Sun[3], 13, 27, 15, 22, 17, 28);
        box(Rust[0], 11, 21, 9, 4);
        box(Rust[3], 11, 21, 9, 2);
        box(Sun[4], 12, 21, 3, 1);
      });
    },
    onion() {
      layer(() => {
        poly(Olive[1], 13, 13, 9, 4, 12, 4, 15, 10, 15, 3, 18, 3, 17, 9, 22, 4, 24, 5, 18, 13);
        line(Moss[3], 10, 4, 14, 11);
        line(Moss[4], 15, 4, 15, 10);
        line(Moss[2], 22, 4, 17, 11);
        line(Salt[2], 12, 28, 15, 25, 17, 28);
        line(Wood[3], 15, 28, 17, 25, 20, 28);
        oval(Dusk[1], 15, 19, 10, 8);
        poly(Dusk[2], 5, 20, 7, 15, 13, 10, 18, 10, 24, 16, 24, 22, 20, 25, 10, 25);
        poly(Dusk[3], 5, 20, 7, 15, 14, 10, 18, 10, 22, 17, 20, 24, 11, 25, 7, 23);
        poly(Dusk[4], 6, 19, 8, 15, 14, 11, 17, 11, 11, 16, 10, 22);
        line(Dusk[1], 17, 11, 21, 16, 22, 20, 19, 24);
        line(Dusk[2], 14, 11, 10, 17, 10, 21, 13, 25);
        line(Salt[4], 13, 12, 9, 17, 9, 20);
        line(Dusk[4], 16, 11, 14, 17, 14, 22, 15, 24);
        line(Dusk[2], 17, 14, 18, 21, 17, 25);
        box(Wood[3], 12, 10, 7, 2);
        box(Salt[3], 13, 10, 3, 1);
      });
    },
    eel() {
      layer(() => {
        poly(
          Sea[0],
          3,
          24,
          10,
          20,
          19,
          21,
          23,
          20,
          21,
          18,
          10,
          18,
          5,
          15,
          6,
          10,
          11,
          6,
          24,
          4,
          28,
          8,
          27,
          12,
          21,
          12,
          18,
          10,
          11,
          11,
          11,
          13,
          22,
          13,
          27,
          17,
          26,
          23,
          21,
          26,
          10,
          24
        );
        poly(
          Sea[1],
          3,
          24,
          10,
          21,
          20,
          22,
          24,
          19,
          21,
          17,
          10,
          17,
          5,
          14,
          6,
          10,
          11,
          6,
          24,
          4,
          28,
          8,
          26,
          11,
          20,
          11,
          17,
          9,
          11,
          10,
          9,
          13,
          12,
          14,
          21,
          14,
          26,
          17,
          25,
          22,
          22,
          25,
          11,
          23
        );
        line(Iron[2], 4, 23, 10, 21, 21, 22, 24, 20, 24, 17, 20, 15, 10, 15, 7, 13, 8, 10, 12, 8, 23, 6);
        line(Iron[3], 6, 13, 7, 10, 12, 7, 22, 5, 26, 6);
        line(Iron[3], 13, 14, 21, 14, 25, 17);
        line(Iron[4], 8, 15, 11, 17, 21, 17, 23, 18);
        line(Salt[2], 10, 23, 21, 25, 25, 22);
        line(Olive[4], 14, 9, 20, 9, 24, 11, 27, 11);
        poly(Sun[2], 20, 9, 16, 12, 15, 10);
        box(Sun[4], 21, 6, 4, 3);
        box(ink, 23, 7, 2, 2);
        line(ink, 25, 10, 28, 9);
        spots(Iron[4], 10, 7, 13, 6, 11, 14, 12, 22, 22, 15, 8, 10);
      });
    },
    perch() {
      layer(() => {
        poly(
          Rust[2],
          4,
          17,
          10,
          20,
          10,
          11,
          14,
          7,
          15,
          10,
          18,
          6,
          20,
          9,
          25,
          9,
          27,
          13,
          25,
          18,
          22,
          20,
          23,
          24,
          17,
          22,
          11,
          22,
          6,
          28,
          6,
          24,
          3,
          23
        );
        poly(Olive[1], 7, 21, 11, 14, 17, 10, 23, 9, 27, 12, 26, 17, 21, 21, 15, 22);
        poly(Moss[2], 8, 21, 13, 13, 18, 10, 24, 10, 27, 13, 22, 19, 16, 21);
        poly(Sun[3], 8, 21, 15, 16, 23, 13, 27, 15, 22, 19, 16, 21);
        poly(Salt[4], 10, 21, 19, 18, 26, 16, 21, 20, 16, 21);
        for (const [x, y] of [
          [11, 14],
          [14, 12],
          [17, 10],
          [20, 9],
        ]) {
          line(Olive[0], x, y, x + 3, y + 5);
          line(Olive[1], x + 1, y, x + 3, y + 3);
        }
        poly(Rust[3], 19, 16, 17, 20, 14, 19);
        line(Rust[4], 4, 18, 9, 21, 6, 25);
        line(Olive[4], 12, 13, 18, 10, 21, 10);
        box(Salt[4], 22, 11, 3, 3);
        box(ink, 23, 12, 2, 2);
        line(Wood[0], 25, 16, 27, 15);
        line(Rust[2], 22, 16, 23, 18);
      });
    },
    cod() {
      layer(() => {
        poly(
          Olive[1],
          4,
          17,
          9,
          19,
          11,
          13,
          14,
          13,
          15,
          9,
          18,
          10,
          20,
          6,
          22,
          7,
          25,
          6,
          28,
          10,
          27,
          17,
          23,
          19,
          21,
          22,
          17,
          21,
          13,
          23,
          9,
          22,
          4,
          25
        );
        poly(Olive[2], 5, 19, 9, 20, 14, 15, 19, 11, 24, 8, 27, 10, 26, 15, 22, 19, 14, 21, 9, 21, 5, 23);
        poly(Salt[2], 10, 21, 18, 14, 25, 11, 27, 13, 27, 17, 22, 19, 14, 21);
        poly(Salt[4], 11, 21, 21, 17, 26, 14, 27, 16, 22, 19, 15, 21);
        line(Olive[4], 12, 17, 19, 12, 24, 9);
        line(Olive[3], 4, 18, 5, 21, 4, 23);
        line(Wood[0], 20, 12, 20, 16, 22, 18);
        line(Wood[1], 24, 14, 28, 13);
        line(Salt[3], 24, 17, 26, 21);
        poly(Olive[2], 20, 15, 18, 20, 15, 19);
        box(Sun[4], 22, 10, 3, 3);
        box(ink, 23, 11, 2, 2);
        spots(Olive[0], 15, 15, 17, 14, 14, 18, 17, 17, 18, 12, 16, 10, 22, 8);
      });
    },
    crab() {
      layer(() => {
        for (const side of [-1, 1]) {
          const x = side === 1 ? 28 : 3;
          for (let i = 0; i < 3; i++) {
            let u = x - 2 * side * i;
            line(Rust[1], u, 21 + i * 3, u, 17 + i * 3, u - 5 * side, 16 + i * 2);
            line(Rust[3], u, 20 + i * 3, u - side, 16 + i * 3, u - 5 * side, 15 + i * 2);
          }
        }
        line(Red[1], 6, 15, 9, 18, 21, 18, 26, 13);
      });
      layer(() => {
        oval(Red[0], 16, 18, 9, 7);
        oval(Red[2], 16, 17, 9, 6);
        oval(Rust[3], 16, 15, 7, 4);
        oval(Red[1], 16, 20, 5, 2);
        line(Rust[4], 10, 15, 13, 12, 18, 12);
        box(Rust[2], 13, 19, 7, 2);
        for (const x of [11, 19]) {
          box(Red[1], x, 10, 3, 5);
          box(Salt[4], x, 10, 3, 3);
          box(ink, x + 1, 11, 2, 2);
        }
        line(Tar[0], 14, 16, 15, 17, 17, 17, 18, 16);
        spots(Salt[3], 11, 17, 19, 14, 21, 16, 13, 14);
      });
      for (const d of [-1, 1])
        layer(() => {
          const x = d === 1 ? 28 : 3;
          poly(
            Red[1],
            x,
            12,
            x,
            6,
            x - 3 * d,
            4,
            x - 2 * d,
            9,
            x - 5 * d,
            6,
            x - 7 * d,
            8,
            x - 4 * d,
            14,
            x - 2 * d,
            15
          );
          poly(
            Rust[2],
            x,
            11,
            x,
            6,
            x - 3 * d,
            4,
            x - 2 * d,
            9,
            x - 5 * d,
            6,
            x - 6 * d,
            8,
            x - 4 * d,
            12,
            x - 2 * d,
            14
          );
          line(Rust[4], x, 10, x, 6, x - 2 * d, 5);
          line(Rust[3], x - 4 * d, 10, x - 5 * d, 7);
        });
    },
    lure() {
      layer(() => {
        for (const [x, y] of [
          [7, 18],
          [16, 17],
        ]) {
          line(Iron[1], x, y, x, y + 7, x + 3, y + 9, x + 5, y + 7, x + 5, y + 4);
          line(Iron[4], x - 1, y, x - 1, y + 7, x + 3, y + 10, x + 6, y + 7, x + 6, y + 4);
          line(Iron[3], x + 3, y + 6, x + 6, y + 4);
        }
        line(Rust[2], 7, 18, 3, 14);
        line(Salt[4], 7, 18, 3, 18);
        line(Rust[3], 7, 18, 3, 22);
        line(Iron[3], 19, 12, 26, 5);
        pin(27, 4);
      });
      layer(() => {
        poly(Red[0], 6, 17, 9, 13, 16, 7, 23, 5, 26, 8, 24, 13, 19, 17, 12, 19, 8, 18);
        poly(Rust[2], 6, 17, 10, 13, 17, 8, 22, 5, 26, 8, 24, 12, 18, 16, 11, 18);
        poly(Sun[4], 7, 17, 14, 13, 22, 8, 25, 10, 20, 14, 12, 18);
        line(glint, 7, 17, 14, 14, 22, 9);
        for (const x of [11, 15]) line(Red[2], x, 23 - x, x + 5, 28 - x);
        oval(Salt[4], 22, 9, 2, 2);
        box(ink, 22, 8, 2, 2);
        sheen(16, 9);
      });
    },
    watering() {
      layer(() => {
        oval(Sea[0], 23, 16, 5, 7);
        oval(Sea[3], 23, 15, 5, 7);
        oval(Sea[1], 23, 16, 4, 6);
        oval(null, 23, 16, 3, 4);
        oval(Sea[0], 16, 11, 7, 8);
        oval(Sea[3], 16, 11, 6, 8);
        oval(Sea[1], 16, 11, 5, 7);
        oval(null, 16, 11, 4, 6);
        line(Sea[4], 11, 7, 14, 4, 18, 4);
        poly(Sea[0], 13, 20, 5, 10, 3, 12, 10, 24, 13, 24);
        poly(Sea[2], 13, 20, 5, 10, 4, 12, 10, 22, 12, 23);
        line(Sea[4], 5, 10, 11, 18);
        poly(Iron[3], 3, 9, 6, 7, 7, 12, 5, 13, 3, 12);
        line(Iron[1], 3, 10, 6, 8);
        spots(glint, 4, 10, 5, 9);
      });
      layer(() => {
        oval(Sea[0], 17, 24, 7, 3);
        box(Sea[1], 10, 13, 15, 12);
        oval(Sea[2], 16, 23, 6, 3);
        box(Sea[2], 10, 13, 11, 11);
        box(Sea[3], 11, 14, 4, 10);
        box(Sea[4], 11, 15, 1, 8);
        oval(Sea[0], 17, 13, 7, 3);
        oval(Sea[3], 17, 12, 7, 3);
        oval(Sea[0], 17, 12, 5, 2);
        box(Blue[3], 14, 12, 6, 1);
        line(glint, 11, 12, 14, 10, 17, 10);
        line(Sea[1], 10, 22, 14, 23, 20, 23, 24, 22);
        line(Sea[4], 10, 23, 14, 24, 19, 24);
        pin(21, 17);
        box(Salt[3], 15, 18, 4, 2);
      });
    },
    pipe() {
      layer(() => {
        poly(Iron[0], 4, 20, 20, 4, 25, 4, 28, 7, 28, 12, 12, 28);
        diagonal(Iron, 6, 18, 20, 4, 9);
        line(Iron[1], 10, 26, 28, 8, 28, 11, 12, 27);
        line(Iron[3], 11, 25, 27, 9);
        for (const n of [0, 3]) {
          line(Wood[0], 15 + n, 8 - n, 20 + n, 9 - n, 24 + n, 13 - n, 24 + n, 17 - n);
          line(Rust[3], 15 + n, 7 - n, 20 + n, 8 - n, 23 + n, 11 - n);
        }
        oval(Iron[3], 8, 23, 5, 5);
        oval(ink, 8, 23, 4, 4);
        line(Iron[1], 5, 25, 6, 23, 10, 20);
        line(glint, 3, 22, 6, 18, 10, 18);
      });
    },
    chain() {
      const links = [
        [6, 23],
        [12, 25],
        [18, 24],
        [23, 20],
        [26, 14],
        [24, 8],
        [19, 6],
        [14, 9],
        [11, 15],
        [6, 17],
      ];
      layer(() => {
        for (let i = 1; i < links.length; i++) {
          const [x, y] = links[i - 1],
            [u, v] = links[i];
          for (let d = -1; d <= 2; d++) {
            line(Iron[0], x + d, y, u + d, v);
            line(Iron[0], x, y + d, u, v + d);
          }
          line(Iron[i % 2 ? 2 : 3], x, y - 1, u, v - 1);
        }
        for (const [x, y] of links) {
          oval(Iron[1], x, y, 2, 2);
          line(Iron[4], x - 2, y, x, y - 2, x + 1, y - 2);
          pin(x, y, x === 11 ? Wood : Iron);
        }
      });
    },
    file() {
      layer(() => {
        poly(Tar[0], 10, 18, 24, 4, 28, 8, 14, 22);
        poly(Iron[2], 10, 18, 24, 4, 27, 7, 13, 21);
        for (let i = 0; i < 11; i += 2) {
          line(Iron[0], 13 + i, 16 - i, 17 + i, 17 - i);
          line(Iron[3], 13 + i, 15 - i, 17 + i, 16 - i);
        }
        line(Iron[4], 11, 17, 24, 4);
      });
      grip(4, 24, 7, Rust, Iron);
    },
    handle() {
      layer(() => {
        poly(Wood[1], 3, 23, 11, 18, 18, 9, 24, 4, 28, 7, 20, 14, 14, 22, 6, 28);
        poly(Wood[3], 3, 23, 11, 18, 18, 9, 24, 4, 27, 6, 18, 15, 13, 21, 5, 26);
        line(Salt[4], 4, 23, 11, 18, 18, 9, 24, 4);
        line(Wood[4], 5, 24, 12, 19, 19, 10, 24, 6);
        line(Wood[2], 9, 23, 13, 20, 19, 12);
        line(Iron[0], 21, 7, 25, 10);
        line(Iron[3], 21, 6, 26, 10);
        dot(ink, 7, 24);
      });
    },
    shard() {
      layer(() => {
        poly(Wood[0], 5, 10, 13, 12, 22, 9, 27, 5, 26, 17, 21, 16, 14, 27, 7, 20);
        poly(Salt[3], 5, 10, 14, 12, 22, 9, 27, 5, 25, 15, 20, 14, 13, 25, 7, 18);
        line(Blue[1], 6, 12, 14, 14, 21, 12, 26, 8);
        line(Blue[2], 7, 14, 14, 16, 20, 14, 26, 10);
        line(Blue[1], 12, 23, 15, 20, 13, 17, 10, 18, 12, 20);
        line(glint, 5, 10, 14, 12, 22, 9, 27, 5);
        poly(Salt[2], 21, 24, 26, 20, 25, 26);
        line(Salt[4], 21, 24, 26, 20);
      });
    },
    sheet() {
      fold(Blue, 5, 17, true);
      layer(() => {
        poly(Blue[1], 5, 16, 10, 6, 15, 8, 21, 5, 26, 10, 24, 16, 16, 20);
        poly(Blue[2], 5, 16, 10, 6, 15, 8, 21, 5, 24, 10, 16, 18);
        line(Blue[4], 6, 15, 10, 6, 15, 8, 21, 5);
        line(Blue[3], 11, 15, 15, 8, 16, 16, 21, 7);
        line(Blue[4], 19, 16, 24, 10);
        pin(10, 10, Iron);
      });
    },
    foam() {
      fold(Moss, 5, 19);
      fold(Moss, 5, 14);
      line(Moss[1], 10, 12, 17, 16, 17, 20, 15, 22, 15, 25);
      line(Tar[1], 11, 11, 18, 15, 18, 20, 16, 22, 16, 25);
      pin(17, 17, Rust);
      spots(Moss[1], 15, 12, 17, 10, 21, 12, 9, 16, 7, 20, 10, 23, 23, 19);
    },
    tinlid() {
      layer(() => {
        oval(Iron[1], 16, 17, 12, 9);
        oval(Iron[3], 16, 16, 12, 9);
        oval(Iron[1], 16, 16, 11, 8);
        oval(Iron[2], 16, 16, 10, 7);
        oval(Iron[1], 16, 16, 8, 5);
        oval(Iron[3], 16, 17, 8, 4);
        poly(Iron[4], 8, 14, 13, 10, 21, 10, 10, 21);
        line(glint, 4, 15, 7, 10, 12, 7, 18, 7);
        line(Iron[4], 18, 24, 23, 22, 27, 19);
      });
      loop(19, 14, Tar, 5, 3, false, 1);
      pin(15, 15);
      sheen(9, 12);
    },
    linen(dyed) {
      fold(Salt, 5, 19);
      fold(dyed ? Salt : Iron, 5, 15);
      fold(Salt, 5, 11);
      for (const t of [0, 2]) line(Blue[2], 10 + t, 9 - t, 17 + t, 13 - t, 17 + t, 16 - t);
      line(glint, 6, 11, 17, 6);
    },
    spirit() {
      bottle(Sea, Red);
      box(Salt[3], 10, 15, 11, 9);
      box(Salt[4], 10, 15, 8, 8);
      cross(15, 19);
    },
    oats() {
      layer(() => {
        poly(Wood[0], 7, 5, 20, 5, 25, 9, 25, 26, 7, 28);
        box(Wood[2], 7, 5, 14, 22);
        box(Sun[3], 8, 6, 12, 19);
        box(Salt[4], 8, 10, 12, 11);
        box(Red[1], 7, 6, 14, 4);
        box(Red[2], 7, 6, 13, 3);
        line(glint, 7, 23, 7, 5, 19, 5);
        line(Wood[3], 21, 6, 23, 9, 23, 24);
        line(Wood[1], 11, 23, 17, 12);
        for (let i = 0; i < 3; i++) {
          line(Wood[2], 11 + 2 * i, 17 - 2 * i, 12 + 2 * i, 19 - 2 * i, 15 + 2 * i, 18 - 2 * i);
          line(Sun[2], 10 + 2 * i, 16 - 2 * i, 11 + 2 * i, 18 - 2 * i);
        }
      });
    },
    milk() {
      tin(Iron, false);
      box(Blue[2], 9, 13, 13, 10);
      box(Blue[3], 9, 13, 4, 9);
      poly(Salt[4], 15, 13, 18, 19, 17, 21, 14, 21, 12, 19);
      line(Blue[4], 13, 18, 13, 20, 15, 21);
    },
    kelp() {
      layer(() => {
        for (const [x, y, w] of [
          [7, 6, 6],
          [17, 4, 8],
          [25, 9, 5],
        ]) {
          poly(
            Sea[0],
            14,
            27,
            x - w + 2,
            15,
            x - 3,
            y + 4,
            x - 4,
            y,
            x + 2,
            y + 1,
            x + 4,
            y + 6,
            x + 2,
            17,
            16,
            27
          );
          poly(Sea[2], 14, 26, x - w + 2, 15, x - 3, y + 4, x - 4, y, x + 1, y + 1, x + 2, y + 6, x, 17);
          line(Sea[3], x - 4, y, x - 3, y + 5, x - w + 2, 15, 13, 24);
          line(Moss[3], x - 2, y + 3, x - 1, 16, 15, 26);
          spots(Sea[4], x - 3, y + 1, x, 13, x - 2, 16);
        }
        oval(Olive[1], 15, 26, 4, 2);
        line(Olive[4], 12, 25, 15, 24, 17, 25);
      });
    },
    beans() {
      tin(Sea, false);
      box(Salt[3], 9, 14, 13, 9);
      box(Salt[4], 9, 14, 11, 8);
      for (const [x, y] of [
        [12, 16],
        [18, 17],
        [14, 20],
      ]) {
        oval(Rust[1], x, y, 2, 1);
        box(Rust[3], x - 1, y - 1, 3, 1);
        dot(Rust[4], x - 1, y - 1);
      }
    },
    spanner() {
      layer(() => {
        diagonal(Iron, 6, 22, 20, 8, 5);
        line(Iron[0], 8, 22, 20, 10);
        poly(Iron[2], 17, 11, 17, 6, 21, 3, 21, 8, 24, 10, 28, 7, 28, 11, 24, 15, 20, 15);
        line(Iron[4], 17, 11, 17, 6, 21, 3, 21, 8, 24, 10, 28, 7);
        line(Iron[1], 19, 14, 24, 14, 28, 10);
        sheen(17, 8);
      });
      loop(8, 24, Iron, 4, 4);
    },
    pan() {
      grip(3, 24, 10, Rust, Tar);
      layer(() => {
        oval(Tar[0], 19, 13, 10, 10);
        oval(Iron[3], 19, 12, 10, 9);
        oval(Tar[1], 19, 12, 9, 8);
        oval(Tar[0], 19, 11, 7, 6);
        line(Iron[4], 10, 8, 15, 4, 22, 3);
        line(Tar[3], 14, 16, 18, 18, 22, 17, 26, 13);
        line(Tar[2], 13, 12, 15, 8, 19, 6);
        spots(Iron[4], 13, 15, 15, 17);
      });
    },
    bat() {
      layer(() => {
        poly(Wood[1], 9, 18, 22, 4, 24, 4, 28, 8, 28, 10, 15, 23, 11, 22);
        poly(Salt[2], 9, 18, 22, 4, 24, 4, 28, 8, 15, 21, 11, 21);
        poly(Salt[3], 9, 18, 22, 4, 24, 4, 26, 6, 12, 20);
        line(Salt[4], 10, 17, 22, 4, 24, 4);
        line(Wood[3], 12, 17, 23, 6);
        line(Blue[1], 11, 16, 15, 16, 16, 20);
        line(Blue[2], 12, 15, 16, 15, 17, 19);
        line(Red[2], 14, 13, 17, 13, 19, 17);
      });
      grip(4, 24, 6, Blue, Salt);
    },
    shiv() {
      layer(() => {
        poly(Blue[0], 11, 17, 15, 12, 17, 13, 19, 8, 28, 3, 23, 15, 20, 15, 16, 22);
        poly(Blue[3], 12, 17, 15, 12, 17, 13, 19, 8, 28, 3, 22, 13, 19, 14, 16, 20);
        line(Blue[4], 14, 16, 20, 9, 27, 4);
        line(glint, 16, 21, 20, 14, 22, 14, 28, 3);
        sheen(22, 8);
      });
      grip(4, 24, 9, Tar, Red);
      for (let i = 0; i < 6; i += 2) line(Salt[3], 8 + i, 20 - i, 9 + i, 25 - i);
    },
    nailbat() {
      layer(() => {
        poly(Wood[0], 5, 24, 12, 15, 22, 4, 27, 8, 27, 12, 17, 21, 8, 28);
        poly(Wood[2], 5, 24, 12, 15, 22, 4, 26, 8, 16, 20, 7, 27);
        line(Wood[4], 7, 22, 22, 4);
        line(Wood[3], 11, 19, 23, 6);
        line(Wood[1], 10, 22, 21, 11);
        for (const [x, y, u, v] of [
          [14, 13, 10, 8],
          [19, 10, 17, 3],
          [22, 14, 28, 17],
          [17, 17, 19, 23],
          [23, 9, 27, 3],
        ]) {
          line(Iron[0], x + 1, y, u + 1, v);
          line(Iron[4], x, y, u, v);
          pin(x, y);
        }
        line(Tar[0], 11, 16, 16, 21);
        line(Red[2], 10, 17, 15, 22);
      });
      grip(4, 24, 6, Red, Tar);
    },
    maul() {
      layer(() => {
        diagonal(Wood, 4, 24, 20, 8, 5);
        line(Wood[1], 7, 27, 22, 12);
      });
      grip(4, 24, 6, Tar, Rust);
      layer(() => {
        poly(Tar[0], 10, 8, 15, 3, 19, 3, 28, 12, 28, 16, 23, 21);
        poly(Iron[1], 10, 8, 15, 3, 18, 3, 27, 12, 22, 19);
        poly(Iron[2], 10, 8, 15, 3, 17, 3, 25, 12, 20, 17);
        line(Iron[4], 10, 8, 15, 3, 18, 3, 26, 11);
        line(Iron[0], 13, 11, 19, 5);
        line(Iron[3], 20, 17, 26, 11);
        poly(Tar[1], 21, 18, 26, 12, 28, 14, 28, 16, 23, 21);
        line(Iron[3], 22, 19, 27, 14);
        pin(18, 10, Rust);
      });
    },
    flail() {
      layer(() => {
        diagonal(Wood, 4, 24, 18, 4, 5);
        line(Wood[1], 7, 27, 20, 7);
      });
      grip(4, 24, 5, Wood, Tar);
      for (const [x, y] of [
        [19, 6],
        [23, 8],
        [25, 12],
        [24, 16],
      ])
        loop(x, y, Iron, 2, 2, false, 1);
      layer(() => {
        for (const [x, y] of [
          [15, 18],
          [29, 19],
          [17, 28],
          [27, 27],
          [14, 24],
        ])
          line(Iron[3], 22, 22, x, y);
        oval(Tar[0], 22, 22, 5, 5);
        oval(Iron[1], 21, 21, 4, 4);
        line(Iron[3], 17, 21, 20, 17, 23, 17);
        pin(21, 20);
        pin(24, 23);
        pin(19, 24);
      });
    },
    billhook() {
      layer(() => {
        poly(Iron[0], 9, 18, 16, 8, 21, 4, 26, 4, 29, 8, 28, 14, 25, 17, 25, 11, 22, 10, 18, 14, 15, 22);
        poly(Iron[2], 10, 18, 16, 8, 21, 4, 26, 4, 28, 8, 26, 15, 25, 10, 22, 9, 17, 13, 14, 21);
        line(Iron[4], 10, 17, 16, 8, 21, 4, 25, 4);
        line(glint, 15, 21, 18, 13, 22, 9, 25, 10, 26, 15);
        line(Iron[3], 12, 16, 19, 7, 24, 6);
        spots(Wood[1], 17, 10, 20, 7, 24, 5);
      });
      grip(4, 24, 7, Wood, Iron);
      pin(7, 24, Sun);
    },
    staff() {
      layer(() => {
        diagonal(Wood, 3, 26, 26, 3, 3);
        line(Wood[1], 5, 28, 28, 5);
        for (const t of [0, 2, 4, 6]) {
          line(Tar[0], 10 + t, 18 - t, 14 + t, 22 - t);
          line(Salt[3], 10 + t, 17 - t, 14 + t, 21 - t);
        }
        line(Red[1], 21, 10, 22, 19, 25, 23, 26, 19, 23, 10);
        line(Red[3], 21, 10, 23, 18);
        line(Red[2], 19, 9, 23, 13);
        line(Sun[4], 25, 4, 28, 7);
        line(Iron[3], 3, 26, 5, 28);
      });
    },
    catapult() {
      layer(() => {
        for (const [x, y] of [
          [7, 6],
          [25, 9],
        ]) {
          for (let i = -2; i <= 2; i++) line(Wood[1], x + i, y, 15 + i, 18, 12 + i, 27);
          line(Wood[3], x - 1, y, 14, 18, 11, 27);
          line(Wood[4], x - 2, y, 13, 18);
          box(Tar[0], x - 3, y - 2, 7, 5);
          box(Red[2], x - 3, y - 1, 6, 3);
          box(Red[4], x - 2, y - 1, 2, 2);
        }
        line(Salt[4], 7, 6, 18, 12, 25, 9);
        line(Sun[2], 7, 7, 18, 13, 25, 10);
        box(Tar[0], 15, 10, 6, 4);
        box(Tar[3], 16, 10, 4, 2);
        for (let n = 0; n < 4; n++) line(Tar[0], 12 - n, 19 + 2 * n, 17 - n, 21 + 2 * n);
      });
    },
    pellet() {
      for (const [x, y] of [
        [10, 15],
        [19, 12],
        [23, 20],
        [7, 23],
        [15, 22],
      ]) {
        layer(() => {
          oval(Tar[1], x, y, 4, 4);
          oval(Iron[2], x - 1, y - 1, 3, 3);
          oval(Iron[3], x - 1, y - 2, 2, 1);
          dot(glint, x - 2, y - 2);
          line(Iron[1], x + 1, y + 2, x + 3, y - 1);
        });
      }
    },
    hood() {
      layer(() => {
        poly(Dusk[0], 5, 23, 7, 10, 12, 5, 21, 5, 26, 13, 24, 21, 27, 26, 10, 27);
        poly(Dusk[2], 5, 23, 7, 10, 12, 5, 19, 5, 23, 13, 20, 22, 24, 25, 10, 26);
        line(Dusk[4], 6, 20, 8, 10, 12, 5, 18, 5);
        oval(Salt[2], 18, 15, 7, 9);
        oval(Salt[4], 18, 14, 7, 8);
        oval(ink, 19, 15, 5, 7);
        oval(Dusk[0], 19, 17, 4, 4);
        line(Dusk[3], 7, 22, 12, 24, 23, 24);
        line(Salt[3], 16, 22, 13, 27);
        line(Salt[4], 18, 22, 21, 28);
      });
    },
    poncho() {
      layer(() => {
        poly(Sun[0], 3, 23, 10, 10, 11, 6, 19, 4, 23, 11, 29, 24, 21, 27, 15, 25, 10, 27);
        poly(Sun[2], 3, 23, 10, 10, 21, 9, 28, 23, 21, 26, 15, 24, 10, 26);
        poly(Sun[3], 3, 23, 10, 10, 16, 11, 10, 26);
        line(Sun[4], 3, 22, 10, 10, 15, 9);
        line(Sun[1], 10, 25, 15, 13, 15, 23);
        line(Sun[1], 21, 25, 19, 13, 25, 24);
        for (let i = 0; i <= 1; i++)
          line(i ? Iron[4] : Iron[1], 6, 18 + i, 11, 20 + i, 15, 18 + i, 21, 20 + i, 26, 18 + i);
        poly(Sun[3], 9, 11, 12, 5, 19, 4, 23, 12, 16, 15);
        poly(Wood[0], 11, 11, 13, 7, 18, 6, 21, 12, 16, 14);
        line(Sun[4], 9, 11, 12, 5, 19, 4);
        line(Tar[0], 14, 13, 17, 14, 20, 12);
        dot(glint, 16, 16);
      });
    },
    drybag() {
      loop(10, 18, Tar, 6, 8);
      loop(21, 18, Tar, 6, 8);
      layer(() => {
        oval(Blue[0], 16, 26, 9, 2);
        box(Blue[1], 7, 8, 19, 18);
        box(Blue[2], 7, 9, 16, 17);
        box(Blue[3], 8, 10, 4, 15);
        line(Blue[4], 8, 23, 8, 11, 12, 9);
        box(Tar[0], 6, 5, 20, 5);
        box(Blue[2], 6, 5, 20, 3);
        box(Blue[4], 7, 5, 14, 1);
        box(Tar[1], 8, 8, 16, 2);
        box(Rust[3], 13, 7, 6, 4);
        box(Tar[0], 14, 8, 4, 2);
        box(Tar[0], 7, 22, 19, 2);
        box(Rust[3], 7, 22, 18, 1);
        poly(Blue[4], 16, 13, 19, 18, 17, 20, 15, 20, 13, 18);
        line(glint, 14, 18, 16, 15);
      });
    },
    firstaid() {
      layer(() => {
        box(Tar[1], 10, 5, 12, 5);
        box(null, 12, 7, 8, 3);
        line(Iron[3], 10, 8, 10, 5, 21, 5);
        box(Red[0], 4, 10, 24, 16);
        box(Red[1], 4, 10, 23, 15);
        box(Red[2], 4, 10, 21, 14);
        line(Red[4], 4, 23, 4, 10, 24, 10);
        box(Red[0], 5, 14, 22, 1);
        for (const x of [7, 21]) {
          box(ink, x, 13, 3, 4);
          box(Iron[3], x, 13, 2, 3);
          dot(glint, x, 13);
        }
        cross(15, 18, Salt);
        box(Salt[4], 14, 14, 3, 9);
        box(Salt[4], 11, 17, 9, 3);
      });
    },
    porridge() {
      layer(() => {
        oval(Blue[0], 16, 24, 6, 3);
        poly(Blue[1], 4, 14, 27, 14, 24, 22, 19, 26, 12, 26, 7, 22);
        poly(Blue[3], 4, 14, 23, 14, 20, 22, 16, 25, 12, 25, 7, 22);
        line(Blue[4], 6, 18, 10, 23, 14, 24);
        line(Salt[4], 7, 20, 13, 22, 20, 22, 25, 20);
        oval(Salt[4], 16, 14, 12, 5);
        oval(Wood[1], 16, 14, 11, 4);
        oval(Salt[2], 16, 15, 10, 3);
        oval(Salt[3], 15, 14, 9, 3);
        spots(Salt[4], 10, 13, 15, 14, 13, 12, 12, 16, 18, 15, 21, 13, 17, 12);
        spots(Wood[2], 10, 15, 13, 14, 18, 13, 21, 15);
        line(Iron[0], 20, 14, 27, 4, 28, 6, 22, 15);
        line(Iron[3], 20, 14, 27, 4);
        steam();
      });
    },
    // The first row of glassware follows one find from the strand to the
    // polisher and the wire wrapping bench. A pale stripe marks the bottle lip.
    seaglass() {
      layer(() => {
        poly(Sea[0], 4, 16, 11, 8, 20, 5, 26, 9, 27, 18, 22, 25, 12, 27, 6, 24);
        poly(Sea[2], 4, 16, 11, 8, 20, 5, 25, 9, 26, 17, 21, 23, 12, 26, 6, 23);
        poly(Sea[1], 9, 20, 20, 7, 25, 10, 24, 17, 20, 21, 13, 24);
        poly(Sea[3], 6, 15, 12, 8, 19, 6, 13, 14, 7, 21);
        line(Sea[4], 5, 16, 11, 9, 17, 7);
        line(Sea[3], 10, 24, 16, 22, 21, 19, 25, 14);
        line(Sea[2], 13, 21, 19, 12, 22, 13);
        line(Sea[4], 20, 22, 24, 18);
        spots(glint, 7, 15, 10, 11, 20, 7, 22, 17);
        spots(Sea[3], 12, 18, 15, 17, 20, 13, 11, 22, 15, 23);
      });
    },
    cabochon() {
      layer(() => {
        oval(Sea[0], 16, 16, 10, 12);
        oval(Sea[2], 15, 15, 9, 11);
        oval(Sea[1], 16, 16, 7, 9);
        oval(Sea[2], 17, 18, 6, 6);
        oval(Sea[3], 17, 20, 5, 3);
        line(Sea[4], 15, 23, 19, 22, 22, 18);
        line(Sea[3], 7, 15, 8, 10, 12, 6, 17, 5, 21, 7);
        oval(Sea[4], 12, 10, 3, 3);
        oval(Sea[3], 13, 11, 2, 2);
        sheen(11, 9);
        spots(glint, 8, 14, 21, 21, 16, 6);
      });
    },
    pendant() {
      layer(() => {
        line(Wood[3], 3, 4, 7, 8, 15, 12, 21, 9, 28, 3);
        line(Wood[1], 4, 6, 9, 10, 15, 13, 22, 10, 27, 6);
        spots(Sun[4], 4, 5, 7, 8, 10, 10, 19, 11, 22, 9, 25, 6);
      });
      loop(15, 11, Sun, 3, 4);
      layer(() => {
        poly(Sea[0], 15, 12, 21, 18, 23, 23, 20, 27, 14, 29, 9, 26, 8, 22, 11, 16);
        poly(Sea[2], 15, 13, 20, 18, 22, 22, 20, 26, 14, 28, 10, 25, 9, 22, 11, 17);
        poly(Sea[1], 15, 15, 19, 20, 17, 24, 11, 24, 14, 18);
        oval(Sea[3], 14, 24, 4, 2);
        line(Sea[4], 10, 21, 11, 18, 14, 15);
        sheen(12, 18);
        line(Wood[2], 10, 21, 16, 20, 20, 17);
        line(Sun[3], 9, 20, 16, 19, 20, 16);
        line(Sun[2], 10, 25, 17, 23, 21, 20);
        line(Sun[4], 12, 25, 17, 23);
        box(Wood[1], 12, 12, 7, 3);
        box(Sun[3], 12, 12, 6, 2);
        dot(glint, 13, 12);
      });
    },
    seashell() {
      layer(() => {
        poly(
          Dusk[1],
          4,
          14,
          6,
          9,
          10,
          6,
          16,
          4,
          21,
          6,
          25,
          8,
          28,
          13,
          27,
          18,
          20,
          25,
          22,
          28,
          10,
          28,
          11,
          25,
          4,
          18
        );
        poly(Salt[2], 4, 13, 7, 8, 12, 6, 17, 5, 23, 6, 27, 11, 28, 16, 18, 25, 13, 25, 5, 17);
        // Each rib fans out from the hinge with its own scalloped edge.
        for (const [x, y] of [
          [6, 15],
          [8, 11],
          [11, 8],
          [15, 7],
          [19, 8],
          [23, 10],
          [26, 14],
        ]) {
          poly(Dusk[3], 15, 25, x - 2, y, x, y - 2, x + 2, y);
          line(Salt[4], 15, 24, x - 1, y + 1, x, y - 1);
          line(Salt[1], 16, 24, x + 2, y + 2);
          dot(glint, x, y - 1);
        }
        line(Red[3], 5, 16, 10, 13, 16, 12, 22, 13, 27, 16);
        line(Salt[4], 8, 20, 14, 18, 20, 18, 24, 20);
        poly(Salt[3], 11, 27, 13, 23, 17, 23, 21, 27);
        line(Salt[4], 12, 26, 15, 24, 18, 26);
      });
    },
    strandfloat() {
      layer(() => {
        line(Salt[3], 8, 23, 4, 27, 5, 29, 8, 29, 11, 26, 10, 23);
        diagonal(Wood, 7, 23, 26, 4, 3);
        line(Red[3], 22, 8, 27, 3);
        line(Red[1], 23, 9, 28, 4);
        spots(glint, 26, 4, 27, 4);
      });
      layer(() => {
        poly(Wood[0], 7, 21, 9, 14, 15, 8, 20, 7, 25, 12, 23, 18, 16, 24, 11, 25);
        poly(Salt[3], 7, 20, 9, 14, 15, 8, 20, 7, 24, 11, 22, 17, 15, 23, 11, 24);
        poly(Wood[3], 8, 18, 11, 19, 15, 23, 13, 24, 8, 21);
        poly(Rust[2], 12, 11, 16, 7, 20, 7, 24, 11, 23, 16, 21, 18, 17, 13);
        line(Red[1], 16, 13, 21, 18, 24, 14, 24, 11);
        line(Red[3], 13, 10, 17, 7, 20, 7);
        line(Salt[4], 11, 14, 14, 16, 18, 20);
        line(Tar[1], 10, 15, 13, 17, 17, 21);
        line(glint, 11, 13, 15, 9, 18, 8);
        spots(Salt[1], 11, 20, 12, 22, 18, 19);
      });
    },
    tidepost() {
      layer(() => {
        box(Wood[1], 10, 3, 11, 25);
        box(Wood[3], 10, 3, 9, 25);
        box(Salt[3], 11, 4, 7, 23);
        box(Wood[4], 10, 4, 1, 19);
        for (let n = 0; n < 5; n++) {
          const y = 5 + n * 4;
          box(n % 2 ? Blue[0] : Red[1], 11, y, 6, 1);
          box(n % 2 ? Blue[1] : Red[2], 11, y + 1, 2, 2);
          box(n % 2 ? Blue[1] : Red[2], 11, y + 2, 4, 1);
        }
        box(Tar[1], 9, 3, 13, 2);
        line(Iron[4], 9, 3, 20, 3);
        pin(20, 8);
        pin(20, 19);
      });
      layer(() => {
        poly(Blue[1], 4, 23, 10, 21, 16, 23, 24, 21, 28, 23, 26, 28, 6, 28);
        line(Blue[4], 4, 23, 10, 21, 16, 23, 24, 21, 28, 23);
        line(Sea[3], 6, 26, 10, 24, 16, 26, 22, 24);
        line(Blue[3], 16, 28, 25, 26);
      });
    },
    buoyreader() {
      layer(() => {
        line(Iron[4], 25, 13, 25, 3);
        pin(25, 3, Rust);
        line(Tar[3], 7, 18, 4, 20, 4, 26, 9, 28, 16, 26);
        box(Tar[1], 5, 23, 4, 6);
        box(Rust[2], 5, 22, 3, 5);
        dot(Sun[4], 5, 23);
      });
      layer(() => {
        box(Tar[1], 8, 10, 19, 15);
        box(Rust[1], 8, 10, 18, 14);
        box(Rust[3], 8, 11, 16, 12);
        line(Rust[4], 8, 22, 8, 11, 24, 11);
        box(ink, 11, 13, 12, 7);
        box(Sea[2], 12, 14, 10, 5);
        line(Sea[4], 13, 17, 15, 15, 17, 17, 19, 15, 21, 17);
        spots(ink, 12, 21, 14, 21, 16, 21);
        box(Red[0], 19, 21, 4, 1);
        poly(Iron[3], 6, 10, 9, 4, 22, 4, 24, 10);
        for (let x = 9; x <= 20; x += 4) {
          box(Blue[0], x, 5, 3, 4);
          box(Blue[2], x, 5, 3, 1);
          box(Blue[1], x, 7, 3, 1);
        }
      });
    },
    creel() {
      layer(() => {
        line(Salt[3], 9, 12, 12, 5, 17, 3, 22, 5, 23, 11);
        line(Wood[2], 12, 11, 14, 6, 18, 5, 22, 8);
        oval(Red[1], 21, 5, 3, 3);
        box(Rust[3], 19, 3, 4, 3);
        line(Salt[4], 18, 5, 23, 5);
      });
      layer(() => {
        poly(Wood[0], 3, 16, 7, 10, 22, 9, 27, 13, 29, 23, 24, 26, 6, 27, 3, 24);
        poly(Wood[2], 4, 16, 8, 11, 21, 10, 26, 13, 27, 22, 22, 25, 6, 26, 4, 23);
        for (let i = 0; i < 6; i++) line(Wood[1], 4, 15 + 2 * i, 22, 14 + 2 * i, 27, 12 + 2 * i);
        for (let x = 5; x <= 21; x += 4) {
          line(Wood[4], x + 3, 11, x, 16, x + 1, 25);
          line(Salt[2], x + 4, 11, x + 1, 16, x + 2, 25);
        }
        oval(Tar[0], 15, 13, 5, 2);
        line(Wood[4], 10, 13, 11, 11, 17, 11, 20, 12);
        line(Salt[3], 4, 17, 22, 16, 27, 14);
        line(Salt[3], 5, 23, 22, 22, 28, 20);
        pin(14, 19, Sun);
      });
    },
    mug() {
      loop(23, 16, Blue, 6, 6);
      layer(() => {
        oval(Blue[0], 13, 24, 9, 3);
        oval(Salt[1], 13, 23, 9, 3);
        box(Salt[2], 4, 10, 19, 14);
        oval(Salt[3], 12, 23, 8, 2);
        box(Salt[3], 4, 10, 17, 14);
        box(Salt[4], 6, 12, 6, 12);
        line(glint, 6, 14, 6, 21, 7, 23);
        box(Salt[1], 21, 12, 2, 10);
        line(Salt[2], 16, 24, 19, 23, 20, 18);
        oval(Blue[0], 13, 10, 10, 4);
        oval(Blue[2], 13, 9, 10, 4);
        oval(Salt[1], 13, 9, 9, 3);
        oval(Salt[2], 13, 10, 8, 2);
        line(Salt[4], 8, 11, 12, 12, 18, 11, 21, 9);
        line(Blue[4], 4, 9, 6, 7, 11, 5, 17, 5);
        box(Tar[1], 17, 12, 2, 2);
        line(Wood[2], 17, 13, 19, 14, 19, 16);
        spots(Wood[1], 18, 17, 17, 15, 9, 23);
        dot(glint, 5, 11);
      });
    },
    blanket() {
      // A rolled wool hem, compressed folds and a woven anchor in the band.
      layer(() => {
        box(Salt[1], 3, 6, 26, 20);
        box(Salt[2], 5, 4, 22, 24);
        box(Salt[3], 4, 5, 24, 19);
        box(Salt[4], 5, 6, 6, 17);
        box(Salt[4], 19, 6, 4, 17);
        box(Salt[1], 4, 23, 24, 2);
        box(Salt[3], 6, 25, 20, 2);
        box(Salt[4], 5, 4, 21, 1);
        box(Blue[1], 3, 9, 26, 12);
        box(Blue[0], 3, 10, 26, 10);
        box(Blue[1], 5, 10, 4, 10);
        box(Blue[1], 24, 10, 3, 10);
        for (let i = 4; i < 28; i += 3) {
          dot(Sun[3], i, 8);
          dot(Sun[3], i, 21);
          box(Salt[3], i, 27, 1, 1 + (i % 2));
        }
        const gold = Sun[4];
        line(gold, 15, 10, 17, 10, 17, 12, 15, 12, 15, 10);
        line(gold, 16, 13, 16, 19);
        line(gold, 13, 14, 19, 14);
        line(gold, 11, 16, 13, 18, 16, 19, 19, 18, 21, 16);
        line(gold, 11, 17, 11, 15, 13, 16);
        line(gold, 21, 17, 21, 15, 19, 16);
        line(Sun[3], 15, 19, 17, 19);
        line(glint, 15, 10, 16, 10);
      });
    },
    handlamp() {
      loop(16, 10, Tar, 8, 8);
      layer(() => {
        box(Tar[0], 9, 10, 15, 15);
        box(Sun[0], 10, 10, 13, 14);
        oval(Sun[2], 16, 17, 6, 7);
        oval(Sun[3], 16, 17, 5, 6);
        oval(Sun[4], 16, 17, 3, 5);
        oval(glint, 16, 17, 2, 4);
        line(Tar[2], 10, 11, 22, 23);
        line(Iron[1], 10, 23, 22, 11);
        line(glint, 12, 13, 12, 18);
        box(Rust[1], 8, 8, 17, 3);
        box(Rust[3], 9, 8, 14, 2);
        box(Rust[2], 12, 5, 9, 3);
        line(Rust[4], 12, 6, 13, 5, 19, 5);
        box(Tar[0], 8, 23, 17, 5);
        box(Rust[1], 8, 23, 16, 4);
        box(Rust[2], 9, 23, 12, 3);
        line(Rust[4], 9, 23, 20, 23);
        pin(21, 25, Iron);
        for (const x of [7, 24]) {
          box(Iron[0], x, 9, 2, 17);
          box(Iron[3], x, 10, 1, 13);
          dot(glint, x, 11);
        }
      });
    },
    wireless() {
      layer(() => {
        line(Iron[4], 7, 12, 19, 2);
        line(Iron[1], 8, 12, 20, 2);
        pin(20, 2, Iron);
        box(Wood[0], 8, 6, 17, 7);
        box(Wood[3], 8, 6, 16, 6);
        box(null, 10, 8, 12, 4);
        line(Wood[4], 8, 10, 8, 6, 23, 6);
      });
      layer(() => {
        box(Tar[0], 3, 11, 26, 16);
        box(Wood[1], 3, 11, 25, 15);
        box(Wood[3], 3, 11, 24, 14);
        box(Tar[1], 4, 12, 14, 12);
        for (let y = 13; y < 24; y += 2) box(Salt[2], 5, y, 12, 1);
        line(Salt[4], 5, 20, 5, 13, 15, 13);
        box(Tar[0], 18, 12, 9, 12);
        box(Sun[1], 19, 13, 7, 4);
        box(Sun[3], 19, 13, 7, 2);
        for (let x = 20; x < 26; x += 2) dot(Wood[0], x, 14);
        box(Rust[1], 23, 13, 1, 4);
        pin(20, 21, Salt);
        pin(25, 21, Iron);
        box(Rust[3], 6, 21, 4, 2);
        line(Wood[4], 3, 24, 3, 11, 26, 11);
      });
    },
    reelTape() {
      layer(() => {
        box(Tar[0], 3, 7, 26, 18);
        box(Tar[2], 3, 7, 25, 17);
        box(Salt[2], 5, 9, 21, 11);
        box(Salt[4], 5, 9, 21, 4);
        box(Red[2], 5, 10, 21, 2);
        box(ink, 7, 13, 17, 6);
        box(Wood[1], 12, 14, 7, 4);
        for (const x of [10, 21]) {
          oval(ink, x, 16, 3, 3);
          oval(Salt[3], x, 16, 2, 2);
          box(Tar[1], x - 1, 15, 2, 2);
          dot(glint, x - 1, 14);
        }
        poly(Tar[0], 7, 24, 9, 21, 22, 21, 24, 24);
        box(Red[1], 10, 22, 12, 1);
        spots(Iron[4], 4, 8, 26, 8, 4, 23, 26, 23, 10, 22, 21, 22);
        line(Iron[3], 3, 21, 3, 7, 26, 7);
      });
    },
    fieldbook() {
      layer(() => {
        poly(Wood[0], 5, 5, 23, 3, 26, 5, 26, 25, 8, 28, 5, 27);
        poly(Salt[2], 6, 7, 25, 4, 25, 24, 8, 27, 6, 25);
        line(Salt[4], 8, 26, 24, 24);
        poly(Sea[0], 5, 5, 23, 3, 25, 5, 25, 22, 6, 25);
        poly(Sea[1], 7, 5, 23, 3, 24, 21, 7, 23);
        line(Sea[3], 7, 5, 22, 3, 24, 5);
        line(Sea[2], 8, 22, 22, 20);
        box(Tar[0], 5, 5, 3, 20);
        for (let j = 7; j <= 21; j += 3) {
          box(Salt[1], 4, j, 5, 2);
          line(Salt[4], 4, j, 7, j);
        }
        // The maker's crest is a small coastal light on a printed label.
        poly(Salt[3], 11, 8, 21, 7, 21, 17, 11, 18);
        box(Rust[2], 15, 11, 3, 4);
        box(Sea[2], 12, 15, 9, 1);
        box(Sea[3], 16, 16, 4, 1);
        line(Tar[1], 14, 11, 16, 9, 18, 11);
        dot(glint, 16, 12);
        poly(Red[2], 16, 24, 20, 24, 20, 29, 18, 27, 16, 29);
      });
      layer(() => {
        diagonal(Sun, 11, 25, 26, 10, 3);
        diagonal(Rust, 25, 11, 27, 9, 3);
        line(Salt[3], 11, 25, 9, 28, 12, 27);
        dot(ink, 9, 28);
      });
    },
    print() {
      layer(() => {
        poly(Salt[1], 4, 7, 23, 3, 28, 24, 9, 28);
        poly(Salt[3], 4, 7, 23, 3, 27, 23, 9, 27);
        line(Salt[4], 8, 26, 4, 7, 23, 3);
        poly(Wood[0], 6, 8, 22, 5, 25, 18, 9, 22);
        poly(Wood[3], 7, 9, 21, 6, 24, 17, 10, 20);
        oval(Salt[4], 11, 11, 2, 2);
        poly(Wood[1], 8, 16, 15, 13, 19, 13, 23, 10, 24, 17, 10, 20);
        line(Salt[2], 9, 17, 18, 15, 24, 15);
        line(Wood[3], 12, 19, 20, 17);
        poly(Salt[3], 16, 15, 16, 10, 18, 9, 20, 14);
        line(Wood[1], 15, 10, 17, 8, 19, 9);
        line(Salt[1], 12, 24, 16, 23, 17, 24, 22, 22);
        spots(Salt[4], 10, 18, 19, 18, 21, 9, 23, 19);
      });
    },
    postcard() {
      layer(() => {
        box(Salt[1], 3, 7, 26, 18);
        box(Salt[3], 3, 7, 25, 17);
        line(Salt[4], 3, 23, 3, 7, 27, 7);
        box(Salt[2], 16, 9, 1, 13);
        box(Salt[4], 21, 8, 6, 6);
        box(Sea[2], 22, 9, 4, 4);
        spots(Sea[4], 24, 9, 23, 10, 23, 11, 24, 12);
        for (let n = 0; n < 3; n++) {
          line(Salt[1], 18, 16 + n * 2, 25, 16 + n * 2);
          line(Salt[1], 18, 10 + 2 * n, 21, 11 + 2 * n, 23, 10 + 2 * n);
        }
        line(Wood[1], 5, 11, 7, 9, 8, 11, 11, 10);
        for (let n = 0; n < 3; n++)
          line(Tar[2], 5, 14 + 2 * n, 8, 13 + 2 * n, 10, 14 + 2 * n, 13, 13 + 2 * n);
        line(Wood[2], 8, 21, 9, 19, 11, 21, 14, 20);
        box(Salt[2], 3, 20, 1, 3);
        dot(Wood[3], 4, 23);
      });
    },
    cutkey() {
      layer(() => {
        diagonal(Sun, 5, 22, 20, 7, 5);
        line(Wood[1], 6, 26, 20, 12);
        line(Sun[4], 6, 23, 18, 11);
        for (const x of [6, 10, 13]) {
          const y = 31 - x;
          line(Sun[1], x, y, x + 3, y + 3);
          line(Sun[3], x + 1, y - 1, x + 4, y + 2);
          line(Sun[4], x + 2, y - 2, x + 4, y);
        }
      });
      loop(21, 10, Sun, 6, 6, false, 3);
      layer(() => {
        line(Iron[3], 21, 10, 26, 12, 26, 17);
        poly(Red[0], 20, 18, 24, 15, 28, 18, 28, 26, 20, 26);
        poly(Red[2], 20, 18, 24, 15, 27, 18, 27, 25, 20, 25);
        line(Red[4], 20, 23, 20, 18, 24, 15);
        line(Salt[4], 22, 19, 25, 19, 23, 23);
        dot(ink, 24, 17);
      });
    },
    boxcamera() {
      layer(() => {
        line(Wood[3], 4, 18, 2, 17, 2, 12, 9, 6, 21, 5, 25, 9);
        line(Wood[1], 4, 18, 3, 13, 9, 7, 20, 6, 25, 10);
        box(Tar[1], 6, 8, 6, 4);
        box(Iron[3], 6, 8, 5, 2);
        box(Rust[3], 22, 8, 3, 4);
      });
      layer(() => {
        poly(Wood[0], 4, 12, 9, 9, 25, 9, 28, 12, 28, 24, 24, 27, 6, 27, 4, 25);
        poly(Wood[1], 4, 12, 9, 9, 24, 9, 26, 12, 24, 26, 5, 26);
        box(Wood[2], 5, 12, 19, 13);
        box(Tar[0], 5, 12, 19, 3);
        box(Iron[2], 8, 10, 16, 2);
        line(Iron[4], 6, 11, 9, 9, 23, 9);
        box(Tar[1], 6, 16, 17, 9);
        for (let i = 6; i < 24; i += 2) box(Wood[0], i, 17, 1, 7);
        box(ink, 14, 8, 7, 6);
        box(Iron[3], 15, 9, 5, 3);
        box(Blue[1], 16, 10, 3, 2);
        dot(glint, 16, 10);
        box(Sun[3], 7, 13, 4, 1);
        line(Wood[3], 25, 13, 25, 23);
        pin(21, 17, Sun);
        dial(13, 20, 5, Iron);
        oval(Blue[0], 13, 20, 3, 3);
        oval(Blue[2], 12, 19, 2, 2);
        dot(glint, 11, 18);
        line(Blue[4], 13, 22, 15, 21);
      });
    },
    negative() {
      layer(() => {
        poly(Wood[0], 2, 12, 27, 5, 30, 20, 5, 27);
        poly(Wood[1], 2, 12, 26, 5, 29, 19, 5, 26);
        line(Wood[3], 3, 12, 26, 5);
        for (let i = 0; i < 8; i++) {
          const y = 13 - Math.round(i * 0.86);
          box(Salt[2], 4 + 3 * i, y, 2, 1);
          box(Salt[2], 6 + 3 * i, y + 11, 2, 1);
        }
        for (const [x, y] of [
          [4, 15],
          [12, 13],
          [20, 11],
        ]) {
          poly(ink, x, y, x + 6, y - 2, x + 8, y + 6, x + 2, y + 8);
          poly(Dusk[1], x + 1, y, x + 5, y - 1, x + 7, y + 5, x + 2, y + 7);
          line(Dusk[3], x + 2, y + 5, x + 4, y + 3, x + 6, y + 4);
          dot(Dusk[4], x + 3, y + 1);
        }
        line(Sun[2], 5, 26, 29, 19);
      });
    },
    blankfilm() {
      layer(() => {
        poly(Wood[0], 18, 10, 27, 11, 28, 25, 16, 23);
        box(Wood[2], 20, 11, 7, 12);
        box(Wood[1], 21, 13, 6, 8);
        spots(Salt[3], 22, 12, 25, 12, 22, 22, 25, 22);
      });
      layer(() => {
        oval(ink, 13, 24, 8, 3);
        box(Tar[1], 5, 9, 17, 16);
        oval(Iron[2], 13, 23, 8, 2);
        oval(Sun[1], 13, 21, 7, 2);
        box(Sun[2], 6, 11, 15, 11);
        box(Sun[3], 7, 11, 10, 11);
        box(Sun[4], 8, 12, 3, 10);
        box(Red[1], 6, 16, 15, 3);
        box(Red[3], 7, 16, 9, 2);
        line(ink, 12, 14, 18, 14);
        box(Tar[1], 15, 20, 4, 1);
        oval(Tar[0], 13, 9, 8, 3);
        oval(Iron[2], 13, 8, 8, 3);
        oval(Tar[0], 13, 8, 6, 2);
        box(Tar[1], 9, 5, 8, 3);
        oval(Iron[3], 13, 5, 4, 2);
        oval(ink, 13, 5, 2, 1);
        line(Iron[4], 6, 9, 8, 7);
      });
    },
    pennant() {
      layer(() => {
        line(Salt[4], 4, 27, 7, 4);
        line(Wood[2], 5, 28, 8, 4);
        pin(8, 4, Sun);
        line(Rust[3], 5, 5, 3, 8, 4, 12);
        line(Rust[2], 5, 25, 8, 29, 10, 28);
      });
      layer(() => {
        poly(Red[0], 8, 6, 14, 7, 21, 11, 29, 11, 24, 17, 17, 19, 11, 24, 6, 25);
        poly(Red[2], 8, 6, 14, 7, 21, 11, 29, 11, 24, 16, 17, 18, 11, 23, 6, 24);
        poly(Red[1], 16, 9, 22, 12, 25, 12, 21, 17, 17, 18);
        line(Red[4], 9, 6, 14, 7, 21, 11, 28, 11);
        line(Salt[3], 9, 7, 7, 23);
        line(Salt[2], 10, 8, 8, 23);
        poly(Salt[4], 11, 16, 14, 11, 14, 16);
        poly(Salt[3], 16, 10, 20, 14, 16, 15);
        line(Blue[0], 11, 17, 19, 15, 17, 17, 13, 18);
        spots(Salt[4], 13, 19, 18, 16, 21, 15);
      });
    },
    leger() {
      drawings.hook();
    },
    floatrig() {
      drawings.lure();
    },
    saltfish() {
      drawings.smoked();
    },
    unknown() {
      layer(() => {
        box(Wood[0], 5, 6, 22, 21);
        box(Wood[2], 6, 7, 20, 18);
        box(Wood[3], 6, 7, 20, 5);
        line(Wood[4], 6, 24, 6, 7, 24, 7);
        box(Wood[1], 6, 13, 20, 2);
        box(Salt[2], 13, 6, 6, 20);
        box(Salt[3], 13, 6, 4, 20);
        box(Wood[0], 14, 11, 3, 2);
        pin(16, 17, Sun);
      });
    },
  };
  // Replace only the material ramp. Outlines, buckles, glass lenses, trim
  // and stitches keep their own inks, even on the darkest garments.
  const materialRamp = {
    lamp: Rust,
    mask: Tar,
    boots: Wood,
    waders: Sea,
    snowboots: Tar,
    socks: Salt,
    hood: Dusk,
    jumper: Salt,
    coat: Rust,
    vest: Olive,
    oilcoat: Rust,
    poncho: Sun,
    cardigan: Dusk,
    sling: Salt,
    pack: Olive,
    frame: Sea,
    satchel: Moss,
    drybag: Blue,
    linen: Salt,
    cloth: Salt,
    wool: Dusk,
    fabric: Salt,
    leather: Wood,
    rubber: Tar,
    sheet: Blue,
    foam: Moss,
    cord: Salt,
    rope: Wood,
    tape: Tar,
    resin: Sun,
    wax: Sun,
    scrap: Iron,
    nails: Iron,
    ingot: Iron,
    glass: Sea,
    wire: Rust,
    filter: Sun,
    cell: Rust,
  };
  // Generic recipes keep their original art. Physical copies and previews
  // share one cached sprite per validated colour, regardless of serial.
  const cache = new Map();
  function sprite(source, colour = source?.colour) {
    let id = typeof source === 'string' ? source : source?.i;
    if (!Object.prototype.hasOwnProperty.call(drawings, id)) id = Stock.defs[id]?.icon;
    if (!Object.prototype.hasOwnProperty.call(drawings, id)) id = 'unknown';
    const original = materialRamp[id];
    const shade = original && colour ? Stock.shade(colour) : null;
    const key = shade ? id + ':' + shade.id : id;
    if (!cache.has(key)) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 32;
      const ctx = canvas.getContext('2d');
      pixels = new Array(1024);
      drawings[id](!!shade);
      for (let i = 0; i < 1024; i++) {
        if (!pixels[i]) continue;
        const tone = shade ? original.indexOf(pixels[i]) : -1;
        ctx.fillStyle = tone < 0 ? pixels[i] : shade.tones[tone];
        ctx.fillRect(i % 32, i >> 5, 1, 1);
      }
      pixels = null;
      cache.set(key, { canvas });
    }
    return cache.get(key);
  }
  function url(source, colour) {
    const item = sprite(source, colour);
    if (!item.url) item.url = item.canvas.toDataURL();
    return item.url;
  }
  function draw(ctx, source, x, y, scale = 1, colour) {
    const old = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sprite(source, colour).canvas, x, y, 32 * scale, 32 * scale);
    ctx.imageSmoothingEnabled = old;
  }
  // Four small cels on a single strip. Cache by the same artwork as the
  // item icon so a long-lived pack never accumulates per-serial canvases.
  function grip(right, o) {
    const source = sprite(o ? (o.lit ? 'litTorch' : o) : 'leftHand');
    const key = right ? 'rightGrip' : 'leftGrip';
    if (source[key]) return source[key];
    const strip = document.createElement('canvas');
    strip.width = 128;
    strip.height = 32;
    const c = strip.getContext('2d');
    c.imageSmoothingEnabled = false;
    const paint = () => {
      for (let i = 0; i < pixels.length; i++) {
        if (!pixels[i]) continue;
        c.fillStyle = pixels[i];
        c.fillRect(i % 32, i >> 5, 1, 1);
      }
    };
    for (let flex = 0; flex < 4; flex++) {
      c.save();
      c.translate(flex * 32 + (right ? 32 : 0), 0);
      if (right) c.scale(-1, 1);
      pixels = new Array(1024);
      drawings.leftHand(flex, !!o);
      paint();
      if (o) {
        // Turn the hand, but keep writing and tools on the same side.
        c.save();
        if (right) {
          c.translate(32, 0);
          c.scale(-1, 1);
        }
        c.drawImage(source.canvas, 4, 1 + Math.round(flex / 3), 24, 24);
        c.restore();
        pixels = new Array(1024);
        layer(() => {
          const tuck = Math.round(flex * 0.65);
          poly(Wood[1], 18, 20, 23 - tuck, 14, 25, 13, 26, 16, 23, 21, 20, 22);
          poly(Wood[3], 18, 19, 23 - tuck, 13, 25, 13, 25, 15, 20, 21);
          line(Wood[4], 18, 19, 23 - tuck, 13);
          for (let j = 0; j < 3; j++) {
            const x = 6 + j,
              y = 12 + j * 3;
            box(Wood[1], x, y, 4 + tuck, 3);
            box(Wood[3], x, y, 4 + tuck, 2);
            dot(Salt[3], x + 2 + tuck, y);
          }
        });
        paint();
      }
      pixels = null;
      c.restore();
    }
    source[key] = strip.toDataURL();
    return source[key];
  }
  return { url, draw, grip };
})();
