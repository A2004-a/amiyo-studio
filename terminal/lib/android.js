'use strict';
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), { spawnSync } = require('node:child_process');
/* Gradle 8.5 runs on Java 17 to 21: find one, and the SDK */
module.exports = () => {
  const e = process.env, home = os.homedir();
  const sdk = [e.ANDROID_HOME, e.ANDROID_SDK_ROOT, path.join(home, 'Library', 'Android', 'sdk'), path.join(home, 'Android', 'Sdk'), e.LOCALAPPDATA && path.join(e.LOCALAPPDATA, 'Android', 'Sdk'), '/usr/local/lib/android/sdk', '/opt/android/sdk'].find((p) => p && fs.existsSync(p));
  const ver = (h) => { const r = spawnSync(h ? path.join(h, 'bin', 'java') : 'java', ['-version'], { encoding: 'utf8' }); return +(/version "(\d+)/.exec(r.stderr || '') || [])[1] || 0; };
  let homes = [e.JAVA_HOME, '']; const mac = '/Library/Java/JavaVirtualMachines';
  try { homes = homes.concat(fs.readdirSync(mac).map((d) => path.join(mac, d, 'Contents', 'Home'))); } catch { /* not a Mac */ }
  homes.push('/Applications/Android Studio.app/Contents/jbr/Contents/Home');
  let java = 0, javaHome = null, any = 0; for (const h of homes) { if (h === undefined || (h && !fs.existsSync(h))) continue; const v = ver(h); any = any || v; if (v >= 17 && v <= 21) { java = v; javaHome = h || null; break; } }
  const why = !java ? (any ? `needs Java 17 to 21, and this computer has Java ${any}` : 'needs Java 17') : !sdk ? 'needs the Android SDK (it comes with Android Studio)' : '';
  return { ready: !why, why, sdk, java, javaHome };
};
