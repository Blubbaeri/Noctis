import { useState, useEffect } from 'react';
import { getRecentlyPlayed, getMostPlayed, getListeningHistory, subscribeStats } from './listeningService';
import { TrackStats, ListeningHistoryEntry } from './types';

export function useRecentlyPlayed(limit = 20) {
  const [data, setData] = useState<TrackStats[]>([]);

  useEffect(() => {
    let isMounted = true;
    const fetch = async () => {
      const res = await getRecentlyPlayed(limit);
      if (isMounted) setData(res);
    };

    const unsubscribe = subscribeStats(() => {
      fetch();
    });

    fetch();

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [limit]);

  return data;
}

export function useMostPlayed(limit = 20) {
  const [data, setData] = useState<TrackStats[]>([]);

  useEffect(() => {
    let isMounted = true;
    const fetch = async () => {
      const res = await getMostPlayed(limit);
      if (isMounted) setData(res);
    };

    const unsubscribe = subscribeStats(() => {
      fetch();
    });

    fetch();

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [limit]);

  return data;
}

export function useListeningHistory(limit = 50) {
  const [data, setData] = useState<ListeningHistoryEntry[]>([]);

  useEffect(() => {
    let isMounted = true;
    const fetch = async () => {
      const res = await getListeningHistory(limit);
      if (isMounted) setData(res);
    };

    const unsubscribe = subscribeStats(() => {
      fetch();
    });

    fetch();

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [limit]);

  return data;
}
