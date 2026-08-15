import TrackPlayer, { Track } from 'react-native-track-player';
import { DeviceEventEmitter } from 'react-native';
import { NoctisTrack } from '../models/Track';

export const QUEUE_MUTATED_EVENT = 'NOCTIS_QUEUE_MUTATED';

// Simple Mutex for serializing queue mutations
class Mutex {
  private promise: Promise<void> | null = null;

  async acquire(): Promise<() => void> {
    let release: () => void;
    const nextPromise = new Promise<void>((resolve) => {
      release = resolve;
    });

    if (this.promise) {
      const waitPromise = this.promise;
      this.promise = nextPromise;
      await waitPromise;
    } else {
      this.promise = nextPromise;
    }

    return () => {
      if (this.promise === nextPromise) {
        this.promise = null;
      }
      release();
    };
  }
}

const queueMutex = new Mutex();

const emitQueueMutated = () => {
  DeviceEventEmitter.emit(QUEUE_MUTATED_EVENT);
};

export const QueueService = {
  /**
   * Play Next: inserts track right after the active track.
   */
  playNext: async (track: NoctisTrack) => {
    const release = await queueMutex.acquire();
    try {
      const activeIndex = await TrackPlayer.getActiveTrackIndex();
      const trackToAdd: Track = { ...track, url: track.uri };
      
      if (activeIndex !== undefined && activeIndex !== null) {
        await TrackPlayer.add(trackToAdd, activeIndex + 1);
      } else {
        await TrackPlayer.add(trackToAdd);
        await TrackPlayer.play();
      }
      emitQueueMutated();
    } catch (e) {
      console.warn('Failed to Play Next:', e);
    } finally {
      release();
    }
  },

  /**
   * Add to Queue: appends to the very end of the queue.
   */
  addToQueue: async (track: NoctisTrack) => {
    const release = await queueMutex.acquire();
    try {
      const trackToAdd: Track = { ...track, url: track.uri };
      await TrackPlayer.add(trackToAdd);
      emitQueueMutated();
    } catch (e) {
      console.warn('Failed to Add to Queue:', e);
    } finally {
      release();
    }
  },

  /**
   * Remove a specific index from the upcoming queue.
   */
  remove: async (index: number) => {
    const release = await queueMutex.acquire();
    try {
      const activeIndex = await TrackPlayer.getActiveTrackIndex();
      if (activeIndex === index) {
        // Guard: Do not allow removing the active track from this API
        return;
      }
      await TrackPlayer.remove(index);
      emitQueueMutated();
    } catch (e) {
      console.warn('Failed to remove from queue:', e);
    } finally {
      release();
    }
  },

  /**
   * Move an upcoming track within the queue.
   */
  move: async (fromIndex: number, toIndex: number) => {
    const release = await queueMutex.acquire();
    try {
      const activeIndex = await TrackPlayer.getActiveTrackIndex();
      // Guard: Do not allow moving the active track or anything before it
      if (activeIndex !== undefined && (fromIndex <= activeIndex || toIndex <= activeIndex)) {
        return;
      }
      await TrackPlayer.move(fromIndex, toIndex);
      emitQueueMutated();
    } catch (e) {
      console.warn('Failed to move track in queue:', e);
    } finally {
      release();
    }
  },

  /**
   * Clears all tracks after the active track.
   */
  clearUpNext: async () => {
    const release = await queueMutex.acquire();
    try {
      await TrackPlayer.removeUpcomingTracks();
      emitQueueMutated();
    } catch (e) {
      console.warn('Failed to clear up next:', e);
    } finally {
      release();
    }
  }
};
