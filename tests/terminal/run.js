'use strict';
// Runs every terminal command in throwaway copies with a throwaway home folder, so nothing on this computer changes. No internet needed.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), http = require('node:http'), net = require('node:net'), { spawn, spawnSync, execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..', '..'), tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'amiyo terminal '))), home = path.join(tmp, 'home'), kids = [];
fs.mkdirSync(home); const VERSION = require('../../package.json').version, win = process.platform === 'win32';
const env = (more) => ({ ...process.env, HOME: home, USERPROFILE: home, SHELL: '/bin/zsh', AMIYO_BROWSER: path.join(tmp, 'browser'), GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: path.join(tmp, 'gitconfig'), NO_COLOR: '1', ...more });
fs.writeFileSync(path.join(tmp, 'gitconfig'), '[user]\n name = Test\n email = test@example.com\n[init]\n defaultBranch = main\n[protocol "file"]\n allow = always\n');
fs.writeFileSync(path.join(tmp, 'browser'), `#!/bin/sh\necho "$1" >> "${path.join(tmp, 'opened')}"\n`, { mode: 0o755 });
const run = (args, o = {}) => { const r = spawnSync(process.execPath, [path.join(o.dir || root, 'bin', 'cli.js'), ...args], { cwd: o.cwd || tmp, env: env(o.env), encoding: 'utf8', timeout: 20000 }); return { code: r.status, out: r.stdout + r.stderr }; };
const git = (dir, ...a) => execFileSync('git', a, { cwd: dir, env: env(), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const copy = (to, v) => { fs.mkdirSync(to, { recursive: true }); for (const f of ['bin', 'terminal', 'scripts', 'css', 'js', 'assets', 'index.html', 'editor.html', 'main.js', 'preload.js', 'sw.js', 'manifest.webmanifest', 'install.sh', 'update.sh', 'install-android.sh', '.gitignore']) fs.cpSync(path.join(root, f), path.join(to, f), { recursive: true }); setVersion(to, v); return to; };
const setVersion = (dir, v) => fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ ...require('../../package.json'), version: v }, null, 2) + '\n');
const versionOf = (dir) => JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).version;
const freePort = () => new Promise((r) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => r(port)); }); });
const serve = (args, o = {}) => new Promise((done, bad) => { const p = spawn(process.execPath, [path.join(o.dir || root, 'bin', 'cli.js'), ...args], { cwd: tmp, env: env(o.env) }); kids.push(p); let out = ''; const t = setTimeout(() => bad(new Error('did not start: ' + out)), 8000); const on = (d) => { out += d; if (/Ctrl\+C/.test(out)) { clearTimeout(t); done({ p, out, port: +/localhost:(\d+)/.exec(out)[1] }); } }; p.stdout.on('data', on); p.stderr.on('data', on); p.on('exit', () => { clearTimeout(t); bad(new Error('ended: ' + out)); }); });
const get = (port, url, o = {}) => new Promise((done, bad) => { const q = http.request({ host: '127.0.0.1', port, path: url, method: o.method || 'GET', headers: o.headers }, (r) => { let b = ''; r.on('data', (d) => { b += d; }); r.on('end', () => done({ code: r.statusCode, body: b, type: r.headers['content-type'], headers: r.headers })); }); q.on('error', bad); q.end(); });

const tests = {
  'version, in every spelling': () => { for (const a of ['version', '--version', '-v', '-version']) eq(run([a]), 0, `Amiyo Studio v${VERSION}\n`); },
  'help, and help for each command': () => { const h = run(['help']); eq(h.code, 0); for (const n of ['web', 'update', 'doctor', 'setup', 'test', 'build', 'version']) { yes(h.out.includes(`amiyo ${n}`), n); eq(run(['help', n]).code, 0); eq(run([n, '--help']).code, 0); } eq(run(['--help']).code, 0); eq(run(['help', 'nothing']).code, 1); },
  'a wrong command or option says so': () => { const a = run(['updaet']); eq(a.code, 1); yes(/Did you mean: amiyo update/.test(a.out), a.out); eq(run(['--wat']).code, 1); eq(run(['web', '--wat']).code, 1); eq(run(['build', 'toaster']).code, 1); eq(run(['test', 'nothing']).code, 1); eq(run(['update', '--force']).code, 1); eq(run(['setup', 'x']).code, 1); eq(run(['open', 'x']).code, 1); },
  'a wrong port says so': () => { for (const p of ['abc', '0', '99999', '-5', '80.5']) { const r = run(['web', '-p', p, '--no-open']); eq(r.code, 1); yes(/is not a port/.test(r.out), r.out); } eq(run(['web', '-p']).code, 1); },
  'web: serves the editor, and only the editor': async () => {
    const s = await serve(['web', '-p', String(await freePort()), '--no-open']); yes(s.out.includes(`v${VERSION}`) && s.out.includes('/----\\') && !/[^\n]\\;/.test(s.out), s.out);
    const page = await get(s.port, '/'); eq(page.code, 200); yes(page.body.includes('</html>'));
    const parts = [...page.body.matchAll(/(?:src|href)="((?:js|css|assets)\/[^"]+)"/g)].map((m) => m[1]); yes(parts.length > 20); for (const f of [...parts, 'editor.html', 'sw.js', 'manifest.webmanifest', 'favicon.ico']) eq((await get(s.port, '/' + f)).code, 200);
    yes(/css/.test((await get(s.port, '/css/app.css')).type)); eq((await get(s.port, '/', { method: 'HEAD' })).body, ''); eq((await get(s.port, '/', { method: 'POST' })).code, 405);
    for (const u of ['/.git/HEAD', '/.git/config', '/package.json', '/main.js', '/bin/cli.js', '/js/../package.json', '/js/..%2fpackage.json', '/..%2f..%2fetc/passwd', '/js/', '/js/none.js', '/%E0%A4%A', '/%00', '/js\\..\\main.js', '//etc/passwd']) eq((await get(s.port, u)).code, 404, u);
    eq((await get(s.port, '/')).code, 200); yes(!page.headers['access-control-allow-origin']);
  },
  'web: answers only this computer unless asked': async () => { const mine = Object.values(os.networkInterfaces()).flat().find((n) => n.family === 'IPv4' && !n.internal); if (!mine) return 'no network to try it on'; const reach = (port) => new Promise((r) => { const c = net.connect({ port, host: mine.address, timeout: 1500 }, () => { c.destroy(); r(true); }); c.on('error', () => r(false)); c.on('timeout', () => { c.destroy(); r(false); }); }); const a = await serve(['web', '-p', String(await freePort()), '--no-open']); eq(await reach(a.port), false); const b = await serve(['web', '-p', String(await freePort()), '--no-open', '--network']); yes(b.out.includes(mine.address)); eq(await reach(b.port), true); },
  'web: a second one uses the first, and a taken port is explained': async () => { const port = await freePort(), s = await serve(['web', `--port=${port}`, '--no-open']); const again = run(['web', '-p', String(port), '--no-open']); eq(again.code, 0); yes(/already running/.test(again.out), again.out); s.p.kill(); const other = http.createServer((q, r) => r.end('x')); await new Promise((r) => other.listen(port + 1 > 65535 ? port - 1 : port + 1, '127.0.0.1', r)); const taken = await new Promise((done) => { const p = spawn(process.execPath, [path.join(root, 'bin', 'cli.js'), 'web', '-p', String(other.address().port), '--no-open'], { env: env() }); let o = ''; p.stderr.on('data', (d) => { o += d; }); p.on('exit', (code) => done({ code, o })); }); other.close(); eq(taken.code, 1); yes(/used by another program/.test(taken.o), taken.o); },
  'web: opens the browser, and Ctrl+C stops it': async () => { fs.rmSync(path.join(tmp, 'opened'), { force: true }); const s = await serve(['web', '-p', String(await freePort())]); await new Promise((r) => setTimeout(r, 700)); yes(fs.readFileSync(path.join(tmp, 'opened'), 'utf8').includes(`http://localhost:${s.port}`)); const code = await new Promise((r) => { s.p.removeAllListeners('exit'); s.p.on('exit', r); s.p.kill('SIGINT'); }); eq(code, 0); },
  'the old "amiyo -p 8080" still works': async () => { const port = await freePort(); eq((await serve(['-p', String(port), '--no-open'])).port, port); },
  'setup: makes the command, twice is fine, and remove undoes it': () => {
    const rc = path.join(home, '.zshrc'); fs.writeFileSync(rc, 'alias a=b\n'); eq(run(['setup']).code, 0); eq(run(['setup']).code, 0);
    const bin = path.join(home, '.local', 'bin', 'amiyo'), r = spawnSync(bin, ['version'], { cwd: '/', env: env(), encoding: 'utf8' }); eq(r.stdout, `Amiyo Studio v${VERSION}\n`); eq(fs.readFileSync(rc, 'utf8').split('.local/bin').length, 2);
    eq(run(['setup', '--remove']).code, 0); yes(!fs.existsSync(bin)); eq(fs.readFileSync(rc, 'utf8'), 'alias a=b\n'); fs.writeFileSync(bin, 'someone else'); eq(run(['setup']).code, 1); eq(fs.readFileSync(bin, 'utf8'), 'someone else'); fs.unlinkSync(bin);
  },
  'doctor: finds a missing file': () => { const d = copy(path.join(tmp, 'broken'), '1.0.0'); fs.unlinkSync(path.join(d, 'js', '03-editor-core.js')); const r = run(['doctor'], { dir: d }); eq(r.code, 1); yes(/missing: js\/03-editor-core\.js/.test(r.out), r.out); },
  'update: moves forward, and never touches your work': () => {
    const up = copy(path.join(tmp, 'github'), '1.0.0'); git(up, 'init', '-q'); git(up, 'add', '-A'); git(up, 'commit', '-qm', 'one'); const c = path.join(tmp, 'my copy'); execFileSync('git', ['clone', '-q', up, c], { env: env(), stdio: 'ignore' });
    const u = (...a) => run(['update', ...a], { dir: c }); yes(/latest version \(1\.0\.0\)/.test(u().out)); setVersion(up, '1.2.0'); git(up, 'commit', '-qam', 'two');
    const check = u('--check'); eq(check.code, 0); yes(/1\.2\.0/.test(check.out)); eq(versionOf(c), '1.0.0');
    fs.appendFileSync(path.join(c, 'css', 'app.css'), '/* mine */'); const d = u(); eq(d.code, 1); yes(/not committed/.test(d.out), d.out); yes(fs.readFileSync(path.join(c, 'css', 'app.css'), 'utf8').endsWith('/* mine */')); eq(versionOf(c), '1.0.0');
    git(c, 'commit', '-qam', 'mine'); const mine = git(c, 'rev-parse', 'HEAD'); eq(u().code, 1); eq(git(c, 'rev-parse', 'HEAD'), mine); git(c, 'switch', '-qc', 'work'); eq(u().code, 1); eq(git(c, 'rev-parse', 'HEAD'), mine);
    git(c, 'switch', '-q', 'main'); git(c, 'reset', '-q', '--hard', 'HEAD~1'); const ok = u(); eq(ok.code, 0); yes(/from 1\.0\.0 to 1\.2\.0/.test(ok.out), ok.out); eq(versionOf(c), '1.2.0');
    git(c, 'remote', 'set-url', 'origin', path.join(tmp, 'nowhere')); const off = u(); eq(off.code, 1); yes(/could not be reached/.test(off.out), off.out);
  },
  'update without git: checks the download and keeps the old version': async () => {
    const inst = copy(path.join(tmp, 'installed'), '1.0.0'), next = copy(path.join(tmp, 'zip', 'amiyo-studio-main'), '1.3.0'), zip = path.join(tmp, 'new.zip'); if (spawnSync('zip', ['-qr', zip, 'amiyo-studio-main'], { cwd: path.dirname(next) }).status !== 0) return 'zip is not installed';
    let body = fs.readFileSync(zip); const s = http.createServer((q, r) => r.end(q.url === '/p' ? JSON.stringify({ version: '1.3.0' }) : body)); await new Promise((r) => s.listen(0, '127.0.0.1', r)); const at = `http://127.0.0.1:${s.address().port}`;
    const u = () => new Promise((done) => { const p = spawn(process.execPath, [path.join(inst, 'bin', 'cli.js'), 'update'], { env: env({ AMIYO_UPDATE_PACKAGE: at + '/p', AMIYO_UPDATE_ZIP: at + '/z' }) }); let out = ''; p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; }); p.on('exit', (code) => done({ code, out })); });
    const good = body; body = good.subarray(0, 5000); const cut = await u(); eq(cut.code, 1); eq(versionOf(inst), '1.0.0'); body = good; const ok = await u(); eq(ok.code, 0); eq(versionOf(inst), '1.3.0'); eq(versionOf(inst + '-1.0.0-backup'), '1.0.0'); yes(/latest version/.test((await u()).out)); s.close();
  },
  'install.sh and update.sh': () => {
    if (win) return 'Mac and Linux only'; const up = copy(path.join(tmp, 'repo'), '1.0.0'); git(up, 'init', '-q'); git(up, 'add', '-A'); git(up, 'commit', '-qm', 'one'); const H = path.join(tmp, 'new home'), D = path.join(H, '.amiyo-studio'); fs.mkdirSync(H);
    const sh = (f, args = [], cwd = H) => { const r = spawnSync('bash', [path.join(root, f), ...args], { cwd, env: env({ HOME: H, AMIYO_REPO_URL: up, AMIYO_UPDATE_ZIP: 'http://127.0.0.1:9/none', AMIYO_NO_LAUNCH: '1' }), encoding: 'utf8', timeout: 20000 }); return { code: r.status, out: r.stdout + r.stderr }; };
    yes(/not installed/.test(sh('install.sh', ['--version']).out)); eq(sh('update.sh').code, 1); const a = sh('install.sh'); eq(a.code, 0, a.out); eq(versionOf(D), '1.0.0'); eq(sh('install.sh', ['--version']).out, 'Amiyo Studio v1.0.0\n');
    eq(spawnSync(path.join(H, '.local', 'bin', 'amiyo'), ['version'], { env: env({ HOME: H }), encoding: 'utf8' }).stdout, 'Amiyo Studio v1.0.0\n');
    setVersion(up, '1.1.0'); git(up, 'commit', '-qam', 'two'); eq(sh('install.sh').code, 0); eq(versionOf(D), '1.1.0'); setVersion(up, '1.2.0'); git(up, 'commit', '-qam', 'three'); eq(sh('update.sh').code, 0); eq(versionOf(D), '1.2.0');
    fs.appendFileSync(path.join(D, 'index.html'), '<!-- mine -->'); setVersion(up, '1.3.0'); git(up, 'commit', '-qam', 'four'); eq(sh('update.sh').code, 1); eq(sh('install.sh').code, 0); eq(versionOf(D), '1.2.0'); yes(fs.readFileSync(path.join(D, 'index.html'), 'utf8').endsWith('<!-- mine -->'));
    fs.renameSync(D, D + '-old'); fs.mkdirSync(D); fs.writeFileSync(path.join(D, 'photo.txt'), 'x'); eq(sh('install.sh').code, 1); eq(fs.readdirSync(D).length, 1); eq(sh('install-android.sh').code, 1);
  },
  'open: starts the desktop app': async () => {
    const { electron } = require('../../terminal/lib/paths'); if (!electron()) return 'the desktop app is not installed'; const prof = path.join(tmp, 'prof'); fs.mkdirSync(prof); const r = run(['open'], { env: { AMIYO_PROFILE: prof, HOME: process.env.HOME } }); eq(r.code, 0, r.out); yes(/is open/.test(r.out), r.out);
    const find = () => spawnSync('pgrep', ['-f', `user-data-dir=${prof}`], { encoding: 'utf8' }).stdout.trim().split('\n').filter(Boolean).map(Number); await new Promise((r2) => setTimeout(r2, 1500)); const ids = win ? [] : find(); if (!win) yes(ids.length > 0, 'no app process'); for (const id of ids) try { process.kill(id, 'SIGKILL'); } catch { /* already ended with its parent */ }
  },
};
function eq(a, b, c) { if (typeof a === 'object' && a && 'code' in a) { if (a.code !== b || (c !== undefined && a.out !== c)) throw new Error(`got ${a.code}: ${a.out}`); return; } if (a !== b) throw new Error(`got ${JSON.stringify(a)}, wanted ${JSON.stringify(b)}${c ? ` (${c})` : ''}`); }
function yes(v, note) { if (!v) throw new Error(`not true: ${note || ''}`); }
(async () => {
  let bad = 0; const names = Object.keys(tests).filter((n) => !process.argv[2] || n.includes(process.argv[2]));
  for (const n of names) { const t = Date.now(); try { const skip = await tests[n](); console.log(`${skip ? '–' : '✓'} ${n}${skip ? ` (skipped: ${skip})` : ` (${((Date.now() - t) / 1000).toFixed(1)} s)`}`); } catch (e) { bad++; console.log(`✗ ${n}\n  ${e.message}\n  ${(e.stack || '').split('\n').find((l) => l.includes('run.js:')) || ''}`); } }
  for (const k of kids) { k.removeAllListeners('exit'); k.kill('SIGKILL'); } fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5 }); console.log(bad ? `\n${bad} of ${names.length} failed.` : `\n${names.length} terminal checks passed.`); process.exit(bad ? 1 : 0);
})();
