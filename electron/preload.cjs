const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld(
  'pulseQuest',
  Object.freeze({
    getSessionInfo: () => ipcRenderer.invoke('pq:session-info'),
  }),
);
