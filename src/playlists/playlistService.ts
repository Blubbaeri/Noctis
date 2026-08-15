import AsyncStorage from '@react-native-async-storage/async-storage';
import { NoctisPlaylist } from './types';

const PLAYLISTS_STORAGE_KEY = '@noctis/playlists:v1';

// In-memory source of truth
let playlists: NoctisPlaylist[] = [];
let isInitialized = false;

type Listener = () => void;
const listeners = new Set<Listener>();

function notifyListeners() {
  for (const listener of listeners) {
    listener();
  }
}

export function subscribePlaylists(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export async function initPlaylists(): Promise<void> {
  if (isInitialized) return;
  
  try {
    const data = await AsyncStorage.getItem(PLAYLISTS_STORAGE_KEY);
    if (data) {
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) {
        playlists = parsed;
      }
    }
  } catch (e) {
    console.error('Failed to initialize playlists', e);
    playlists = [];
  } finally {
    isInitialized = true;
    notifyListeners();
  }
}

export function getPlaylists(): NoctisPlaylist[] {
  return playlists;
}

export function getPlaylist(id: string): NoctisPlaylist | undefined {
  return playlists.find(p => p.id === id);
}

async function persistPlaylists() {
  try {
    await AsyncStorage.setItem(PLAYLISTS_STORAGE_KEY, JSON.stringify(playlists));
  } catch (e) {
    console.error('Failed to save playlists', e);
  }
}

export async function createPlaylist(name: string, initialTrackId?: string): Promise<string> {
  const trimmedName = name.trim();
  if (!trimmedName) throw new Error("Playlist name cannot be empty");

  const newPlaylist: NoctisPlaylist = {
    id: `playlist_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
    name: trimmedName,
    trackIds: initialTrackId ? [initialTrackId] : [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  playlists = [...playlists, newPlaylist];
  notifyListeners();
  await persistPlaylists();
  
  return newPlaylist.id;
}

export async function renamePlaylist(id: string, newName: string): Promise<void> {
  const trimmedName = newName.trim();
  if (!trimmedName) return;

  const index = playlists.findIndex(p => p.id === id);
  if (index === -1) return;

  const updatedPlaylist = {
    ...playlists[index],
    name: trimmedName,
    updatedAt: Date.now(),
  };

  playlists = [
    ...playlists.slice(0, index),
    updatedPlaylist,
    ...playlists.slice(index + 1)
  ];

  notifyListeners();
  await persistPlaylists();
}

export async function deletePlaylist(id: string): Promise<void> {
  playlists = playlists.filter(p => p.id !== id);
  notifyListeners();
  await persistPlaylists();
}

export async function addTrackToPlaylist(playlistId: string, trackId: string): Promise<boolean> {
  const index = playlists.findIndex(p => p.id === playlistId);
  if (index === -1) return false;

  const playlist = playlists[index];
  
  // Prevent duplicates
  if (playlist.trackIds.includes(trackId)) {
    return false;
  }

  const updatedPlaylist = {
    ...playlist,
    trackIds: [...playlist.trackIds, trackId],
    updatedAt: Date.now(),
  };

  playlists = [
    ...playlists.slice(0, index),
    updatedPlaylist,
    ...playlists.slice(index + 1)
  ];

  notifyListeners();
  await persistPlaylists();
  return true;
}

export async function removeTrackFromPlaylist(playlistId: string, trackId: string): Promise<void> {
  const index = playlists.findIndex(p => p.id === playlistId);
  if (index === -1) return;

  const playlist = playlists[index];
  const newTrackIds = playlist.trackIds.filter(id => id !== trackId);
  
  // If track not found, no need to update
  if (newTrackIds.length === playlist.trackIds.length) return;

  const updatedPlaylist = {
    ...playlist,
    trackIds: newTrackIds,
    updatedAt: Date.now(),
  };

  playlists = [
    ...playlists.slice(0, index),
    updatedPlaylist,
    ...playlists.slice(index + 1)
  ];

  notifyListeners();
  await persistPlaylists();
}

export async function reorderPlaylistTracks(playlistId: string, fromIndex: number, toIndex: number): Promise<void> {
  const index = playlists.findIndex(p => p.id === playlistId);
  if (index === -1) return;

  const playlist = playlists[index];
  
  if (fromIndex < 0 || fromIndex >= playlist.trackIds.length || toIndex < 0 || toIndex >= playlist.trackIds.length) {
    return; // out of bounds
  }

  if (fromIndex === toIndex) return;

  const newTrackIds = [...playlist.trackIds];
  const [movedTrack] = newTrackIds.splice(fromIndex, 1);
  newTrackIds.splice(toIndex, 0, movedTrack);

  const updatedPlaylist = {
    ...playlist,
    trackIds: newTrackIds,
    updatedAt: Date.now(),
  };

  playlists = [
    ...playlists.slice(0, index),
    updatedPlaylist,
    ...playlists.slice(index + 1)
  ];

  notifyListeners();
  await persistPlaylists();
}
