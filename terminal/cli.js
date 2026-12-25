'use strict';
// Reads what was typed and hands it to one file in terminal/commands/.
const { c, fail } = require('./lib/screen');

if (Number(process.versions.node.split('.')[0]) < 18) fail(`Amiyo Studio needs Node.js 18 or newer. You have ${process.versions.node}. Get it from https://nodejs.org`);

const COMMANDS = {
  open: 'Open Amiyo Studio (the desktop app if it is here, else your browser)',
  web: 'Run it in your browser',
  update: 'Get the latest version from GitHub',
  doctor: 'Check that everything is set up, and say how to fix what is not',
  setup: 'Make "amiyo" work in every terminal window',
  test: 'Run the checks',
  build: 'Make an installer: mac, win, linux or android',
  version: 'Show the version',
  help: 'Show this help, or help for one command',
};
const ALSO = { start: 'open', app: 'open', browser: 'web', serve: 'web', upgrade: 'update', install: 'setup', check: 'doctor', '--update': 'update', '-v': 'version', '--version': 'version', '-version': 'version', '-h': 'help', '--help': 'help', '-help': 'help', '/?': 'help' };

let args = process.argv.slice(2);
let name = args[0];
if (name === undefined) name = 'open';
else if (ALSO[name]) { name = ALSO[name]; args = args.slice(1); }
else if (COMMANDS[name]) args = args.slice(1);
else if (/^(-p|--port|--no-open|--network)(=|$)/.test(name)) name = 'web';     // "amiyo -p 8080" has always meant the browser
else if (name.startsWith('-')) fail(`There is no option "${name}".`, 'See them all: amiyo help');
else {
  const near = Object.keys(COMMANDS).concat(Object.keys(ALSO).filter((k) => /^[a-z]/.test(k))).find((k) => distance(k, name) <= 2);
  fail(`There is no command "${name}".`, near ? `Did you mean: amiyo ${near}` : 'See them all: amiyo help');
}
if (name !== 'help' && args.some((a) => a === '-h' || a === '--help')) { args = [name]; name = 'help'; }

function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); row = next; }
  return row[b.length];
}

Promise.resolve().then(() => require(`./commands/${name}.js`)(args, COMMANDS)).catch((e) => {
  if (process.env.AMIYO_DEBUG) console.error(e);
  fail(e.message || String(e), e.hint);
});
