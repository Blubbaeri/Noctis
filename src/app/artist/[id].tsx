import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable, Image } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import TrackPlayer, { useActiveTrack } from 'react-native-track-player';
import { useLibraryTracks } from '../../library/useLibraryTracks';
import { groupArtists, AlbumGroup } from '../../library/grouping';
import { Typography } from '../../theme/typography';
import { Colors } from '../../theme/colors';
import MiniPlayer from '../../components/MiniPlayer';
import { TrackContextMenu } from '../../components/TrackContextMenu';
import { shouldUpdateQueue } from '../../utils/queueContext';
import { NoctisTrack } from '../../models/Track';

export default function ArtistDetailScreen() {
  const { id } = useLocalSearchParams();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const activeTrack = useActiveTrack();
  const { tracks } = useLibraryTracks();

  const [contextMenuVisible, setContextMenuVisible] = useState(false);
  const [contextTrack, setContextTrack] = useState<NoctisTrack | null>(null);

  const artist = useMemo(() => {
    const artists = groupArtists(tracks);
    return artists.find(a => a.id === id);
  }, [tracks, id]);

  if (!artist) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + 20 }]}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={Colors.textPrimary} />
        </Pressable>
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>Artist not found.</Text>
        </View>
      </View>
    );
  }

  const playArtist = async (startIndex = 0, shuffle = false) => {
    let playQueue = [...artist.tracks];
    
    if (shuffle) {
      for (let i = playQueue.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [playQueue[i], playQueue[j]] = [playQueue[j], playQueue[i]];
      }
      startIndex = 0;
    }

    const needsUpdate = await shouldUpdateQueue(playQueue);
    if (needsUpdate) {
      await TrackPlayer.reset();
      await TrackPlayer.add(playQueue.map(t => ({ ...t, url: t.uri })));
    }
    
    await TrackPlayer.skip(startIndex);
    await TrackPlayer.play();
  };

  const renderAlbum = ({ item }: { item: AlbumGroup }) => (
    <Pressable 
      style={({ pressed }) => [styles.albumCard, { opacity: pressed ? 0.7 : 1 }]}
      onPress={() => router.push(`/album/${item.id}` as any)}
    >
      <View style={styles.albumArtworkContainer}>
        {item.artwork ? (
          <Image source={{ uri: item.artwork }} style={styles.albumArtwork} />
        ) : (
          <View style={styles.fallbackAlbumArtwork}>
            <Ionicons name="musical-notes" size={24} color={Colors.textMuted} />
          </View>
        )}
      </View>
      <Text style={styles.albumTitle} numberOfLines={1}>{item.title}</Text>
      <Text style={styles.albumYear} numberOfLines={1}>{item.year || 'Unknown Year'}</Text>
    </Pressable>
  );

  const renderTrack = ({ item, index }: { item: NoctisTrack, index: number }) => {
    const isActive = activeTrack?.id === item.id;
    return (
      <Pressable 
        style={({ pressed }) => [styles.trackRow, { opacity: pressed ? 0.7 : 1 }]}
        onPress={() => playArtist(index, false)}
      >
        <View style={styles.trackArtworkContainer}>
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
          <Text style={styles.trackAlbumName} numberOfLines={1}>
            {item.album || 'Unknown Album'}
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
      </Pressable>
    );
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={artist.tracks}
        keyExtractor={item => item.id}
        contentContainerStyle={{ paddingBottom: activeTrack ? 120 : insets.bottom + 40 }}
        ListHeaderComponent={
          <View>
            <View style={[styles.header, { paddingTop: insets.top + 20 }]}>
              <Pressable onPress={() => router.back()} style={styles.backButton}>
                <Ionicons name="arrow-back" size={24} color={Colors.textPrimary} />
              </Pressable>
              <Text style={styles.artistName} numberOfLines={2}>{artist.name}</Text>
              <Text style={styles.artistMeta}>
                {artist.albumCount} {artist.albumCount === 1 ? 'album' : 'albums'} • {artist.trackCount} {artist.trackCount === 1 ? 'track' : 'tracks'}
              </Text>
              
              <View style={styles.controls}>
                <Pressable style={styles.playButton} onPress={() => playArtist(0, false)}>
                  <Ionicons name="play" size={24} color={Colors.background} />
                  <Text style={styles.playButtonText}>Play</Text>
                </Pressable>
                <Pressable style={styles.shuffleButton} onPress={() => playArtist(0, true)}>
                  <Ionicons name="shuffle" size={24} color={Colors.textPrimary} />
                  <Text style={styles.shuffleButtonText}>Shuffle</Text>
                </Pressable>
              </View>
            </View>

            {artist.albums.length > 0 && (
              <View style={styles.albumsSection}>
                <Text style={styles.sectionTitle}>Albums</Text>
                <FlatList
                  horizontal
                  data={artist.albums}
                  keyExtractor={item => item.id}
                  renderItem={renderAlbum}
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.horizontalListContent}
                />
              </View>
            )}

            <View style={styles.tracksHeader}>
              <Text style={styles.sectionTitle}>All Tracks</Text>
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
    marginBottom: 24,
    alignSelf: 'flex-start',
  },
  artistName: {
    fontFamily: Typography.accentMedium,
    fontSize: 24,
    color: Colors.textPrimary,
    marginBottom: 8,
  },
  artistMeta: {
    fontFamily: Typography.primaryMedium,
    fontSize: 16,
    color: Colors.textMuted,
    marginBottom: 24,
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
  albumsSection: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontFamily: Typography.accentMedium,
    fontSize: 18,
    color: Colors.textPrimary,
    paddingHorizontal: 24,
    marginBottom: 16,
  },
  horizontalListContent: {
    paddingHorizontal: 24,
    gap: 16,
  },
  albumCard: {
    width: 140,
  },
  albumArtworkContainer: {
    width: 140,
    height: 140,
    borderRadius: 8,
    backgroundColor: Colors.surface,
    marginBottom: 12,
    overflow: 'hidden',
  },
  albumArtwork: {
    width: '100%',
    height: '100%',
  },
  fallbackAlbumArtwork: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  albumTitle: {
    fontFamily: Typography.primaryMedium,
    fontSize: 16,
    color: Colors.textPrimary,
    marginBottom: 2,
  },
  albumYear: {
    fontFamily: Typography.primaryRegular,
    fontSize: 14,
    color: Colors.textMuted,
  },
  tracksHeader: {
    paddingTop: 16,
  },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 24,
  },
  trackArtworkContainer: {
    width: 32,
    alignItems: 'flex-start',
    justifyContent: 'center',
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
  trackAlbumName: {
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
