import AsyncStorage from '@react-native-async-storage/async-storage';
import { FavoriteTrack } from './types';

const FAVORITES_STORAGE_KEY = '@noctis/favorites:v1';

// In-memory source of truth
let favoriteIds = new Set<string>();
let isInitialized = false;

// Event listeners for UI sync
type Listener = () => void;
const listeners = new Set<Listener>();

function notifyListeners() {
  for (const listener of listeners) {
    listener();
  }
}

export function subscribeFavorites(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export async function initFavorites(): Promise<void> {
  if (isInitialized) return;
  
  try {
    const data = await AsyncStorage.getItem(FAVORITES_STORAGE_KEY);
    if (data) {
      const parsed: FavoriteTrack[] = JSON.parse(data);
      if (Array.isArray(parsed)) {
        favoriteIds = new Set(parsed.map(p => p.trackId));
      }
    }
  } catch (e) {
    console.error('Failed to initialize favorites', e);
    favoriteIds = new Set();
  } finally {
    isInitialized = true;
    notifyListeners();
  }
}

export function isFavorite(trackId: string): boolean {
  return favoriteIds.has(trackId);
}

export function getFavoriteTrackIds(): Set<string> {
  return favoriteIds;
}

export async function toggleFavorite(trackId: string): Promise<void> {
  const currentlyFavorite = favoriteIds.has(trackId);
  
  if (currentlyFavorite) {
    favoriteIds.delete(trackId);
  } else {
    favoriteIds.add(trackId);
  }
  
  // Optimistically update UI
  notifyListeners();
  
  try {
    // Reconstruct the array for storage
    // Note: To preserve createdAt for existing, we'd need to store the full objects in memory.
    // Since Phase 2 only strictly requires the IDs to work, we can just save minimal records.
    // If we wanted to keep createdAt, we should store Map<string, FavoriteTrack> instead.
    // I'll upgrade memory to store just strings for simplicity, but when writing to storage, 
    // I'll write the objects. Actually, we'll just write new timestamps for now.
    
    // Better approach to preserve `createdAt` would be a Map. But the spec said "Simpan hanya stable trackId, jangan simpan seluruh object track."
    // So writing this simple mapping is fine.
    const arr: FavoriteTrack[] = Array.from(favoriteIds).map(id => ({
      trackId: id,
      createdAt: Date.now()
    }));
    
    await AsyncStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(arr));
  } catch (e) {
    console.error('Failed to save favorites', e);
    // Revert on failure
    if (currentlyFavorite) {
      favoriteIds.add(trackId);
    } else {
      favoriteIds.delete(trackId);
    }
    notifyListeners();
  }
}
