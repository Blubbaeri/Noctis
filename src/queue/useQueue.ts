import { useState, useEffect, useCallback } from 'react';
import { DeviceEventEmitter } from 'react-native';
import TrackPlayer, { Event, Track, useTrackPlayerEvents } from 'react-native-track-player';
import { QUEUE_MUTATED_EVENT } from './queueService';

export function useQueue() {
  const [queue, setQueue] = useState<Track[]>([]);
  const [activeIndex, setActiveIndex] = useState<number | undefined>();

  const fetchQueue = useCallback(async () => {
    try {
      const currentQueue = await TrackPlayer.getQueue();
      const currentActiveIndex = await TrackPlayer.getActiveTrackIndex();
      setQueue(currentQueue);
      setActiveIndex(currentActiveIndex);
    } catch (e) {
      console.warn('Failed to fetch queue:', e);
    }
  }, []);

  // Fetch initially
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchQueue().catch(console.error);
  }, [fetchQueue]);

  // Subscribe to internal mutations
  useEffect(() => {
    const subscription = DeviceEventEmitter.addListener(QUEUE_MUTATED_EVENT, fetchQueue);
    return () => {
      subscription.remove();
    };
  }, [fetchQueue]);

  // Subscribe to TrackPlayer active track changes
  useTrackPlayerEvents([Event.PlaybackActiveTrackChanged], async () => {
    await fetchQueue();
  });

  return { queue, activeIndex, fetchQueue };
}
