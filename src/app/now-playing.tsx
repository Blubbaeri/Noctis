import React from 'react';
import { View, Text, StyleSheet, Pressable, Dimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import TrackPlayer, { State, usePlaybackState, useProgress, useActiveTrack, RepeatMode } from 'react-native-track-player';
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
import { LyricsView } from '../components/LyricsView';
import { useSyncedLyrics } from '../hooks/useSyncedLyrics';
import { useIsFavorite } from '../favorites/useFavorites';
import { toggleFavorite } from '../favorites/favoriteService';
import { TrackContextMenu } from '../components/TrackContextMenu';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function NowPlayingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const playbackState = usePlaybackState();
  const progress = useProgress();
  const activeTrack = useActiveTrack();

  const [repeatMode, setRepeatMode] = React.useState<RepeatMode>(RepeatMode.Off);
  const [isShuffle, setIsShuffle] = React.useState(false);
  const [showLyrics, setShowLyrics] = React.useState(false);

  // Note: activeTrack is of type Track from react-native-track-player, 
  // but it extends NoctisTrack when we added it.
  const lyricsState = useSyncedLyrics(activeTrack as any, progress.position);
  const isFav = useIsFavorite(activeTrack?.id);
  const [contextMenuVisible, setContextMenuVisible] = React.useState(false);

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

  const toggleRepeat = async () => {
    let nextMode = RepeatMode.Off;
    if (repeatMode === RepeatMode.Off) nextMode = RepeatMode.Queue;
    else if (repeatMode === RepeatMode.Queue) nextMode = RepeatMode.Track;
    else nextMode = RepeatMode.Off;
    
    await TrackPlayer.setRepeatMode(nextMode);
    setRepeatMode(nextMode);
  };

  const toggleShuffle = async () => {
    const nextShuffle = !isShuffle;
    setIsShuffle(nextShuffle);
    
    try {
      const queue = await TrackPlayer.getQueue();
      const activeIndex = await TrackPlayer.getActiveTrackIndex();
      
      if (nextShuffle && activeIndex !== undefined && queue.length > 1) {
        const currentTrack = queue[activeIndex];
        const remainingTracks = queue.filter((_, i) => i !== activeIndex);
        
        // Fisher-Yates shuffle
        for (let i = remainingTracks.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [remainingTracks[i], remainingTracks[j]] = [remainingTracks[j], remainingTracks[i]];
        }
        
        await TrackPlayer.setQueue([currentTrack, ...remainingTracks]);
        await TrackPlayer.skip(0);
      }
    } catch (e) {
      console.warn("Shuffle error:", e);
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
        <View style={styles.headerRightControls}>
          <Pressable onPress={() => router.push('/queue' as any)} hitSlop={20} style={{ marginRight: 20 }}>
            <Ionicons name="list" size={24} color={Colors.textSecondary} />
          </Pressable>
          <Pressable onPress={() => setShowLyrics(!showLyrics)} hitSlop={20}>
            <Ionicons 
              name={showLyrics ? "chatbubble-outline" : "chatbox-outline"} 
              size={24} 
              color={showLyrics ? Colors.textPrimary : Colors.textSecondary} 
            />
          </Pressable>
        </View>
      </Animated.View>

      {/* Main Content Area (Artwork or Lyrics) */}
      <View style={styles.mainContentArea}>
        {showLyrics ? (
          <Animated.View 
            key="lyrics"
            entering={FadeInDown.duration(400)}
            style={styles.lyricsContainer}
          >
            <LyricsView 
              lyricsState={lyricsState} 
              onSeek={(time) => {
                TrackPlayer.seekTo(time);
              }}
            />
          </Animated.View>
        ) : (
          <Animated.View 
            key="artwork"
            entering={SlideInDown.delay(100).springify().damping(20)}
            style={styles.artworkContainer}
          >
            <View style={styles.artwork}>
              <Ionicons name="musical-notes-outline" size={100} color={Colors.textMuted} />
            </View>
          </Animated.View>
        )}
      </View>

      {/* Metadata */}
      <Animated.View 
        entering={FadeInDown.delay(300).duration(600)}
        style={styles.metaContainer}
      >
        <View style={styles.metaTextContainer}>
          <Text style={styles.title} numberOfLines={2}>
            {activeTrack.title}
          </Text>
          <Text style={styles.artist} numberOfLines={1}>
            {activeTrack.artist}
          </Text>
        </View>
        <Pressable 
          style={styles.favoriteButtonNowPlaying}
          onPress={() => toggleFavorite(activeTrack.id)}
          hitSlop={20}
        >
          <Ionicons 
            name={isFav ? "heart" : "heart-outline"} 
            size={28} 
            color={isFav ? Colors.textPrimary : Colors.textSecondary} 
          />
        </Pressable>
        <Pressable 
          style={styles.favoriteButtonNowPlaying}
          onPress={() => setContextMenuVisible(true)}
          hitSlop={20}
        >
          <Ionicons 
            name="ellipsis-horizontal" 
            size={28} 
            color={Colors.textSecondary} 
          />
        </Pressable>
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
        <Pressable onPress={() => setIsShuffle(!isShuffle)} hitSlop={20}>
          <Ionicons 
            name="shuffle" 
            size={24} 
            color={isShuffle ? Colors.textPrimary : Colors.textSecondary} 
          />
        </Pressable>

        <Pressable onPress={() => TrackPlayer.skipToPrevious()} hitSlop={20}>
          <Ionicons name="play-skip-back" size={36} color={Colors.textSecondary} />
        </Pressable>
        
        <Pressable onPress={togglePlayback} style={styles.playButton} hitSlop={10}>
          <Ionicons name={isPlaying ? "pause" : "play"} size={42} color={Colors.background} />
        </Pressable>
        
        <Pressable onPress={() => TrackPlayer.skipToNext()} hitSlop={20}>
          <Ionicons name="play-skip-forward" size={36} color={Colors.textSecondary} />
        </Pressable>

        <Pressable onPress={toggleRepeat} hitSlop={20}>
          <Ionicons 
            name="repeat" 
            size={24} 
            color={repeatMode !== RepeatMode.Off ? Colors.textPrimary : Colors.textSecondary} 
          />
        </Pressable>
      </Animated.View>

      <TrackContextMenu 
        visible={contextMenuVisible}
        track={activeTrack as any}
        onClose={() => setContextMenuVisible(false)}
      />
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
  mainContentArea: {
    flex: 1,
    width: '100%',
    position: 'relative',
  },
  headerRightControls: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  lyricsContainer: {
    ...StyleSheet.absoluteFill,
  },
  artworkContainer: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center', // Centered
    paddingHorizontal: 32,
    justifyContent: 'center',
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
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaTextContainer: {
    flex: 1,
    alignItems: 'center',
    paddingLeft: 36, // Balance the right absolute button
  },
  favoriteButtonNowPlaying: {
    width: 36,
    alignItems: 'center',
    justifyContent: 'center',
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
