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

export async function scanLocalMusic(): Promise<NoctisTrack[]> {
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
          // albumId could theoretically be fetched later lazily
        };
      });

    return tracks;
  } catch (error) {
    console.error('Error scanning local music:', error);
    return [];
  }
}
