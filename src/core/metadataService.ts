import { getAudioMetadata, AudioMetadata } from '@missingcore/audio-metadata';
import * as FileSystem from 'expo-file-system/legacy';
import { getDb } from '../listening/db';
import { NoctisTrack } from '../models/Track';

export type TrackMetadata = {
  track_id: string;
  title: string | null;
  artist: string | null;
  album: string | null;
  album_artist: string | null;
  artwork_uri: string | null;
  track_number: number | null;
  year: number | null;
  source_modified_at: number;
  updated_at: number;
};

// Queue state
const enrichmentQueue: NoctisTrack[] = [];
let isProcessing = false;
const MAX_CONCURRENCY = 2;
const CACHE_DIR = FileSystem.cacheDirectory + 'noctis/artwork/';

// Initialize cache directory
async function initCacheDir() {
  const dirInfo = await FileSystem.getInfoAsync(CACHE_DIR);
  if (!dirInfo.exists) {
    await FileSystem.makeDirectoryAsync(CACHE_DIR, { intermediates: true });
  }
}

// Ensure init is called
let cacheDirInitPromise: Promise<void> | null = null;
function ensureCacheDir() {
  if (!cacheDirInitPromise) {
    cacheDirInitPromise = initCacheDir();
  }
  return cacheDirInitPromise;
}

export async function getCachedMetadata(trackId: string): Promise<TrackMetadata | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<TrackMetadata>(
    'SELECT * FROM track_metadata WHERE track_id = ?',
    [trackId]
  );
  return row;
}

export async function getAllCachedMetadata(): Promise<Map<string, TrackMetadata>> {
  const db = await getDb();
  const rows = await db.getAllAsync<TrackMetadata>('SELECT * FROM track_metadata');
  const map = new Map<string, TrackMetadata>();
  for (const row of rows) {
    map.set(row.track_id, row);
  }
  return map;
}

type EnrichmentListener = (updatedTracks: NoctisTrack[]) => void;
const listeners: EnrichmentListener[] = [];

export function onMetadataEnriched(listener: EnrichmentListener) {
  listeners.push(listener);
  return () => {
    const index = listeners.indexOf(listener);
    if (index > -1) listeners.splice(index, 1);
  };
}

function notifyListeners(tracks: NoctisTrack[]) {
  if (tracks.length === 0) return;
  for (const listener of listeners) {
    listener(tracks);
  }
}

export async function enrichMetadataForTracks(tracks: NoctisTrack[]): Promise<void> {
  enrichmentQueue.push(...tracks);
  processQueue();
}

async function processQueue() {
  if (isProcessing) return;
  isProcessing = true;

  try {
    await ensureCacheDir();

    while (enrichmentQueue.length > 0) {
      const batch = enrichmentQueue.splice(0, MAX_CONCURRENCY);
      
      const updatedTracks: NoctisTrack[] = [];
      await Promise.all(batch.map(async (track) => {
        try {
          const updated = await processTrack(track);
          if (updated) updatedTracks.push(updated);
        } catch (error) {
          console.warn(`Failed to enrich track ${track.id}:`, error);
        }
      }));
      
      if (updatedTracks.length > 0) {
        notifyListeners(updatedTracks);
      }
    }
  } finally {
    isProcessing = false;
  }
}

async function processTrack(track: NoctisTrack): Promise<NoctisTrack | null> {
  const fileInfo = await FileSystem.getInfoAsync(track.uri);
  if (!fileInfo.exists) return null; // File gone
  
  const modifiedAt = fileInfo.modificationTime || 0;
  
  const cached = await getCachedMetadata(track.id);
  
  // If cache is valid, do nothing
  if (cached && cached.source_modified_at >= modifiedAt) {
    return null; // Already up to date
  }

  // Parse metadata
  const metadataKeys: (keyof AudioMetadata)[] = ['name', 'artist', 'album', 'albumArtist', 'track', 'year', 'artwork'];
  
  let parsed: Partial<AudioMetadata> = {};
  
  try {
    const result = await getAudioMetadata(track.uri, metadataKeys);
    parsed = result.metadata || {};
  } catch (error) {
    console.warn(`Metadata extraction failed for ${track.uri}:`, error);
    // Proceed with empty metadata to cache the "failure" so we don't keep retrying
  }

  let artworkUri = cached?.artwork_uri || null;

  // Process artwork if found
  if (parsed.artwork) {
    const safeId = track.id.replace(/[^a-zA-Z0-9]/g, '_');
    const artworkPath = CACHE_DIR + safeId + '.jpg'; // Assume JPG for base64
    
    try {
      // The artwork from `@missingcore/audio-metadata` is a base64 string
      const base64Data = parsed.artwork.replace(/^data:image\/\w+;base64,/, "");
      await FileSystem.writeAsStringAsync(artworkPath, base64Data, {
        encoding: FileSystem.EncodingType.Base64,
      });
      artworkUri = artworkPath;
    } catch (err) {
      console.warn('Failed to save artwork', err);
    }
  }

  const now = Date.now();
  const db = await getDb();
  
  const title = parsed.name || null;
  const artist = parsed.artist || null;
  const album = parsed.album || null;
  const albumArtist = parsed.albumArtist || null;
  const trackNum = parsed.track || null;
  const year = parsed.year || null;

  await db.runAsync(
    `INSERT OR REPLACE INTO track_metadata (
      track_id, title, artist, album, album_artist, artwork_uri, track_number, year, source_modified_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      track.id,
      title,
      artist,
      album,
      albumArtist,
      artworkUri,
      trackNum,
      year,
      modifiedAt,
      now
    ]
  );
  
  // Return the merged track
  return {
    ...track,
    title: title || track.title, // keep existing title (from filename) if no metadata
    artist: artist || albumArtist || 'Unknown Artist',
    album: album || 'Unknown Album',
    albumArtist: albumArtist || undefined,
    artwork: artworkUri || undefined,
    trackNumber: trackNum || undefined,
    year: year || undefined,
  };
}
