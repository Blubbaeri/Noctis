import React from 'react';
import { View, Text, StyleSheet, Pressable, Dimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import TrackPlayer, { State, usePlaybackState, useProgress, useActiveTrack } from 'react-native-track-player';
import Animated, { 
  FadeInDown, 
  FadeOutDown,
  SlideInDown,
  SlideOutDown,
  withSpring,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  interpolateColor,
  runOnJS
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';

import { Colors } from '../theme/colors';
import { Typography } from '../theme/typography';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

export default function NowPlayingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const playbackState = usePlaybackState();
  const progress = useProgress();
  const activeTrack = useActiveTrack();

  const translateY = useSharedValue(0);

  const isPlaying = playbackState.state === State.Playing;

  // Swipe down gesture to dismiss
  const panGesture = Gesture.Pan()
    .onChange((event) => {
      if (event.translationY > 0) {
        translateY.value = event.translationY;
      }
    })
    .onEnd((event) => {
      if (event.translationY > 150 || event.velocityY > 1000) {
        translateY.value = withTiming(SCREEN_HEIGHT, { duration: 300 }, (finished) => {
          if (finished) {
            runOnJS(handleBack)();
          }
        });
      } else {
        translateY.value = withSpring(0, { damping: 20 });
      }
    });

  // Since we can't easily hook UI thread back to JS router.back() without runOnJS,
  // we'll rely on the simple Pressable down arrow for back, and let the PanGesture provide
  // the interactive feel.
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

  const seekTo = async (value: number) => {
    await TrackPlayer.seekTo(value * progress.duration);
  };

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }]
  }));

  const isScrubbing = useSharedValue(false);
  const scrubPercent = useSharedValue(0);
  const PROGRESS_WIDTH = Dimensions.get('window').width - 64;
  const progressPercent = progress.duration > 0 ? progress.position / progress.duration : 0;

  const seekGesture = Gesture.Pan()
    .onBegin((e) => {
      isScrubbing.value = true;
      scrubPercent.value = Math.max(0, Math.min(1, e.x / PROGRESS_WIDTH));
    })
    .onChange((e) => {
      scrubPercent.value = Math.max(0, Math.min(1, e.x / PROGRESS_WIDTH));
    })
    .onEnd(() => {
      isScrubbing.value = false;
      runOnJS(seekTo)(scrubPercent.value);
    });

  const fillStyle = useAnimatedStyle(() => {
    return {
      width: `${(isScrubbing.value ? scrubPercent.value : progressPercent) * 100}%`
    };
  });

  if (!activeTrack) {
    return <View style={styles.container} />;
  }

  return (
    <GestureDetector gesture={panGesture}>
      <Animated.View style={[styles.container, animatedStyle]}>
        
        {/* Top Bar */}
        <Animated.View 
          entering={FadeInDown.delay(100).duration(500)}
          style={[styles.header, { marginTop: insets.top + 20 }]}
        >
          <Pressable onPress={handleBack} hitSlop={20}>
            <Ionicons name="chevron-down" size={28} color={Colors.textPrimary} />
          </Pressable>
          <Text style={styles.headerTitle}>Now Playing</Text>
          <View style={{ width: 28 }} />
        </Animated.View>

        {/* Artwork - Asymmetric placement */}
        <Animated.View 
          entering={SlideInDown.delay(200).springify().damping(20)}
          style={styles.artworkContainer}
        >
          <View style={styles.artwork}>
            <Ionicons name="musical-notes-outline" size={80} color={Colors.textMuted} />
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
          <GestureDetector gesture={seekGesture}>
            <View style={styles.seekHitbox}>
              <View style={styles.progressBarTrack}>
                <Animated.View style={[styles.progressBarFill, fillStyle]} />
              </View>
            </View>
          </GestureDetector>
          <View style={styles.timeRow}>
            <Text style={styles.timeText}>{formatTime(progress.position)}</Text>
            <Text style={styles.timeText}>{formatTime(progress.duration)}</Text>
          </View>
        </Animated.View>

        {/* Controls */}
        <Animated.View 
          entering={FadeInDown.delay(500).duration(600)}
          style={[styles.controlsContainer, { marginBottom: insets.bottom + 40 }]}
        >
          <Pressable onPress={() => TrackPlayer.skipToPrevious()} style={styles.iconButton}>
            <Ionicons name="play-skip-back" size={32} color={Colors.textSecondary} />
          </Pressable>
          
          <Pressable onPress={togglePlayback} style={styles.playButton}>
            <Ionicons name={isPlaying ? "pause" : "play"} size={36} color={Colors.background} />
          </Pressable>
          
          <Pressable onPress={() => TrackPlayer.skipToNext()} style={styles.iconButton}>
            <Ionicons name="play-skip-forward" size={32} color={Colors.textSecondary} />
          </Pressable>
        </Animated.View>

      </Animated.View>
    </GestureDetector>
  );
}

function formatTime(seconds: number) {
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
    fontSize: 13,
    letterSpacing: 2,
    textTransform: 'uppercase',
    color: Colors.textSecondary,
  },
  artworkContainer: {
    alignItems: 'flex-start', // Asymmetric Left Aligned
    paddingHorizontal: 32,
    marginBottom: 40,
  },
  artwork: {
    width: Dimensions.get('window').width - 64, // full width minus padding
    aspectRatio: 1, // square
    backgroundColor: Colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8, 
    // Very subtle shadow
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
  },
  metaContainer: {
    paddingHorizontal: 32,
    marginBottom: 32,
  },
  title: {
    fontFamily: Typography.primaryBold,
    fontSize: 28,
    color: Colors.textPrimary,
    marginBottom: 8,
    lineHeight: 34,
  },
  artist: {
    fontFamily: Typography.primaryRegular,
    fontSize: 18,
    color: Colors.textSecondary,
  },
  progressContainer: {
    paddingHorizontal: 32,
    marginBottom: 40,
  },
  seekHitbox: {
    paddingVertical: 12,
  },
  progressBarTrack: {
    height: 4,
    backgroundColor: Colors.surfaceElevated,
    borderRadius: 2,
    marginBottom: 12,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: Colors.textPrimary,
    borderRadius: 2,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timeText: {
    fontFamily: Typography.primaryMedium,
    fontSize: 12,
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
  iconButton: {
    padding: 12,
  },
  playButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.neutral,
    justifyContent: 'center',
    alignItems: 'center',
  }
});
