'use strict';
// Words on the screen: colours only where the terminal shows them.
const on = !process.env.NO_COLOR && process.env.TERM !== 'dumb' && (process.stdout.isTTY || process.env.FORCE_COLOR);
const paint = (n) => (s) => (on ? `\x1b[${n}m${s}\x1b[0m` : String(s));
const c = { bold: paint(1), dim: paint(2), red: paint(31), green: paint(32), yellow: paint(33), cyan: paint(36), orange: paint('38;5;208') };
const LOGO = ['      /\\', '     /  \\', '    / /\\ \\', '   / /  \\ \\', '  / /----\\ \\', ' /_/      \\_\\'];

function logo(version, line) {
  const side = { 2: c.bold('AMIYO STUDIO') + c.dim(`  v${version}`), 3: line || '' };
  console.log('\n' + LOGO.map((l, i) => c.orange(l.padEnd(16)) + (side[i] || '')).join('\n') + '\n');
}
const ok = (s) => console.log(`${c.green('✓')} ${s}`);
const info = (s) => console.log(`${c.cyan('›')} ${s}`);
const warn = (s) => console.log(`${c.yellow('!')} ${s}`);
function fail(message, hint) { console.error(`${c.red('✗')} ${message}`); if (hint) console.error(`  ${hint}`); process.exit(1); }
const problem = (message, hint) => Object.assign(new Error(message), { hint });
module.exports = { c, logo, ok, info, warn, fail, problem };
