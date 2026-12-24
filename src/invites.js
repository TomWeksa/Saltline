'use strict';

// The service holds short-lived, encrypted WebRTC descriptions. The link
// secret stays in the fragment. Discovery never returns a room credential.
const SaltlineInvites = (() => {
  const origin = 'https://saltline.cabledknot9.chatgpt.site/';
  const tag = 'saltline2.';
  const utf8 = new TextEncoder();
  const random = (n = 32) => crypto.getRandomValues(new Uint8Array(n));
  const token = () => PeerLink.encode(random());
  const unpack = (value) =>
    Uint8Array.from(atob(value.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
  function parse(value) {
    const fragment = String(value).trim().split('#').at(-1);
    if (!/^saltline2\.[a-zA-Z0-9_-]{43}\.[a-zA-Z0-9_-]{43}$/.test(fragment)) return '';
    const [, room, secret] = fragment.split('.');
    return [room, secret].every((part) => PeerLink.encode(unpack(part)) === part) ? fragment : '';
  }
  async function credentials(invite) {
    if (!parse(invite)) throw Error('Paste the full invitation from the host.');
    const [, room, secret] = invite.split('.');
    const key = await crypto.subtle.importKey('raw', unpack(secret), { name: 'AES-GCM' }, false, [
      'encrypt',
      'decrypt',
    ]);
    const params = (iv, id, role) => ({
      name: 'AES-GCM',
      iv,
      additionalData: utf8.encode(tag + room + ':' + id + ':' + role),
    });
    return {
      room,
      async seal(id, role, text) {
        const iv = random(12);
        const encrypted = await crypto.subtle.encrypt(params(iv, id, role), key, utf8.encode(text));
        const box = new Uint8Array(12 + encrypted.byteLength);
        box.set(iv);
        box.set(new Uint8Array(encrypted), 12);
        return PeerLink.encode(box);
      },
      async open(id, role, box) {
        const bytes = unpack(box);
        return new TextDecoder().decode(
          await crypto.subtle.decrypt(params(bytes.slice(0, 12), id, role), key, bytes.slice(12))
        );
      },
    };
  }
  async function post(op, fields = {}, keepalive = false) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);
    try {
      const res = await fetch(origin + 'api/invites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        mode: 'cors',
        referrerPolicy: 'no-referrer',
        credentials: 'omit',
        cache: 'no-store',
        redirect: 'error',
        signal: controller.signal,
        keepalive,
        body: JSON.stringify({ op, ...fields }),
      });
      const result = await res.json();
      if (!res.ok)
        throw Object.assign(Error(result.error || 'The invitation service is unavailable.'), {
          status: res.status,
        });
      return result;
    } catch (err) {
      if (err.status) throw err;
      throw Error('Cannot reach Saltline’s invitation service. Check your internet connection.');
    } finally {
      clearTimeout(timeout);
    }
  }

  async function host({ details, accept, onStatus }) {
    const owner = token();
    const room = PeerLink.encode(
      new Uint8Array(await crypto.subtle.digest('SHA-256', utf8.encode('saltline-owner:' + owner)))
    );
    const invite = tag + room + '.' + token();
    const keys = await credentials(invite);
    const auth = { room, owner };
    const requests = new Map();
    let closed = false,
      timer,
      running = false,
      again = false,
      failures = 0,
      seen = Date.now();
    const initial = await post('create', { ...auth, ...details() });
    function close() {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      for (const item of requests.values()) item.link?.close();
      requests.clear();
      post('close', auth, true).catch(() => {});
    }
    async function answer({ id, box }) {
      if (closed || requests.has(id)) return;
      const row = { until: Date.now() + 50000 };
      requests.set(id, row);
      try {
        const offer = await keys.open(id, 'offer', box);
        if (closed) return;
        const link = (row.link = accept());
        let response = 'full';
        if (link) response = await keys.seal(id, 'answer', await link.answer(offer));
        if (closed) return;
        const packet = { ...auth, id, box: response };
        try {
          await post('answer', packet);
        } catch (err) {
          if (err.status && err.status < 500) throw err;
          if (!closed && !link?.open) await post('answer', packet);
        }
        // Open peers now belong to the world and survive link revocation.
        row.link = null;
      } catch {
        if (!row.link?.open) row.link?.close();
        // An individual bad request must not stop other connections.
      }
    }
    async function poll() {
      if (closed) return;
      clearTimeout(timer);
      if (running) {
        again = true;
        return;
      }
      running = true;
      try {
        const data = await post('poll', { ...auth, ...details() });
        if (closed) return;
        failures = 0;
        seen = Date.now();
        for (const [id, row] of requests) if (row.until < seen) requests.delete(id);
        for (const offer of data.offers) answer(offer);
        onStatus(data.unlisted ? 'unlisted' : 'ready');
      } catch (err) {
        if (closed) return;
        if (err.status === 410 || err.status === 403 || Date.now() - seen > 50000) {
          close();
          onStatus('expired');
          return;
        }
        failures++;
        onStatus('retry');
      } finally {
        running = false;
        if (!closed) timer = setTimeout(poll, again ? 0 : Math.min(9000, 2500 * (1 + failures)));
        again = false;
      }
    }
    timer = setTimeout(poll, 2000);
    return { url: origin + '#' + invite, close, refresh: poll, unlisted: initial.unlisted };
  }

  async function connect(raw, link, active) {
    const keys = await credentials(parse(raw));
    const ticket = { room: keys.room, id: token() };
    const box = await keys.seal(ticket.id, 'offer', await link.offer());
    if (!active()) return;
    await post('offer', { ...ticket, box });
    try {
      const deadline = Date.now() + 40000;
      while (active() && Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 1100));
        if (!active()) return;
        let data;
        try {
          data = await post('read', ticket);
        } catch (err) {
          if (err.status && err.status < 500) throw err;
          else continue;
        }
        if (!active()) return;
        if (!data.box) continue;
        if (data.box === 'full') throw Error('This world is full. Try again when a space opens.');
        const reply = await keys.open(ticket.id, 'answer', data.box);
        if (active()) await link.accept(reply);
        return;
      }
      if (active()) throw Error('The host is not responding. Check that the hosting tab is open.');
    } finally {
      post('drop', ticket, true).catch(() => {});
    }
  }
  return { parse, tag, host, connect, search: async () => (await post('search')).games };
})();
