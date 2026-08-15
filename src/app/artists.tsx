import React, { useMemo } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable, Image } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useActiveTrack } from 'react-native-track-player';
import { useLibraryTracks } from '../library/useLibraryTracks';
import { groupArtists, ArtistGroup } from '../library/grouping';
import { Typography } from '../theme/typography';
import { Colors } from '../theme/colors';
import MiniPlayer from '../components/MiniPlayer';

export default function ArtistsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const activeTrack = useActiveTrack();
  const { tracks } = useLibraryTracks();

  const artists = useMemo(() => {
    return groupArtists(tracks);
  }, [tracks]);

  const renderItem = ({ item }: { item: ArtistGroup }) => (
    <Pressable 
      style={({ pressed }) => [
        styles.artistRow,
        { opacity: pressed ? 0.7 : 1 }
      ]}
      onPress={() => router.push(`/artist/${item.id}` as any)}
    >
      <View style={styles.artworkContainer}>
        {item.artwork ? (
          <Image source={{ uri: item.artwork }} style={styles.artwork} />
        ) : (
          <View style={styles.fallbackArtwork}>
            <Ionicons name="person" size={24} color={Colors.textMuted} />
          </View>
        )}
      </View>
      <View style={styles.artistInfo}>
        <Text style={styles.artistName} numberOfLines={1}>{item.name}</Text>
        <Text style={styles.artistMeta} numberOfLines={1}>
          {item.albumCount} {item.albumCount === 1 ? 'album' : 'albums'} • {item.trackCount} {item.trackCount === 1 ? 'track' : 'tracks'}
        </Text>
      </View>
    </Pressable>
  );

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 20 }]}>
        <Pressable onPress={() => router.back()} hitSlop={15} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={Colors.textPrimary} />
        </Pressable>
        <Text style={styles.headerTitle}>Artists</Text>
      </View>

      <FlatList
        data={artists}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: activeTrack ? 120 : insets.bottom + 40 }
        ]}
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
    // padding for list items
  },
  artistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 24,
  },
  artworkContainer: {
    width: 56,
    height: 56,
    borderRadius: 8, // Square with subtle radius, not circular as requested
    overflow: 'hidden',
    backgroundColor: Colors.surface,
    marginRight: 16,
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
  artistInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  artistName: {
    fontFamily: Typography.primaryMedium,
    fontSize: 16,
    color: Colors.textPrimary,
    marginBottom: 4,
  },
  artistMeta: {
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
