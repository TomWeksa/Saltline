// Only short-lived, opaque pairing messages pass through this service.
// Joining a room requires a secret independent of its public listing ID.
const paths = {
  create: ['room', 'owner', 'name', 'count'],
  poll: ['room', 'owner', 'name', 'count'],
  close: ['room', 'owner'],
  offer: ['room', 'id', 'box'],
  answer: ['room', 'owner', 'id', 'box'],
  read: ['room', 'id'],
  drop: ['room', 'id'],
  search: [],
};
const MAX = 90 * 1024;
class InviteError extends Error {}
const fail = (status, message) => {
  throw Object.assign(new InviteError(message), { status });
};
const gone = () => fail(410, 'This invitation has expired. Ask the host for a fresh link.');
const base64 = (bytes) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
const hash = async (value) =>
  base64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))));

// Use only Cloudflare's connection header. Group global unicast IPv6 by /64.
// Private, reserved and Worker-originated traffic has no discoverable network.
function network(ip) {
  if (!ip) return null;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) {
    const [a, b, c, d] = ip.split('.').map(Number);
    if (
      [a, b, c, d].some((n) => n > 255) ||
      !a ||
      a === 10 ||
      a === 127 ||
      a >= 224 ||
      (a === 100 && b >= 64 && b < 128) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b < 32) ||
      (a === 192 && (b === 168 || (b === 0 && (c === 0 || c === 2)) || (b === 88 && c === 99))) ||
      (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
      (a === 203 && b === 0 && c === 113)
    )
      return null;
    return [a, b, c, d].join('.');
  }
  if (!/^[23][0-9a-f]{3}:[0-9a-f:]+$/i.test(ip)) return null;
  try {
    const canonical = new URL('http://[' + ip + ']/').hostname.slice(1, -1);
    if (/^(2001:db8:|2a06:98c0:3600::103$|3fff:(?:[0-9a-f]{0,3}):)/.test(canonical)) return null;
    const [a, b = ''] = canonical.split('::');
    const tail = b ? b.split(':') : [];
    const head = a.split(':');
    while (head.length + tail.length < 8) head.push('0');
    return [...head, ...tail].slice(0, 4).join(':');
  } catch {
    return null;
  }
}
function allowed(origin) {
  return (
    !origin ||
    origin === 'null' ||
    origin === 'https://saltline.cabledknot9.chatgpt.site' ||
    /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?$/.test(origin)
  );
}

async function body(request) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') || ''))
    fail(415, 'Send JSON.');
  const limit = MAX + 1024;
  if (Number(request.headers.get('content-length')) > limit) fail(413, 'Message too large.');
  if (!request.body) fail(400, 'Missing request.');
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0,
    raw = '',
    data;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        reader.cancel().catch(() => {});
        fail(413, 'Message too large.');
      }
      raw += decoder.decode(value, { stream: true });
    }
    data = JSON.parse(raw + decoder.decode());
  } catch (e) {
    if (e.status === 413) throw e;
    fail(400, 'Invalid JSON.');
  }
  const op = data?.op;
  if (typeof op !== 'string' || !Object.hasOwn(paths, op)) fail(400, 'Unknown request.');
  const invalid = () => fail(400, 'Invalid invitation details.');
  if (Object.keys(data).length !== paths[op].length + 1) invalid();
  for (const key of paths[op]) {
    const v = data[key];
    if (key === 'count') {
      if (!Number.isInteger(v) || v < 0 || v > 8) invalid();
    } else if (key === 'name') {
      if (typeof v !== 'string' || v.length > 48 || v.trim() !== v || /[<>\x00-\x1f\x7f]/.test(v)) invalid();
    } else if (key === 'box') {
      if (op === 'answer' && v === 'full') continue;
      if (typeof v !== 'string' || v.length < 38 || v.length > MAX || !/^[\w-]+$/.test(v)) invalid();
    } else if (typeof v !== 'string' || !/^[\w-]{43}$/.test(v)) invalid();
  }
  return data;
}

async function handle(request, db) {
  const { op, room: token, owner: secret, name, count, id, box } = await body(request);
  // A guest knows the room token. Only its host can recreate it after expiry.
  if (op === 'create' && token !== (await hash('saltline-owner:' + secret)))
    fail(403, 'The host key does not match this invitation.');
  const source = network(request.headers.get('CF-Connecting-IP'));
  const [room, owner, net] = await Promise.all([
    token && hash('room:' + token),
    secret && hash('owner:' + secret),
    source && hash('network:' + source),
  ]);
  const now = Date.now();
  const sql = (query, ...args) => db.prepare(query).bind(...args);
  const active = sql('SELECT owner,players FROM invite_rooms WHERE room=? AND expires>?', room || '', now);
  const check = (r) => {
    if (!r) gone();
    if (owner && r.owner !== owner) fail(403, 'Only the host can do that.');
  };
  // Limit cleanup even after a long period without requests. All queries
  // independently check expiry, including when a room token is reused.
  const cleanup = () =>
    ['invite_offers', 'invite_rooms', 'invite_limits'].map((table) =>
      sql(
        'DELETE FROM ' +
          table +
          ' WHERE rowid IN (SELECT rowid FROM ' +
          table +
          ' WHERE expires<=? LIMIT 16)',
        now
      )
    );
  if (op === 'create' || op === 'offer') {
    const windowEnd = (Math.floor(now / 60000) + 1) * 60000;
    const bucket = [op, net || 'unknown', windowEnd].join(':');
    const [limit] = await db.batch([
      sql(
        `INSERT INTO invite_limits VALUES (?,1,?)
      ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 WHERE hits<?`,
        bucket,
        windowEnd,
        op === 'create' ? 12 : 36
      ),
      ...cleanup(),
    ]);
    if (!limit.meta.changes) fail(429, 'Too many invitations. Try again in a minute.');
  }
  if (op === 'search') {
    if (!net) return { games: [] };
    const [result] = await db.batch([
      sql(
        `SELECT listing AS id,name,players AS count,8 AS "limit" FROM invite_rooms
      WHERE network=? AND expires>? AND name<>'' ORDER BY expires DESC LIMIT 24`,
        net,
        now
      ),
      ...cleanup(),
    ]);
    return { games: result.results };
  }
  const listed = name && net;
  const response = name && !net ? { unlisted: true } : {};
  if (op === 'create') {
    const listing = base64(crypto.getRandomValues(new Uint8Array(32)));
    const [, result] = await db.batch([
      sql('DELETE FROM invite_rooms WHERE room=? AND expires<=?', room, now),
      sql(
        'INSERT OR IGNORE INTO invite_rooms VALUES (?,?,?,?,?,?,?)',
        room,
        owner,
        listing,
        listed || null,
        listed ? name : '',
        count,
        now + 50000
      ),
    ]);
    if (!result.meta.changes) fail(409, 'That invitation is already active.');
    return response;
  }
  if (op === 'poll') {
    const [current, , offers] = await db.batch([
      active,
      sql(
        `UPDATE invite_rooms SET network=?,name=?,players=?,expires=?
           WHERE room=? AND owner=? AND expires>? AND (expires<? OR network IS NOT ? OR name<>? OR players<>?)`,
        listed || null,
        listed ? name : '',
        count,
        now + 50000,
        room,
        owner,
        now,
        now + 47000,
        listed || null,
        listed ? name : '',
        count
      ),
      sql(
        `SELECT id,offer AS box FROM invite_offers WHERE room=? AND expires>? AND answer IS NULL
          AND EXISTS (SELECT 1 FROM invite_rooms WHERE room=? AND owner=? AND expires>?) LIMIT 8`,
        room,
        now,
        room,
        owner,
        now
      ),
    ]);
    check(current.results[0]);
    return { ...response, offers: offers.results };
  }
  if (op === 'offer') {
    const [current, , result] = await db.batch([
      active,
      sql('DELETE FROM invite_offers WHERE room=? AND id=? AND expires<=?', room, id, now),
      sql(
        `INSERT OR IGNORE INTO invite_offers(room,id,offer,expires)
        SELECT ?,?,?,? WHERE EXISTS (SELECT 1 FROM invite_rooms WHERE room=? AND expires>? AND players<8)
        AND (SELECT count(*) FROM invite_offers WHERE room=? AND expires>? AND answer IS NULL)<8`,
        room,
        id,
        box,
        now + 45000,
        room,
        now,
        room,
        now
      ),
    ]);
    check(current.results[0]);
    if (!result.meta.changes) fail(409, 'This coast is full or has too many pending arrivals.');
    return {};
  }
  if (op === 'read') {
    const r = await sql(
      `SELECT answer FROM invite_offers o JOIN invite_rooms r USING(room)
      WHERE o.room=? AND o.id=? AND o.expires>? AND r.expires>?`,
      room,
      id,
      now,
      now
    ).first();
    if (!r) gone();
    return { box: r.answer || '' };
  }
  if (op === 'drop') {
    await sql('DELETE FROM invite_offers WHERE room=? AND id=?', room, id).run();
    return {};
  }
  // Retrying the same encrypted answer is safe if the first response was lost.
  // Do not replace a different answer or prolong the original deadline.
  const action =
    op === 'close'
      ? sql('DELETE FROM invite_rooms WHERE room=? AND owner=? AND expires>?', room, owner, now)
      : sql(
          `UPDATE invite_offers SET answer=?,offer='' WHERE room=? AND id=? AND expires>?
        AND (answer IS NULL OR answer=?1)
        AND EXISTS (SELECT 1 FROM invite_rooms WHERE room=? AND owner=? AND expires>?)`,
          box,
          room,
          id,
          now,
          room,
          owner,
          now
        );
  const [current, result] = await db.batch([active, action]);
  check(current.results[0]);
  if (!result.meta.changes) gone();
  return {};
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('origin');
    const headers = { 'Cache-Control': 'no-store', Vary: 'Origin' };
    const send = (value, status = 200) => Response.json(value, { status, headers });
    if (origin && allowed(origin)) headers['Access-Control-Allow-Origin'] = origin;
    const url = new URL(request.url);
    if (url.pathname !== '/api/invites' || url.search) return send({ error: 'Not found.' }, 404);
    if (!allowed(origin)) return send({ error: 'Origin not allowed.' }, 403);
    headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Content-Type';
    if (request.method === 'OPTIONS') return send({});
    if (request.method !== 'POST') return send({ error: 'Use POST.' }, 405);
    try {
      return send(await handle(request, env.DB));
    } catch (e) {
      if (e instanceof InviteError) return send({ error: e.message }, e.status);
      return send({ error: 'Invitations are temporarily unavailable.' }, 503);
    }
  },
};
