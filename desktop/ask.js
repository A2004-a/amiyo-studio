'use strict';
/* The small question window behind window.prompt(). Electron has no prompt() of its own, so every tool that asked for a name, a time or a number failed. */
const { BrowserWindow, ipcMain } = require('electron');
const path = require('path');

const cut = (s, n) => String(s == null ? '' : s).slice(0, n);
function ask(parent, message, value) {
  return new Promise((resolve) => {
    let answer = null;
    const w = new BrowserWindow({
      parent, modal: true, show: false, width: 440, height: 190, useContentSize: true, resizable: false, minimizable: false, maximizable: false, fullscreenable: false,
      title: 'Amiyo Studio', backgroundColor: '#17181c', autoHideMenuBar: true,
      // Its own session, so its own process: the editor is paused while it waits for the answer.
      webPreferences: { preload: path.join(__dirname, 'ask-preload.js'), partition: 'ask', contextIsolation: true, nodeIntegration: false, sandbox: true }
    });
    const wc = w.webContents;
    wc.setWindowOpenHandler(() => ({ action: 'deny' }));
    wc.on('will-navigate', (e) => e.preventDefault());
    wc.on('render-process-gone', () => { if (!w.isDestroyed()) w.destroy(); });
    wc.ipc.handle('ask:get', () => ({ message, value }));
    wc.ipc.on('ask:size', (_e, h) => { if (w.isDestroyed()) return; w.setContentSize(440, Math.max(130, Math.min(560, Math.ceil(+h) || 190))); w.show(); w.focus(); });
    wc.ipc.on('ask:done', (_e, v) => { answer = v === null ? null : cut(v, 20000); if (!w.isDestroyed()) w.close(); });
    w.on('closed', () => resolve(answer));
    w.loadFile(path.join(__dirname, 'ask.html')).catch(() => { if (!w.isDestroyed()) w.destroy(); });
  });
}
function register() {
  ipcMain.on('app:ask', (e, message, value) => {
    const parent = BrowserWindow.fromWebContents(e.sender);
    if (!parent || !/^file:/.test(e.senderFrame?.url || '')) { e.returnValue = null; return; }
    ask(parent, cut(message, 4000), cut(value, 20000)).then((v) => { e.returnValue = v; }, () => { e.returnValue = null; });
  });
}
module.exports = { register };
