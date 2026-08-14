import React from 'react';
import { View, Text, StyleSheet, Pressable, Dimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import TrackPlayer, { State, usePlaybackState, useProgress, useActiveTrack } from 'react-native-track-player';
import Animated, { 
  FadeInDown, 
  SlideInDown,
  useAnimatedStyle,
  useSharedValue,
  runOnJS
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';

import { Colors } from '../theme/colors';
import { Typography } from '../theme/typography';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function NowPlayingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const playbackState = usePlaybackState();
  const progress = useProgress();
  const activeTrack = useActiveTrack();

  const isPlaying = playbackState.state === State.Playing;

  const handleBack = () => {
    router.back();
  };

  const togglePlayback = async () => {
    if (isPlaying) {
      await TrackPlayer.pause();
    } else {
      await TrackPlayer.play();
    }
  };

  // Fixed SeekBar Logic
  const [scrubTime, setScrubTime] = React.useState<number | null>(null);
  const isScrubbing = useSharedValue(false);
  const scrubPercent = useSharedValue(0);
  const PROGRESS_WIDTH = SCREEN_WIDTH - 64; // 32 padding on both sides
  const progressPercent = progress.duration > 0 ? progress.position / progress.duration : 0;

  const handleSeekEnd = async (percent: number) => {
    setScrubTime(null);
    if (progress.duration > 0) {
      await TrackPlayer.seekTo(percent * progress.duration);
    }
  };

  const handleSeekChange = (percent: number) => {
    setScrubTime(percent * progress.duration);
  };

  const panGesture = Gesture.Pan()
    .onBegin((e) => {
      isScrubbing.value = true;
      scrubPercent.value = Math.max(0, Math.min(1, e.x / PROGRESS_WIDTH));
      runOnJS(handleSeekChange)(scrubPercent.value);
    })
    .onChange((e) => {
      scrubPercent.value = Math.max(0, Math.min(1, e.x / PROGRESS_WIDTH));
      runOnJS(handleSeekChange)(scrubPercent.value);
    })
    .onEnd((e) => {
      const percent = Math.max(0, Math.min(1, e.x / PROGRESS_WIDTH));
      runOnJS(handleSeekEnd)(percent);
    })
    .onFinalize(() => {
      isScrubbing.value = false;
    });

  const tapGesture = Gesture.Tap()
    .onEnd((e) => {
      const percent = Math.max(0, Math.min(1, e.x / PROGRESS_WIDTH));
      runOnJS(handleSeekEnd)(percent);
    });

  const composedGesture = Gesture.Exclusive(panGesture, tapGesture);

  const fillStyle = useAnimatedStyle(() => {
    return {
      width: `${(isScrubbing.value ? scrubPercent.value : progressPercent) * 100}%`
    };
  });

  if (!activeTrack) {
    return <View style={styles.container} />;
  }

  return (
    <View style={styles.container}>
      
      {/* Top Bar */}
      <Animated.View 
        entering={FadeInDown.delay(100).duration(500)}
        style={[styles.header, { marginTop: insets.top + 20 }]}
      >
        <Pressable onPress={handleBack} hitSlop={20}>
          <Ionicons name="chevron-down" size={32} color={Colors.textPrimary} />
        </Pressable>
        <Text style={styles.headerTitle}>NOW PLAYING</Text>
        <View style={{ width: 32 }} />
      </Animated.View>

      {/* Artwork - Centered & Large */}
      <Animated.View 
        entering={SlideInDown.delay(200).springify().damping(20)}
        style={styles.artworkContainer}
      >
        <View style={styles.artwork}>
          <Ionicons name="musical-notes-outline" size={100} color={Colors.textMuted} />
        </View>
      </Animated.View>

      {/* Metadata */}
      <Animated.View 
        entering={FadeInDown.delay(300).duration(600)}
        style={styles.metaContainer}
      >
        <Text style={styles.title} numberOfLines={2}>
          {activeTrack.title}
        </Text>
        <Text style={styles.artist} numberOfLines={1}>
          {activeTrack.artist}
        </Text>
      </Animated.View>

      {/* Progress */}
      <Animated.View 
        entering={FadeInDown.delay(400).duration(600)}
        style={styles.progressContainer}
      >
        <GestureDetector gesture={composedGesture}>
          <View style={styles.seekHitbox}>
            <View style={styles.progressBarTrack}>
              <Animated.View style={[styles.progressBarFill, fillStyle]} />
            </View>
          </View>
        </GestureDetector>
        <View style={styles.timeRow}>
          <Text style={styles.timeText}>
            {formatTime(scrubTime !== null ? scrubTime : progress.position)}
          </Text>
          <Text style={styles.timeText}>{formatTime(progress.duration)}</Text>
        </View>
      </Animated.View>

      {/* Controls */}
      <Animated.View 
        entering={FadeInDown.delay(500).duration(600)}
        style={[styles.controlsContainer, { marginBottom: insets.bottom + 40 }]}
      >
        <Pressable onPress={() => TrackPlayer.skipToPrevious()} hitSlop={20}>
          <Ionicons name="play-skip-back" size={36} color={Colors.textSecondary} />
        </Pressable>
        
        <Pressable onPress={togglePlayback} style={styles.playButton} hitSlop={10}>
          <Ionicons name={isPlaying ? "pause" : "play"} size={42} color={Colors.background} />
        </Pressable>
        
        <Pressable onPress={() => TrackPlayer.skipToNext()} hitSlop={20}>
          <Ionicons name="play-skip-forward" size={36} color={Colors.textSecondary} />
        </Pressable>
      </Animated.View>

    </View>
  );
}

function formatTime(seconds: number) {
  if (isNaN(seconds)) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    marginBottom: 40,
  },
  headerTitle: {
    fontFamily: Typography.primaryMedium,
    fontSize: 12,
    letterSpacing: 3,
    color: Colors.textSecondary,
  },
  artworkContainer: {
    alignItems: 'center', // Centered
    paddingHorizontal: 32,
    marginBottom: 48,
  },
  artwork: {
    width: SCREEN_WIDTH - 64,
    aspectRatio: 1, // square
    backgroundColor: Colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 16, 
    shadowColor: '#000',
    shadowOpacity: 0.8,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 20 },
    elevation: 10,
  },
  metaContainer: {
    paddingHorizontal: 32,
    marginBottom: 32,
    alignItems: 'center', // Centered text to match artwork
  },
  title: {
    fontFamily: Typography.primaryBold,
    fontSize: 28,
    color: Colors.textPrimary,
    marginBottom: 8,
    lineHeight: 34,
    textAlign: 'center',
  },
  artist: {
    fontFamily: Typography.primaryRegular,
    fontSize: 18,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  progressContainer: {
    paddingHorizontal: 32,
    marginBottom: 40,
  },
  seekHitbox: {
    paddingVertical: 16, // Easier to hit
    backgroundColor: 'transparent', // Crucial for Android gesture hit testing
  },
  progressBarTrack: {
    height: 6, // Slightly thicker
    backgroundColor: Colors.surfaceElevated,
    borderRadius: 3,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: Colors.textPrimary,
    borderRadius: 3,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: -4, // Counteract paddingVertical from hitbox
  },
  timeText: {
    fontFamily: Typography.primaryMedium,
    fontSize: 13,
    color: Colors.textMuted,
  },
  controlsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 40,
    marginTop: 'auto',
  },
  playButton: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: Colors.textPrimary,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: Colors.textPrimary,
    shadowOpacity: 0.3,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  }
});
