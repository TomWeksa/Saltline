// Package the already-built portable HTML and the invitation API together.
// Run with node signal/site.mjs [path/to/Saltline.html] after build.py.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
const page = readFileSync(process.argv[2] || 'dist/Saltline.html', 'utf8');
const worker = readFileSync(new URL('./worker.mjs', import.meta.url), 'utf8');
if (
  !page.startsWith('<!doctype html>') ||
  !page.includes('const SaltlineInvites =') ||
  !worker.includes('export default {')
)
  throw Error('Build the portable game and invitation service first.');
const output =
  worker.replace('export default {', 'const service = {') +
  '\n' +
  'const page=' +
  JSON.stringify(page) +
  ';\n' +
  'const etag=' +
  JSON.stringify('"' + createHash('sha256').update(page).digest('hex') + '"') +
  ';\n' +
  'export default {fetch:' +
  serve.toString() +
  '};\n';

function serve(request, env, ctx) {
  const path = new URL(request.url).pathname;
  if (path === '/api/invites') return service.fetch(request, env, ctx);
  if (!['/', '/index.html', '/Saltline.html'].includes(path))
    return new Response('Not found', { status: 404 });
  if (!['HEAD', 'GET'].includes(request.method))
    return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
  const headers = {
    'Content-Type': 'text/html; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-cache',
    'Referrer-Policy': 'no-referrer',
    ETag: etag,
  };
  if (path === '/Saltline.html') headers['Content-Disposition'] = 'attachment; filename="Saltline.html"';
  if (request.headers.get('If-None-Match') === etag) return new Response(null, { status: 304, headers });
  return new Response(request.method === 'HEAD' ? null : page, { headers });
}

mkdirSync('dist/server', { recursive: true });
writeFileSync('dist/server/index.js', output);
