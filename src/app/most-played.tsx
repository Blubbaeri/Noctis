import React, { useEffect, useState, useMemo } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import TrackPlayer, { useActiveTrack } from 'react-native-track-player';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { useMostPlayed } from '../listening/useListeningStats';
import { scanLocalMusic } from '../core/musicScanner';
import { NoctisTrack } from '../models/Track';
import { Colors } from '../theme/colors';
import { Typography } from '../theme/typography';
import { shouldUpdateQueue } from '../utils/queueContext';
import MiniPlayer from '../components/MiniPlayer';
import { TrackContextMenu } from '../components/TrackContextMenu';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export default function MostPlayedScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const activeTrack = useActiveTrack();
  const mostPlayedStats = useMostPlayed(50);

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
    
    return mostPlayedStats
      .map(stat => {
        const track = trackMap.get(stat.trackId);
        if (track) {
          return { track, stat };
        }
        return undefined;
      })
      .filter((item): item is { track: NoctisTrack, stat: any } => item !== undefined);
  }, [mostPlayedStats, tracks]);

  const queueTracks = useMemo(() => resolvedTracks.map(r => r.track), [resolvedTracks]);

  const playTrack = async (track: NoctisTrack, index: number) => {
    const needsUpdate = await shouldUpdateQueue(queueTracks);

    if (needsUpdate) {
      const playerTracks = queueTracks.map((t) => ({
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

  const renderItem = ({ item, index }: { item: { track: NoctisTrack, stat: any }; index: number }) => {
    const isActive = activeTrack?.id === item.track.id;

    return (
      <AnimatedPressable 
        entering={FadeInDown.delay(index * 20).duration(400)}
        style={({ pressed }: { pressed: boolean }) => [
          styles.trackRow,
          { opacity: pressed ? 0.7 : 1 }
        ]}
        onPress={() => playTrack(item.track, index)}
      >
        <View style={styles.trackArtwork}>
          {isActive ? (
            <Ionicons name="volume-medium" size={16} color={Colors.textPrimary} />
          ) : (
            <Text style={styles.rankText}>{index + 1}</Text>
          )}
        </View>
        
        <View style={styles.trackInfo}>
          <Text style={[styles.trackTitle, isActive && styles.activeTrackTitle]} numberOfLines={1}>
            {item.track.title}
          </Text>
          <Text style={styles.trackArtist} numberOfLines={1}>
            {item.stat.playCount} plays
          </Text>
        </View>

        <Pressable 
          onPress={(e) => {
            e.stopPropagation();
            setContextTrack(item.track);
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
        <Text style={styles.headerTitle}>Most Played</Text>
      </View>

      <FlatList
        data={resolvedTracks}
        keyExtractor={(item) => item.track.id}
        renderItem={renderItem}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: activeTrack ? 120 : insets.bottom + 40 }
        ]}
        ListEmptyComponent={() => (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>Belum ada data.</Text>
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
    borderRadius: 20, // circle for ranks
  },
  rankText: {
    fontFamily: Typography.primaryBold,
    fontSize: 14,
    color: Colors.textSecondary,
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
