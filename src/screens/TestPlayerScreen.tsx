import React, { useEffect, useState } from 'react';
import { View, Text, Button, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator } from 'react-native';
import TrackPlayer, { State, usePlaybackState, useProgress, useActiveTrack } from 'react-native-track-player';
import * as MediaLibrary from 'expo-media-library';
import { setupPlayer } from '../player/playerSetup';
import { scanLocalMusic } from '../core/musicScanner';
import { NoctisTrack } from '../models/Track';

export default function TestPlayerScreen() {
  const [isPlayerReady, setIsPlayerReady] = useState(false);
  const [tracks, setTracks] = useState<NoctisTrack[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [permissionResponse, requestPermission] = MediaLibrary.usePermissions();

  const playbackState = usePlaybackState();
  const progress = useProgress();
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

  const handleScan = async () => {
    if (permissionResponse?.status !== 'granted') {
      const { status } = await requestPermission();
      if (status !== 'granted') return;
    }

    setIsScanning(true);
    const scannedTracks = await scanLocalMusic();
    setTracks(scannedTracks);
    setIsScanning(false);
  };

  const playTrack = async (track: NoctisTrack, index: number) => {
    if (!isPlayerReady) return;

    // Convert NoctisTracks to TrackPlayer Tracks
    const playerTracks = tracks.map((t) => ({
      id: t.id,
      url: t.uri,
      title: t.title,
      artist: t.artist,
      duration: t.duration,
      artwork: t.artwork || 'https://picsum.photos/200', // default fallback artwork
    }));

    await TrackPlayer.reset();
    await TrackPlayer.add(playerTracks);
    await TrackPlayer.skip(index);
    await TrackPlayer.play();
  };

  const renderItem = ({ item, index }: { item: NoctisTrack; index: number }) => (
    <TouchableOpacity style={styles.trackItem} onPress={() => playTrack(item, index)}>
      <Text style={styles.trackItemTitle} numberOfLines={1}>{item.title}</Text>
      <Text style={styles.trackItemArtist}>{item.artist}</Text>
      <Text style={styles.trackItemDuration}>{Math.floor(item.duration)}s</Text>
    </TouchableOpacity>
  );

  if (!isPlayerReady) {
    return (
      <View style={styles.container}>
        <Text>Initializing Player...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Noctis Test Player (Phase 4)</Text>

      {/* Permission & Scanning State */}
      <View style={styles.scanSection}>
        <Text>Permission: {permissionResponse?.status || 'Unknown'}</Text>
        {permissionResponse?.status !== 'granted' && (
          <Button title="Request Media Permission" onPress={requestPermission} />
        )}
        <Button title="Scan Local Music" onPress={handleScan} disabled={isScanning} />
        {isScanning && <ActivityIndicator size="small" color="#208AEF" style={{ marginTop: 10 }} />}
        <Text style={styles.trackCount}>Tracks Found: {tracks.length}</Text>
      </View>

      {/* Now Playing Section */}
      <View style={styles.trackInfo}>
        <Text style={styles.trackTitle} numberOfLines={1}>{activeTrack?.title || 'No Track Selected'}</Text>
        <Text style={styles.trackArtist}>{activeTrack?.artist || 'Unknown Artist'}</Text>
        <Text>State: {playbackState.state}</Text>
        <Text>Progress: {Math.floor(progress.position)}s / {Math.floor(progress.duration)}s</Text>
      </View>

      {/* Player Controls */}
      <View style={styles.controls}>
        <Button title="Prev" onPress={() => TrackPlayer.skipToPrevious()} />
        <Button
          title={playbackState.state === State.Playing ? 'Pause' : 'Play'}
          onPress={async () => {
            if (playbackState.state === State.Playing) {
              await TrackPlayer.pause();
            } else {
              await TrackPlayer.play();
            }
          }}
        />
        <Button title="Next" onPress={() => TrackPlayer.skipToNext()} />
      </View>

      {/* Track List */}
      <FlatList
        data={tracks}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        style={styles.list}
        contentContainerStyle={{ paddingBottom: 20 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: '#fff',
    marginTop: 40,
  },
  title: {
    fontSize: 20,
    marginBottom: 10,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  scanSection: {
    backgroundColor: '#f0f0f0',
    padding: 15,
    borderRadius: 8,
    marginBottom: 20,
    alignItems: 'center',
  },
  trackCount: {
    marginTop: 10,
    fontWeight: '600',
  },
  trackInfo: {
    alignItems: 'center',
    marginBottom: 20,
    padding: 10,
    backgroundColor: '#e6f4fe',
    borderRadius: 8,
  },
  trackTitle: {
    fontSize: 18,
    color: '#333',
    fontWeight: 'bold',
  },
  trackArtist: {
    fontSize: 14,
    color: '#666',
    marginBottom: 10,
  },
  controls: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    marginBottom: 20,
  },
  list: {
    flex: 1,
    width: '100%',
  },
  trackItem: {
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  trackItemTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  trackItemArtist: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  trackItemDuration: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
  },
});
