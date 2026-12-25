'use strict';
// Where things are: this copy of Amiyo Studio, an installed app, the Electron that runs it from source.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const root = path.resolve(__dirname, '..', '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const has = (...p) => fs.existsSync(path.join(...p));

function electron() {   // the program itself, or null when it is not downloaded
  try {
    const dir = path.dirname(require.resolve('electron/package.json', { paths: [root] }));
    const file = path.join(dir, 'dist', fs.readFileSync(path.join(dir, 'path.txt'), 'utf8').trim());
    return fs.existsSync(file) ? file : null;
  } catch { return null; }
}
function installedApp() {
  const home = os.homedir(), env = process.env, spots = process.platform === 'darwin'
    ? ['/Applications/Amiyo Studio.app', path.join(home, 'Applications', 'Amiyo Studio.app')]
    : process.platform === 'win32'
      ? [env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'Programs', 'amiyo-studio', 'Amiyo Studio.exe'), env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'Programs', 'Amiyo Studio', 'Amiyo Studio.exe'), env.ProgramFiles && path.join(env.ProgramFiles, 'Amiyo Studio', 'Amiyo Studio.exe')]
      : ['/opt/Amiyo Studio/amiyo-studio', path.join(home, 'Applications', 'Amiyo-Studio-linux-x86_64.AppImage')];
  return spots.find((p) => p && fs.existsSync(p)) || null;
}
/* the first folder on PATH that answers to "amiyo" */
function onPath(name) {
  const ext = process.platform === 'win32' ? ['.cmd', '.exe', '.ps1', ''] : [''];
  for (const d of (process.env.PATH || '').split(path.delimiter)) for (const e of ext) { const f = path.join(d || '.', name + e); try { fs.accessSync(f, fs.constants.X_OK); if (fs.statSync(f).isFile()) return f; } catch { /* next */ } }
  return null;
}
module.exports = { root, pkg, has, electron, installedApp, onPath, isSource: has(root, '.git') };
