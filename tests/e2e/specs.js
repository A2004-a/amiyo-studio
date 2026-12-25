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
  }
};
