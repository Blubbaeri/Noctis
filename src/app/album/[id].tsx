import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable, Image } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import TrackPlayer, { useActiveTrack } from 'react-native-track-player';
import { useLibraryTracks } from '../../library/useLibraryTracks';
import { groupAlbums } from '../../library/grouping';
import { Typography } from '../../theme/typography';
import { Colors } from '../../theme/colors';
import MiniPlayer from '../../components/MiniPlayer';
import { TrackContextMenu } from '../../components/TrackContextMenu';
import { shouldUpdateQueue } from '../../utils/queueContext';
import { NoctisTrack } from '../../models/Track';

export default function AlbumDetailScreen() {
  const { id } = useLocalSearchParams();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const activeTrack = useActiveTrack();
  const { tracks } = useLibraryTracks();

  const [contextMenuVisible, setContextMenuVisible] = useState(false);
  const [contextTrack, setContextTrack] = useState<NoctisTrack | null>(null);

  const album = useMemo(() => {
    const albums = groupAlbums(tracks);
    return albums.find(a => a.id === id);
  }, [tracks, id]);

  if (!album) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + 20 }]}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={Colors.textPrimary} />
        </Pressable>
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>Album not found.</Text>
        </View>
      </View>
    );
  }

  const playAlbum = async (startIndex = 0, shuffle = false) => {
    let playQueue = [...album.tracks];
    
    if (shuffle) {
      // Basic Fisher-Yates shuffle
      for (let i = playQueue.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [playQueue[i], playQueue[j]] = [playQueue[j], playQueue[i]];
      }
      startIndex = 0; // always start at 0 if shuffled
    }

    const needsUpdate = await shouldUpdateQueue(playQueue);
    if (needsUpdate) {
      await TrackPlayer.reset();
      await TrackPlayer.add(playQueue.map(t => ({ ...t, url: t.uri })));
    }
    
    await TrackPlayer.skip(startIndex);
    await TrackPlayer.play();
  };

  const renderTrack = ({ item, index }: { item: NoctisTrack, index: number }) => {
    const isActive = activeTrack?.id === item.id;
    return (
      <Pressable 
        style={({ pressed }) => [styles.trackRow, { opacity: pressed ? 0.7 : 1 }]}
        onPress={() => playAlbum(index, false)}
      >
        <View style={styles.trackNumberContainer}>
          {isActive ? (
            <Ionicons name="volume-medium" size={16} color={Colors.textPrimary} />
          ) : (
            <Text style={styles.trackNumber}>{item.trackNumber || index + 1}</Text>
          )}
        </View>
        <View style={styles.trackInfo}>
          <Text style={[styles.trackTitle, isActive && styles.activeTrackTitle]} numberOfLines={1}>
            {item.title}
          </Text>
          {item.artist !== album.artist && (
            <Text style={styles.trackArtist} numberOfLines={1}>
              {item.artist}
            </Text>
          )}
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
      </Pressable>
    );
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={album.tracks}
        keyExtractor={item => item.id}
        contentContainerStyle={{ paddingBottom: activeTrack ? 120 : insets.bottom + 40 }}
        ListHeaderComponent={
          <View style={[styles.header, { paddingTop: insets.top + 20 }]}>
            <Pressable onPress={() => router.back()} style={styles.backButton}>
              <Ionicons name="arrow-back" size={24} color={Colors.textPrimary} />
            </Pressable>
            
            <View style={styles.hero}>
              <View style={styles.artworkContainer}>
                {album.artwork ? (
                  <Image source={{ uri: album.artwork }} style={styles.artwork} />
                ) : (
                  <View style={styles.fallbackArtwork}>
                    <Ionicons name="musical-notes" size={60} color={Colors.textMuted} />
                  </View>
                )}
              </View>
              
              <Text style={styles.albumTitle}>{album.title}</Text>
              <Text style={styles.albumArtist}>{album.artist}</Text>
              <Text style={styles.albumMeta}>
                {album.year ? `${album.year} • ` : ''}{album.tracks.length} tracks
              </Text>
            </View>

            <View style={styles.controls}>
              <Pressable style={styles.playButton} onPress={() => playAlbum(0, false)}>
                <Ionicons name="play" size={24} color={Colors.background} />
                <Text style={styles.playButtonText}>Play</Text>
              </Pressable>
              <Pressable style={styles.shuffleButton} onPress={() => playAlbum(0, true)}>
                <Ionicons name="shuffle" size={24} color={Colors.textPrimary} />
                <Text style={styles.shuffleButtonText}>Shuffle</Text>
              </Pressable>
            </View>
          </View>
        }
        renderItem={renderTrack}
      />

      {activeTrack && (
        <View style={[styles.miniPlayerContainer, { bottom: insets.bottom + 10 }]}>
          <MiniPlayer />
        </View>
      )}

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
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  backButton: {
    marginBottom: 20,
    alignSelf: 'flex-start',
  },
  hero: {
    alignItems: 'center',
    marginBottom: 32,
  },
  artworkContainer: {
    width: 240,
    height: 240,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: Colors.surface,
    marginBottom: 24,
    elevation: 10,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  artwork: {
    width: '100%',
    height: '100%',
  },
  fallbackArtwork: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.surface,
  },
  albumTitle: {
    fontFamily: Typography.accentMedium,
    fontSize: 24,
    color: Colors.textPrimary,
    textAlign: 'center',
    marginBottom: 8,
  },
  albumArtist: {
    fontFamily: Typography.accentMedium,
    fontSize: 18,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: 8,
  },
  albumMeta: {
    fontFamily: Typography.primaryRegular,
    fontSize: 14,
    color: Colors.textMuted,
    textAlign: 'center',
  },
  controls: {
    flexDirection: 'row',
    gap: 16,
  },
  playButton: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: Colors.textPrimary,
    borderRadius: 32,
    paddingVertical: 14,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  playButtonText: {
    fontFamily: Typography.primaryMedium,
    fontSize: 16,
    color: Colors.background,
  },
  shuffleButton: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderRadius: 32,
    paddingVertical: 14,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  shuffleButtonText: {
    fontFamily: Typography.primaryMedium,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 24,
  },
  trackNumberContainer: {
    width: 32,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  trackNumber: {
    fontFamily: Typography.primaryMedium,
    fontSize: 16,
    color: Colors.textMuted,
  },
  trackInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  trackTitle: {
    fontFamily: Typography.primaryMedium,
    fontSize: 16,
    color: Colors.textPrimary,
    marginBottom: 2,
  },
  activeTrackTitle: {
    color: Colors.textPrimary,
  },
  trackArtist: {
    fontFamily: Typography.primaryRegular,
    fontSize: 14,
    color: Colors.textMuted,
  },
  contextButton: {
    paddingLeft: 16,
    paddingVertical: 8,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    fontFamily: Typography.primaryMedium,
    fontSize: 16,
    color: Colors.textMuted,
  },
  miniPlayerContainer: {
    position: 'absolute',
    left: 10,
    right: 10,
  },
});
