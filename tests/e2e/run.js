// npm run test:e2e            all specs (three at a time, then performance alone)
// npm run test:e2e edit play  only these
'use strict';
const { spawn, execFileSync } = require('node:child_process');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const electron = require('electron');
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'amiyo-e2e-out-'));
const f = (n) => path.join(out, n);
const ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a]);
ff('-f', 'lavfi', '-i', 'testsrc2=s=1280x720:r=30:d=6', '-f', 'lavfi', '-i', 'sine=440:d=6', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', f('a.mp4'));
ff('-f', 'lavfi', '-i', 'testsrc=s=1280x720:r=30:d=3', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', f('b.mp4'));
ff('-f', 'lavfi', '-i', 'sine=220:d=6', '-c:a', 'pcm_s16le', f('c.wav'));
ff('-f', 'lavfi', '-i', 'testsrc=s=320x180', '-frames:v', '1', f('d.jpg'));
ff('-f', 'lavfi', '-i', 'mandelbrot=s=1600x900:r=30:start_scale=0.02:end_scale=0.02:maxiter=300', '-frames:v', '1', f('still.png'));
ff('-loop', '1', '-framerate', '30', '-i', f('still.png'), '-f', 'lavfi', '-i', "aevalsrc='0.4*sin(2*PI*300*t)*lt(mod(t,2),1.2)':s=48000", '-t', '4', '-vf', 'crop=1280:720:160+22*sin(2*PI*1.3*n/30)+10*sin(2*PI*5*n/30):90', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', f('shaky.mp4'));
const media = JSON.stringify({ video: f('a.mp4'), short: f('b.mp4'), audio: f('c.wav'), image: f('d.jpg'), shaky: f('shaky.mp4'), ffprobe: 'ffprobe' });
const run = (name) => new Promise((done) => {
  const t0 = Date.now(), p = spawn(electron, [path.join(__dirname, 'one.js'), name, out, media], { stdio: ['ignore', 'pipe', 'pipe'] });
  let so = '', se = ''; p.stdout.on('data', (d) => { so += d; }); p.stderr.on('data', (d) => { se += d; });
  p.on('close', (code) => { console.log(`${code ? 'FAIL' : 'ok  '} ${name} (${((Date.now() - t0) / 1000).toFixed(1)}s)`); if (so.trim()) console.log(so.trimEnd()); if (code) console.log(se.split('\n').filter((l) => !/deprecat|:ERROR:/.test(l)).slice(-14).join('\n')); done(code ? 1 : 0); });
});
(async () => {
  const want = process.argv.slice(2), all = ['delivery', 'exporting', 'library', 'features', 'mixed', 'edit', 'looks', 'search', 'persist', 'sound', 'layout', 'play', 'panels', 'tools', 'projects', 'find', 'bright'].filter((n) => !want.length || want.includes(n));
  let bad = 0; const next = async () => { while (all.length) { const r = await run(all.shift()); bad += r; } };
  await Promise.all([next(), next(), next()]);
  if (!want.length || want.includes('perf')) bad += await run('perf');
  if (bad) console.log(`${bad} failed. Screenshots: ${out}`); else fs.rmSync(out, { recursive: true, force: true });
  process.exit(bad ? 1 : 0);
})();
