import React, { useEffect, useState, useMemo } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import TrackPlayer, { useActiveTrack } from 'react-native-track-player';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { useRecentlyPlayed } from '../listening/useListeningStats';
import { scanLocalMusic } from '../core/musicScanner';
import { NoctisTrack } from '../models/Track';
import { Colors } from '../theme/colors';
import { Typography } from '../theme/typography';
import { shouldUpdateQueue } from '../utils/queueContext';
import MiniPlayer from '../components/MiniPlayer';
import { TrackContextMenu } from '../components/TrackContextMenu';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export default function RecentlyPlayedScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const activeTrack = useActiveTrack();
  const recentStats = useRecentlyPlayed(50);

  const [tracks, setTracks] = useState<NoctisTrack[]>([]);
  const [contextMenuVisible, setContextMenuVisible] = useState(false);
  const [contextTrack, setContextTrack] = useState<NoctisTrack | null>(null);

  useEffect(() => {
    async function loadTracks() {
      const allTracks = await scanLocalMusic();
      setTracks(allTracks);
    }
    loadTracks();
  }, []);

  const resolvedTracks = useMemo(() => {
    const trackMap = new Map<string, NoctisTrack>();
    for (const t of tracks) {
      trackMap.set(t.id, t);
    }
    
    return recentStats
      .map(stat => trackMap.get(stat.trackId))
      .filter((t): t is NoctisTrack => t !== undefined);
  }, [recentStats, tracks]);

  const playTrack = async (track: NoctisTrack, index: number) => {
    const needsUpdate = await shouldUpdateQueue(resolvedTracks);

    if (needsUpdate) {
      const playerTracks = resolvedTracks.map((t) => ({
        id: t.id,
        url: t.uri,
        title: t.title,
        artist: t.artist,
        duration: t.duration,
        artwork: t.artwork || 'https://picsum.photos/200', 
      }));

      await TrackPlayer.reset();
      await TrackPlayer.add(playerTracks);
    }

    if (!needsUpdate && activeTrack?.id === track.id) {
      await TrackPlayer.play();
      return;
    }

    await TrackPlayer.skip(index);
    await TrackPlayer.play();
  };

  const renderItem = ({ item, index }: { item: NoctisTrack; index: number }) => {
    const isActive = activeTrack?.id === item.id;

    return (
      <AnimatedPressable 
        entering={FadeInDown.delay(index * 20).duration(400)}
        style={({ pressed }: { pressed: boolean }) => [
          styles.trackRow,
          { opacity: pressed ? 0.7 : 1 }
        ]}
        onPress={() => playTrack(item, index)}
      >
        <View style={styles.trackArtwork}>
          {isActive ? (
            <Ionicons name="volume-medium" size={16} color={Colors.textPrimary} />
          ) : (
            <Ionicons name="musical-note" size={16} color={Colors.textMuted} />
          )}
        </View>
        
        <View style={styles.trackInfo}>
          <Text style={[styles.trackTitle, isActive && styles.activeTrackTitle]} numberOfLines={1}>
            {item.title}
          </Text>
          <Text style={styles.trackArtist} numberOfLines={1}>
            {item.artist}
          </Text>
        </View>

        <Pressable 
          onPress={(e) => {
            e.stopPropagation();
            setContextTrack(item);
            setContextMenuVisible(true);
          }} 
          hitSlop={15}
          style={styles.contextButton}
        >
          <Ionicons name="ellipsis-horizontal" size={20} color={Colors.textMuted} />
        </Pressable>
      </AnimatedPressable>
    );
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 20 }]}>
        <Pressable onPress={() => router.back()} hitSlop={20} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={Colors.textPrimary} />
        </Pressable>
        <Text style={styles.headerTitle}>Recently Played</Text>
      </View>

      <FlatList
        data={resolvedTracks}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: activeTrack ? 120 : insets.bottom + 40 }
        ]}
        ListEmptyComponent={() => (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>Belum ada riwayat putar.</Text>
          </View>
        )}
      />

      {activeTrack && <MiniPlayer />}
      <TrackContextMenu 
        visible={contextMenuVisible}
        track={contextTrack}
        onClose={() => setContextMenuVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingBottom: 16,
  },
  backButton: {
    marginRight: 16,
  },
  headerTitle: {
    fontFamily: Typography.accentMedium,
    fontSize: 28,
    color: Colors.textPrimary,
  },
  listContent: {
    paddingTop: 16,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 64,
  },
  emptyText: {
    fontFamily: Typography.primaryMedium,
    fontSize: 16,
    color: Colors.textMuted,
  },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 24,
  },
  trackArtwork: {
    width: 40,
    height: 40,
    backgroundColor: Colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
    borderRadius: 2,
  },
  trackInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  trackTitle: {
    fontFamily: Typography.primaryMedium,
    fontSize: 16,
    color: Colors.textPrimary,
    marginBottom: 4,
  },
  activeTrackTitle: {
    fontFamily: Typography.primaryBold,
  },
  trackArtist: {
    fontFamily: Typography.primaryRegular,
    fontSize: 14,
    color: Colors.textSecondary,
  },
  contextButton: {
    padding: 4,
    marginLeft: 8,
  }
});
