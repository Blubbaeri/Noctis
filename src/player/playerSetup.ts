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
      progressUpdateEventInterval: 1000,
    });
    
    isSetup = true;
    return true;
  } catch (error: any) {
    if (error?.message?.includes('already been initialized')) {
      // Ignore this error, it happens during Fast Refresh when the native player is already alive
      isSetup = true;
      return true;
    }
    console.error('Error setting up track player:', error);
    return false;
  }
}
