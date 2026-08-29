import { Event, useTrackPlayerEvents } from 'react-native-track-player';
import { recordPlay } from './listeningService';

type PlaybackSession = {
  trackId: string;
  counted: boolean;
};

let currentSession: PlaybackSession | null = null;

export function handleTrackChanged(trackId: string | null) {
  if (!trackId) {
    currentSession = null;
    return;
  }
  
  currentSession = {
    trackId,
    counted: false,
  };
}

export async function handleProgressUpdated(position: number, duration: number, trackId?: string) {
  // If trackId isn't provided by event payload, try to get active track. 
  // Mostly we trust currentSession.
  if (!currentSession) return;
  if (currentSession.counted) return; // already counted for this session
  
  if (duration <= 0) return; // wait until duration is known
  
  // Rule: min(30s, 50% of duration)
  const threshold = Math.min(30, duration * 0.5);
  
  if (position >= threshold) {
    // Mark as counted immediately to prevent race conditions or double calls
    currentSession.counted = true;
    
    // We capture the trackId safely
    const trackIdToRecord = currentSession.trackId;
    
    // Background async write, we don't await to block the tracker
    recordPlay(trackIdToRecord).catch(err => {
      console.error('Failed to record play from tracker', err);
    });
  }
}
