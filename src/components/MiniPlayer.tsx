import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import TrackPlayer, { State, usePlaybackState, useProgress, useActiveTrack } from 'react-native-track-player';
import Animated, { FadeInDown, FadeOutDown, Layout } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../theme/colors';
import { Typography } from '../theme/typography';

export default function MiniPlayer() {
  const router = useRouter();
  const playbackState = usePlaybackState();
  const progress = useProgress();
  const activeTrack = useActiveTrack();

  if (!activeTrack) {
    return null;
  }

  const isPlaying = playbackState.state === State.Playing;
  const progressPercent = progress.duration > 0 ? (progress.position / progress.duration) * 100 : 0;

  const togglePlayback = async () => {
    if (isPlaying) {
      await TrackPlayer.pause();
    } else {
      await TrackPlayer.play();
    }
  };

  const openNowPlaying = () => {
    router.push('/now-playing');
  };

  return (
    <Animated.View
      entering={FadeInDown.duration(400).springify().damping(20)}
      exiting={FadeOutDown.duration(300)}
      layout={Layout.springify()}
      style={styles.container}
    >
      {/* Thin Progress Indicator at the very top of Mini Player */}
      <View style={styles.progressContainer}>
        <View style={[styles.progressBar, { width: `${progressPercent}%` }]} />
      </View>

      <Pressable onPress={openNowPlaying} style={styles.content}>
        {/* Subtle Artwork Placeholder */}
        <View style={styles.artworkFallback}>
          <Ionicons name="musical-notes" size={20} color={Colors.textSecondary} />
        </View>

        <View style={styles.textContainer}>
          <Text style={styles.title} numberOfLines={1}>
            {activeTrack.title}
          </Text>
          {activeTrack.artist && (
            <Text style={styles.artist} numberOfLines={1}>
              {activeTrack.artist}
            </Text>
          )}
        </View>

        <TouchableOpacity onPress={togglePlayback} style={styles.playButton} hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}>
          <Ionicons
            name={isPlaying ? 'pause' : 'play'}
            size={24}
            color={Colors.neutral}
          />
        </TouchableOpacity>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.surfaceElevated,
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
    paddingBottom: 20, // SafeArea padding
  },
  progressContainer: {
    height: 2,
    backgroundColor: 'rgba(255,255,255,0.05)',
    width: '100%',
  },
  progressBar: {
    height: '100%',
    backgroundColor: Colors.textSecondary, // A subtle dynamic color would go here later
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  artworkFallback: {
    width: 44,
    height: 44,
    borderRadius: 4, // Very subtle radius, not generic pill
    backgroundColor: Colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  textContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  title: {
    fontFamily: Typography.primaryMedium,
    fontSize: 15,
    color: Colors.textPrimary,
    marginBottom: 2,
  },
  artist: {
    fontFamily: Typography.primaryRegular,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  playButton: {
    padding: 8,
  },
});
