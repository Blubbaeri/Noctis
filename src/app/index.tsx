import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import TrackPlayer, { useActiveTrack } from 'react-native-track-player';
import * as MediaLibrary from 'expo-media-library/legacy';
import Animated, { FadeIn, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';

import { setupPlayer } from '../player/playerSetup';
import { scanLocalMusic } from '../core/musicScanner';
import { NoctisTrack } from '../models/Track';
import { Colors } from '../theme/colors';
import { Typography } from '../theme/typography';
import MiniPlayer from '../components/MiniPlayer';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export default function LibraryScreen() {
  const insets = useSafeAreaInsets();
  const [isPlayerReady, setIsPlayerReady] = useState(false);
  const [tracks, setTracks] = useState<NoctisTrack[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  
  // Need to get from root for legacy media library? Wait, usePermissions is on root, legacy is only for getAssetsAsync.
  // Actually, wait, usePermissions might be available on legacy too, or I can import it from 'expo-media-library'.
  // I will just use MediaLibrary.usePermissions() since it's exported from legacy as well.
  const [permissionResponse, requestPermission] = MediaLibrary.usePermissions();
  const activeTrack = useActiveTrack();

  useEffect(() => {
    async function init() {
      const isSetup = await setupPlayer();
      if (isSetup) {
        setIsPlayerReady(true);
      }
    }
    init();
  }, []);

  // Auto scan when permissions are granted
  useEffect(() => {
    if (permissionResponse?.status === 'granted' && tracks.length === 0 && !isScanning) {
      handleScan();
    }
  }, [permissionResponse?.status]);

  const handleScan = async () => {
    setIsScanning(true);
    const scannedTracks = await scanLocalMusic();
    setTracks(scannedTracks);
    setIsScanning(false);
  };

  const playTrack = async (track: NoctisTrack, index: number) => {
    if (!isPlayerReady) return;

    const currentQueue = await TrackPlayer.getQueue();

    if (currentQueue.length !== tracks.length) {
      const playerTracks = tracks.map((t) => ({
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

    await TrackPlayer.skip(index);
    await TrackPlayer.play();
  };

  const renderItem = ({ item, index }: { item: NoctisTrack; index: number }) => {
    const isActive = activeTrack?.id === item.id;

    return (
      <AnimatedPressable 
        entering={FadeIn.delay(index * 20).duration(400)}
        style={({ pressed }) => [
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
          <Text 
            style={[styles.trackTitle, isActive && styles.activeTrackTitle]} 
            numberOfLines={1}
          >
            {item.title}
          </Text>
          <Text style={styles.trackArtist} numberOfLines={1}>
            {item.artist}
          </Text>
        </View>
      </AnimatedPressable>
    );
  };

  if (permissionResponse?.status !== 'granted') {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <Text style={styles.permissionTitle}>NOCTIS</Text>
        <Text style={styles.permissionDesc}>
          Noctis requires access to your local media to build your library.
        </Text>
        <Pressable style={styles.button} onPress={requestPermission}>
          <Text style={styles.buttonText}>Allow Access</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={tracks}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={[
          styles.listContent, 
          { paddingTop: insets.top + 40, paddingBottom: activeTrack ? 120 : insets.bottom + 40 }
        ]}
        ListHeaderComponent={() => (
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Library</Text>
            {isScanning && <ActivityIndicator size="small" color={Colors.textMuted} />}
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
    marginBottom: 32,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  headerTitle: {
    fontFamily: Typography.accentMedium,
    fontSize: 42,
    color: Colors.textPrimary,
    letterSpacing: -0.5,
  },
  listContent: {
    // Breathing room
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
  permissionTitle: {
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
