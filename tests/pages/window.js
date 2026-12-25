'use strict';
// Stands in for "chrome --headless": one hidden window, steered through --remote-debugging-port.
const { app, BrowserWindow } = require('electron');
const arg = (n) => (process.argv.find((a) => a.startsWith(`--${n}=`)) || '').split(/=(.*)/s)[1];
if (arg('user-data-dir')) app.setPath('userData', arg('user-data-dir'));
app.dock?.hide();
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => app.exit(0));   // the editor asks before closing unsaved work; a test does not
app.whenReady().then(() => {
  const [width, height] = (arg('window-size') || '1366,768').split(',').map(Number);
  const w = new BrowserWindow({ width, height, useContentSize: true, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  w.loadURL(process.argv.find((a) => /^http:/.test(a)) || 'about:blank');
});
app.on('window-all-closed', () => app.quit());
