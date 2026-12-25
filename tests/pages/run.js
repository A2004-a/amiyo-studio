'use strict';
// Runs every screen check, three at a time. They open the editor, do something, print what they measured and take pictures;
// they fail when the editor breaks. The checks that compare results are in tests/e2e. "node tests/pages/run.js audit-layout" runs one and shows what it prints.
const fs = require('node:fs'), path = require('node:path'), { spawn } = require('node:child_process');
const all = fs.readdirSync(__dirname).filter((f) => f.endsWith('.js') && !['run.js', 'browser.js', 'window.js'].includes(f)).map((f) => f.slice(0, -3)).sort();
const pick = process.argv.slice(2), odd = pick.find((n) => !all.includes(n)); if (odd) { console.error(`There is no check "${odd}". There are: ${all.join(', ')}`); process.exit(1); }
const list = pick.length ? pick : all, queue = [...list], bad = [];
const one = (n) => new Promise((done) => {
  const t = Date.now(); let out = ''; const p = spawn(process.execPath, [path.join(__dirname, `${n}.js`)], { cwd: path.join(__dirname, 'out') });
  p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
  let slow = false; const timer = setTimeout(() => { slow = true; p.kill(); }, 40000);
  p.on('close', (code) => { clearTimeout(timer); if (code === 0 && /^(Audit failed|Test execution failed|.*\b(TypeError|ReferenceError|Uncaught)\b)/m.test(out)) code = 1;   // some of them print an error and still end with 0
    if (code !== 0) bad.push(n); console.log(`${code === 0 ? '✓' : '✗'} ${n} (${((Date.now() - t) / 1000).toFixed(1)} s)${slow ? ' did not finish' : ''}`); if (code !== 0 || pick.length) console.log(out.slice(-3000)); done(); });
});
fs.mkdirSync(path.join(__dirname, 'out'), { recursive: true });
Promise.all([0, 1, 2].map(async () => { while (queue.length) await one(queue.shift()); })).then(() => { console.log(bad.length ? `\n${bad.length} of ${list.length} failed: ${bad.join(', ')}` : `\n${list.length} of ${list.length} passed. Pictures: tests/pages/out`); process.exit(bad.length ? 1 : 0); });
