'use strict';
const os = require('node:os');
const { pkg } = require('../lib/paths'), { start } = require('../lib/server'), { browser } = require('../lib/launch'), { c, logo, ok, info, warn, fail } = require('../lib/screen');
module.exports = async (args) => {
  let port = 3000, asked = false, open = true, network = false;
  for (let i = 0; i < args.length; i++) {
    const [name, inline] = args[i].split(/=(.*)/s);
    if (name === '-p' || name === '--port') {
      const v = inline ?? args[++i]; if (!/^\d+$/.test(v || '') || +v < 1 || +v > 65535) fail(`"${v ?? ''}" is not a port. Use a number from 1 to 65535.`, 'For example: amiyo web -p 8080');
      port = +v; asked = true;
    } else if (name === '--no-open') open = false; else if (name === '--network') network = true;
    else fail(`"amiyo web" does not know "${args[i]}".`, 'See: amiyo help web');
  }
  const r = await start(port, { network, exact: asked }), url = `http://localhost:${r.port}`;
  const show = async () => { if (open) await browser(url).catch(() => info(`Open this address in your browser: ${url}`)); };
  if (r.running) { ok(`Amiyo Studio is already running at ${c.cyan(url)}`); return show(); }
  logo(pkg.version, 'in your browser');
  if (r.port !== port) info(`Port ${port} is used by another program, so this is on ${r.port}.`);
  console.log(`  Editor    ${c.cyan(url)}`);
  if (network) {
    const all = Object.values(os.networkInterfaces()).flat().filter((n) => n.family === 'IPv4' && !n.internal);
    all.forEach((n) => console.log(`  Network   ${c.cyan(`http://${n.address}:${r.port}`)}`));
    warn('Anyone on your network can open these addresses. Your projects stay in your own browser.');
  }
  console.log(`\n  Leave this window open while you work. ${c.bold('Ctrl+C')} stops it.\n`);
  const stop = () => { console.log('\nStopped.'); r.server.close(); r.server.closeAllConnections?.(); process.exit(0); };
  process.on('SIGINT', stop); process.on('SIGTERM', stop); process.on('SIGHUP', stop);
  await show();
};
