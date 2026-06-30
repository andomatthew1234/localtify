// Audio Pipeline & State Setup
const audioPlayer = new Audio();
let currentLibrary = { tracks: [], playlists: [] };
let currentView = 'all-songs';
let currentViewTracks = []; 
let currentTrackGlobalId = null; 
let isPlaying = false;
let trackIdBeingEdited = null; // Track ID for the edit modal

// DOM Elements
const elements = {
    viewTitle: document.getElementById('view-title'),
    primaryActionBtn: document.getElementById('btn-primary-action'),
    manageTracksBtn: document.getElementById('btn-manage-tracks'),
    trackList: document.getElementById('track-list'),
    playlistContainer: document.getElementById('playlist-container'),
    addPlaylistBtn: document.getElementById('btn-add-playlist'),
    navAllSongs: document.getElementById('nav-all-songs'),
    
    // Player
    playBtn: document.getElementById('btn-play'),
    prevBtn: document.getElementById('btn-prev'),
    nextBtn: document.getElementById('btn-next'),
    seekBar: document.getElementById('seek-bar'),
    timeCurrent: document.getElementById('time-current'),
    timeTotal: document.getElementById('time-total'),
    npTitle: document.getElementById('now-playing-title'),
    npArtist: document.getElementById('now-playing-artist'),

    // Playlist Modal
    modalPlaylist: document.getElementById('manage-modal'),
    modalNameInput: document.getElementById('playlist-name-input'),
    modalTrackList: document.getElementById('modal-track-list'),
    modalSave: document.getElementById('btn-modal-save'),
    modalCancel: document.getElementById('btn-modal-cancel'),

    // Global Tracks Modal
    modalManageTracks: document.getElementById('manage-tracks-modal'),
    globalTrackList: document.getElementById('global-track-list'),
    trackSearchInput: document.getElementById('track-search-input'),
    closeManageTracksBtn: document.getElementById('btn-close-manage-tracks'),

    // Edit Single Track Modal
    modalEditTrack: document.getElementById('edit-track-modal'),
    editTitleInput: document.getElementById('edit-title-input'),
    editArtistInput: document.getElementById('edit-artist-input'),
    btnEditSave: document.getElementById('btn-edit-save'),
    btnEditCancel: document.getElementById('btn-edit-cancel')
};

// --- Initialization & UI Routing ---
async function initApp() {
    currentLibrary = await window.api.getLibrary();
    renderSidebar();
    renderView();
    setupEventListeners();
}

function renderSidebar() {
    elements.playlistContainer.innerHTML = '';
    currentLibrary.playlists.forEach(playlist => {
        const li = document.createElement('li');
        li.className = 'nav-item';
        if (currentView === playlist.id) li.classList.add('active');
        li.textContent = playlist.name;
        li.dataset.id = playlist.id;
        
        li.addEventListener('click', () => {
            currentView = playlist.id;
            updateSidebarSelection();
            renderView();
        });
        
        elements.playlistContainer.appendChild(li);
    });
}

function updateSidebarSelection() {
    document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
    const activeEl = document.querySelector(`.nav-item[data-id="${currentView}"]`);
    if (activeEl) activeEl.classList.add('active');
}

function renderView() {
    if (currentView === 'all-songs') {
        elements.viewTitle.textContent = "All Songs";
        elements.primaryActionBtn.textContent = "Import Tracks";
        elements.manageTracksBtn.classList.remove('hidden');
        currentViewTracks = currentLibrary.tracks;
    } else {
        const playlist = currentLibrary.playlists.find(p => p.id === currentView);
        if (!playlist) return; 
        
        elements.viewTitle.textContent = playlist.name;
        elements.primaryActionBtn.textContent = "Manage Playlist";
        elements.manageTracksBtn.classList.add('hidden');
        
        currentViewTracks = currentLibrary.tracks.filter(t => playlist.trackIds.includes(t.id));
    }
    
    renderTrackTable(currentViewTracks);
}

function renderTrackTable(tracks) {
    elements.trackList.innerHTML = '';
    tracks.forEach((track, index) => {
        const tr = document.createElement('tr');
        tr.className = 'track-row';
        if (track.id === currentTrackGlobalId) tr.classList.add('playing');

        tr.innerHTML = `
            <td class="col-num" title="Play ${track.title}">
                <span class="track-index">${index + 1}</span>
                <span class="track-play-icon">▶</span>
            </td>
            <td class="track-title-cell">${track.title}</td>
            <td>${track.artist}</td>
            <td class="col-dur" style="text-align: right;">${track.duration || '--:--'}</td>
        `;
        
        tr.addEventListener('dblclick', () => playTrack(index));
        const playCell = tr.querySelector('.col-num');
        playCell.addEventListener('click', (e) => {
            e.stopPropagation();
            playTrack(index);
        });

        elements.trackList.appendChild(tr);
    });
}

// --- Action Handlers ---
async function handlePrimaryAction() {
    if (currentView === 'all-songs') {
        const updatedLibrary = await window.api.importFiles();
        if (updatedLibrary) {
            currentLibrary = updatedLibrary;
            renderView(); 
        }
    } else {
        openManagePlaylistModal();
    }
}

// --- Playlist Management Modal ---
function openManagePlaylistModal() {
    const playlist = currentLibrary.playlists.find(p => p.id === currentView);
    if (!playlist) return;

    elements.modalNameInput.value = playlist.name;
    elements.modalTrackList.innerHTML = '';

    currentLibrary.tracks.forEach(track => {
        const isChecked = playlist.trackIds.includes(track.id);
        const div = document.createElement('label');
        div.className = 'modal-track-item';
        div.style.cursor = 'pointer';
        div.innerHTML = `
            <div class="track-info-group">
                <input type="checkbox" value="${track.id}" ${isChecked ? 'checked' : ''}>
                <span>${track.title} - ${track.artist}</span>
            </div>
        `;
        elements.modalTrackList.appendChild(div);
    });

    elements.modalPlaylist.classList.remove('hidden');
}

function closeManagePlaylistModal() {
    elements.modalPlaylist.classList.add('hidden');
}

async function saveManagePlaylistModal() {
    const newName = elements.modalNameInput.value.trim() || "Untitled Playlist";
    const checkboxes = elements.modalTrackList.querySelectorAll('input[type="checkbox"]:checked');
    const selectedTrackIds = Array.from(checkboxes).map(cb => cb.value);

    currentLibrary = await window.api.updatePlaylist(currentView, newName, selectedTrackIds);
    closeManagePlaylistModal();
    renderSidebar(); 
    renderView();    
}

async function createNewPlaylist() {
    currentLibrary = await window.api.createPlaylist("New Playlist");
    currentView = currentLibrary.playlists[currentLibrary.playlists.length - 1].id;
    renderSidebar();
    updateSidebarSelection();
    renderView();
    openManagePlaylistModal();
}

// --- Global Tracks Management Modal ---
function openManageTracksModal() {
    elements.trackSearchInput.value = '';
    renderManageTracksList(currentLibrary.tracks);
    elements.modalManageTracks.classList.remove('hidden');
}

function closeManageTracksModal() {
    elements.modalManageTracks.classList.add('hidden');
}

function renderManageTracksList(tracksToRender) {
    elements.globalTrackList.innerHTML = '';
    
    if (tracksToRender.length === 0) {
        elements.globalTrackList.innerHTML = '<div style="padding: 12px; color: #888;">No tracks found.</div>';
        return;
    }

    tracksToRender.forEach(track => {
        const div = document.createElement('div');
        div.className = 'modal-track-item';
        div.innerHTML = `
            <div class="track-info-group">
                <span><strong>${track.title}</strong> - ${track.artist}</span>
            </div>
            <div class="track-actions-group">
                <button class="btn-action edit" data-id="${track.id}">Edit</button>
                <button class="btn-action delete" data-id="${track.id}">Delete</button>
            </div>
        `;
        
        div.querySelector('.edit').addEventListener('click', () => openEditTrackModal(track));
        div.querySelector('.delete').addEventListener('click', () => deleteTrack(track.id));
        
        elements.globalTrackList.appendChild(div);
    });
}

function handleTrackSearch() {
    const query = elements.trackSearchInput.value.toLowerCase();
    const filteredTracks = currentLibrary.tracks.filter(t => 
        t.title.toLowerCase().includes(query) || t.artist.toLowerCase().includes(query)
    );
    renderManageTracksList(filteredTracks);
}

// --- Individual Track Edit/Delete ---
function openEditTrackModal(track) {
    trackIdBeingEdited = track.id;
    elements.editTitleInput.value = track.title;
    elements.editArtistInput.value = track.artist;
    elements.modalEditTrack.classList.remove('hidden');
}

function closeEditTrackModal() {
    trackIdBeingEdited = null;
    elements.modalEditTrack.classList.add('hidden');
}

async function saveEditTrack() {
    if (!trackIdBeingEdited) return;
    
    const newTitle = elements.editTitleInput.value.trim() || "Unknown Title";
    const newArtist = elements.editArtistInput.value.trim() || "Unknown Artist";
    
    currentLibrary = await window.api.updateTrack(trackIdBeingEdited, newTitle, newArtist);
    
    closeEditTrackModal();
    
    // Auto-update everything visually
    renderView();
    
    // If we're playing the edited track, update the bottom player bar immediately
    if (currentTrackGlobalId === trackIdBeingEdited) {
        elements.npTitle.textContent = newTitle;
        elements.npArtist.textContent = newArtist;
    }
    
    // Refresh the search view so the list stays accurate
    handleTrackSearch();
}

async function deleteTrack(id) {
    if(confirm("Are you sure you want to permanently delete this track from your library?")) {
        currentLibrary = await window.api.deleteTrack(id);
        
        // Stop playback if they delete the currently playing track
        if (currentTrackGlobalId === id) {
            audioPlayer.pause();
            audioPlayer.src = '';
            isPlaying = false;
            elements.playBtn.textContent = '▶';
            elements.npTitle.textContent = "No Track Selected";
            elements.npArtist.textContent = "-";
            elements.timeCurrent.textContent = "0:00";
            elements.timeTotal.textContent = "0:00";
            elements.seekBar.value = 0;
            elements.seekBar.style.setProperty('--progress', `0%`);
            currentTrackGlobalId = null;
        }

        renderView(); 
        handleTrackSearch(); // Refresh modal list
    }
}

// --- Audio Control Functions ---
function playTrack(index) {
    if (index < 0 || index >= currentViewTracks.length) return;
    
    const track = currentViewTracks[index];
    currentTrackGlobalId = track.id; 
    
    audioPlayer.src = `media://${track.path}`;
    audioPlayer.play();
    
    elements.npTitle.textContent = track.title;
    elements.npArtist.textContent = track.artist;
    elements.playBtn.textContent = '⏸';
    isPlaying = true;
    
    renderView(); 
}

function togglePlayPause() {
    if (!currentTrackGlobalId && currentViewTracks.length > 0) {
        playTrack(0);
        return;
    }
    
    if (isPlaying) {
        audioPlayer.pause();
        elements.playBtn.textContent = '▶';
    } else {
        audioPlayer.play();
        elements.playBtn.textContent = '⏸';
    }
    isPlaying = !isPlaying;
}

function playNext() {
    let currentIndex = currentViewTracks.findIndex(t => t.id === currentTrackGlobalId);
    if (currentIndex === -1) currentIndex = -1; 

    let nextIndex = currentIndex + 1;
    if (nextIndex >= currentViewTracks.length) nextIndex = 0; 
    playTrack(nextIndex);
}

function playPrev() {
    let currentIndex = currentViewTracks.findIndex(t => t.id === currentTrackGlobalId);
    let prevIndex = currentIndex - 1;
    if (prevIndex < 0) prevIndex = currentViewTracks.length - 1; 
    playTrack(prevIndex);
}

function formatTime(seconds) {
    if (isNaN(seconds)) return '0:00';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
}

// --- Event Listeners Setup ---
function setupEventListeners() {
    // Sidebar & Main Actions
    elements.navAllSongs.addEventListener('click', () => {
        currentView = 'all-songs';
        updateSidebarSelection();
        renderView();
    });
    
    elements.addPlaylistBtn.addEventListener('click', createNewPlaylist);
    elements.primaryActionBtn.addEventListener('click', handlePrimaryAction);
    elements.manageTracksBtn.addEventListener('click', openManageTracksModal);

    // Playlist Modal
    elements.modalCancel.addEventListener('click', closeManagePlaylistModal);
    elements.modalSave.addEventListener('click', saveManagePlaylistModal);

    // Global Tracks Modal
    elements.closeManageTracksBtn.addEventListener('click', closeManageTracksModal);
    elements.trackSearchInput.addEventListener('input', handleTrackSearch);

    // Edit Track Modal
    elements.btnEditCancel.addEventListener('click', closeEditTrackModal);
    elements.btnEditSave.addEventListener('click', saveEditTrack);

    // Player Controls
    elements.playBtn.addEventListener('click', togglePlayPause);
    elements.nextBtn.addEventListener('click', playNext);
    elements.prevBtn.addEventListener('click', playPrev);

    // Audio Object Telemetry
    audioPlayer.addEventListener('loadedmetadata', () => {
        elements.seekBar.max = audioPlayer.duration;
        elements.timeTotal.textContent = formatTime(audioPlayer.duration);
    });

    audioPlayer.addEventListener('timeupdate', () => {
        elements.seekBar.value = audioPlayer.currentTime;
        elements.timeCurrent.textContent = formatTime(audioPlayer.currentTime);
        
        const percentage = (audioPlayer.currentTime / audioPlayer.duration) * 100 || 0;
        elements.seekBar.style.setProperty('--progress', `${percentage}%`);
    });

    audioPlayer.addEventListener('ended', playNext);

    elements.seekBar.addEventListener('input', () => {
        audioPlayer.currentTime = elements.seekBar.value;
        const percentage = (elements.seekBar.value / audioPlayer.duration) * 100 || 0;
        elements.seekBar.style.setProperty('--progress', `${percentage}%`);
    });
}

// Boot
initApp();