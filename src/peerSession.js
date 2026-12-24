'use strict';

// Each endpoint belongs to a single survivor. Only the local endpoint,
// which never accepts network packets, can start a player-hosted world.
const PeerSession = (() => {
  function attach(server, link, connected, uid, digest, local = false) {
    let joins = 0;
    async function request(route, body) {
      if (!connected() || !body || typeof body !== 'object') throw Error('Session closed.');
      if (route === 'info') {
        return {
          mode: server.mode,
          local,
          running: !!server.world,
          world: server.summary(),
          urls: [],
          lan: [],
        };
      }
      if (route === 'join' && !link.survivor && ++joins <= 12) {
        const key = uid() + uid();
        const proof = {
          key,
          keyHash: await digest(key),
          hash: await digest(typeof body.secret === 'string' ? body.secret : ''),
        };
        if (!connected() || link.survivor) throw Error('Session closed.');
        const reply = server.join({ ...body, host: local, code: '' }, local, proof);
        link.survivor = { id: reply.id, ticket: reply.ticket };
        clearTimeout(link.deadline);
        return reply;
      }
      const auth = link.survivor;
      if (!auth || body.id !== auth.id || body.ticket !== auth.ticket)
        throw Object.assign(Error('Rejoin with an active invitation.'), { status: 410 });
      if (route === 'sync') return server.sync(body);
      if (route === 'leave') {
        server.leave(server.auth(body));
        link.survivor = null;
        if (!local) setTimeout(() => link.close(), 500);
        return { ok: true };
      }
      throw Error('Unknown request.');
    }
    // Keep the local client isolated just like a remote one. In particular
    // inventory previews and drawing must not mutate the server's reply cache.
    if (!local) return request;
    return async (route, body) => structuredClone(await request(route, structuredClone(body)));
  }
  async function backup(data, digest) {
    // Freeze the complete record before the host can process another action.
    const text = JSON.stringify({ meta: data.meta, data: data.data });
    const integrity = await digest(text);
    return text.slice(0, -1) + ',"integrity":"' + integrity + '"}';
  }
  async function restore(file, validate, digest) {
    let raw;
    try {
      raw = JSON.parse(await file.text());
    } catch {
      throw Error('Choose a Saltline shared world backup in JSON format.');
    }
    const record = validate(raw);
    if (raw.integrity !== undefined && raw.integrity !== (await digest(JSON.stringify(record))))
      throw Error('Damaged world file.');
    // A browser host invites each guest directly. Do not carry over a
    // dedicated server's address, invite code or empty-server policy.
    const { id, name, seed, members, owner } = record.meta;
    return { meta: { id, name, seed, members, owner, invite: '' }, data: record.data };
  }
  return { attach, backup, restore };
})();
