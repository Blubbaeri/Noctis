import { useState, useEffect, useCallback } from 'react';
import { NoctisTrack } from '../models/Track';
import { LyricsState, ParsedLyrics } from '../lyrics/types';
import { findLyricsForTrack } from '../lyrics/lyricsService';

export function useSyncedLyrics(track: NoctisTrack | undefined, currentPosition: number) {
  const [lyricsState, setLyricsState] = useState<LyricsState>({ status: 'idle' });

  // Load lyrics when track changes
  useEffect(() => {
    let isMounted = true;

    if (!track) {
      setLyricsState({ status: 'idle' });
      return;
    }

    setLyricsState({ status: 'loading' });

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
  }, [track?.id]);

  // Sync active index based on playback position
  useEffect(() => {
    if (lyricsState.status !== 'ready') return;

    const lines = lyricsState.data.lines;
    
    // Binary search for the active lyric
    let low = 0;
    let high = lines.length - 1;
    let activeIndex = -1;

    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      
      if (lines[mid].time <= currentPosition) {
        activeIndex = mid;
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }

    // Only update state if active index changed
    if (activeIndex !== lyricsState.activeIndex) {
      setLyricsState((prev) => {
        if (prev.status === 'ready') {
          return { ...prev, activeIndex };
        }
        return prev;
      });
    }

  }, [currentPosition, lyricsState.status]);

  return { ...lyricsState, isDownloading: lyricsState.status === 'loading' };
}
