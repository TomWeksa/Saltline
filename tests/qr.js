'use strict';

// Run with node --test tests/qr.js. These are pixel hashes of unscaled
// black/white matrices independently decoded as the links below by ZXing-C++.
// This verifies the exact SVG sent by the lobby without needing a scanner,
// a browser, an active server or a QR decoder installed on the host.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { createHash } = require('node:crypto');
const { runInNewContext } = require('node:vm');

const qr = runInNewContext(readFileSync(join(__dirname, '..', 'src', 'qr.js'), 'utf8') + '\nSaltlineQR');
const cases = [
  ['http://192.168.2.50:8731/', '3aff2936adc86b1eeb05a41117cb944521c882abab323fe70fbe2a1f48e5e85a'],
  ['http://saltline-abcdef.local:8731/', '3a1201e57f0fd88843e516968e2e58a694f7d80edb440ca6e4610d0c8047460f'],
  ['https://saltline.home.arpa/', 'd5719ab88eb1a9a4f19976b32dcfac4d1b06d3aa924762e1d1c2ddbf597715de'],
  [
    'https://example.com/#' + 'a'.repeat(273),
    '28fdc944719d95713fc87f520f7d1b74ed1eaf779e6274aa79b28918eb27088e',
  ],
];

test('Invitation SVGs reproduce decoded addresses and preserve the quiet zone', () => {
  for (const [url, expected] of cases) {
    const html = qr.render(url);
    assert.match(html, /role="img" aria-label="[^"]+"/);
    const width = Number(/viewBox="0 0 (\d+) \1"/.exec(html)[1]);
    const pixels = Buffer.alloc(width * width, 255);
    for (const match of html.matchAll(/M(\d+) (\d+)h(\d+)v1H(\d+)z/g)) {
      const [x, y, w, end] = match.slice(1).map(Number);
      assert.equal(end, x);
      assert.ok(x >= 4 && y >= 4 && x + w <= width - 4 && y < width - 4);
      pixels.fill(0, y * width + x, y * width + x + w);
    }
    assert.equal(createHash('sha256').update(pixels).digest('hex'), expected);
  }
});

test('Invitation text does not enter the markup and oversized invites can fall back to copy', () => {
  const html = qr.render('https://example.com/#"><script>alert(1)</script>');
  assert.match(html, /^<svg/);
  assert.doesNotMatch(html, /example\.com|script|alert/);
  assert.equal(qr.render('a'.repeat(2954)), '');
  assert.equal(qr.render(''), '');
});
