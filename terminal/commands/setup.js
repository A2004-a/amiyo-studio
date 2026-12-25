'use strict';
// Puts "amiyo" where every terminal window finds it. Mac and Linux: a link in ~/.local/bin. Windows: a small .cmd file in npm's folder.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { root, onPath } = require('../lib/paths'), { ok, info, warn, fail } = require('../lib/screen');
const LINE = 'export PATH="$HOME/.local/bin:$PATH"', NOTE = '# added by amiyo setup';
const cli = path.join(root, 'bin', 'cli.js'), win = process.platform === 'win32';
const termux = /com\.termux/.test(process.env.PREFIX || '');
const dir = win ? path.join(process.env.APPDATA || os.homedir(), 'npm') : termux ? path.join(process.env.PREFIX, 'bin') : path.join(os.homedir(), '.local', 'bin');
const spot = path.join(dir, win ? 'amiyo.cmd' : 'amiyo');
const kind = () => { try { const s = fs.lstatSync(spot); return s.isSymbolicLink() ? (/bin[\\/]cli\.js$/.test(fs.readlinkSync(spot)) ? 'ours' : 'other') : /amiyo/i.test(fs.readFileSync(spot, 'utf8')) ? 'ours' : 'other'; } catch { return null; } };
const rc = () => path.join(os.homedir(), /zsh/.test(process.env.SHELL || '') || (process.platform === 'darwin' && !process.env.SHELL) ? '.zshrc' : '.bashrc');
module.exports = (args) => {
  const odd = args.find((a) => a !== '--remove'); if (odd) fail(`"amiyo setup" does not know "${odd}".`);
  const k = kind();
  if (k === 'other') fail(`${spot} belongs to another program, so it was left alone.`);
  if (args.includes('--remove')) {
    if (!k) return info('There is no "amiyo" command to remove.');
    fs.unlinkSync(spot);
    try { const f = rc(), s = fs.readFileSync(f, 'utf8'), n = s.replace(`\n${NOTE}\n${LINE}\n`, ''); if (n !== s) fs.writeFileSync(f, n); } catch { /* nothing was added */ }
    return ok('Removed. Amiyo Studio itself is still here.');
  }
  fs.mkdirSync(dir, { recursive: true }); if (k) fs.unlinkSync(spot);
  if (win) fs.writeFileSync(spot, `@echo off\r\nrem amiyo\r\nnode "${cli}" %*\r\n`); else { fs.chmodSync(cli, 0o755); fs.symlinkSync(cli, spot); }
  ok(`"amiyo" now works from any folder (${spot}).`);
  if ((process.env.PATH || '').split(path.delimiter).some((d) => path.resolve(d || '.') === dir)) {
    const first = onPath('amiyo'); if (first && path.resolve(first) !== spot) warn(`Another "amiyo" comes first: ${first}`);
    return info('Try it: amiyo');
  }
  if (win) return info(`Add this folder to your PATH, then open a new terminal: ${dir}`);
  const f = rc(); let s = ''; try { s = fs.readFileSync(f, 'utf8'); } catch { /* a new file */ }
  if (!s.includes(LINE)) fs.appendFileSync(f, `\n${NOTE}\n${LINE}\n`);
  info(`Added ${dir} to your PATH in ${f}. Open a new terminal window, then type: amiyo`);
};
