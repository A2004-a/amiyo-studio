'use strict';
const { contextBridge, ipcRenderer } = require('electron');
const call = (name, arg) => ipcRenderer.invoke(name, arg);
contextBridge.exposeInMainWorld('amiyoNative', {
  platform: process.platform,
  json: (o) => call('media:json', o),
  download: (o) => call('media:download', o),
  cancel: (id) => call('media:cancel', id),
  keys: () => call('media:keys'),
  setKey: (engine, value) => call('media:set-key', { engine, value }),
  open: (url) => call('app:open', url),
  busy: (on) => call('app:busy', !!on),
  onProgress: (fn) => { ipcRenderer.on('media:progress', (_e, p) => fn(p)); },
  onCommand: (fn) => { ipcRenderer.on('app:command', (_e, c) => fn(c)); }
});
