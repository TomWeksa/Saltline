'use strict';
const fs = require('node:fs');
const { Session, check, label } = require('./session');
const { lock } = require('./identity');
const { randomBytes } = require('node:crypto');

function preferredURL(value) {
  if (!value) return '';
  check(typeof value === 'string' && value.length <= 256, 'Enter a short home address.');
  let url;
  const full = value.includes('://');
  try {
    url = new URL(full ? value : 'http://' + value);
    if (!full && !url.port && !/:\d+\/?$/.test(value)) url.port = '8731';
  } catch {}
  check(
    url &&
      url.port !== '0' &&
      ['http:', 'https:'].includes(url.protocol) &&
      !url.username &&
      !url.password &&
      url.pathname === '/' &&
      !url.search &&
      !url.hash &&
      !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname),
    'Use a join address without a password, path or query.'
  );
  return url.origin;
}
function inviteCode(value) {
  check(
    typeof value === 'string' &&
      (!value || (value.length >= 4 && value.length <= 64)) &&
      !/[\r\n]/.test(value),
    'Use 4 to 64 characters, or leave the code empty for an open world.'
  );
  return value;
}
// A fixed or remembered code belongs to this installation. Never include
// the plaintext code in a backup, discovery announcement or ordinary /info.
function access(file, override) {
  const location = file.file + '.access';
  const code =
    override ??
    (fs.existsSync(location)
      ? JSON.parse(fs.readFileSync(location, 'utf8')).code
      : randomBytes(6).toString('hex'));
  const config = {
    code: inviteCode(code),
    fixed: override != null,
    set(next) {
      inviteCode(next);
      if (this.fixed) {
        check(next === this.code, 'This code is set at launch.');
        return;
      }
      const tmp = location + '.' + process.pid + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify({ code: next }), { mode: 0o600 });
      fs.renameSync(tmp, location);
      this.code = next;
    },
  };
  if (!config.fixed && !fs.existsSync(location)) config.set(config.code);
  return config;
}
function snapshot(session) {
  return { meta: structuredClone(session.meta), data: session.world.dump() };
}
class Admin {
  constructor({ getSession, replace, file, urls, access, place }) {
    Object.assign(this, { getSession, replace, file, urls, access, place });
    this.started = Date.now();
    this.events = [];
    this.audit = (text) => {
      this.events.unshift({ text, time: Date.now() });
      this.events.length = Math.min(80, this.events.length);
    };
    this.getSession().audit = this.audit;
    this.audit(file.recovery || 'Dedicated server started.');
  }
  status() {
    const game = this.getSession();
    const sky = game.world.coast?.climate();
    return {
      world: game.summary(),
      time: game.world.time,
      weather: sky?.weather,
      season: sky?.name,
      players: game
        .roster()
        .map(({ id, name, host, state }) => ({
          id,
          name,
          host,
          state,
          place: game.world.run(id, this.place),
        })),
      uptime: Math.floor((Date.now() - this.started) / 1000),
      lastSave: game.savedAt,
      size: fs.statSync(this.file.file).size,
      preferred: game.meta.preferred || '',
      emptyRuns: !!game.meta.emptyRuns,
      paused: game.paused,
      urls: this.urls(),
      code: this.access.code,
      codeFixed: this.access.fixed,
      backups: this.file.list(),
      log: this.events,
      recovery: this.file.recovery || '',
      vote: game.vote
        ? { ...game.vote, yes: [...game.clients.values()].filter((c) => c.rest).map((c) => c.id) }
        : null,
    };
  }
  restore(id) {
    const current = this.getSession();
    const previous = this.file.read(id);
    check(previous.meta.id === current.meta.id, 'This backup belongs to another world.');
    // Fully load and serialise a candidate before changing the live server.
    // Keep current local settings, including the invite policy.
    const { name, preferred, emptyRuns } = current.meta;
    Object.assign(previous.meta, { name, preferred, emptyRuns });
    let data;
    const next = new Session({
      mode: 'dedicated',
      World: current.World,
      execute: current.execute,
      stored: previous,
      code: this.access.code,
      save: (value) => {
        data = value;
      },
    });
    this.file.backup(snapshot(current));
    this.file.save(data);
    next.save = current.save;
    next.paused = current.paused;
    next.audit = this.audit;
    this.replace(next);
    this.audit('Restored a backup. The previous world was backed up and players must rejoin.');
  }
  run(body) {
    const game = this.getSession();
    const { op, id } = body;
    switch (op) {
      case 'status':
        break;
      case 'settings': {
        const name = label(body.name, 48);
        const code = inviteCode(body.code);
        const preferred = preferredURL(body.preferred);
        check(typeof body.emptyRuns === 'boolean', 'Choose how the empty world runs.');
        const invite = code === this.access.code ? game.meta.invite : code ? lock(code, game.meta.id) : '';
        this.access.set(code);
        Object.assign(game.meta, { name, preferred, invite, emptyRuns: body.emptyRuns });
        game.changed();
        game.flush();
        this.audit('World settings saved.');
        break;
      }
      case 'kick': {
        const who = game.clients.get(id);
        check(who, 'The player has already left.');
        game.leave(who);
        this.audit('Disconnected ' + who.name + '.');
        break;
      }
      case 'pause':
        check(typeof body.value === 'boolean', 'Choose pause or resume.');
        game.endRest('The host cancelled the rest.');
        game.paused = body.value;
        game.next = game.now() + 3750;
        game.flush();
        this.audit(game.paused ? 'World paused.' : 'World resumed.');
        break;
      case 'backup':
        this.file.backup(snapshot(game));
        this.audit('Manual backup created.');
        break;
      case 'save':
        game.changed();
        game.flush();
        this.audit('World saved.');
        break;
      case 'restore':
        check(typeof id === 'string', 'Choose a backup.');
        this.restore(id);
        break;
      case 'download':
        return id ? this.file.read(id) : snapshot(game);
      case 'stop':
        game.paused = true;
        game.changed();
        game.flush();
        return { ok: true };
      default:
        check(false, 'Unknown management action.', 400);
    }
    return this.status();
  }
}
module.exports = { Admin, access, preferredURL };
