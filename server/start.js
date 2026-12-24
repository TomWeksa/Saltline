#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { storage } = require('./backup');
const { Admin, access } = require('./admin');
const { gzip } = require('node:zlib');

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
  --launch           Open the management page or host lobby
  --port 8731        HTTP port
  --bind 0.0.0.0     Listening IPv4 address
  --name "Harbour"   New dedicated world name
  --seed 12345       New dedicated world seed
  --open             Dedicated world without an invite code
  --lan              Announce on local networks (default on all interfaces)
  --no-lan           Disable discovery and announcements
Use SALTLINE_CODE for a fixed dedicated invite or keep the random code.
Set SALTLINE_HOME to move the storage directory. Ctrl+C saves and closes.`;
function localControl(req) {
  return (
    loopback(req.socket.remoteAddress) &&
    /^(?:localhost|127\.0\.0\.1)(?::[0-9]+)?$/.test(req.headers.host) &&
    !Object.keys(req.headers).some((k) => k === 'forwarded' || k.startsWith('x-forwarded-'))
  );
}
function panelFile(req, res, enabled) {
  if (!enabled || !localControl(req) || !['GET', 'HEAD'].includes(req.method))
    return res.writeHead(404).end();
  const file = new Map([
    ['/admin', 'index.html'],
    ['/admin/', 'index.html'],
    ['/admin/panel.css', 'panel.css'],
    ['/admin/panel.js', 'panel.js'],
  ]).get(req.url.split('?')[0]);
  if (!file) return res.writeHead(404).end();
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:"
  );
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', types[path.extname(file)] + '; charset=utf-8');
  fs.readFile(path.join(__dirname, 'panel', file), (err, body) =>
    err ? res.writeHead(404).end() : res.end(body)
  );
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
function httpGame({ getSession, nearby, urls, mode, getAdmin = () => null, shutdown }) {
  const attempts = new Map();
  return http.createServer({ requestTimeout: 10000, headersTimeout: 8000 }, async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    const admin = mode === 'dedicated' ? getAdmin() : null;
    if (req.url.startsWith('/admin')) return panelFile(req, res, admin);
    if (!req.url.startsWith('/api/')) return staticFile(req, res);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json');
    try {
      const body = await read(req),
        session = getSession();
      const ip = req.socket.remoteAddress;
      const local = localControl(req);
      let result;
      switch (req.url) {
        case '/api/admin':
          check(admin && local, 'Open the management page on the server computer.', 403);
          result = admin.run(body);
          if (body.op === 'download')
            res.setHeader('Content-Disposition', 'attachment; filename="saltline-backup.json"');
          if (body.op === 'stop') res.once('finish', () => setImmediate(shutdown));
          break;
        case '/api/info':
          result = {
            mode,
            local,
            admin: !!admin && local,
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
      res.writeHead(error.status || 500).end(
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
  const file = storage(o.world || (mode === 'host' ? 'home' : 'harbour'));
  const policy =
    mode === 'dedicated' ? access(file, o.open ? '' : process.env.SALTLINE_CODE || undefined) : null;
  const code = policy?.code;
  const { World } = require('./world');
  const { Tales } = require('./model');
  const execute = require('./commands');
  let lan, session, timer, admin;
  const urls = () => [
    ...(session?.meta?.preferred ? [session.meta.preferred] : []),
    ...(bind === '0.0.0.0' ? addresses(port) : []),
    ...(lan?.hostname ? ['http://' + lan.hostname + ':' + port] : []),
  ];
  const server = httpGame({
    getSession: () => session,
    nearby: () => lan,
    urls,
    mode,
    getAdmin: () => admin,
    shutdown: () => stop(),
  });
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
    if (policy)
      admin = new Admin({
        getSession: () => session,
        replace: (next) => {
          session = next;
        },
        file,
        urls,
        access: policy,
        place: (g) => Tales.sites[g.site]?.[0] || 'On the coast',
      });
    if (file.recovery) console.warn(file.recovery);
    if (discover)
      lan = startLan({
        port,
        mdns: true,
        advertise: () => (session.world ? session.summary() : null),
        warn: console.warn,
      });
    console.log('Saltline · ' + mode + ' · ' + file.file);
    console.log('Open http://' + (local ? '127.0.0.1' : bind) + ':' + port + '/');
    if (local && policy) console.log('Manage http://127.0.0.1:' + port + '/admin');
    if (bind === '0.0.0.0') for (const url of urls()) console.log('Join on Wi-Fi  ' + url + '/');
    if (mode === 'dedicated')
      console.log(code ? 'Invite code  ' + code : 'Open world · Anyone with access can join.');
    timer = setInterval(() => session.pulse(), 100);
    if (o.launch && local) {
      const url = 'http://127.0.0.1:' + port + (policy ? '/admin' : '/');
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
    server.close();
    server.closeAllConnections();
    session?.flush();
    if (lan) lan.close(() => process.exit(0));
    else process.exit(0);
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
