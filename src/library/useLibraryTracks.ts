import { useState, useEffect } from 'react';
import { NoctisTrack } from '../models/Track';
import { scanLocalMusic } from '../core/musicScanner';
import { onMetadataEnriched } from '../core/metadataService';

export function useLibraryTracks() {
  const [tracks, setTracks] = useState<NoctisTrack[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function fetchTracks() {
      // scanLocalMusic() is cached and fast.
      const scanned = await scanLocalMusic();
      if (isMounted) {
        setTracks(scanned);
        setIsLoading(false);
      }
    }

    fetchTracks();

    const unsubscribe = onMetadataEnriched((updatedTracks) => {
      setTracks(prev => {
        if (prev.length === 0) return prev;
        
        const next = [...prev];
        let changed = false;
        
        for (const updated of updatedTracks) {
          const idx = next.findIndex(t => t.id === updated.id);
          if (idx !== -1) {
            next[idx] = { ...next[idx], ...updated };
            changed = true;
          }
        }
        
        return changed ? next : prev;
      });
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  return { tracks, isLoading };
}
