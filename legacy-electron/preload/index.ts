import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('api', {
  loadLibrary: () => ipcRenderer.invoke('library:load'),
  saveLibrary: (lib: unknown) => ipcRenderer.invoke('library:save', lib),
  trackInfo: (url: string) => ipcRenderer.invoke('track:info', url)
})
