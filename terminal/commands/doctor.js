'use strict';
const fs = require('node:fs'), net = require('node:net'), path = require('node:path'), { execFileSync } = require('node:child_process');
const { root, pkg, has, electron, installedApp, onPath, isSource } = require('../lib/paths'), { c, ok, warn } = require('../lib/screen');
const run = (f, a) => { try { return execFileSync(f, a, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 8000 }).trim(); } catch { return null; } };
module.exports = async () => {
  let bad = 0; const no = (what, fix) => { bad++; console.log(`${c.red('✗')} ${what}\n  ${c.dim('Fix:')} ${fix}`); };
  console.log(`\n${c.bold('Amiyo Studio')} v${pkg.version}  ${c.dim(root)}\n`);
  ok(`Node.js ${process.versions.node}`);
  const page = has(root, 'index.html') ? fs.readFileSync(path.join(root, 'index.html'), 'utf8') : '';
  const need = ['main.js', 'preload.js', 'editor.html', ...[...page.matchAll(/(?:src|href)="((?:js|css|assets)\/[^"?#]+)/g)].map((m) => m[1])], gone = need.filter((f) => !has(root, f));
  if (!page || gone.length) no(`Files are missing: ${(page ? gone : ['index.html']).slice(0, 5).join(', ')}`, isSource ? 'git status shows what was deleted' : 'amiyo update'); else ok(`All ${need.length + 1} app files are here`);
  if (electron()) ok('Desktop app runs from this folder'); else if (installedApp()) ok(`Desktop app: ${installedApp()}`); else if (isSource) no('The desktop app is not ready', 'npm install'); else warn('No desktop app here, so "amiyo" opens your browser');
  const cmd = onPath('amiyo'); let same = false; try { same = !!cmd && fs.realpathSync(cmd) === fs.realpathSync(path.join(root, 'bin', 'cli.js')); } catch { /* not a link */ }
  if (!cmd) no('"amiyo" does not work from other folders yet', `node "${path.join(root, 'bin', 'cli.js')}" setup`); else if (same || process.platform === 'win32') ok(`"amiyo" works from any folder`); else warn(`"amiyo" opens a different copy: ${cmd}`);
  const free = await new Promise((r) => { const s = net.createServer().once('error', () => r(false)).listen(3000, '127.0.0.1', () => s.close(() => r(true))); });
  if (free) ok('Port 3000 is free'); else warn('Port 3000 is in use. "amiyo web" picks the next free one');
  if (isSource) { const n = (run('git', ['status', '--porcelain']) || '').split('\n').filter(Boolean).length; n ? warn(`${n} changed files are not committed. "amiyo update" will wait until they are`) : ok('No uncommitted changes'); }
  console.log(`\n${c.dim('Only needed for some commands:')}`);
  onPath('ffmpeg') ? ok('ffmpeg (amiyo test app)') : warn('ffmpeg is missing (amiyo test app)');
  const sdk = require('../lib/android')(); sdk.ready ? ok(`Android SDK and Java ${sdk.java} (amiyo build android)`) : warn(`amiyo build android: ${sdk.why}`);
  console.log(bad ? `\n${c.red(`${bad} thing${bad > 1 ? 's' : ''} to fix.`)}\n` : `\n${c.green('Everything works.')}\n`); process.exitCode = bad ? 1 : 0;
};
