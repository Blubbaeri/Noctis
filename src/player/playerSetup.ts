import TrackPlayer, { AppKilledPlaybackBehavior, Capability } from 'react-native-track-player';

let isSetup = false;

export async function setupPlayer() {
  if (isSetup) {
    return true;
  }

  try {
    await TrackPlayer.setupPlayer();
    
    await TrackPlayer.updateOptions({
      android: {
        appKilledPlaybackBehavior: AppKilledPlaybackBehavior.ContinuePlayback,
      },
      capabilities: [
        Capability.Play,
        Capability.Pause,
        Capability.SkipToNext,
        Capability.SkipToPrevious,
        Capability.SeekTo,
      ],
      compactCapabilities: [
        Capability.Play,
        Capability.Pause,
        Capability.SkipToNext,
        Capability.SkipToPrevious,
      ],
      progressUpdateEventInterval: 1000,
    });
    
    isSetup = true;
    return true;
  } catch (error) {
    console.error('Error setting up track player:', error);
    return false;
  }
}
