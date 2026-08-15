import TrackPlayer, { Track } from 'react-native-track-player';
import { NoctisTrack } from '../models/Track';

/**
 * Checks if the current track IDs in the queue match the provided list of NoctisTracks.
 * If they do not match, the queue needs to be updated.
 */
export async function shouldUpdateQueue(newTracks: NoctisTrack[]): Promise<boolean> {
  try {
    const currentQueue = await TrackPlayer.getQueue();
    
    if (currentQueue.length !== newTracks.length) {
      return true;
    }

    // Compare IDs sequentially
    for (let i = 0; i < currentQueue.length; i++) {
      // react-native-track-player tracks have string ids
      if (currentQueue[i].id !== newTracks[i].id) {
        return true;
      }
    }

    return false;
  } catch (e) {
    console.warn("Failed to check queue", e);
    return true; // Default to update on error
  }
}
