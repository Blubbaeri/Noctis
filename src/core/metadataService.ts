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
  genre: string | null;
  
  raw_title: string | null;
  raw_artist: string | null;
  raw_album: string | null;
  raw_album_artist: string | null;
  raw_track_number: number | null;
  raw_year: number | null;
  raw_genre: string | null;
  
  title_source: string | null;
  artist_source: string | null;
  album_source: string | null;
  album_artist_source: string | null;
  track_number_source: string | null;
  year_source: string | null;
  genre_source: string | null;
  artwork_source: string | null;
  
  metadata_status: string | null;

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

export function notifyMetadataUpdated(tracks: NoctisTrack[]) {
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
        notifyMetadataUpdated(updatedTracks);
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
  
  // Create RawEmbeddedMetadata
  const rawEmbedded = {
    title: parsed.name || null,
    artist: parsed.artist || null,
    album: parsed.album || null,
    albumArtist: parsed.albumArtist || null,
    trackNumber: parsed.track || null,
    year: parsed.year || null,
    genre: (parsed as any).genre || null,
  };

  // Ensure imports are available by requiring dynamically or placing at top
  // Because we are modifying the file, we will just use the functions directly.
  const { parseFilename } = require('./FilenameParser');
  const { resolveMetadata } = require('./MetadataResolver');

  // We need the filename from the URI
  const filename = track.uri.split('/').pop() || 'Unknown';
  const filenameResult = parseFilename(filename);

  // Convert cached to DatabaseMetadata format
  const existingDb = cached as any; // Cast for simplicity

  const resolved = resolveMetadata(filenameResult, rawEmbedded, existingDb);

  await db.runAsync(
    `INSERT OR REPLACE INTO track_metadata (
      track_id, title, artist, album, album_artist, artwork_uri, track_number, year, genre,
      raw_title, raw_artist, raw_album, raw_album_artist, raw_track_number, raw_year, raw_genre,
      title_source, artist_source, album_source, album_artist_source, track_number_source, year_source, genre_source, artwork_source,
      metadata_status,
      source_modified_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      track.id,
      resolved.title.value, resolved.artist.value, resolved.album.value, resolved.albumArtist.value, artworkUri, resolved.trackNumber.value, resolved.year.value, resolved.genre.value,
      rawEmbedded.title, rawEmbedded.artist, rawEmbedded.album, rawEmbedded.albumArtist, rawEmbedded.trackNumber, rawEmbedded.year, rawEmbedded.genre,
      resolved.title.source, resolved.artist.source, resolved.album.source, resolved.albumArtist.source, resolved.trackNumber.source, resolved.year.source, resolved.genre.source, existingDb?.artwork_source || 'embedded',
      'complete',
      modifiedAt,
      now
    ]
  );
  
  // Return the merged track
  return {
    ...track,
    title: resolved.title.value || track.title, 
    artist: resolved.artist.value || 'Unknown Artist',
    album: resolved.album.value || 'Unknown Album',
    albumArtist: resolved.albumArtist.value || undefined,
    artwork: artworkUri || undefined,
    trackNumber: resolved.trackNumber.value || undefined,
    year: resolved.year.value || undefined,
  };
}
