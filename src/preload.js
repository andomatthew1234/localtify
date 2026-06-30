const { contextBridge, ipcRenderer } = require('electron');

console.log("✅ Preload script successfully injected.");

contextBridge.exposeInMainWorld('api', {
    getLibrary: () => ipcRenderer.invoke('get-library'),
    importFiles: () => ipcRenderer.invoke('import-files'),
    createPlaylist: (name) => ipcRenderer.invoke('create-playlist', name),
    updatePlaylist: (id, name, trackIds) => ipcRenderer.invoke('update-playlist', id, name, trackIds),
    updateTrack: (id, title, artist) => ipcRenderer.invoke('update-track', id, title, artist),
    deleteTrack: (id) => ipcRenderer.invoke('delete-track', id)
});