'use strict';
/* Finished files: saved straight into the chosen folder (Downloads until changed), so a long export never ends at a dialog nobody is there to answer. */
const { app, dialog, ipcMain, session, shell, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

const settings = () => path.join(app.getPath('userData'), 'export.json');
const MEDIA = /\.(mp4|webm|mov|gif|png|jpe?g|webp|wav|mp3|m4a|srt|zip)$/i;

function isFolder(d) { try { fs.accessSync(d, fs.constants.W_OK); return fs.statSync(d).isDirectory(); } catch { return false; } }
function folder() {
  try { const d = JSON.parse(fs.readFileSync(settings(), 'utf8')).dir; if (typeof d === 'string' && isFolder(d)) return d; } catch { /* not chosen yet */ }
  return app.getPath('downloads');
}
function freeName(dir, name, taken) {
  const safe = path.basename(name).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').replace(/^\.+/, '') || 'Untitled';
  const ext = path.extname(safe), base = safe.slice(0, safe.length - ext.length);
  for (let n = 1; ; n++) { const p = path.join(dir, n === 1 ? safe : `${base} (${n})${ext}`); if (!taken.has(p) && !fs.existsSync(p)) return p; }
}
const about = () => { const dir = folder(); return { dir, name: path.basename(dir), isDefault: dir === app.getPath('downloads') }; };

function register() {
  const saved = new Set(), writing = new Set();
  const own = (e) => { if (!/^file:/.test(e.senderFrame?.url || '')) throw new Error('Not allowed'); };
  const handle = (name, fn) => ipcMain.handle(name, (e, ...a) => { own(e); return fn(e, ...a); });

  session.defaultSession.on('will-download', (_e, item, wc) => {
    if (!/^(blob|data):/.test(item.getURL())) { item.cancel(); return; } // only files the editor made itself
    const p = freeName(folder(), item.getFilename(), writing);
    writing.add(p); item.setSavePath(p);
    item.once('done', (_x, state) => {
      writing.delete(p); const ok = state === 'completed'; if (ok) saved.add(p);
      if (!wc.isDestroyed()) wc.send('files:saved', { ok, path: p, name: path.basename(p), folder: path.basename(path.dirname(p)) });
    });
  });
  handle('files:folder', async (e, act) => {
    if (act === 'pick') {
      const r = await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender), { title: 'Save exports to', buttonLabel: 'Choose', defaultPath: folder(), properties: ['openDirectory', 'createDirectory'] });
      if (!r.canceled && r.filePaths[0]) {
        if (!isFolder(r.filePaths[0])) throw new Error('That folder cannot be written to');
        fs.writeFileSync(settings(), JSON.stringify({ dir: r.filePaths[0] }));
      }
    } else if (act === 'reset') fs.rmSync(settings(), { force: true });
    return about();
  });
  // Only files this app saved since it started can be shown or opened.
  handle('files:show', (_e, p) => { if (!saved.has(p) || !fs.existsSync(p)) return false; shell.showItemInFolder(p); return true; });
  handle('files:open', async (_e, p) => (saved.has(p) && MEDIA.test(p) && fs.existsSync(p) ? !(await shell.openPath(p)) : false));
}
module.exports = { register, freeName };
