import React, { useMemo } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable, Image } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useActiveTrack } from 'react-native-track-player';
import { useLibraryTracks } from '../library/useLibraryTracks';
import { groupAlbums, AlbumGroup } from '../library/grouping';
import { Typography } from '../theme/typography';
import { Colors } from '../theme/colors';
import MiniPlayer from '../components/MiniPlayer';

export default function AlbumsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const activeTrack = useActiveTrack();
  const { tracks, isLoading } = useLibraryTracks();

  const albums = useMemo(() => {
    return groupAlbums(tracks);
  }, [tracks]);

  const renderItem = ({ item }: { item: AlbumGroup }) => (
    <Pressable 
      style={({ pressed }) => [
        styles.albumCard,
        { opacity: pressed ? 0.7 : 1 }
      ]}
      onPress={() => router.push(`/album/${item.id}` as any)}
    >
      <View style={styles.artworkContainer}>
        {item.artwork ? (
          <Image source={{ uri: item.artwork }} style={styles.artwork} />
        ) : (
          <View style={styles.fallbackArtwork}>
            <Ionicons name="musical-notes" size={40} color={Colors.textMuted} />
          </View>
        )}
      </View>
      <Text style={styles.albumTitle} numberOfLines={1}>{item.title}</Text>
      <Text style={styles.albumArtist} numberOfLines={1}>{item.artist}</Text>
    </Pressable>
  );

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 20 }]}>
        <Pressable onPress={() => router.back()} hitSlop={15} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={Colors.textPrimary} />
        </Pressable>
        <Text style={styles.headerTitle}>Albums</Text>
      </View>

      <FlatList
        data={albums}
        keyExtractor={item => item.id}
        numColumns={2}
        renderItem={renderItem}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: activeTrack ? 120 : insets.bottom + 40 }
        ]}
        columnWrapperStyle={styles.columnWrapper}
      />

      {activeTrack && (
        <View style={[styles.miniPlayerContainer, { bottom: insets.bottom + 10 }]}>
          <MiniPlayer />
        </View>
      )}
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
    paddingBottom: 20,
  },
  backButton: {
    marginRight: 16,
  },
  headerTitle: {
    fontFamily: Typography.accentMedium,
    fontSize: 24,
    color: Colors.textPrimary,
  },
  listContent: {
    paddingHorizontal: 16,
  },
  columnWrapper: {
    justifyContent: 'space-between',
  },
  albumCard: {
    width: '47%',
    marginBottom: 24,
  },
  artworkContainer: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: Colors.surface,
    marginBottom: 12,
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
    fontFamily: Typography.primaryMedium,
    fontSize: 16,
    color: Colors.textPrimary,
    marginBottom: 4,
  },
  albumArtist: {
    fontFamily: Typography.primaryRegular,
    fontSize: 14,
    color: Colors.textMuted,
  },
  miniPlayerContainer: {
    position: 'absolute',
    left: 10,
    right: 10,
  },
});
