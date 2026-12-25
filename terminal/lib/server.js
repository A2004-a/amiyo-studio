'use strict';
// A small web server for the browser version. It serves the editor's own files and nothing else in the folder.
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { root, pkg } = require('./paths');
const FILES = new Set(['index.html', 'editor.html', 'sw.js', 'manifest.webmanifest', 'favicon.ico']), FOLDERS = ['css', 'js', 'assets'];
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webp': 'image/webp', '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };

/* a web address -> a file of the editor, or null */
function locate(url) {
  let p; try { p = decodeURIComponent(url.split(/[?#]/)[0]); } catch { return null; }
  if (p.includes('\0') || p.includes('\\')) return null;
  const parts = p.split('/').filter(Boolean); if (!parts.length) parts.push('index.html');
  if (parts.some((s) => s.startsWith('.')) || !(parts.length === 1 ? FILES.has(parts[0]) : FOLDERS.includes(parts[0]))) return null;
  return path.join(root, ...parts);
}
function answer(req, res) {
  const say = (code, text) => { res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8', 'X-Amiyo-Studio': pkg.version }); res.end(req.method === 'HEAD' ? undefined : text); };
  if (req.method !== 'GET' && req.method !== 'HEAD') return say(405, 'Not allowed');
  const file = locate(req.url); if (!file) return say(404, 'Not found');
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return say(404, 'Not found');
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', 'X-Amiyo-Studio': pkg.version });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  });
}
/* is the thing on this port already Amiyo Studio, and the same version? */
const isOurs = (port) => fetch(`http://127.0.0.1:${port}/`, { method: 'HEAD', signal: AbortSignal.timeout(1500) }).then((r) => r.headers.get('x-amiyo-studio') === pkg.version, () => false);

function listen(port, host) {
  return new Promise((done, bad) => { const s = http.createServer(answer); s.once('error', bad); s.listen(port, host, () => { s.off('error', bad); s.on('error', () => {}); done(s); }); });
}
/* the port asked for, or the next free one; { running: true } when Amiyo Studio already answers there */
async function start(port, { network = false, exact = false } = {}) {
  const host = network ? '0.0.0.0' : '127.0.0.1';
  for (let p = port; p < Math.min(port + 20, 65536); p++) {
    try { return { server: await listen(p, host), port: p }; } catch (e) {
      if (e.code === 'EACCES') throw Object.assign(new Error(`Port ${p} is reserved by the system.`), { hint: 'Pick one above 1024: amiyo web -p 8080' });
      if (e.code !== 'EADDRINUSE') throw e;
      if (!network && await isOurs(p)) return { running: true, port: p };
      if (exact) throw Object.assign(new Error(`Port ${p} is used by another program.`), { hint: `Try another one: amiyo web -p ${p + 1}` });
    }
  }
  throw new Error(`No free port between ${port} and ${port + 19}.`);
}
module.exports = { start, locate };
