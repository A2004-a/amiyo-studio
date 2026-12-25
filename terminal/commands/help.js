'use strict';
const { pkg } = require('../lib/paths'), { c, fail } = require('../lib/screen');
const MORE = {
  open: ['amiyo', '--web   use the browser instead'],
  web: ['amiyo web [options]', '-p, --port 8080   use this port (normally 3000)', '--no-open         do not open the browser', '--network         let other devices on your network open it'],
  update: ['amiyo update [--check]', '--check   only say whether there is a newer version', '', 'Your own changes are never overwritten. If there are any, it stops and says so.'],
  doctor: ['amiyo doctor'],
  setup: ['amiyo setup [--remove]', '--remove   take the "amiyo" command away again'],
  test: ['amiyo test [names]', 'quick      files and structure (a few seconds)', 'app        drives the real app (about a minute)', 'terminal   every terminal command', 'pages      the screen checks', 'all        everything', '', 'With no name it runs quick and terminal.'],
  build: ['amiyo build mac | win | linux | android', 'The finished installer is in the dist folder.', 'win, linux: the first build downloads what it needs. android: needs Java 17 and the Android SDK.'],
  version: ['amiyo version'], help: ['amiyo help [command]'],
};
module.exports = ([name], COMMANDS) => {
  if (name) {
    if (!COMMANDS[name]) fail(`There is no command "${name}".`, 'See them all: amiyo help');
    const [use, ...lines] = MORE[name]; return console.log(`\n${COMMANDS[name]}\n\n  ${c.cyan(use)}\n${lines.map((l) => (l ? `    ${l}` : '')).join('\n')}${lines.length ? '\n' : ''}`);
  }
  console.log(`\n${c.bold('Amiyo Studio')} ${c.dim(`v${pkg.version}`)}\n\n  ${c.cyan('amiyo'.padEnd(16))}Open Amiyo Studio\n${Object.entries(COMMANDS).filter(([k]) => k !== 'open').map(([k, v]) => `  ${c.cyan(`amiyo ${k}`.padEnd(16))}${v}`).join('\n')}\n\nMore about one of them: ${c.cyan('amiyo help web')}\n`);
};
