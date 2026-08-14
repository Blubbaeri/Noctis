import TrackPlayer from 'react-native-track-player';
import { PlaybackService } from './src/player/playbackService';

// Register the playback service at the absolute root level before Expo Router initializes
TrackPlayer.registerPlaybackService(() => PlaybackService);

// Initialize Expo Router
import 'expo-router/entry';
