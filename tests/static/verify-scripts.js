'use strict';
// Checks the syntax of the PowerShell scripts with PowerShell itself (Windows, or "pwsh" on a Mac or Linux).
const { spawnSync } = require('node:child_process'), path = require('node:path');
const root = path.resolve(__dirname, '..', '..'), shell = ['pwsh', 'powershell.exe'].find((s) => spawnSync(s, ['-NoProfile', '-Command', 'exit 0']).status === 0);
if (!shell) { console.log('– Skipped: PowerShell is not installed on this computer.'); process.exit(0); }
let bad = 0;
for (const f of ['install.ps1', 'update.ps1', 'version.ps1', path.join('bin', 'amiyo.ps1')]) {
  const file = path.join(root, f).replace(/'/g, "''"), r = spawnSync(shell, ['-NoProfile', '-Command', `$e = $null; [void][System.Management.Automation.Language.Parser]::ParseFile('${file}', [ref]$null, [ref]$e); if ($e.Count) { $e | ForEach-Object { $_.ToString() }; exit 1 }`], { encoding: 'utf8' });
  if (r.status) bad++; console.log(`${r.status ? '✗' : '✓'} ${f}${r.status ? `\n${r.stdout}${r.stderr}` : ''}`);
}
process.exit(bad ? 1 : 0);
