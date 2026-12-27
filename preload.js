const { contextBridge, ipcRenderer } = require('electron');

// One generic bridge: call(name, args) runs a handler registered in the main process,
// on(name, cb) listens for events pushed from it. Features add handlers without touching this file.
const listeners = new Map();
ipcRenderer.on('ev', (_e, name, data) => {
  for (const cb of listeners.get(name) || []) { try { cb(data); } catch (err) { console.error(err); } }
});

contextBridge.exposeInMainWorld('aurum', {
  call: (name, args) => ipcRenderer.invoke('call', name, args),
  on: (name, cb) => {
    if (!listeners.has(name)) listeners.set(name, new Set());
    listeners.get(name).add(cb);
    return () => listeners.get(name).delete(cb);
  },
  platform: process.platform
});
