'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('picker', {
  onSources: cb => ipcRenderer.on('picker:sources', (_e, list, canAudio) => cb(list, canAudio)),
  choose: (id, audio) => ipcRenderer.send('picker:choose', id, !!audio),
  cancel: () => ipcRenderer.send('picker:choose', null, false)
});
