// Drives the real app (real window, real files, real input events). Used by run.js.
'use strict';
const { app, BrowserWindow, session } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const nap = (ms) => new Promise((r) => setTimeout(r, ms));

async function launch({ name, out, width = 1440, height = 900, url = 'index.html', query = {}, profile }) {
  const prof = profile || fs.mkdtempSync(path.join(os.tmpdir(), `amiyo-e2e-${name}-`));
  app.setPath('userData', prof);
  app.on('window-all-closed', () => {});
  await app.whenReady();
  require(path.join(ROOT, 'desktop', 'media.js')).register();
  require(path.join(ROOT, 'desktop', 'ask.js')).register();
  const preload = path.join(ROOT, 'preload.js');
  const win = new BrowserWindow({
    width, height, useContentSize: true, show: true,
    webPreferences: {
      contextIsolation: true, sandbox: true, backgroundThrottling: false,
      ...(fs.existsSync(preload) ? { preload } : {})
    }
  });
  const wc = win.webContents;
  const errors = [];
  wc.on('console-message', (e) => {
    if (e.level === 'error') errors.push(`${e.message.slice(0, 240)} @${(e.sourceId || '').split('/').pop()}:${e.lineNumber}`);
  });
  wc.on('render-process-gone', (_e, d) => errors.push('RENDERER GONE ' + d.reason));
  const downloads = [];
  session.defaultSession.on('will-download', (_e, item) => {
    const p = path.join(out, `${name}-${item.getFilename()}`);
    item.setSavePath(p);
    item.once('done', (_x, state) => downloads.push({ path: p, state }));
  });
  await wc.session.clearCache();
  await win.loadFile(path.join(ROOT, url), { query });
  wc.debugger.attach('1.3');
  const t = {
    win, wc, errors, downloads, nap, prof,
    js: (code) => wc.executeJavaScript(`(async()=>{${code}\n})()`, true),
    async until(expr, ms = 10000, label) {
      const end = Date.now() + ms;
      while (Date.now() < end) { if (await t.js(`return !!(${expr})`).catch(() => false)) return true; await nap(50); }
      throw new Error('timed out waiting for ' + (label || expr));
    },
    ready: () => t.until('window.__amiyoBooted && !document.getElementById("amBoot")', 20000, 'editor boot'),
    async calm() {
      await t.js(`document.querySelectorAll('button').forEach(b=>{const s=b.textContent.trim();if(/^(Skip|Got it|Not now|No thanks)$/i.test(s)&&b.offsetParent)b.click()})`);
      await nap(150);
    },
    async importFiles(files) {
      const { root } = await wc.debugger.sendCommand('DOM.getDocument');
      const { nodeId } = await wc.debugger.sendCommand('DOM.querySelector', { nodeId: root.nodeId, selector: '#fileInput' });
      const n = await t.js('return Object.keys(project.assets).length');
      await wc.debugger.sendCommand('DOM.setFileInputFiles', { nodeId, files });
      await t.until(`Object.keys(project.assets).length>=${n + files.length}`, 20000, 'import');
      await nap(400);
    },
    mouse: (type, x, y, o = {}) => wc.sendInputEvent({ type, x: Math.round(x), y: Math.round(y), button: 'left', clickCount: 1, ...o }),
    async click(x, y) { t.mouse('mouseMove', x, y); t.mouse('mouseDown', x, y); t.mouse('mouseUp', x, y); await nap(120); },
    async drag(x1, y1, x2, y2, steps = 12) {
      t.mouse('mouseMove', x1, y1); t.mouse('mouseDown', x1, y1);
      for (let i = 1; i <= steps; i++) { t.mouse('mouseMove', x1 + (x2 - x1) * i / steps, y1 + (y2 - y1) * i / steps, { modifiers: ['leftButtonDown'] }); await nap(12); }
      t.mouse('mouseUp', x2, y2); await nap(250);
    },
    async key(keyCode, modifiers = []) {
      wc.sendInputEvent({ type: 'keyDown', keyCode, modifiers });
      if (keyCode.length === 1 && !modifiers.length) wc.sendInputEvent({ type: 'char', keyCode });
      wc.sendInputEvent({ type: 'keyUp', keyCode, modifiers }); await nap(150);
    },
    rect: (sel) => t.js(`const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}`),
    async shot(n) { fs.writeFileSync(path.join(out, `${name}-${n}.png`), (await wc.capturePage()).resize({ width }).toPNG()); },
    // Frame pacing over `ms`: what the person actually feels.
    frames: (ms) => t.js(`return await new Promise(r=>{const g=[];let last=performance.now();const s=last;function f(n){g.push(n-last);last=n;n-s<${ms}?requestAnimationFrame(f):(g.sort((a,b)=>a-b),r({fps:+(g.length/((last-s)/1000)).toFixed(1),p95:+g[Math.floor(g.length*.95)].toFixed(1),worst:+g[g.length-1].toFixed(1),slow:g.filter(x=>x>34).length}))}requestAnimationFrame(f)})`),
    pixels: () => t.js(`const c=document.getElementById('previewCanvas');const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let s=0,h=0;for(let i=0;i<d.length;i+=404){s+=d[i]+d[i+1]+d[i+2];h=(h*31+d[i]+d[i+1]*3+d[i+2]*7)|0}return {mean:s/(d.length/404)/3,hash:h}`)
  };
  return t;
}
module.exports = { launch, nap, ROOT };
