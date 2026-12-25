'use strict';
const { spawn } = require('node:child_process'), path = require('node:path');
const { root, has, electron } = require('../lib/paths'), { c, fail } = require('../lib/screen');
const SETS = { quick: ['scripts/validate.js'], terminal: ['tests/terminal/run.js'], app: ['tests/e2e/run.js'], pages: ['tests/pages/run.js'] };
module.exports = async (args) => {
  if (!has(root, 'tests')) fail('The tests are only in the source folder from GitHub.');
  let names = args.length ? args : ['quick', 'terminal']; if (names.includes('all')) names = Object.keys(SETS);
  const odd = names.find((n) => !SETS[n]); if (odd) fail(`There is no test set "${odd}".`, `There are: ${Object.keys(SETS).join(', ')}, all`);
  if (names.some((n) => n === 'app' || n === 'pages') && !electron()) fail('These tests need the desktop app.', 'Run this once: npm install');
  let bad = []; for (const n of names) { console.log(c.bold(`\n${n}`)); const code = await new Promise((r) => spawn(process.execPath, [path.join(root, SETS[n][0])], { cwd: root, stdio: 'inherit' }).on('close', r)); if (code) bad.push(n); }
  console.log(bad.length ? c.red(`\nFailed: ${bad.join(', ')}\n`) : c.green(`\nAll passed: ${names.join(', ')}\n`)); process.exitCode = bad.length ? 1 : 0;
};
