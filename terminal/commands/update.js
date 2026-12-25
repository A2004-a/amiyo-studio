'use strict';
// Gets the latest version. A git folder is only ever moved forward; it never resets, rebases or copies over someone's own changes.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), { spawnSync } = require('node:child_process');
const { root, pkg, has } = require('../lib/paths'), { ok, info, warn, fail, problem } = require('../lib/screen');
const REPO = 'A2004-a/amiyo-studio', PKG = process.env.AMIYO_UPDATE_PACKAGE || `https://raw.githubusercontent.com/${REPO}/main/package.json`, ZIP = process.env.AMIYO_UPDATE_ZIP || `https://github.com/${REPO}/archive/refs/heads/main.zip`;
const sh = (f, a, cwd) => { const r = spawnSync(f, a, { cwd, encoding: 'utf8', env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } }); return { ok: r.status === 0, out: (r.stdout || '').trim(), err: ((r.stderr || '') + (r.error ? r.error.message : '')).trim() }; };
const git = (...a) => sh('git', a, root);
const newer = (a, b) => { const x = String(a).split(/[.-]/).map(Number), y = String(b).split(/[.-]/).map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
const offline = (e) => problem('GitHub could not be reached, so nothing was changed.', `Check your internet connection and try again. (${e})`);

module.exports = async (args) => {
  const odd = args.find((a) => a !== '--check'); if (odd) fail(`"amiyo update" does not know "${odd}".`, 'See: amiyo help update');
  const check = args.includes('--check');
  info(`You have ${pkg.version}. Looking for a newer version…`);
  return has(root, '.git') ? fromGit(check) : fromZip(check);
};
function fromGit(check) {
  if (!git('--version').ok) throw problem('Git is not installed.', 'Get it from https://git-scm.com');
  const f = git('fetch', '--quiet', 'origin', 'main'); if (!f.ok) throw offline(f.err.split('\n')[0]);
  let there = '?'; try { there = JSON.parse(git('show', 'FETCH_HEAD:package.json').out).version; } catch { /* shown as ? */ }
  if (git('merge-base', '--is-ancestor', 'FETCH_HEAD', 'HEAD').ok) return ok(`You have the latest version (${pkg.version}).${newer(pkg.version, there) ? ` It is newer than the one on GitHub (${there}).` : ''}`);
  if (check) return info(`There is something newer on GitHub (${there}). Get it with: amiyo update`);
  const dirty = git('status', '--porcelain').out.split('\n').filter(Boolean).length; if (dirty) throw problem(`You have ${dirty} changed file${dirty > 1 ? 's' : ''} that are not committed, so nothing was updated.`, 'Commit them first, then run this again. Nothing was lost.');
  const branch = git('rev-parse', '--abbrev-ref', 'HEAD').out; if (branch !== 'main') throw problem(`You are on the branch "${branch}", so nothing was updated.`, 'To update, go to the main branch first: git switch main');
  const m = git('merge', '--ff-only', '--quiet', 'FETCH_HEAD'); if (!m.ok) throw problem('Your copy has commits that GitHub does not have, so nothing was updated.', 'Join them yourself with: git pull --rebase origin main');
  ok(`Updated from ${pkg.version} to ${there}.`);
  if (has(root, 'node_modules')) info('If the app does not start, run: npm install');
}
async function fromZip(check) {
  let there; try { const r = await fetch(PKG, { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error(`HTTP ${r.status}`); there = (await r.json()).version; } catch (e) { throw offline(e.message); }
  if (!newer(there, pkg.version)) return ok(`You have the latest version (${pkg.version}).`);
  if (check) return info(`Version ${there} is out. Get it with: amiyo update`);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'amiyo-update-'));
  try {
    info(`Downloading ${there}…`);
    const zip = path.join(tmp, 'new.zip'), out = path.join(tmp, 'new'); fs.mkdirSync(out);
    try { const r = await fetch(ZIP, { signal: AbortSignal.timeout(300000) }); if (!r.ok) throw new Error(`HTTP ${r.status}`); fs.writeFileSync(zip, Buffer.from(await r.arrayBuffer())); } catch (e) { throw offline(e.message); }
    const x = process.platform === 'win32' ? sh('tar', ['-xf', zip, '-C', out]) : sh('unzip', ['-q', zip, '-d', out]); if (!x.ok) throw problem('The download could not be unpacked, so nothing was changed.', x.err.split('\n')[0]);
    const from = path.join(out, fs.readdirSync(out)[0] || ''); let got; try { got = JSON.parse(fs.readFileSync(path.join(from, 'package.json'), 'utf8')); } catch { got = {}; }
    if (got.name !== pkg.name || !fs.existsSync(path.join(from, 'index.html')) || !fs.existsSync(path.join(from, 'bin', 'cli.js'))) throw problem('The download is not complete, so nothing was changed.', 'Try again in a few minutes.');
    // keep the old version beside the new one, so it can be put back
    let keep = `${root}-${pkg.version}-backup`; for (let i = 2; fs.existsSync(keep); i++) keep = `${root}-${pkg.version}-backup-${i}`;
    fs.cpSync(root, keep, { recursive: true, filter: (f) => !['node_modules', 'dist'].includes(path.relative(root, f)) });
    fs.cpSync(from, root, { recursive: true });
    ok(`Updated from ${pkg.version} to ${got.version}. The old version is kept in ${keep}`);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
