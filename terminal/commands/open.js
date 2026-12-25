'use strict';
const { root, pkg, electron, installedApp, isSource } = require('../lib/paths'), { detach } = require('../lib/launch'), { ok, info, warn, fail } = require('../lib/screen');
module.exports = async (args) => {
  const odd = args.find((a) => a !== '--web'); if (odd) fail(`"amiyo open" does not know "${odd}".`, 'See: amiyo help open');
  if (args.includes('--web')) return require('./web')([]);
  const app = installedApp(), el = electron();
  const extra = process.env.AMIYO_PROFILE ? [`--user-data-dir=${process.env.AMIYO_PROFILE}`] : [];
  // in a source folder, open this copy; otherwise the installed app
  if (el && (isSource || !app)) { await detach(el, [root, ...extra], { cwd: root, wait: 900 }); return ok(`Amiyo Studio ${pkg.version} is open. You can close this terminal.`); }
  if (app) { process.platform === 'darwin' ? await detach('open', ['-a', app]) : await detach(app, extra); return ok('Amiyo Studio is open. You can close this terminal.'); }
  warn('The desktop app is not here, so this opens in your browser.');
  if (isSource) info('For the desktop app, run this once: npm install');
  return require('./web')([]);
};
