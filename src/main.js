const { app, BrowserWindow, ipcMain, dialog, protocol } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const DATA_DIR = path.join(__dirname, 'data');
const DATA_PATH = path.join(DATA_DIR, 'library.json');
const IMPORTS_PATH = path.join(__dirname, 'imports');

// Ensure directories and database exist
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(IMPORTS_PATH)) fs.mkdirSync(IMPORTS_PATH, { recursive: true });
if (!fs.existsSync(DATA_PATH)) {
    fs.writeFileSync(DATA_PATH, JSON.stringify({ tracks: [], playlists: [] }, null, 2));
}

function createWindow() {
    const win = new BrowserWindow({
        width: 1200,
        height: 800,
        backgroundColor: '#121212',
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false
        }
    });

    win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

app.whenReady().then(() => {
    protocol.registerFileProtocol('media', (request, callback) => {
        const url = request.url.replace('media://', '');
        try {
            return callback(decodeURIComponent(url));
        } catch (error) {
            console.error('Failed to load media:', error);
        }
    });

    createWindow();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
});

// --- IPC Handlers ---

ipcMain.handle('get-library', () => {
    const data = fs.readFileSync(DATA_PATH, 'utf-8');
    return JSON.parse(data);
});

ipcMain.handle('import-files', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
        title: 'Import Audio Files',
        properties: ['openFile', 'multiSelections'],
        filters: [{ name: 'Audio', extensions: ['mp3', 'wav'] }]
    });

    if (canceled || filePaths.length === 0) return null;

    const library = JSON.parse(fs.readFileSync(DATA_PATH, 'utf-8'));

    filePaths.forEach(filePath => {
        const fileName = path.basename(filePath);
        const id = crypto.randomUUID();
        const safeFileName = `${id}_${fileName}`;
        const destPath = path.join(IMPORTS_PATH, safeFileName);
        
        fs.copyFileSync(filePath, destPath);

        const newTrack = {
            id: id,
            title: fileName.replace(/\.[^/.]+$/, ""), 
            artist: "Unknown Artist",
            fileName: fileName,
            path: destPath,
            duration: "00:00", 
            dateAdded: new Date().toISOString()
        };

        library.tracks.push(newTrack);
    });

    fs.writeFileSync(DATA_PATH, JSON.stringify(library, null, 2));
    return library;
});

// Playlist Handlers
ipcMain.handle('create-playlist', (event, name) => {
    const library = JSON.parse(fs.readFileSync(DATA_PATH, 'utf-8'));
    const newPlaylist = {
        id: crypto.randomUUID(),
        name: name,
        creationDate: new Date().toISOString(),
        trackIds: []
    };
    library.playlists.push(newPlaylist);
    fs.writeFileSync(DATA_PATH, JSON.stringify(library, null, 2));
    return library;
});

ipcMain.handle('update-playlist', (event, id, name, trackIds) => {
    const library = JSON.parse(fs.readFileSync(DATA_PATH, 'utf-8'));
    const index = library.playlists.findIndex(p => p.id === id);
    if (index !== -1) {
        library.playlists[index].name = name;
        library.playlists[index].trackIds = trackIds;
        fs.writeFileSync(DATA_PATH, JSON.stringify(library, null, 2));
    }
    return library;
});

// Track Management Handlers
ipcMain.handle('update-track', (event, id, title, artist) => {
    const library = JSON.parse(fs.readFileSync(DATA_PATH, 'utf-8'));
    const trackIndex = library.tracks.findIndex(t => t.id === id);
    if (trackIndex !== -1) {
        library.tracks[trackIndex].title = title;
        library.tracks[trackIndex].artist = artist;
        fs.writeFileSync(DATA_PATH, JSON.stringify(library, null, 2));
    }
    return library;
});

ipcMain.handle('delete-track', (event, id) => {
    const library = JSON.parse(fs.readFileSync(DATA_PATH, 'utf-8'));
    const trackIndex = library.tracks.findIndex(t => t.id === id);
    
    if (trackIndex !== -1) {
        const track = library.tracks[trackIndex];
        
        // 1. Delete the physical file securely
        try {
            if (fs.existsSync(track.path)) fs.unlinkSync(track.path);
        } catch (err) {
            console.error("Failed to delete physical file:", err);
        }
        
        // 2. Remove from global tracks array
        library.tracks.splice(trackIndex, 1);
        
        // 3. Remove this track ID from every playlist it belongs to
        library.playlists.forEach(playlist => {
            playlist.trackIds = playlist.trackIds.filter(trackId => trackId !== id);
        });

        fs.writeFileSync(DATA_PATH, JSON.stringify(library, null, 2));
    }
    return library;
});