import React, { useEffect, useState, useMemo } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import TrackPlayer, { useActiveTrack } from 'react-native-track-player';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { useListeningHistory } from '../listening/useListeningStats';
import { scanLocalMusic } from '../core/musicScanner';
import { NoctisTrack } from '../models/Track';
import { Colors } from '../theme/colors';
import { Typography } from '../theme/typography';
import MiniPlayer from '../components/MiniPlayer';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export default function HistoryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const activeTrack = useActiveTrack();
  const historyStats = useListeningHistory(100);

  const [tracks, setTracks] = useState<NoctisTrack[]>([]);

  useEffect(() => {
    async function loadTracks() {
      const allTracks = await scanLocalMusic();
      setTracks(allTracks);
    }
    loadTracks();
  }, []);

  const resolvedHistory = useMemo(() => {
    const trackMap = new Map<string, NoctisTrack>();
    for (const t of tracks) {
      trackMap.set(t.id, t);
    }
    
    return historyStats
      .map(stat => {
        const track = trackMap.get(stat.trackId);
        if (track) {
          return { track, stat };
        }
        return undefined;
      })
      .filter((item): item is { track: NoctisTrack, stat: any } => item !== undefined);
  }, [historyStats, tracks]);

  const playTrack = async (track: NoctisTrack) => {
    // History tracks are not queued as a context since they contain duplicates.
    // We just play the track isolated, or fall back to library context.
    // For simplicity, we just add it to queue and play.
    const playerTrack = {
      id: track.id,
      url: track.uri,
      title: track.title,
      artist: track.artist,
      duration: track.duration,
      artwork: track.artwork || 'https://picsum.photos/200', 
    };

    await TrackPlayer.reset();
    await TrackPlayer.add([playerTrack]);
    await TrackPlayer.play();
  };

  const formatTime = (ms: number) => {
    const date = new Date(ms);
    const now = new Date();
    
    const isToday = date.getDate() === now.getDate() && 
                    date.getMonth() === now.getMonth() && 
                    date.getFullYear() === now.getFullYear();
    
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    const timeStr = `${hours}:${minutes}`;

    if (isToday) {
      return `Hari ini, ${timeStr}`;
    }

    const isYesterday = new Date(now.getTime() - 86400000).getDate() === date.getDate();
    if (isYesterday) {
      return `Kemarin, ${timeStr}`;
    }

    const day = date.getDate().toString().padStart(2, '0');
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    return `${day}/${month}, ${timeStr}`;
  };

  const renderItem = ({ item, index }: { item: { track: NoctisTrack, stat: any }; index: number }) => {
    return (
      <AnimatedPressable 
        entering={FadeInDown.delay((index % 15) * 20).duration(400)}
        style={({ pressed }: { pressed: boolean }) => [
          styles.trackRow,
          { opacity: pressed ? 0.7 : 1 }
        ]}
        onPress={() => playTrack(item.track)}
      >
        <View style={styles.trackArtwork}>
          <Ionicons name="time-outline" size={16} color={Colors.textMuted} />
        </View>
        
        <View style={styles.trackInfo}>
          <Text style={styles.trackTitle} numberOfLines={1}>
            {item.track.title}
          </Text>
          <Text style={styles.trackArtist} numberOfLines={1}>
            {item.track.artist}
          </Text>
        </View>

        <Text style={styles.timeText}>{formatTime(item.stat.playedAt)}</Text>
      </AnimatedPressable>
    );
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 20 }]}>
        <Pressable onPress={() => router.back()} hitSlop={20} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={Colors.textPrimary} />
        </Pressable>
        <Text style={styles.headerTitle}>Listening History</Text>
      </View>

      <FlatList
        data={resolvedHistory}
        keyExtractor={(item) => item.stat.id.toString()}
        renderItem={renderItem}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: activeTrack ? 120 : insets.bottom + 40 }
        ]}
        ListEmptyComponent={() => (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>Belum ada riwayat mendengarkan.</Text>
          </View>
        )}
      />

      {activeTrack && <MiniPlayer />}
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
    borderRadius: 20,
  },
  trackInfo: {
    flex: 1,
    justifyContent: 'center',
    paddingRight: 16,
  },
  trackTitle: {
    fontFamily: Typography.primaryMedium,
    fontSize: 16,
    color: Colors.textPrimary,
    marginBottom: 4,
  },
  trackArtist: {
    fontFamily: Typography.primaryRegular,
    fontSize: 14,
    color: Colors.textSecondary,
  },
  timeText: {
    fontFamily: Typography.primaryRegular,
    fontSize: 12,
    color: Colors.textMuted,
  }
});
