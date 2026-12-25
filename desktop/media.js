// Network side of media search. Runs in the main process so the page never sees an API key and
// downloads work from hosts that do not send CORS headers.
'use strict';
const { app, ipcMain, net, safeStorage, shell, powerSaveBlocker } = require('electron');
const fs = require('fs');
const path = require('path');
const isIP = require('net').isIP;

// Where each engine's key goes, and the only hosts it may ever be sent to.
const KEYED = {
  pexels: { hosts: ['api.pexels.com'], header: (k) => ({ Authorization: k }) },
  unsplash: { hosts: ['api.unsplash.com'], header: (k) => ({ Authorization: 'Client-ID ' + k }) },
  pixabay: { hosts: ['pixabay.com'], param: 'key' },
  freesound: { hosts: ['freesound.org'], param: 'token' },
  giphy: { hosts: ['api.giphy.com'], param: 'api_key' }
};
const OPEN_HOSTS = ['api.openverse.org', 'commons.wikimedia.org', 'archive.org', 'images-api.nasa.gov', 'openaccess-api.clevelandart.org'];
const MAX_BYTES = 1.5e9;

const keyFile = () => path.join(app.getPath('userData'), 'media-keys.json');
function readKeys() { try { return JSON.parse(fs.readFileSync(keyFile(), 'utf8')); } catch { return {}; } }
function getKey(id) {
  const v = readKeys()[id];
  if (!v) return '';
  try { return safeStorage.decryptString(Buffer.from(v, 'base64')); } catch { return ''; }
}
function setKey(id, value) {
  const all = readKeys();
  if (value) {
    if (!safeStorage.isEncryptionAvailable()) throw new Error('This Mac cannot store the key securely right now');
    all[id] = safeStorage.encryptString(value).toString('base64');
  } else delete all[id];
  fs.writeFileSync(keyFile(), JSON.stringify(all), { mode: 0o600 });
}

function publicHttps(raw) {
  const u = new URL(raw);
  const h = u.hostname.replace(/^\[|\]$/g, '');
  if (u.protocol !== 'https:' || u.username || u.password) throw new Error('Only https links are allowed');
  if (isIP(h) || !h.includes('.') || /\.(local|internal|localhost|home|lan)$/i.test(h)) throw new Error('That address is not allowed');
  return u;
}

// Follow redirects by hand so every hop is checked.
async function get(raw, opts, check) {
  let url = raw;
  for (let i = 0; i < 6; i++) {
    const u = publicHttps(url);
    if (check) check(u);
    const r = await net.fetch(u.href, { ...opts, redirect: 'manual', credentials: 'omit' });
    const next = r.status >= 300 && r.status < 400 && r.headers.get('location');
    if (!next) return r;
    url = new URL(next, u).href.replace(/^http:/, 'https:');
  }
  throw new Error('Too many redirects');
}

function register() {
  const running = new Map();
  let blocker = null;
  const own = (e) => { if (!/^file:/.test(e.senderFrame?.url || '')) throw new Error('Not allowed'); };
  const handle = (name, fn) => ipcMain.handle(name, (e, ...a) => { own(e); return fn(e, ...a); });

  handle('media:json', async (_e, { url, engine, id }) => {
    const u = publicHttps(url);
    const spec = engine && KEYED[engine];
    const hosts = spec ? spec.hosts : OPEN_HOSTS;
    let headers = { Accept: 'application/json' };
    if (spec) {
      const key = getKey(engine);
      if (!key) throw new Error('NOKEY');
      if (!hosts.includes(u.hostname)) throw new Error('That address is not allowed');
      if (spec.param) u.searchParams.set(spec.param, key); else headers = { ...headers, ...spec.header(key) };
    }
    const ac = new AbortController();
    running.set(id, ac);
    const timer = setTimeout(() => ac.abort(), 15000);
    try {
      const r = await get(u.href, { headers, signal: ac.signal }, (x) => { if (!hosts.includes(x.hostname)) throw new Error('That address is not allowed'); });
      if (!r.ok) return { status: r.status };
      return { status: r.status, body: await r.json() };
    } finally { clearTimeout(timer); running.delete(id); }
  });

  handle('media:download', async (e, { url, id }) => {
    const ac = new AbortController();
    running.set(id, ac);
    try {
      const r = await get(url, { signal: ac.signal });
      if (!r.ok) throw new Error('The site answered with error ' + r.status);
      const type = (r.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (!/^(video|audio|image)\/|^application\/(octet-stream|ogg)$/.test(type)) throw new Error('That link is not a media file (' + (type || 'unknown type') + ')');
      const total = +r.headers.get('content-length') || 0;
      if (total > MAX_BYTES) throw new Error('That file is too large to import this way');
      const parts = []; let got = 0, last = 0;
      for await (const chunk of r.body) {
        parts.push(chunk); got += chunk.length;
        if (got > MAX_BYTES) { ac.abort(); throw new Error('That file is too large to import this way'); }
        const now = Date.now();
        if (now - last > 100) { last = now; e.sender.send('media:progress', { id, got, total }); }
      }
      return { type, data: new Uint8Array(Buffer.concat(parts)) };
    } finally { running.delete(id); }
  });

  handle('media:cancel', (_e, id) => { running.get(id)?.abort(); });
  handle('media:keys', () => Object.fromEntries(Object.keys(KEYED).map((k) => [k, !!getKey(k)])));
  handle('media:set-key', (_e, { engine, value }) => {
    if (!Object.hasOwn(KEYED, engine)) throw new Error('Unknown engine');
    setKey(engine, String(value || '').trim().slice(0, 400));
  });
  handle('app:open', (_e, url) => { const u = new URL(url); if (u.protocol === 'https:') return shell.openExternal(u.href); });
  // Keep the Mac awake while a video is exporting.
  handle('app:busy', (_e, on) => {
    if (on && blocker === null) blocker = powerSaveBlocker.start('prevent-app-suspension');
    else if (!on && blocker !== null) { powerSaveBlocker.stop(blocker); blocker = null; }
  });
}
module.exports = { register, publicHttps };
