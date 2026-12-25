'use strict';
const { spawnSync } = require('node:child_process'), fs = require('node:fs'), path = require('node:path');
const { root } = require('../lib/paths'), { ok, info, fail } = require('../lib/screen');
const KIND = { mac: ['--mac', '--universal'], win: ['--win', '--x64'], win64: ['--win', '--x64'], linux: ['--linux', '--x64'] };
module.exports = (args) => {
  const name = args[0] || { darwin: 'mac', win32: 'win' }[process.platform] || 'linux'; if (args.length > 1) fail('Build one at a time, for example: amiyo build mac');
  if (name === 'android') { const r = spawnSync(process.execPath, [path.join(root, 'scripts', 'build-android.js')], { cwd: root, stdio: 'inherit' }); process.exitCode = r.status ?? 1; return; }
  if (name === 'win32') fail('There is no 32-bit Windows version any more: Electron stopped making it.', 'For 64-bit Windows: amiyo build win');
  if (!KIND[name]) fail(`There is no installer for "${name}".`, 'There are: mac, win, linux, android');
  if (name === 'mac' && process.platform !== 'darwin') fail('A Mac installer can only be made on a Mac.');
  let cli; try { cli = require.resolve('electron-builder/cli.js', { paths: [root] }); } catch { fail('The build tools are not installed.', 'Run this once: npm install'); }
  info(`Making the ${name} installer. This takes about a minute${name === 'mac' ? '' : ', longer the first time'}.`);
  const t = Date.now(), r = spawnSync(process.execPath, [cli, ...KIND[name], '--publish', 'never'], { cwd: root, stdio: 'inherit' }); if (r.status) fail('The installer was not made. The reason is above.');
  const dist = path.join(root, 'dist'), made = fs.readdirSync(dist).filter((f) => /\.(dmg|exe|AppImage)$/.test(f) && fs.statSync(path.join(dist, f)).mtimeMs >= t - 1000);
  made.forEach((f) => ok(`${path.join(dist, f)} (${Math.round(fs.statSync(path.join(dist, f)).size / 1048576)} MB)`));
};
