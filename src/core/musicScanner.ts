import * as MediaLibrary from 'expo-media-library/legacy';
import { NoctisTrack } from '../models/Track';

const EXCLUDED_PATHS = [
  'Ringtones',
  'Notifications',
  'Alarms',
  'WhatsApp Audio',
  'Voice Memos',
  'Voice Recorder',
  'Recordings',
];

let cachedTracks: NoctisTrack[] | null = null;

export async function scanLocalMusic(forceScan = false): Promise<NoctisTrack[]> {
  if (!forceScan && cachedTracks) {
    return cachedTracks;
  }

  try {
    let allAssets: MediaLibrary.Asset[] = [];
    let hasNextPage = true;
    let after: string | undefined = undefined;

    // Fetch all audio assets using pagination
    while (hasNextPage) {
      const response = await MediaLibrary.getAssetsAsync({
        mediaType: 'audio',
        first: 1000,
        after: after,
      });

      allAssets = [...allAssets, ...response.assets];
      hasNextPage = response.hasNextPage;
      after = response.endCursor;
    }

    // Filter and map assets to NoctisTrack
    const tracks: NoctisTrack[] = allAssets
      .filter((asset) => {
        // Exclude system sounds and unwanted folders
        const lowerUri = asset.uri.toLowerCase();
        const inExcludedPath = EXCLUDED_PATHS.some((path) =>
          lowerUri.includes(path.toLowerCase())
        );

        if (inExcludedPath) return false;

        // Optionally filter by duration if it's too short (e.g. < 15 seconds)
        // unless it is explicitly in a "Music" folder
        const isVeryShort = asset.duration < 15;
        const isInMusicFolder = lowerUri.includes('/music/');
        
        if (isVeryShort && !isInMusicFolder) return false;

        return true;
      })
      .map((asset) => {
        // Clean up filename to use as fallback title
        let cleanTitle = asset.filename;
        const lastDotIndex = cleanTitle.lastIndexOf('.');
        if (lastDotIndex !== -1) {
          cleanTitle = cleanTitle.substring(0, lastDotIndex); // remove extension
        }

        return {
          id: asset.id,
          title: cleanTitle,
          artist: 'Unknown Artist',
          album: undefined,
          duration: asset.duration,
          uri: asset.uri,
          artwork: undefined,
          filename: asset.filename,
        };
      });

    // 1. Fetch all cached metadata
    const { getAllCachedMetadata, enrichMetadataForTracks } = require('./metadataService');
    const cachedMap = await getAllCachedMetadata();

    // 2. Merge cached metadata into tracks
    for (let i = 0; i < tracks.length; i++) {
      const track = tracks[i];
      const cached = cachedMap.get(track.id);
      if (cached) {
        track.title = cached.title || track.title;
        track.artist = cached.artist || cached.album_artist || 'Unknown Artist';
        track.album = cached.album || undefined; // We fallback to Unknown Album in UI/Grouping usually
        track.albumArtist = cached.album_artist || undefined;
        track.artwork = cached.artwork_uri || undefined;
        track.trackNumber = cached.track_number || undefined;
        track.year = cached.year || undefined;
      }
    }

    cachedTracks = tracks;

    // 3. Trigger background enrichment (non-blocking)
    enrichMetadataForTracks([...tracks]).catch((e: any) => console.warn('Enrichment queue error', e));

    return tracks;
  } catch (error) {
    console.error('Error scanning local music:', error);
    return [];
  }
}
