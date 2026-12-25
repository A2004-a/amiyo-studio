// Each spec runs in its own app window with its own empty profile, so they can run side by side.
'use strict';
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { protocol, net, app } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const clips = 'return project.tracks.flatMap(k=>k.clips.map(c=>({k:k.kind,s:+c.start.toFixed(2),d:+c.duration.toFixed(2),i:+(c.inPoint||0).toFixed(2)})))';
const box = (t, i) => t.js(`const e=document.querySelectorAll('#tracks .clip')[${i}];const r=e.getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height}`);

module.exports = {
  async edit(t, m) {
    await t.until(`project.tracks.filter(k=>k.kind==='video').length===3`, 8000, 'default tracks');
    assert.equal(await t.js('return project.history.entries.length'), 0, 'a new project must have nothing to undo');
    assert.equal(await t.js(`const e=document.elementFromPoint(innerWidth/2,innerHeight-150);return !!e.closest('.app')`), true, 'nothing may cover the editor at start');
    await t.importFiles([m.video, m.short]);
    let c = await t.js(clips);
    assert.deepEqual(c.map((x) => [x.s, x.d]), [[0, 6], [6, 3]]);
    let r = await box(t, 1);
    await t.drag(r.x + r.w - 4, r.y + r.h / 2, r.x + r.w - 50, r.y + r.h / 2);
    c = await t.js(clips); assert.ok(c[1].d < 2.9 && c[1].s === 6, 'drag the end edge to trim: ' + JSON.stringify(c));
    await t.key('Z', ['meta']); c = await t.js(clips); assert.equal(c[1].d, 3, 'undo trim');
    await t.key('Z', ['meta', 'shift']); c = await t.js(clips); assert.ok(c[1].d < 2.9, 'redo trim');
    await t.key('Z', ['meta']);
    r = await box(t, 1);
    await t.drag(r.x + 4, r.y + r.h / 2, r.x + 50, r.y + r.h / 2);
    c = await t.js(clips); assert.ok(c[1].i > 0.1 && c[1].s > 6, 'drag the start edge to trim: ' + JSON.stringify(c));
    await t.key('Z', ['meta']);
    await t.js('setCurrentTime(2)'); r = await box(t, 0); await t.click(r.x + r.w / 2, r.y + r.h / 2); await t.js('setCurrentTime(2)');
    await t.key('S'); c = await t.js(clips); assert.equal(c.length, 3, 'S splits at the playhead');
    r = await box(t, 0); await t.click(r.x + r.w / 2, r.y + r.h / 2); await t.key('Backspace');
    c = await t.js(clips); assert.equal(c.length, 2, 'Backspace deletes the selected clip');
    await t.key('Z', ['meta']); assert.equal((await t.js(clips)).length, 3, 'undo delete');
    // Rows that did not change stay in the page; the edited row is redrawn.
    const kept = await t.js(`const a=[...document.getElementById('tracks').children];transact('x',()=>{project.tracks[0].clips[0].volume=.4});const b=[...document.getElementById('tracks').children];return [a[1]===b[1],a[0]===b[0],b.length===project.tracks.length]`);
    assert.deepEqual(kept, [true, false, true], 'only changed track rows are redrawn');
    assert.equal(await t.js(`return document.querySelectorAll('#tracks .clip').length`), 3);
  },

  async play(t, m) {
    await t.importFiles([m.video, m.audio]);
    await t.js('setCurrentTime(1)'); await t.nap(500);
    const a = await t.pixels(); assert.ok(a.mean > 20, 'the picture is drawn');
    await t.js('setCurrentTime(0)'); await t.key('Space'); await t.nap(1500);
    const s = await t.js('return {p:isPlaying,c:currentTime}'); assert.ok(s.p && s.c > 0.9 && s.c < 2.2, 'plays in real time: ' + JSON.stringify(s));
    const b = await t.pixels(); assert.notEqual(a.hash, b.hash, 'the picture moves');
    await t.key('Space'); assert.equal(await t.js('return isPlaying'), false);
  },

  async exporting(t, m) {
    await t.importFiles([m.short, m.audio]);
    const go = async (h) => {
      const n = t.downloads.length;
      await t.js(`setCurrentTime(0);document.getElementById('exportBtn').click()`); await t.until(`document.getElementById('expGo')`); await t.nap(500);
      if (h) await t.js(`const b=document.querySelector('#expSizes [data-h="${h}"]');if(!b)throw new Error('no ${h}p size');b.click()`);
      await t.js(`const o=[...document.querySelectorAll('#modalBody button')].find(b=>b.textContent.trim()==='Selected clip');document.getElementById('expGo').click()`);
      for (let i = 0; i < 400 && t.downloads.length === n; i++) await t.nap(100);
      const d = t.downloads[n]; assert.ok(d && d.state === 'completed', `${h || 'project'} export finished`);
      await t.nap(600); await t.js(`const b=document.getElementById('modalClose');b&&b.click()`); await t.nap(300);
      return JSON.parse(execFileSync(m.ffprobe, ['-v', 'error', '-show_streams', '-of', 'json', d.path])).streams;
    };
    const v = (s) => s.find((x) => x.codec_type === 'video');
    const p = await go(0); assert.deepEqual([v(p).width, v(p).height], [1280, 720]); assert.ok(p.some((x) => x.codec_type === 'audio'), 'sound is included');
    const k = await go(2160); assert.deepEqual([v(k).width, v(k).height], [3840, 2160], '4K export');
  },

  // The export window: tabs, H.265, loudness targets and "fit under a file size", each checked in the finished file.
  async delivery(t, m) {
    await t.importFiles([m.video]);
    const open = async () => { await t.js(`setCurrentTime(0);document.getElementById('exportBtn').click()`); await t.until(`document.querySelector('.xw-nav')`); await t.nap(500); };
    const go = async (code) => {
      const n = t.downloads.length; await open(); await t.js(code); await t.nap(300); await t.js(`document.getElementById('expGo').click()`);
      for (let i = 0; i < 300 && t.downloads.length === n; i++) await t.nap(100);
      const d = t.downloads[n]; assert.ok(d && d.state === 'completed', 'export finished'); await t.until(`document.querySelector('.xw-ready .xw-film')`);
      await t.until(`document.querySelector('.xw-film').videoWidth`, 5000, 'the finished video plays in the card');
      const line = await t.js(`const s=document.querySelector('.xw-line').textContent;document.getElementById('rdClose').click();return s`); await t.nap(200);
      return { line, path: d.path, size: fs.statSync(d.path).size, streams: JSON.parse(execFileSync(m.ffprobe, ['-v', 'error', '-count_frames', '-show_streams', '-of', 'json', d.path])).streams };
    };
    const v = (x) => x.streams.find((k) => k.codec_type === 'video');
    const loud = (p) => { const r = require('node:child_process').spawnSync('ffmpeg', ['-hide_banner', '-i', p, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr.split('Summary:')[1]; return { i: +/I:\s+(-?[\d.]+)/.exec(r)[1], peak: +/Peak:\s+(-?[\d.]+)/.exec(r)[1] }; };
    await open();
    const tabs = await t.js(`const o={};for(const b of document.querySelectorAll('.xw-nav [data-t]')){b.click();o[b.dataset.t]=[...document.querySelectorAll('#xwPage button,#xwPage input,#xwPage textarea')].filter(e=>e.offsetParent).length}return o`);
    assert.ok(Object.keys(tabs).length === 6 && Object.values(tabs).every((n) => n > 0), 'every tab has controls: ' + JSON.stringify(tabs));
    assert.ok(await t.js(`const b=document.getElementById('expGo').getBoundingClientRect();return document.getElementById('expGo').contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))`), 'Start is always in reach');
    await t.js(`document.getElementById('modalClose').click()`); await t.nap(200);
    for (const i of [1, 2, 3]) {   // Sound only, GIF and Pictures, and back again
      await open(); await t.js(`document.querySelectorAll('.xw-kind button')[${i}].click()`); await t.until(`/^Export (audio|GIF|image sequence)$/.test(document.getElementById('modalTitle').textContent)&&document.querySelector('.xw-kind')`);
      await t.js(`document.querySelectorAll('.xw-kind button')[0].click()`); await t.until(`document.querySelector('.xw-nav')`, 3000, 'back to Video'); await t.js(`document.getElementById('modalClose').click()`); await t.nap(400);
    }
    const pick = (l) => `document.querySelector('#expLoud [data-l="${l}"]').click();`;
    const ids = await t.js(`document.getElementById('exportBtn').click();await new Promise(r=>setTimeout(r,900));const o=[...document.querySelectorAll('#expLoud [data-l]')].map(b=>[b.dataset.l,b.textContent]);const h=!!document.querySelector('#expFmtRow [data-id="hevc"]');document.getElementById('modalClose').click();return {o,h}`); await t.nap(200);
    const id = (k) => ids.o.find((x) => x[1].includes(k))[0];
    const a = await go(pick(id('14 LUFS'))); let q = loud(a.path);
    assert.equal(v(a).codec_name, 'h264'); assert.equal(+v(a).nb_read_frames, 180, 'no frame is missing');
    assert.ok(Math.abs(q.i + 14) < 0.7 && q.peak <= -0.8, 'YouTube loudness: ' + JSON.stringify(q));
    const b = await go((ids.h ? `document.querySelector('#expFmtRow [data-id="hevc"]').click();` : '') + pick(id('23 LUFS'))); q = loud(b.path);
    if (ids.h) { assert.equal(v(b).codec_name, 'hevc'); assert.equal(v(b).codec_tag_string, 'hvc1', 'the tag Apple players need'); }
    assert.equal(+v(b).nb_read_frames, 180); assert.ok(Math.abs(q.i + 23) < 0.7, 'TV loudness: ' + JSON.stringify(q));
    execFileSync('ffmpeg', ['-v', 'error', '-xerror', '-i', b.path, '-f', 'null', '-']);
    const c = await go(`document.querySelector('#expFmtRow [data-id="mp4"]').click();${pick('off')}const i=document.getElementById('xwFitOwn');i.value='1';i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}));`);
    assert.ok(c.size <= 1048576 && c.size > 400000, 'fits under 1 MB without wasting it: ' + c.size); assert.equal(+v(c).nb_read_frames, 180);
    console.log(`     ${a.line}\n     ${b.line}\n     ${c.line} (limit 1 MB)`);
  },

  // Built-in sounds: every recipe is sound, and a row can be dropped anywhere on the timeline.
  async library(t, m) {
    const r = await t.js(`const A=AMIYO_AUDIO,bad=[],seen={};for(const d of A.sfx){const k=d.name.toLowerCase();if(seen[k])bad.push('twice: '+k);seen[k]=1;const [L,R]=d.stereo();let p=0,ok=1,e=0;for(let i=0;i<L.length;i++){const a=Math.abs(L[i]),b=Math.abs(R[i]);if(!(a<2&&b<2))ok=0;if(a>p)p=a;if(b>p)p=b;e+=a*a}
      if(!ok||p<.1||p>.9||Math.abs(L[L.length-1])>.02||Math.abs(L[0])>.05||Math.abs(L.length/44100-d.dur)>.02||e/L.length<1e-6)bad.push(d.name+' peak '+p.toFixed(2)+' '+L.length/44100+'/'+d.dur)}return {n:A.sfx.length,bad}`);
    assert.deepEqual(r.bad, []); assert.ok(r.n >= 200, r.n + ' sounds');
    await t.importFiles([m.video]); await t.js(`activePanel='audio';renderLeftPanel()`); await t.until(`document.querySelector('#auList .au-row[draggable] canvas')`);
    await t.js(`const q=document.getElementById('auQ');q.value='inception';q.dispatchEvent(new Event('input',{bubbles:true}))`); await t.nap(400);
    assert.equal(await t.js(`return document.querySelector('#auList .au-name b').textContent`), 'Braam', 'finds a sound by what people call it');
    const s = await t.js(`const row=document.querySelector('#auList .au-row'),dt=new DataTransfer(),n=document.getElementById('timelineInner').getBoundingClientRect(),x=n.left+labelW()+timeToPx(3),el=document.getElementById('timelineScroll'),y=el.getBoundingClientRect().top+60,f=(k,e)=>e.dispatchEvent(new DragEvent(k,{bubbles:true,cancelable:true,dataTransfer:dt,clientX:x,clientY:y}));
      f('dragstart',row);f('dragover',el);f('drop',el);f('dragend',row);await new Promise(r=>setTimeout(r,900));const c=project.tracks.filter(k=>k.kind==='audio').flatMap(k=>k.clips);return c.map(k=>[k.start,k.duration])`);
    assert.ok(s.length === 1 && Math.abs(s[0][0] - 3) < 0.05 && s[0][1] > 3, 'dropped at 3 s: ' + JSON.stringify(s));
    // The ruler, the playhead and the clips share one zero point.
    const z = await t.js(`setCurrentTime(0);await new Promise(r=>setTimeout(r,200));const c=document.querySelector('#tracks .clip').getBoundingClientRect().left,n=document.getElementById('timelineInner').getBoundingClientRect().left+labelW();return Math.abs(c-n)`);
    assert.ok(z <= 1.5, 'clips start where the ruler says 0: off by ' + z);
    t.win.setContentSize(1000, 700); await t.nap(900);
    const p = await t.js(`const c=document.querySelector('#tracks .clip').getBoundingClientRect().left,h=document.getElementById('playhead').getBoundingClientRect();return Math.abs(h.left+h.width/2-c)`);
    assert.ok(p <= 2, 'the playhead stays on the clips when the window gets smaller: off by ' + p);
  },

  async persist(t, m) {
    await t.importFiles([m.short]); await t.nap(3000);
    const before = await t.js(clips);
    await t.wc.reload(); await t.nap(800); await t.ready(); await t.nap(2000);
    assert.deepEqual(await t.js(clips), before, 'the project comes back after a restart');
    await t.js('setCurrentTime(1)'); await t.nap(700); assert.ok((await t.pixels()).mean > 20, 'its media comes back too');
  },

  async panels(t) {
    const r = await t.js(`const o={};for(const b of document.querySelectorAll('.navbtn')){b.click();await new Promise(r=>setTimeout(r,80));const p=document.getElementById('leftPanel');o[b.dataset.panel]=p.innerText.trim().length}return o`);
    assert.ok(Object.keys(r).length >= 18); for (const k in r) assert.ok(r[k] > 20, `panel ${k} is empty`);
    const n = await t.js(`return document.querySelectorAll('#pp5Menu .m').length`);
    for (let i = 0; i < n; i++) {
      const b = await t.js(`const e=document.querySelectorAll('#pp5Menu .m')[${i}],r=e.getBoundingClientRect();window.__v=new Set([...document.querySelectorAll('button,[role=menuitem]')].filter(e=>e.getClientRects().length));return [e.textContent,r.x+r.width/2,r.y+r.height/2]`);
      await t.click(b[1], b[2]);
      assert.ok(await t.js(`return [...document.querySelectorAll('button,[role=menuitem]')].some(e=>e.getClientRects().length&&!__v.has(e))`), `menu ${b[0]} opens`);
      await t.key('Escape');
    }
  },

  // Search against canned answers in each service's documented format: no network, same result every time.
  async search(t, m) {
    const J = (o) => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json' } });
    const F = 'https://cdn.example.com/clip.mp4', I = 'https://cdn.example.com/t.jpg', seen = {};
    const answers = {
      'api.openverse.org': () => ({ results: [{ title: '<img src=x onerror=window.__xss=1>', creator: 'A', license_url: 'https://creativecommons.org/licenses/by/4.0/', foreign_landing_url: 'https://example.com/a', thumbnail: I, url: I }, { title: 'nd', license_url: 'https://creativecommons.org/licenses/by-nd/4.0/', url: I }] }),
      'commons.wikimedia.org': (u) => u.searchParams.get('gsrsearch').includes('bitmap') ? { query: { pages: [{ index: 1, title: 'File:Sea.jpg', videoinfo: [{ url: I, mime: 'image/jpeg', thumburl: I, descriptionurl: 'https://commons.wikimedia.org/wiki/File:Sea.jpg', extmetadata: {} }] }] } } : ({ query: { pages: [{ index: 1, title: 'File:Sea.webm', videoinfo: [{ url: F, mime: 'video/webm', thumburl: I, descriptionurl: 'https://commons.wikimedia.org/wiki/File:Sea.webm', duration: 3, extmetadata: { Artist: { value: '<a href="x">Bo</a>' }, LicenseShortName: { value: 'CC0' } }, derivatives: [{ transcodekey: '720p.vp9.webm', src: F }] }] }] } }),
      'archive.org': (u) => u.pathname.startsWith('/metadata') ? { result: [{ name: 'a b.mp4', height: '480', size: '9' }] } : { response: { docs: [{ identifier: 'x', title: 'Old film', licenseurl: 'http://creativecommons.org/licenses/publicdomain/' }] } },
      'images-api.nasa.gov': (u) => u.pathname.startsWith('/asset') ? { collection: { items: [{ href: 'http://cdn.example.com/n~orig.mov' }, { href: 'http://cdn.example.com/n~medium.mp4' }] } } : { collection: { items: [{ data: [{ title: 'Earth', nasa_id: 'e1', center: 'GSFC' }], links: [{ href: I }] }] } },
      'openaccess-api.clevelandart.org': () => ({ data: [{ title: 'Sea', creators: [{ description: 'C' }], url: 'https://clevelandart.org/1', images: { web: { url: I }, print: { url: I, width: '10', height: '10' } } }] }),
      'api.pexels.com': (u) => u.pathname.startsWith('/videos') ? { videos: [{ url: 'https://www.pexels.com/video/big-sea-12/', user: { name: 'P' }, image: I, duration: 4, width: 1920, height: 1080, video_files: [{ file_type: 'video/mp4', width: 1920, height: 1080, link: F }] }] } : { photos: [{ alt: 'p', photographer: 'P', url: F, src: { medium: I, large2x: I } }] },
      'pixabay.com': (u) => u.pathname.includes('videos') ? { hits: [{ tags: 'sea', user: 'U', pageURL: F, duration: 3, videos: { large: { url: '', height: 0 }, medium: { url: F, width: 1280, height: 720, thumbnail: I }, small: {}, tiny: { url: F } } }] } : { hits: [{ tags: 's', user: 'U', pageURL: F, webformatURL: I, largeImageURL: I }] },
      'api.unsplash.com': () => ({ results: [{ alt_description: 'u', user: { name: 'U' }, links: { html: F, download_location: 'https://api.unsplash.com/d' }, urls: { small: I } }] }),
      'freesound.org': () => ({ results: [{ name: 's', username: 'F', license: 'http://creativecommons.org/publicdomain/zero/1.0/', duration: 2, url: F, previews: { 'preview-hq-mp3': F } }] }),
      'api.giphy.com': () => ({ data: [{ title: 'g', url: F, images: { original: { mp4: F, width: '9', height: '9' }, fixed_width_still: { url: I } } }] })
    };
    protocol.handle('https', (req) => {
      const u = new URL(req.url); (seen[u.hostname] = seen[u.hostname] || []).push({ url: u.href, auth: req.headers.get('authorization') });
      if (u.hostname === 'cdn.example.com') return u.pathname.endsWith('.jpg') ? new Response(fs.readFileSync(m.image), { headers: { 'content-type': 'image/jpeg' } }) : new Response(fs.readFileSync(m.short), { headers: { 'content-type': 'video/mp4' } });
      if (u.hostname === 'evil.example.com') return new Response('<html>', { headers: { 'content-type': 'text/html' } });
      if (u.pathname.startsWith('/download/')) return new Response(fs.readFileSync(m.short), { headers: { 'content-type': 'video/mp4' } });
      return answers[u.hostname] ? J(answers[u.hostname](u)) : new Response('', { status: 404 });
    });
    const E = await t.js('return Object.keys(AmiyoStock.engines)'); assert.equal(E.length, 10);
    for (const id of ['pexels', 'pixabay', 'unsplash', 'freesound', 'giphy']) await t.js(`await amiyoNative.setKey('${id}','test-key-${id}')`);
    const stored = fs.readFileSync(path.join(app.getPath('userData'), 'media-keys.json'), 'utf8'); assert.ok(!stored.includes('test-key'), 'keys are stored encrypted');
    const find = async (kind) => { await t.js(`await AmiyoStock.open('sea','${kind}')`); await t.until(`document.querySelectorAll('.ss-item').length && !document.querySelector('.ss-status').textContent`, 8000, 'results'); await t.nap(200); return t.js(`return [...document.querySelectorAll('.ss-chip')].map(e=>e.querySelector('button').textContent)`); };
    for (const [kind, n] of [['image', 7], ['audio', 5], ['video', 6]]) {
      const chips = await find(kind); assert.equal(chips.length, n, kind + ' engines: ' + chips);
      if (kind === 'image') { assert.ok(chips.every((c) => / · 1$/.test(c)), 'each engine answers once and no-derivatives items are left out: ' + chips); assert.equal(await t.js('return window.__xss||0'), 0, 'result text is never run as HTML'); }
      if (kind === 'video') assert.ok(chips.every((c) => / · 1$/.test(c)), chips.join());
    }
    assert.equal(seen['api.pexels.com'][0].auth, 'test-key-pexels'); assert.ok(seen['pixabay.com'][0].url.includes('key=test-key-pixabay'));
    assert.ok(!JSON.stringify([seen['api.openverse.org'], seen['archive.org'], seen['cdn.example.com']]).includes('test-key'), 'keys only go to their own service');
    const refused = async (code) => assert.ok(await t.js(`try{await (${code});return false}catch(e){return true}`), code);
    await refused(`amiyoNative.json({url:'https://evil.example.com/',engine:'pexels',id:'a'})`); await refused(`amiyoNative.json({url:'https://evil.example.com/',id:'b'})`);
    await refused(`amiyoNative.download({url:'https://127.0.0.1/x.mp4',id:'c'})`); await refused(`amiyoNative.download({url:'file:///etc/passwd',id:'d'})`); await refused(`amiyoNative.download({url:'https://evil.example.com/',id:'e'})`);
    const press = (engine, label) => t.js(`const c=[...document.querySelectorAll('.ss-item')].find(c=>c.innerText.includes('${engine}'));[...c.querySelectorAll('button')].find(b=>b.textContent==='${label}').click()`);
    await press('NASA', 'Add to timeline'); await t.until(`document.querySelector('.ss-ok')`, 15000, 'import'); assert.equal((await t.js(clips)).length, 1, 'added to the timeline');
    await press('Internet Archive', 'Media only');
    // Same bytes as the first file: the app asks before importing it twice, and the question must be on top of the search sheet.
    await t.until(`document.querySelector('.adlg-ok')`, 8000, 'duplicate question');
    assert.ok(await t.js(`const b=document.querySelector('.adlg-ok'),r=b.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===b`), 'the question is reachable');
    await t.js(`document.querySelector('.adlg-ok').click()`);
    await t.until(`document.querySelectorAll('.ss-ok').length===2`, 15000, 'second import'); assert.equal((await t.js(clips)).length, 1, 'media only stays off the timeline');
    assert.match(await t.js('return AmiyoStock.credits()'), /Earth.*NASA/);
    await t.key('Escape'); assert.equal(await t.js(`return document.getElementById('stockSheet').hidden`), true);
  },

  // Run alone: these numbers are only meaningful on a quiet machine.
  // Every tool answers: it changes something, opens something, or says why it cannot. Nothing fails quietly.
  async tools(t, m) {
    const { BrowserWindow } = require('electron');
    await t.until(`project.tracks.filter(k=>k.kind==='video').length===3`, 8000, 'default tracks');
    await t.importFiles([m.video, m.short]); await t.calm();
    await t.js(`window.__said=[];const o=window.toast;window.toast=function(x){__said.push(String(x));return o.apply(this,arguments)};
      window.__saved=JSON.stringify(serializableProject());window.confirm=()=>false;
      window.__fresh=(ct)=>{const h=JSON.parse(__saved);restoreSerializable(h);project.history={entries:[],index:-1};const V=project.tracks.find(k=>k.kind==='video'&&k.clips.length);selectedClipId=V.clips[0].id;selectedTrackId=V.id;V.clips.forEach((c,i)=>c.selected=!i);renderAll();setCurrentTime(ct==null?2:ct);__said.length=0;try{document.activeElement.blur()}catch(e){}}`);
    const say = () => t.js('return __said.join(" | ")');
    const hist = () => t.js('return project.history.entries.length');
    const first = 'project.tracks.find(k=>k.kind==="video"&&k.clips.length).clips[0]';
    const askWin = async () => { for (let i = 0; i < 60; i++) { const w = BrowserWindow.getAllWindows().find((x) => x !== t.win && x.isVisible()); if (w) return w; await t.nap(50); } throw new Error('no question window'); };
    // questions: a typed answer, and Cancel
    for (const [act, want] of [['v.value="4";f.requestSubmit()', '4'], ['c.click()', null]]) {
      const got = t.js('return window.prompt("How long?","3")'), w = await askWin();
      assert.equal(await w.webContents.executeJavaScript('document.getElementById("m").textContent+"/"+document.getElementById("v").value'), 'How long?/3');
      await w.webContents.executeJavaScript(`const f=document.getElementById("f"),v=document.getElementById("v"),c=document.getElementById("c");setTimeout(()=>{${act}},20);1`);
      assert.equal(await got, want);
    }
    // nothing to do = said so, and nothing to undo
    for (const [run, re] of [['ungroupSelected()', /not grouped/], ['unlinkSelected()', /not linked/], ['document.getElementById("qGaps").click()', /No gaps/], ['amiyoX.setVoice(0)', /already off/], ['amiyoX.setEq("off")', /already off/], ['amiyoX.trackBulk("solo")', /audio tracks/]]) {
      await t.js(`__fresh();await ${run}`); await t.nap(80);
      assert.match(await say(), re, run); assert.equal(await hist(), 0, run + ' must not add an undo step');
    }
    // two clips on one track cannot share a start
    await t.js(`__fresh();const V=project.tracks.find(k=>k.kind==='video'&&k.clips.length);V.clips.forEach(c=>c.selected=true);renderAll();alignSelectedStart()`);
    assert.match(await say(), /different tracks/); assert.equal(await t.js('return project.tracks.find(k=>k.kind==="video"&&k.clips.length).clips[1].start'), 6);
    // several stages, one Undo
    for (const run of ['amiyoX.reverseClip()', 'amiyoX.setVoice(2)', 'amiyoX.setEq("voice")']) {
      await t.js(`__fresh();await ${run}`); assert.equal(await hist(), 1, run + ' must be one undo step: ' + await say());
      await t.js('undo()'); assert.equal(await t.js(`const c=${first};return !!(c.reverse||c.audioDetached)`), false, run + ' undone');
    }
    // keys do what the menus print next to them
    const key = async (k, mod, check, why) => { await t.js('__fresh()'); await t.key(k, mod); await t.nap(150); assert.ok(await t.js('return !!(' + check + ')'), why + ' — ' + await say()); await t.js('try{closeModal()}catch(e){}'); };
    const title = 'document.getElementById("modalTitle").textContent', count = 'project.tracks.reduce((n,k)=>n+k.clips.length,0)', was = await t.js('return ' + count);
    await key('x', ['meta'], `${count}===${was - 1}`, 'Cut');
    await key('t', ['meta'], `${count}===${was + 1}`, 'New text');
    await key('p', ['meta', 'shift'], `/palette/i.test(${title})`, 'Command palette');
    await key('F1', [], `/help/i.test(${title})`, 'Help');
    await key('End', [], 'Math.abs(currentTime-amiyoContentEnd())<.01', 'End goes to the end of the last clip');
    await key('Down', [], 'Math.abs(currentTime-6)<.02', 'Down goes to the next edit');
    await key('Up', [], 'currentTime<.02', 'Up goes to the previous edit');
    await t.js('__fresh();transact("gap",()=>{project.tracks.find(k=>k.kind==="video"&&k.clips.length).clips[1].start=9})'); // room to move
    await t.js(`const V=project.tracks.find(k=>k.kind==='video'&&k.clips.length);selectedClipId=V.clips[1].id;V.clips.forEach((c,i)=>c.selected=i===1);renderAll()`);
    await t.key('Left', ['alt', 'shift']); const at = await t.js('return project.tracks.find(k=>k.kind==="video"&&k.clips.length).clips[1].start');
    assert.ok(Math.abs(at - (9 - 1 / 30)) < 0.003, 'nudge moves one frame: ' + at);
    // every command in the palette exists and is listed once
    const bad = await t.js(`const L=amiyoX.paletteCommands(),out=[],seen={};for(const c of L){if(seen[c.name])out.push('twice: '+c.name);seen[c.name]=1;
      const path=/^\\s*([\\w$.]+)\\(/.exec(c.run);let f=window;for(const k of (path?path[1]:'?').split('.'))f=f==null?undefined:f[k];if(typeof f!=='function'||!/\\((?:[^()]*)\\)\\s*;?\\s*$/.test(c.run)||/\\((?!\\s*[-.\\d'"{)]|true|false|null)/.test(c.run))out.push('missing: '+c.name+' '+c.run)}
      __fresh();for(const n of ['Next marker','Mute selected clips','Monitor: zoom 50%','Match Color']){try{amiyoX.runCommandString(L.find(c=>c.name===n).run)}catch(e){out.push(n+': '+e.message)}}
      try{amiyoX.runCommandString("alert(document.title)");out.push('ran code')}catch(e){}return [L.length,out]`);
    assert.ok(bad[0] > 200); assert.deepEqual(bad[1], []);
    // one tool window at a time
    await t.js('amiyoQueue.open();amiyoFadePresets.open();amiyoSmooth.open()');
    assert.equal(await t.js(`return [...document.querySelectorAll('.akSheet')].filter(e=>e.style.display==='flex').length`), 1, 'one tool window at a time');
    await t.key('Escape');
    // every menu item runs without an error
    const menus = await t.js(`const out=[];HTMLInputElement.prototype.click=function(){};const z=ms=>new Promise(r=>setTimeout(r,ms));const bar=[...document.querySelectorAll('#pp5Menu .m')];let n=0;
      for(const b of bar)for(let j=0;;j++){__fresh();if(!b.classList.contains('open'))b.click();if(!b.classList.contains('open'))b.click();const it=document.querySelectorAll('#pp5Pop .it')[j];if(!it)break;
        const label=it.textContent;if(/Export captions|Save project/.test(label)){continue}it.click();await z(130);n++;if(__said.some(x=>/went wrong|not supported|Unknown/i.test(x)))out.push(label+': '+__said.join(' '));try{closeModal()}catch(e){}}
      return [n,out]`);
    assert.ok(menus[0] >= 40, 'menu items ran: ' + menus[0]); assert.deepEqual(menus[1], []);
  },
  async perf(t, m) {
    await t.importFiles([m.video, m.audio]);
    await t.js(`const base=project.tracks.find(k=>k.kind=='video').clips[0],ab=project.tracks.find(k=>k.kind=='audio').clips[0];for(const k of project.tracks.filter(k=>k.kind=='video'||k.kind=='audio').slice(0,6)){const b=k.kind=='video'?base:ab;k.clips=[];for(let i=0;i<40;i++)k.clips.push({...JSON.parse(JSON.stringify(b)),id:uid('clip'),start:i*3,duration:2.9,inPoint:i%3,outPoint:i%3+2.9})}renderAll()`);
    await t.nap(2000); await t.js('setCurrentTime(0)'); await t.nap(300);
    await t.js('play()'); const p = await t.frames(4000); await t.js('pause()'); await t.nap(400);
    t.js(`const e=performance.now()+2200;let i=0;(function f(){amiyoZoomBy(Math.sin(i++/20)>0?1.03:1/1.03,300,true);if(performance.now()<e)requestAnimationFrame(f)})()`);
    const z = await t.frames(2000); await t.nap(600);
    const e = await t.js(`const r=[];for(let i=0;i<12;i++){const s=performance.now();transact('n',()=>{project.tracks[0].clips[2].volume=.5+i/100});r.push(performance.now()-s);await new Promise(r=>setTimeout(r,120))}r.sort((a,b)=>a-b);return +r[6].toFixed(1)`);
    console.log(`     240 clips: play ${p.fps} fps (worst frame ${p.worst} ms), zoom ${z.fps} fps (worst ${z.worst} ms), edit ${e} ms`);
    assert.ok(p.fps > 50, 'playback fps ' + p.fps); assert.ok(z.fps > 45, 'zoom fps ' + z.fps); assert.ok(e < 80, 'edit ms ' + e);
  },

  // Speed, reverse and effects on a clip with sound used to drop the export, silently, to a live screen recording: WebM, about 12 pictures a second.
  async mixed(t, m) {
    await t.importFiles([m.shaky, m.audio]); await t.nap(500);
    await t.js(`const v=project.tracks.find(k=>k.kind==='video'&&k.clips.length),c=v.clips[0],n=(o)=>Object.assign(JSON.parse(JSON.stringify(c)),{duration:1.5},o);v.clips=[n({id:'x1',speed:2,start:0}),n({id:'x2',reverse:true,start:1.5}),n({id:'x3',start:3,transitionIn:{name:'fade',duration:.4}})];const a=project.tracks.find(k=>k.kind==='audio'&&k.clips.length);a.duck=true;a.clips[0].duration=4.5;a.clips[0].eqFx={p:'custom',g:[0,3,0,0,0],hp:0,lp:0};project.settings.limiter={on:true,ceiling:-1};renderAll()`);
    await t.js(`setCurrentTime(0);document.getElementById('exportBtn').click()`); await t.until(`document.getElementById('expGo')`); await t.nap(500);
    assert.equal(await t.js('return amiyoXT.predict().fast'), true, 'the dialog promises the fast export');
    await t.js(`document.getElementById('expGo').click()`);
    for (let i = 0; i < 300 && !t.downloads.length; i++) await t.nap(100);
    const s = JSON.parse(execFileSync(m.ffprobe, ['-v', 'error', '-show_streams', '-of', 'json', t.downloads[0].path])).streams, v = s.find((x) => x.codec_type === 'video');
    assert.deepEqual([v.codec_name, v.avg_frame_rate, +v.nb_frames], ['h264', '30/1', 135], 'every picture is in the file');
    assert.ok(s.some((x) => x.codec_name === 'aac'), 'sound is included');
  },

  async sound(t, m) {
    await t.until(`project.tracks.filter(k=>k.kind==='audio').length>1`, 8000, 'default tracks');
    await t.importFiles([m.audio]);
    const r = await t.js(`const SR=48000,a=Object.values(project.assets)[0],k=project.tracks.filter(x=>x.kind==='audio'),clip=(o)=>Object.assign({id:'z'+Math.random(),assetId:a.id,start:0,duration:3,inPoint:0,volume:1,speed:1},o),mix=(o,d,tr)=>amiyoFastMix([{c:clip(o),t:tr||k[0],a}],0,d||3,null,0);
const rms=(b,x)=>{const d=b.getChannelData(0),i=x*SR|0;let s=0;for(let j=i;j<i+4800;j++)s+=d[j]*d[j];return Math.sqrt(s/4800)};const hz=(b,x)=>{const d=b.getChannelData(0),i0=x*SR|0;let f=-1,l=0,n=0;for(let i=i0;i<i0+9600;i++)if(d[i]<0&&d[i+1]>=0){if(f<0)f=i;else n++;l=i}return Math.round(n*SR/(l-f))};
for(const x of project.tracks)x.clips=[];const o={};let b=await mix({});o.plain=[hz(b,1),rms(b,1)];b=await mix({speed:2});o.fast=[hz(b,1.5),rms(b,1.5)];b=await mix({speed:.5,duration:6},6);o.slow=[hz(b,4),rms(b,4)];b=await mix({reverse:true});o.rev=[hz(b,1),rms(b,1)];
k[1].clips=[clip({start:1,duration:1})];k[0].duck=true;b=await mix({});o.duck=[rms(b,.5),rms(b,1.7),rms(b,2.8)];k[0].duck=false;k[1].clips=[];return o`);
    for (const n of ['plain', 'fast', 'slow', 'rev']) { assert.ok(Math.abs(r[n][0] - 220) <= 2, `${n} keeps its pitch: ${r[n][0]} Hz`); assert.ok(Math.abs(r[n][1] / r.plain[1] - 1) < 0.03, `${n} keeps its level`); }
    assert.ok(r.duck[1] < r.duck[0] * 0.35 && r.duck[2] > r.duck[0] * 0.95, 'music dips under the voice and comes back: ' + r.duck);
  },

  // Each of these once called a function hidden in another script block, or simply gave a wrong result.
  async features(t, m) {
    await t.importFiles([m.shaky, m.audio, m.short]); await t.nap(700);
    const set = `const mk=(n,o)=>{const a=Object.values(project.assets).find(a=>a.name===n);return Object.assign({id:'d'+n,assetId:a.id,start:0,duration:3,inPoint:0,outPoint:3,volume:1,opacity:1,scale:1,x:.5,y:.5,speed:1,effects:[],keyframes:[]},o)};for(const k of project.tracks)k.clips=[];const vt=project.tracks.filter(k=>k.kind==='video'),at=project.tracks.filter(k=>k.kind==='audio'),sel=(c,k)=>{selectedClipId=c.id;selectedTrackId=k.id;project.tracks.forEach(k=>k.clips.forEach(x=>x.selected=x===c))},wait=ms=>new Promise(r=>setTimeout(r,ms)),find=id=>project.tracks.flatMap(k=>k.clips).find(c=>c.id===id);`;
    const run = (code) => t.js(set + code);
    const duck = await run(`const a=mk('c.wav',{duration:6,outPoint:6}),v=mk('c.wav',{id:'v',start:2,duration:2});at[0].clips=[a];at[1].clips=[v];renderAll();sel(a,at[0]);W35Duck.settings.src='audio';await W35Duck.run();return find(a.id).volumeKeyframes.map(p=>p.v)`);
    assert.ok(Math.min(...duck) < 0.3 && duck.at(-1) === 1, 'smart duck: ' + duck);
    assert.ok((await run(`const c=mk('shaky.mp4');vt[0].clips=[c];renderAll();sel(c,vt[0]);activePanel='color';renderLeftPanel();document.querySelector('.colpreset[data-p="noir"]').click();return getClip().clip.effects.length`)) >= 3, 'colour presets');
    assert.deepEqual(await run(`vt[0].clips=[mk('shaky.mp4')];renderAll();amiyoSetIO(1,2);AMIYO_PR2_S07.cutRange(true);amiyoSetIO(null,null);return vt[0].clips.map(c=>[c.start,c.duration])`), [[0, 1], [1, 1]], 'extract In to Out');
    assert.equal(await run(`vt[0].clips=[mk('shaky.mp4')];renderAll();amiyoSpeedZones.freeze(1,1);return project.tracks.flatMap(k=>k.clips).filter(c=>c.freeze).length`), 1, 'freeze hold');
    assert.ok(await run(`at[0].clips=[mk('c.wav')];renderAll();return isFinite((await amiyoLufs.measure()).lufs)`), 'loudness meter');
    assert.deepEqual(await run(`await idbPut('snapshots','e2e',[7]);await wait(100);return await idbGet('snapshots','e2e')`), [7], 'timeline versions can be stored');
    const rev = await run(`const c=mk('shaky.mp4');vt[0].clips=[c];renderAll();const snd=()=>project.tracks.filter(k=>k.kind==='audio').flatMap(k=>k.clips).map(c=>project.assets[c.assetId].name.slice(0,8)),o=[];for(let i=0;i<2;i++){project.tracks.forEach(k=>k.clips.forEach(x=>x.selected=true));selectedClipId='dshaky.mp4';await amiyoX.reverseClip();o.push([!!find('dshaky.mp4').reverse,snd()])}return o`);
    assert.deepEqual(rev, [[true, ['Reversed']], [false, ['shaky.mp']]], 'reverse turns picture and sound once, and back');
    const cam = await run(`vt[0].clips=[mk('shaky.mp4')];vt[1].clips=[mk('b.mp4')];renderAll();activePanel='multicam';renderLeftPanel();const q=s=>document.querySelector('#leftPanel '+s);for(const i of [0,1])q('[data-mc-add="'+vt[i].id+'"]').click();q('#mcLiveBtn').click();const o=[vt[1].clips[0].opacity];setCurrentTime(1);await wait(200);q('[data-mc-cut="'+vt[1].id+'"]').click();o.push(...vt.slice(0,2).map(k=>k.clips.map(c=>c.opacity)));q('#mcLiveBtn').click();return o`);
    assert.deepEqual(cam, [0, [1, 0], [0, 1]], 'multicam starts on angle 1 and cuts to angle 2');
    const sil = await run(`const c=mk('shaky.mp4',{duration:4,outPoint:4});vt[0].clips=[c];renderAll();sel(c,vt[0]);activePanel='ai';renderLeftPanel();document.getElementById('rsFind').click();for(let i=0;i<60&&!document.getElementById('rsGo');i++)await wait(50);document.getElementById('rsGo').click();return vt[0].clips.map(c=>+c.duration.toFixed(1))`);
    assert.deepEqual(sil, [1.3, 1.4], 'silence is cut, no slivers left: ' + sil);
    const stab = await run(`const c=mk('shaky.mp4');vt[0].clips=[c];renderAll();const raw=await AMIYO_STABILIZE.analyze({clip:c,asset:project.assets[c.assetId]}),W=1280,true_=n=>22*Math.sin(2*Math.PI*1.3*n/30)+10*Math.sin(2*Math.PI*5*n/30);let e=0;for(let i=1;i<80;i++)e=Math.max(e,Math.abs((raw.px[i]-raw.px[i-1])*W+(true_(i)-true_(i-1))));return [raw.ts.length,+e.toFixed(1)]`);
    assert.ok(stab[0] >= 90 && stab[1] < 4, 'the stabiliser measures the real shake on every frame: ' + stab);
    const title = await run(`addTextClip('Hi');const seen=[],p=CanvasRenderingContext2D.prototype,o=p.fillText;p.fillText=function(x){seen.push(x);return o.apply(this,arguments)};setCurrentTime(getClip().clip.start+1);await wait(300);p.fillText=o;return seen.some(x=>/Nothing at/.test(x))`);
    assert.equal(title, false, 'no hint text behind a title');
  },

  async projects(t, m) {
    const card = () => t.js(`return !document.getElementById('welcomeOverlay').classList.contains('hide')`); assert.ok(await card(), 'welcome card on an empty project');
    await t.js(`addTextClip('Hi');1`); await t.nap(400); assert.ok(!(await card()), 'the card does not cover a title'); await t.js('undo()'); await t.nap(400);
    await t.importFiles([m.video, m.short]); await t.nap(500);
    const count = () => t.js(`return project.tracks.reduce((n,k)=>n+k.clips.length,0)`), answer = async (word) => { await t.until(`document.querySelector('[role=alertdialog]')`, 4000, 'the question'); await t.js(`[...document.querySelectorAll('[role=alertdialog] button')].find(b=>b.textContent.trim()===${JSON.stringify(word)}).click()`); await t.nap(600); };
    const n = await count(), kinds = await t.js(`return project.tracks.map(k=>k.kind)`); assert.ok(n >= 2);
    await t.js(`AmiyoProject.create();1`); await answer('Cancel'); assert.equal(await count(), n, 'cancel keeps the project');
    await t.js(`AmiyoProject.create();1`); await answer('New project'); assert.equal(await count(), 0, 'the timeline is empty'); assert.ok(await t.js(`return project.tracks.some(k=>k.kind==='video')&&project.tracks.some(k=>k.kind==='audio')`), 'tracks are ready');
    await t.js('undo()'); await t.nap(500); assert.equal(await count(), n, 'undo brings it back'); assert.deepEqual(await t.js(`return project.tracks.map(k=>k.kind)`), kinds);
    assert.ok(await t.js(`setCurrentTime(1);await new Promise(r=>setTimeout(r,900));const d=viewCanvas.getContext('2d').getImageData(0,0,viewCanvas.width,viewCanvas.height).data;let s=0;for(let i=0;i<d.length;i+=4001)s+=d[i];return s>500`), 'and its pictures');
    // a subtitle file shows its preview, also when the subtitle window was open before
    for (const f of ['a.srt', 'b.srt']) { await t.js(`AMIYO_SUBS.import(new File(['1\\n00:00:01,000 --> 00:00:02,000\\nHello\\n'],'${f}'));1`); await t.nap(500); assert.ok(await t.js(`return document.getElementById('subRoot').offsetParent&&document.getElementById('subRoot').innerText.includes('${f}')`), f + ' preview'); await t.js('closeModal()'); }
    // the export window opens again from every way of leaving it
    const shown = () => t.js(`return document.getElementById('modalBackdrop').style.display!=='none'&&/^Export video/.test(document.getElementById('modalBackdrop').innerText.trim())`);
    for (const leave of [`document.getElementById('modalClose').click()`, 'closeModal()']) { await t.js(`exportProject();1`); await t.nap(700); assert.ok(await shown()); await t.js(`${leave};exportProject();1`); await t.nap(1100); assert.ok(await shown(), 'opens again after ' + leave); await t.js('closeModal()'); await t.nap(700); }
    assert.ok(Math.abs(await t.js(`runPreExportQC();const s=[...document.querySelectorAll('.kpi')].find(k=>/Duration/.test(k.textContent)).querySelector('b').textContent;closeModal();const e=Math.max(...project.tracks.flatMap(k=>k.clips.map(c=>c.start+c.duration)));const p=s.split(':').map(Number);return p.reduce((a,b)=>a*60+b,0)-e`)) < 0.05, 'the check before export shows the real length');
  },

  async find(t, m) {
    await t.importFiles([m.video, m.short]); await t.nap(500);
    const type = async (q) => { await t.js(`const i=document.getElementById('usInput');i.value=${JSON.stringify(q)};i.dispatchEvent(new Event('input',{bubbles:true}))`); await t.nap(120); };
    const open = async (q) => { await t.key('f', ['meta']); await t.nap(80); await type(q); };
    // every kind of content is listed
    const g = await t.js(`AmiyoSearch.refresh();const g={};AmiyoSearch.items().forEach(i=>g[i.group]=(g[i.group]||0)+1);return g`);
    for (const k of ['Tools', 'Panels', 'Clip settings', 'Inside panels', 'Help', 'Media', 'On the timeline', 'Sound effects', 'Music beds', 'Transitions', 'Filters', 'Effects', 'Colour looks', 'Animations', 'Titles', 'Caption styles', 'Shapes and graphics', 'Stickers', 'Backgrounds', 'Layouts', 'Templates', 'Settings', 'Export presets', 'Export settings', 'Shortcuts']) assert.ok(g[k] > 0, 'search lists ' + k + ': ' + JSON.stringify(g));
    assert.ok(g.Tools > 600, 'all tools: ' + g.Tools);
    // the right thing comes first, with other spellings and slips of the finger
    const want = { split: 'Split', crop: 'Crop', blurr: 'Blur', undo: 'Undo', export: 'Export video', subtitles: 'Captions', shaky: 'Stabilize', opacity: 'Opacity', resolution: 'Resolution', 'moody blue': 'Moody blue', youtube: 'YouTube', 'heavy rain': 'Heavy rain', 'dark mode': 'Bright or dark mode' };
    const first = await t.js(`const w=${JSON.stringify(want)},o={};for(const q in w)o[q]=(AmiyoSearch.find(q).filter(x=>x.chip!=='project')[0]||{}).name;return o`);
    assert.deepEqual(first, want);
    const ms = await t.js(`const a=performance.now();for(let i=0;i<20;i++)AmiyoSearch.find('fade in');return (performance.now()-a)/20`); assert.ok(ms < 12, 'a search is instant: ' + ms);
    // results act: a transition on the cut, a sound, a title, a filter, a jump in time, a clip setting
    const state = () => t.js(`const cs=project.tracks.flatMap(t=>t.clips);return {n:cs.length,tr:cs.filter(c=>c.transitionIn).map(c=>c.transitionIn.name),fx:cs.filter(c=>(c.effects||[]).length||c.filter).length,t:currentTime,open:document.getElementById('usRoot')?.hidden===false}`);
    await t.js(`const v=project.tracks.find(k=>k.kind==='video'&&k.clips.length>1);if(!v)throw new Error('two clips on one track are needed');v.clips.sort((a,b)=>a.start-b.start);v.clips[1].start=v.clips[0].start+v.clips[0].duration;selectedClipId=v.clips[0].id;selectedTrackId=v.id;renderAll();document.activeElement.blur()`).catch(async () => {
      await t.js(`const a=Object.values(project.assets).filter(x=>x.type==='video');for(const x of a)addAssetToTimeline(x.id);const v=project.tracks.find(k=>k.kind==='video'&&k.clips.length>1);v.clips.sort((a,b)=>a.start-b.start);selectedClipId=v.clips[0].id;selectedTrackId=v.id;renderAll()`);
    });
    const a = await state(); await open('wipe left'); await t.key('Enter'); await t.nap(250); let b = await state();
    assert.deepEqual([b.tr, b.open], [['wipe-left'], false], 'Enter puts the transition on the cut and closes the box');
    await open('camera shutter'); await t.key('Enter'); await t.nap(500); b = await state(); assert.equal(b.n, a.n + 1, 'a sound is added');
    await open('0:01.5'); await t.key('Enter'); await t.nap(120); assert.ok(Math.abs((await state()).t - 1.5) < 0.02, 'a time moves the playhead');
    await open('crop'); await t.key('Enter'); await t.nap(500);
    assert.deepEqual(await t.js(`const e=document.getElementById('cropGroup');return [!!e.querySelector('input').offsetParent,document.querySelector('#ppInspTabs [data-t="clip"]').getAttribute('aria-selected')]`), [true, 'true'], 'Crop opens in the CLIP tab');
    // sections of the CLIP tab open and close from their heading
    const fold = await t.js(`const g=document.getElementById('cropGroup'),h=g.querySelector('h3'),v=()=>!!g.querySelector('input').offsetParent,o=[];for(let i=0;i<2;i++){h.click();await new Promise(r=>setTimeout(r,60));o.push(v())}return o`); assert.deepEqual(fold, [false, true]);
    // groups, no result, Escape; nothing goes online by itself
    await open(''); await t.key('Tab'); assert.equal(await t.js(`return document.querySelector('.us-chips .on').textContent`), 'Tools');
    await type('zzzqqq'); assert.match(await t.js(`return document.getElementById('usList').innerText`), /matches[\s\S]*Search online videos/);
    await t.key('Escape'); await t.key('Escape'); assert.equal((await state()).open, false, 'Escape clears, then closes');
  },

  async bright(t, m) {
    await t.importFiles([m.video]); await t.nap(500);
    // the drawn colour of every background and text, after the page's own inversion is taken into account
    const r = await t.js(`if(document.documentElement.dataset.theme!=='light')amiyoToggleTheme();await new Promise(r=>setTimeout(r,500));
      const M=c=>{const[r,g,b]=c,m=[[-.574,1.43,.144],[.426,.43,.144],[.426,1.43,-.856]];return m.map(q=>Math.min(255,Math.max(0,q[0]*r+q[1]*g+q[2]*b)))},I=c=>c.map(v=>255-v);
      const draw=(e,c)=>{for(let n=e;n&&n.nodeType===1;n=n.parentElement){const f=getComputedStyle(n).filter;if(/invert/.test(f))c=/^invert/.test(f)?M(I(c)):I(M(c))}return c};
      const A=s=>{const v=(/\\(([^)]+)\\)/.exec(s)||[,'0,0,0,0'])[1].split(/[ ,\\/]+/).map(Number);if(v.length<4)v.push(1);return v},L=c=>{const f=c.map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*f[0]+.7152*f[1]+.0722*f[2]};
      const bad=[];let n=0;const look=(w,root)=>{for(const e of root.querySelectorAll('*')){if(![...e.childNodes].some(k=>k.nodeType===3&&k.data.trim().length>1)||e.disabled||e.closest(':disabled,.clip,canvas,.thumb,#previewStage,#prMeter,#am3Info,svg,.track-label .type')||!e.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue;const b=e.getBoundingClientRect();if(b.width<8||b.height<8||b.top<0||b.top>innerHeight||b.left>innerWidth)continue;
        let st=[],x=e,skip=false;for(;x&&x.nodeType===1;x=x.parentElement){const s=getComputedStyle(x),c=A(s.backgroundColor);if(/gradient|url/.test(s.backgroundImage)){skip=true;break}if(c[3]>0){st.push([draw(x,c.slice(0,3)),c[3]]);if(c[3]>.98)break}}if(skip)continue;let bg=[238,240,244];for(const[q,a]of st.reverse())bg=bg.map((v,i)=>v*(1-a)+q[i]*a);
        const c=A(getComputedStyle(e).color),fg=draw(e,c.slice(0,3)).map((v,i)=>v*c[3]+bg[i]*(1-c[3])),p=L(fg),q=L(bg),k=(Math.max(p,q)+.05)/(Math.min(p,q)+.05);n++;if(k<3.7)bad.push(w+' '+(e.id||e.className||e.tagName)+' '+k.toFixed(1)+' "'+e.textContent.trim().slice(0,16)+'"')}};
      const z=ms=>new Promise(r=>setTimeout(r,ms));look('main',document.body);for(const p of ['text','audio','transitions','effects','color','captions','templates','stock']){document.querySelector('.navbtn[data-panel="'+p+'"]').click();await z(260);look(p,document.getElementById('leftPanel'))}
      document.querySelector('#ppInspTabs [data-t="clip"]').click();await z(150);look('clip',document.getElementById('inspector'));AmiyoSearch.open('fade');await z(350);look('search',document.getElementById('usRoot'));AmiyoSearch.close();exportProject();await z(400);look('export',document.getElementById('modalBody'));closeModal();
      const bgOf=q=>draw(document.querySelector(q),A(getComputedStyle(document.querySelector(q)).backgroundColor).slice(0,3)).map(Math.round);const o={n,bad:[...new Set(bad)],side:bgOf('.sidebar'),btn:bgOf('#exportBtn')};amiyoToggleTheme();await z(200);o.dark=A(getComputedStyle(document.querySelector('.sidebar')).backgroundColor).slice(0,3);return o`);
    assert.ok(r.n > 250, 'text checked: ' + r.n); assert.deepEqual(r.bad, [], 'all text is easy to read in bright mode');
    assert.ok(r.side.every((v) => v > 250), 'panels are white: ' + r.side); assert.ok(Math.abs(r.btn[0] - 200) < 6 && Math.abs(r.btn[1] - 79) < 6, 'main button: ' + r.btn);
    assert.deepEqual(r.dark, [21, 23, 27], 'dark mode is unchanged');
  },

  async looks(t, m) {
    await t.importFiles([m.shaky, m.short]); await t.nap(500);
    const r = await t.js(`const W=640,H=360,cv=()=>{const c=document.createElement('canvas');c.width=W;c.height=H;return c},A=cv(),B=cv(),C=cv(),a=A.getContext('2d'),b=B.getContext('2d'),g=C.getContext('2d',{willReadFrequently:true});a.fillStyle='#333';a.fillRect(0,0,W,H);b.fillStyle='#ddd';b.fillRect(0,0,W,H);for(let i=0;i<8;i++){a.fillStyle='hsl('+i*45+' 90% 55%)';a.fillRect(i*80,0,80,180+i*20);b.fillStyle='hsl('+(i*45+180)+' 70% 35%)';b.fillRect(0,i*48,W-i*36,48)}const px=c=>c.getContext('2d').getImageData(0,0,W,H).data,dif=(x,y)=>{let s=0;for(let i=0;i<x.length;i+=4)s+=Math.abs(x[i]-y[i])+Math.abs(x[i+1]-y[i+1])+Math.abs(x[i+2]-y[i+2]);return s/(W*H*3)};const pa=px(A),pb=px(B),bad=[],sig={};for(const T of AMIYO_TRANSITIONS.list){const at=p=>{g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.filter='none';g.globalCompositeOperation='source-over';g.drawImage(B,0,0);AMIYO_TRANSITIONS.drawOn(g,T.id,p,A,W,H);return px(C)};const s=dif(at(0),pa),e=dif(at(1),pb),mid=at(.25);if(s>4)bad.push(T.id+' jumps at the start '+s.toFixed(0));if(e>4)bad.push(T.id+' jumps at the end '+e.toFixed(0));let k=0;for(let i=0;i<mid.length;i+=53)k=(k*33+mid[i])|0;if(sig[k])bad.push(T.id+' is the same as '+sig[k]);sig[k]=T.id}return bad`);
    assert.deepEqual(r, [], 'every transition starts and ends clean, and all differ');
    const c = await t.js(`const v=project.tracks.find(k=>k.kind==='video'&&k.clips.length),k=v.clips[0];const avg=async()=>{setCurrentTime(.5);await new Promise(r=>setTimeout(r,300));await renderPreviewFrame();const d=viewCanvas.getContext('2d').getImageData(0,0,viewCanvas.width,viewCanvas.height).data;let s=[0,0,0];for(let i=0;i<d.length;i+=404)for(let q=0;q<3;q++)s[q]+=d[i+q];return s.map(x=>x/(d.length/404))};const a=await avg();k.look='moody_blue';const b=await avg();k.look='none';k.blendMode='multiply';const m=await avg();return {a,b,m}`);
    assert.ok(c.b[2] / c.b[0] > c.a[2] / c.a[0] * 1.1, 'Moody Blue is blue: ' + JSON.stringify(c));
    assert.ok(Math.abs(c.m[1] - c.a[1]) < 4, 'Multiply with nothing underneath shows the picture, not black: ' + JSON.stringify(c));
  },

  async layout(t) {
    const w = () => t.js(`const r=q=>document.querySelector(q).getBoundingClientRect();return {l:Math.round(r('.sidebar').width),r:Math.round(r('#inspectorCol').width),t:Math.round(r('.center>.timeline').height),b:[...document.querySelectorAll('.st-split')].map(e=>{const q=e.getBoundingClientRect();return [q.x+q.width/2,q.y+q.height/2]})}`);
    const a = await w();
    await t.drag(a.b[0][0], 500, a.b[0][0] + 60, 500); await t.drag(a.b[1][0], 500, a.b[1][0] - 50, 500); let b = await w();
    await t.drag(b.b[2][0], b.b[2][1], b.b[2][0], b.b[2][1] - 80); b = await w();
    assert.ok(Math.abs(b.l - a.l - 60) < 3 && Math.abs(b.r - a.r - 50) < 3 && Math.abs(b.t - a.t - 80) < 6, 'splitters move the panels: ' + JSON.stringify([a, b]));
    t.wc.reload(); await t.nap(500); await t.ready(); await t.nap(1500); const c = await w();
    assert.deepEqual([c.l, c.r, c.t], [b.l, b.r, b.t], 'sizes are kept after a restart');
    await t.js('AmiyoLayout.reset()'); await t.nap(200); const d = await w(); assert.deepEqual([d.l, d.r, d.t], [a.l, a.r, a.t], 'reset');
  },
};
