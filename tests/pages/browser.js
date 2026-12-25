'use strict';
// The browser for the screen checks: Chrome when this computer has it, otherwise the project's own Electron. Pictures go to tests/pages/out.
const fs = require('node:fs'), path = require('node:path'), { spawn } = require('node:child_process');
const { electron } = require('../../terminal/lib/paths');
const env = process.env, chrome = [env.CHROME_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', env.ProgramFiles && path.join(env.ProgramFiles, 'Google', 'Chrome', 'Application', 'chrome.exe')].find((p) => p && fs.existsSync(p));
const OUT = path.join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
function launch(args) {
  const e = { ...env }; delete e.ELECTRON_RUN_AS_NODE;
  const file = chrome || electron(); if (!file) throw new Error('These checks need Chrome, or the desktop app (npm install).');
  const p = spawn(file, chrome ? args : [path.join(__dirname, 'window.js'), ...args], { stdio: ['ignore', 'ignore', 'pipe'], env: e });
  p.stderr.resume(); const end = p.kill.bind(p); p.kill = () => end('SIGKILL');   // a throwaway window: never wait for it to say goodbye
  process.on('exit', () => p.kill()); return p;
}
module.exports = { launch, OUT };
