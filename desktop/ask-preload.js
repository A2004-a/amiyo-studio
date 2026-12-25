'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('ask', {
  get: () => ipcRenderer.invoke('ask:get'),
  size: (h) => ipcRenderer.send('ask:size', h),
  done: (v) => ipcRenderer.send('ask:done', v)
});
