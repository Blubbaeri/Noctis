import { Slot } from 'expo-router';
import TrackPlayer from 'react-native-track-player';
import { PlaybackService } from '../player/playbackService';

// Register the playback service
TrackPlayer.registerPlaybackService(() => PlaybackService);

export default function RootLayout() {
  return <Slot />;
}
