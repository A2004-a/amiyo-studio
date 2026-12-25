'use strict';
const { contextBridge, ipcRenderer } = require('electron');
const call = (name, arg) => ipcRenderer.invoke(name, arg);
contextBridge.exposeInMainWorld('amiyoNative', {
  platform: process.platform,
  ask: (message, value) => ipcRenderer.sendSync('app:ask', message, value),
  json: (o) => call('media:json', o),
  download: (o) => call('media:download', o),
  cancel: (id) => call('media:cancel', id),
  keys: () => call('media:keys'),
  setKey: (engine, value) => call('media:set-key', { engine, value }),
  open: (url) => call('app:open', url),
  exportFolder: (act) => call('files:folder', act),
  showFile: (p) => call('files:show', p),
  openFile: (p) => call('files:open', p),
  onSaved: (fn) => { ipcRenderer.on('files:saved', (_e, f) => fn(f)); },
  busy: (on) => call('app:busy', !!on),
  onProgress: (fn) => { ipcRenderer.on('media:progress', (_e, p) => fn(p)); },
  onCommand: (fn) => { ipcRenderer.on('app:command', (_e, c) => fn(c)); }
});
