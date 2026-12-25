'use strict';
(async () => {
  const $ = (id) => document.getElementById(id), q = await window.ask.get();
  $('m').textContent = q.message; $('v').value = q.value; $('v').focus(); $('v').select();
  $('f').addEventListener('submit', (e) => { e.preventDefault(); window.ask.done($('v').value); });
  $('c').addEventListener('click', () => window.ask.done(null));
  addEventListener('keydown', (e) => { if (e.key === 'Escape') window.ask.done(null); });
  window.ask.size($('f').offsetHeight);
})();
