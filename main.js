'use strict';
const { app, BrowserWindow, shell, Menu, screen, session } = require('electron');
const fs = require('fs');
const path = require('path');
const media = require('./desktop/media');
const files = require('./desktop/files');
const ask = require('./desktop/ask');

const MAC = process.platform === 'darwin';
const PAGE = path.join(__dirname, 'index.html');
let win = null;

if (!app.requestSingleInstanceLock()) app.quit();
app.setAboutPanelOptions({ applicationName: 'Amiyo Studio', applicationVersion: app.getVersion(), copyright: 'MIT License' });

/* ---- window size and position, remembered between launches ---- */
const boundsFile = () => path.join(app.getPath('userData'), 'window.json');
function savedBounds() {
  try {
    const b = JSON.parse(fs.readFileSync(boundsFile(), 'utf8'));
    const a = screen.getDisplayMatching(b).workArea;
    const seen = b.x < a.x + a.width - 80 && b.x + b.width > a.x + 80 && b.y >= a.y - 10 && b.y < a.y + a.height - 80;
    if (b.width >= 1024 && b.height >= 640 && seen) return b;
  } catch { /* first launch */ }
  const a = screen.getPrimaryDisplay().workArea;
  return { width: Math.min(1680, Math.round(a.width * 0.94)), height: Math.min(1050, Math.round(a.height * 0.96)) };
}

function createWindow() {
  win = new BrowserWindow({
    ...savedBounds(),
    minWidth: 1024,
    minHeight: 640,
    show: false,
    backgroundColor: '#0e0f12',
    title: 'Amiyo Studio',
    ...(MAC ? { titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 12, y: 8 } } : { icon: path.join(__dirname, 'build', 'icon.png') }),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false // exports keep full speed when another app is in front
    }
  });
  win.once('ready-to-show', () => win.show());
  win.on('close', () => { try { fs.writeFileSync(boundsFile(), JSON.stringify(win.getNormalBounds())); } catch { /* not critical */ } });
  win.on('closed', () => { win = null; });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  // A file dropped outside a drop zone must never replace the editor.
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file:') || !url.split(/[?#]/)[0].endsWith('index.html')) e.preventDefault(); });
  win.loadFile(PAGE);
}

function menu() {
  const cmd = (label, command, accelerator) => ({ label, accelerator, click: () => win?.webContents.send('app:command', command) });
  const sep = { type: 'separator' };
  return Menu.buildFromTemplate([
    ...(MAC ? [{
      label: 'Amiyo Studio',
      submenu: [{ role: 'about' }, sep, cmd('Settings…', 'settings', 'Cmd+,'), sep, { role: 'services' }, sep,
        { role: 'hide' }, { role: 'hideOthers' }, { role: 'unhide' }, sep, { role: 'quit' }]
    }] : []),
    { label: 'File', submenu: [cmd('New Project…', 'new', 'CmdOrCtrl+N'), cmd('Open Project…', 'open', 'CmdOrCtrl+O'), cmd('Save Project File', 'save', 'CmdOrCtrl+S'), sep, cmd('Import Media…', 'import', 'CmdOrCtrl+I'), cmd('Search Everything…', 'find', 'CmdOrCtrl+F'), cmd('Search Stock Media…', 'search', 'CmdOrCtrl+Shift+F'), sep,
      cmd('Export…', 'export', 'CmdOrCtrl+E'), sep, { role: MAC ? 'close' : 'quit' }] },
    { label: 'Edit', submenu: [cmd('Undo', 'undo', 'CmdOrCtrl+Z'), cmd('Redo', 'redo', 'CmdOrCtrl+Shift+Z'), sep,
      { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
    { label: 'View', submenu: [{ role: 'togglefullscreen' }, ...(app.isPackaged ? [] : [{ role: 'reload' }, { role: 'toggleDevTools' }])] },
    { label: 'Window', submenu: [{ role: 'minimize' }, { role: 'zoom' }, ...(MAC ? [sep, { role: 'front' }] : [])] },
    { role: 'help', submenu: [cmd('Interface Tour', 'tour'), cmd('Keyboard Shortcuts', 'shortcuts')] }
  ]);
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  media.register();
  files.register();
  ask.register();
  // Camera, microphone and screen recording are used by the Record panel; nothing else is granted.
  const ok = new Set(['media', 'display-capture', 'clipboard-read', 'clipboard-sanitized-write', 'fullscreen', 'fileSystem', 'local-fonts', 'speaker-selection', 'screen-wake-lock', 'persistent-storage']);
  const local = (wc) => !!wc && wc.getURL().startsWith('file:');
  session.defaultSession.setPermissionRequestHandler((wc, p, cb) => cb(ok.has(p) && local(wc)));
  session.defaultSession.setPermissionCheckHandler((wc, p) => ok.has(p) && local(wc));
  session.defaultSession.setDisplayMediaRequestHandler((_req, cb) => cb({}), { useSystemPicker: true });
  Menu.setApplicationMenu(menu());
  createWindow();
});
app.on('window-all-closed', () => { if (!MAC) app.quit(); });
app.on('activate', () => { if (!win) createWindow(); });
