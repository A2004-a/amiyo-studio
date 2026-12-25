'use strict';
const { spawn } = require('node:child_process');
/* start something that keeps running after this command has ended */
function detach(file, args = [], opts = {}) {
  return new Promise((done, bad) => {
    const env = { ...process.env, ...opts.env }; delete env.ELECTRON_RUN_AS_NODE;   // some editors' terminals set this, and Electron then starts without a window
    const p = spawn(file, args, { detached: true, stdio: 'ignore', ...opts, env });
    p.once('error', bad); p.once('spawn', () => { const t = setTimeout(() => { p.removeAllListeners('exit'); p.unref(); done(p.pid); }, opts.wait || 300); p.once('exit', (code) => { clearTimeout(t); code ? bad(new Error(`it stopped at once (code ${code})`)) : done(p.pid); }); });
  });
}
function browser(url) {
  if (process.env.AMIYO_BROWSER) return detach(process.env.AMIYO_BROWSER, [url]);
  if (process.platform === 'darwin') return detach('open', [url]);
  if (process.platform === 'win32') return detach('cmd.exe', ['/c', 'start', '""', url], { windowsVerbatimArguments: true });
  return detach(process.platform === 'android' ? 'termux-open-url' : 'xdg-open', [url]);
}
module.exports = { detach, browser };
