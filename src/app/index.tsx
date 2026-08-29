import React, { useEffect, useState, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import TrackPlayer, { useActiveTrack } from 'react-native-track-player';
import * as MediaLibrary from 'expo-media-library/legacy';

import { scanLocalMusic } from '../core/musicScanner';
import { setupPlayer } from '../player/playerSetup';
import { initFavorites } from '../favorites/favoriteService';
import { initPlaylists } from '../playlists/playlistService';
import { useRecentlyPlayed, useMostPlayed } from '../listening/useListeningStats';

import { Colors } from '../theme/colors';
import { Typography } from '../theme/typography';
import MiniPlayer from '../components/MiniPlayer';
import { TrackCard } from '../components/dashboard/TrackCard';
import { NoctisTrack } from '../models/Track';

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const activeTrack = useActiveTrack();
  const [permissionResponse, requestPermission] = MediaLibrary.usePermissions();

  const [tracks, setTracks] = useState<NoctisTrack[]>([]);
  const [isReady, setIsReady] = useState(false);

  const recentlyPlayedStats = useRecentlyPlayed(10);
  const mostPlayedStats = useMostPlayed(5);

  useEffect(() => {
    async function init() {
      await initFavorites();
      await initPlaylists();
      await setupPlayer();
      if (permissionResponse?.status === 'granted') {
        const scanned = await scanLocalMusic();
        setTracks(scanned);
      }
      setIsReady(true);
    }
    init();
  }, [permissionResponse?.status]);

  const recentlyPlayedTracks = useMemo(() => {
    if (!tracks.length) return [];
    return recentlyPlayedStats
      .map(stat => tracks.find(t => t.id === stat.trackId))
      .filter((t): t is NoctisTrack => !!t);
  }, [recentlyPlayedStats, tracks]);

  const mostPlayedTracks = useMemo(() => {
    if (!tracks.length) return [];
    return mostPlayedStats
      .map(stat => tracks.find(t => t.id === stat.trackId))
      .filter((t): t is NoctisTrack => !!t);
  }, [mostPlayedStats, tracks]);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Selamat Pagi';
    if (hour < 18) return 'Selamat Siang';
    return 'Selamat Malam';
  };

  const playSingleTrack = async (track: NoctisTrack) => {
    await TrackPlayer.reset();
    await TrackPlayer.add({
      id: track.id,
      url: track.uri,
      title: track.title,
      artist: track.artist,
      duration: track.duration,
      artwork: track.artwork || 'https://picsum.photos/200', 
    });
    await TrackPlayer.play();
  };

  if (permissionResponse?.status !== 'granted') {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <Text style={styles.appNameTitle}>NOCTIS</Text>
        <Text style={styles.permissionDesc}>
          Noctis membutuhkan akses media untuk mencari lagu Anda.
        </Text>
        <Pressable style={styles.button} onPress={requestPermission}>
          <Text style={styles.buttonText}>Izinkan Akses</Text>
        </Pressable>
      </View>
    );
  }

  if (!isReady) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView 
        contentContainerStyle={[
          styles.scrollContent, 
          { paddingTop: insets.top + 20, paddingBottom: activeTrack ? 120 : insets.bottom + 40 }
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.greeting}>{getGreeting()}</Text>
          <Text style={styles.statsText}>Ada {tracks.length} lagu di library Anda</Text>
        </View>

        <View style={styles.quickAccessContainer}>
          <Pressable 
            style={({ pressed }) => [styles.quickAccessBtn, { opacity: pressed ? 0.8 : 1 }]}
            onPress={() => router.push('/library?filter=all' as any)}
          >
            <Ionicons name="musical-notes" size={24} color={Colors.textPrimary} style={styles.qaIcon} />
            <Text style={styles.qaText}>Library</Text>
          </Pressable>

          <Pressable 
            style={({ pressed }) => [styles.quickAccessBtn, { opacity: pressed ? 0.8 : 1 }]}
            onPress={() => router.push('/library?filter=favorites' as any)}
          >
            <Ionicons name="heart" size={24} color={Colors.primary} style={styles.qaIcon} />
            <Text style={styles.qaText}>Favorites</Text>
          </Pressable>

          <Pressable 
            style={({ pressed }) => [styles.quickAccessBtn, { opacity: pressed ? 0.8 : 1 }]}
            onPress={() => router.push('/library?filter=playlists' as any)}
          >
            <Ionicons name="list" size={24} color={Colors.textPrimary} style={styles.qaIcon} />
            <Text style={styles.qaText}>Playlists</Text>
          </Pressable>
        </View>

        {recentlyPlayedTracks.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Baru Saja Diputar</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalList}>
              {recentlyPlayedTracks.map(track => (
                <TrackCard 
                  key={`recent-${track.id}`} 
                  track={track} 
                  onPress={() => playSingleTrack(track)} 
                />
              ))}
            </ScrollView>
          </View>
        )}

        {mostPlayedTracks.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Paling Sering Diputar</Text>
            {mostPlayedTracks.map((track, idx) => (
              <Pressable 
                key={`most-${track.id}`}
                style={({ pressed }) => [
                  styles.listRow,
                  { opacity: pressed ? 0.7 : 1 }
                ]}
                onPress={() => playSingleTrack(track)}
              >
                <Text style={styles.listNumber}>{idx + 1}</Text>
                <View style={styles.listInfo}>
                  <Text style={styles.listTitle} numberOfLines={1}>{track.title}</Text>
                  <Text style={styles.listArtist} numberOfLines={1}>{track.artist || 'Unknown Artist'}</Text>
                </View>
                <Ionicons name="play-circle-outline" size={24} color={Colors.textMuted} />
              </Pressable>
            ))}
          </View>
        )}

        {tracks.length > 0 && recentlyPlayedTracks.length === 0 && (
          <View style={styles.emptyState}>
            <Ionicons name="headset-outline" size={48} color={Colors.textMuted} />
            <Text style={styles.emptyStateText}>Mulai dengarkan lagu untuk melihat riwayat putar di sini.</Text>
          </View>
        )}

      </ScrollView>

      {activeTrack && <MiniPlayer />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    paddingHorizontal: 24,
  },
  header: {
    marginBottom: 32,
  },
  greeting: {
    fontFamily: Typography.accentMedium,
    fontSize: 42,
    color: Colors.textPrimary,
    letterSpacing: -0.5,
    marginBottom: 8,
  },
  statsText: {
    fontFamily: Typography.primaryMedium,
    fontSize: 16,
    color: Colors.textSecondary,
  },
  quickAccessContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 40,
    gap: 12,
  },
  quickAccessBtn: {
    flex: 1,
    backgroundColor: Colors.surface,
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qaIcon: {
    marginBottom: 8,
  },
  qaText: {
    fontFamily: Typography.primaryMedium,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  section: {
    marginBottom: 40,
  },
  sectionTitle: {
    fontFamily: Typography.primaryBold,
    fontSize: 20,
    color: Colors.textPrimary,
    marginBottom: 20,
  },
  horizontalList: {
    paddingRight: 24, // allow scroll past edge
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  listNumber: {
    fontFamily: Typography.accentBold,
    fontSize: 18,
    color: Colors.textMuted,
    width: 32,
  },
  listInfo: {
    flex: 1,
    paddingRight: 16,
  },
  listTitle: {
    fontFamily: Typography.primaryMedium,
    fontSize: 16,
    color: Colors.textPrimary,
    marginBottom: 4,
  },
  listArtist: {
    fontFamily: Typography.primaryRegular,
    fontSize: 14,
    color: Colors.textSecondary,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  emptyStateText: {
    fontFamily: Typography.primaryRegular,
    fontSize: 15,
    color: Colors.textMuted,
    textAlign: 'center',
    marginTop: 16,
    paddingHorizontal: 40,
  },
  appNameTitle: {
    fontFamily: Typography.accentMedium,
    fontSize: 32,
    color: Colors.textPrimary,
    marginBottom: 16,
    letterSpacing: 4,
  },
  permissionDesc: {
    fontFamily: Typography.primaryRegular,
    fontSize: 15,
    color: Colors.textSecondary,
    textAlign: 'center',
    paddingHorizontal: 40,
    marginBottom: 32,
    lineHeight: 22,
  },
  button: {
    backgroundColor: Colors.surfaceElevated,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 30,
  },
  buttonText: {
    fontFamily: Typography.primaryMedium,
    fontSize: 15,
    color: Colors.textPrimary,
  }
});
