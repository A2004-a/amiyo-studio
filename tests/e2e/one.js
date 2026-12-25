'use strict';
const { app } = require('electron');
const { launch } = require('./harness');
const [name, out, media] = process.argv.slice(2);
setTimeout(() => { console.error('spec took too long'); app.exit(3); }, 75000);
launch({ name, out }).then(async (t) => {
  try {
    await t.ready(); await t.nap(900);
    await require('./specs')[name](t, JSON.parse(media));
    if (t.errors.length) throw new Error('console errors:\n' + t.errors.slice(0, 5).join('\n'));
    app.exit(0);
  } catch (e) { await t.shot('failed').catch(() => {}); console.error(e.stack || e); app.exit(1); }
}).catch((e) => { console.error(e); app.exit(1); });
