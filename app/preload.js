const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('deskApp', {
  isDesktop: true,
  openSticky: () => ipcRenderer.send('sticky:open'),
  isStickyOpen: () => ipcRenderer.invoke('sticky:exists'),
  closeSticky: () => ipcRenderer.send('sticky:close'),
  setStickySize: (w, h) => ipcRenderer.send('sticky:size', { w, h }),
  setStickySide: (side, w, h, offset) => ipcRenderer.send('sticky:side-set', { side, w, h, offset }),
  onStickySide: (cb) => ipcRenderer.on('sticky:side', (_e, cfg) => cb(cfg)),
  openNote: (id) => ipcRenderer.send('sticky:note', String(id || '')),
  closeNote: () => ipcRenderer.send('sticky:note-close'),
  focusMain: () => ipcRenderer.send('main:focus')
});
