import { useState, useEffect } from 'react';
import { NoctisTrack } from '../models/Track';
import { LyricsState } from '../lyrics/types';
import { findLyricsForTrack } from '../lyrics/lyricsService';

export function useSyncedLyrics(track: NoctisTrack | undefined, currentPosition: number) {
  const [lyricsState, setLyricsState] = useState<LyricsState>({ status: 'idle' });

  // Load lyrics when track changes
  useEffect(() => {
    let isMounted = true;

    if (!track) {
      queueMicrotask(() => {
        if (isMounted) setLyricsState({ status: 'idle' });
      });
      return;
    }

    queueMicrotask(() => {
      if (isMounted) setLyricsState({ status: 'loading' });
    });

    findLyricsForTrack(track).then((parsedLyrics) => {
      if (!isMounted) return;

      if (parsedLyrics && parsedLyrics.lines.length > 0) {
        setLyricsState({ status: 'ready', data: parsedLyrics, activeIndex: -1 });
      } else {
        setLyricsState({ status: 'notFound' });
      }
    }).catch((e) => {
      if (!isMounted) return;
      console.error(e);
      setLyricsState({ status: 'error', message: 'Failed to load lyrics' });
    });

    return () => {
      isMounted = false;
    };
  }, [track]);

  // Calculate activeIndex dynamically during render
  let activeIndex = -1;
  if (lyricsState.status === 'ready') {
    const lines = lyricsState.data.lines;
    let low = 0;
    let high = lines.length - 1;

    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      
      if (lines[mid].time <= currentPosition) {
        activeIndex = mid;
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }
  }

  return { 
    ...lyricsState, 
    activeIndex, 
    isDownloading: lyricsState.status === 'loading' 
  };
}
