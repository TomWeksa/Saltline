#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { randomBytes } = require('node:crypto');
const { gzip } = require('node:zlib');
const { homedir } = require('node:os');
const { parseArgs } = require('node:util');
const { Session, check } = require('./session');
const { startLan, addresses } = require('./lan');
const root = path.join(__dirname, '..');
const types = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.ttf': 'font/ttf',
  '.html': 'text/html',
};
const help = `Saltline  |  Shared worlds
  node server/start.js host          Open your world while you play or browse Wi-Fi
  node server/start.js dedicated     Run without an owner being online
Options
  --world home       Save slot inside ~/.saltline/worlds
  --launch           Open the local lobby in your browser
  --port 8731        HTTP port
  --bind 0.0.0.0     Listening IPv4 address
  --name "Harbour"   New dedicated world name
  --seed 12345       New dedicated world seed
  --open             Dedicated world without an invite code
  --lan              Announce on local networks (default on all interfaces)
  --no-lan           Disable discovery and announcements
Use SALTLINE_CODE for a fixed dedicated invite or keep the random code.
Set SALTLINE_HOME to move the storage directory. Ctrl+C saves and closes.`;
function storage(slot) {
  check(/^[a-zA-Z0-9_-]{1,48}$/.test(slot), 'World slots use letters, numbers, underscores and hyphens.');
  const dir = path.resolve(process.env.SALTLINE_HOME || path.join(homedir(), '.saltline'), 'worlds');
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const file = path.join(dir, slot + '.json'),
    lock = file + '.lock';
  try {
    fs.writeFileSync(lock, String(process.pid), { flag: 'wx', mode: 0o600 });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    throw Error(
      'World already in use. If the process stopped unexpectedly, confirm it is closed before deleting ' +
        lock
    );
  }
  const close = () => fs.rmSync(lock, { force: true });
  process.once('exit', close);
  const stored = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
  if (stored)
    check(
      stored.data?.format === 'saltline-coop-1' && stored.meta?.members,
      'Unrecognised world file. Refusing to overwrite it.'
    );
  return {
    file,
    stored,
    save(data) {
      const tmp = file + '.' + process.pid + '.tmp';
      const fd = fs.openSync(tmp, 'w', 0o600);
      try {
        fs.writeFileSync(fd, JSON.stringify(data));
        fs.fsyncSync(fd);
      } finally {
        fs.closeSync(fd);
      }
      fs.renameSync(tmp, file);
    },
  };
}
function staticFile(req, res) {
  if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405).end();
  const route = req.url.split('?')[0];
  const file = route === '/' ? '/index.html' : route;
  if (
    file !== '/index.html' &&
    !/^\/(?:src\/[a-zA-Z0-9_-]+\.(?:js|css)|assets\/[a-zA-Z0-9_-]+\.(?:png|ttf))$/.test(file)
  )
    return res.writeHead(404).end();
  fs.readFile(path.join(root, file), (err, data) => {
    if (err) return res.writeHead(404).end();
    if (file === '/index.html') data = data.toString().replace('<html ', '<html data-coop ');
    res.setHeader('Content-Type', types[path.extname(file)]);
    res.setHeader('Cache-Control', 'no-cache');
    res.end(data);
  });
}
const loopback = (ip) => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(ip);
async function read(req) {
  check(
    req.method === 'POST' && req.headers['content-type'] === 'application/json',
    'Use the Saltline client.',
    403
  );
  const host = req.headers.host;
  check(
    ['http://' + host, 'https://' + host].includes(req.headers.origin),
    'Open the game from this server.',
    403
  );
  let length = 0;
  const chunks = [];
  for await (const chunk of req) {
    length += chunk.length;
    check(length <= 16384, 'Request too large.', 413);
    chunks.push(chunk);
  }
  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks));
  } catch {}
  check(body && typeof body === 'object' && !Array.isArray(body), 'Invalid request.');
  return body;
}
function httpGame({ getSession, nearby, urls, mode }) {
  const attempts = new Map();
  return http.createServer({ requestTimeout: 10000, headersTimeout: 8000 }, async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    if (!req.url.startsWith('/api/')) return staticFile(req, res);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json');
    try {
      const body = await read(req),
        session = getSession();
      const ip = req.socket.remoteAddress;
      const local =
        loopback(ip) &&
        /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host) &&
        !Object.keys(req.headers).some((key) => key === 'forwarded' || key.startsWith('x-forwarded-'));
      let result;
      switch (req.url) {
        case '/api/info':
          result = {
            mode,
            local,
            running: !!session.world,
            world: session.summary(),
            urls: local ? urls() : [],
            lan: local ? nearby()?.list() || [] : [],
          };
          break;
        case '/api/join': {
          const now = Date.now();
          for (const [addr, entry] of attempts) if (entry.until < now) attempts.delete(addr);
          if (!attempts.has(ip)) attempts.set(ip, { n: 0, until: now + 60000 });
          check(++attempts.get(ip).n <= 20, 'Too many attempts. Try in a minute.', 429);
          result = session.join(body, local);
          break;
        }
        case '/api/sync':
          result = session.sync(body);
          break;
        case '/api/leave':
          session.leave(session.auth(body));
          result = { ok: true };
          break;
        default:
          check(false, 'Unknown request.', 404);
      }
      const data = JSON.stringify(result);
      if (data.length >= 1200 && /\bgzip\b/.test(req.headers['accept-encoding'])) {
        gzip(data, { level: 2 }, (err, bytes) => {
          if (!err) res.setHeader('Content-Encoding', 'gzip');
          res.end(err ? data : bytes);
        });
      } else res.end(data);
    } catch (error) {
      if (!error.status) console.error(error);
      res
        .writeHead(error.status || 500)
        .end(
          JSON.stringify({
            error: error.status
              ? error.message
              : 'The server could not complete the action. Check the host terminal.',
          })
        );
    }
  });
}
function main() {
  const {
    values: o,
    positionals: [mode, ...extra],
  } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: 'boolean' },
      launch: { type: 'boolean' },
      world: { type: 'string' },
      name: { type: 'string' },
      seed: { type: 'string' },
      port: { type: 'string' },
      bind: { type: 'string' },
      open: { type: 'boolean' },
      lan: { type: 'boolean' },
      'no-lan': { type: 'boolean' },
    },
  });
  if (o.help || !mode) return console.log(help);
  check(!extra.length && ['host', 'dedicated'].includes(mode), help);
  const bind = o.bind || '0.0.0.0',
    port = Number(o.port || 8731);
  check(
    require('node:net').isIPv4(bind) && Number.isInteger(port) && port > 0 && port < 65536,
    'Use an IPv4 address and a valid port.'
  );
  const local = bind === '0.0.0.0' || bind === '127.0.0.1';
  check(local || mode !== 'host', 'Host mode needs access on 127.0.0.1.');
  const discover = bind === '0.0.0.0' && !o['no-lan'];
  const code = o.open ? '' : process.env.SALTLINE_CODE || randomBytes(6).toString('hex');
  check(!code || (code.length >= 4 && code.length <= 64), 'Use a 4–64 character code.');
  const file = storage(o.world || (mode === 'host' ? 'home' : 'harbour'));
  const { World } = require('./world');
  const execute = require('./commands');
  let lan, session, timer;
  const urls = () => [
    ...(bind === '0.0.0.0' ? addresses(port) : []),
    ...(lan?.hostname ? ['http://' + lan.hostname + ':' + port] : []),
  ];
  const server = httpGame({ getSession: () => session, nearby: () => lan, urls, mode });
  server.on('error', (error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
  server.listen(port, bind, () => {
    session = new Session({
      ...file,
      mode,
      World,
      execute,
      code,
      name: o.name || 'Harbour',
      seed: o.seed == null ? null : Number(o.seed),
    });
    if (discover)
      lan = startLan({
        port,
        mdns: true,
        advertise: () => (session.world ? session.summary() : null),
        warn: console.warn,
      });
    console.log('Saltline · ' + mode + ' · ' + file.file);
    console.log('Open http://' + (local ? '127.0.0.1' : bind) + ':' + port + '/');
    if (bind === '0.0.0.0') for (const url of urls()) console.log('Join on Wi-Fi  ' + url + '/');
    if (mode === 'dedicated')
      console.log(code ? 'Invite code  ' + code : 'Open world · Anyone with access can join.');
    timer = setInterval(() => session.pulse(), 100);
    if (o.launch && local) {
      const url = 'http://127.0.0.1:' + port + '/';
      const [app, ...args] =
        process.platform === 'win32'
          ? ['rundll32.exe', 'url.dll,FileProtocolHandler']
          : process.platform === 'darwin'
            ? ['open']
            : ['xdg-open'];
      const child = require('node:child_process').spawn(app, [...args, url], {
        detached: true,
        stdio: 'ignore',
      });
      child.on('error', () => console.log('Open your browser at ' + url));
      child.unref();
    }
  });
  const stop = () => {
    clearInterval(timer);
    lan?.close();
    server.close();
    server.closeAllConnections();
    session?.flush();
    process.exit(0);
  };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}
if (require.main === module)
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
module.exports = { httpGame, storage };
