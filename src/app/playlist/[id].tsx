import React, { useEffect, useState, useMemo } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable, TextInput, Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import TrackPlayer, { useActiveTrack } from 'react-native-track-player';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { usePlaylist } from '../../playlists/usePlaylists';
import { renamePlaylist, deletePlaylist, removeTrackFromPlaylist, reorderPlaylistTracks } from '../../playlists/playlistService';
import { scanLocalMusic } from '../../core/musicScanner';
import { NoctisTrack } from '../../models/Track';
import { Colors } from '../../theme/colors';
import { Typography } from '../../theme/typography';
import { shouldUpdateQueue } from '../../utils/queueContext';
import MiniPlayer from '../../components/MiniPlayer';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export default function PlaylistDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const playlist = usePlaylist(id);
  const activeTrack = useActiveTrack();

  const [tracks, setTracks] = useState<NoctisTrack[]>([]);
  const [isEditing, setIsEditing] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState('');

  useEffect(() => {
    async function loadTracks() {
      // This will use the cache because of our change to musicScanner
      const allTracks = await scanLocalMusic();
      setTracks(allTracks);
    }
    loadTracks();
  }, []);

  const resolvedTracks = useMemo(() => {
    if (!playlist) return [];
    const trackMap = new Map<string, NoctisTrack>();
    for (const t of tracks) {
      trackMap.set(t.id, t);
    }
    
    // Maintain the playlist order, omit missing tracks
    return playlist.trackIds
      .map(trackId => trackMap.get(trackId))
      .filter((t): t is NoctisTrack => t !== undefined);
  }, [playlist?.trackIds, tracks]);

  if (!playlist) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <Text style={styles.errorText}>Playlist not found.</Text>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  const handlePlayAll = async () => {
    if (resolvedTracks.length === 0) return;
    await playTrack(resolvedTracks[0], 0, resolvedTracks);
  };

  const handleShuffle = async () => {
    if (resolvedTracks.length === 0) return;
    const shuffled = [...resolvedTracks];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    
    // Setting queue via shouldUpdateQueue wouldn't know it's a shuffle intent because IDs change order.
    // Let's just reset queue directly for shuffle.
    const playerTracks = shuffled.map((t) => ({
      id: t.id,
      url: t.uri,
      title: t.title,
      artist: t.artist,
      duration: t.duration,
      artwork: t.artwork || 'https://picsum.photos/200', 
    }));
    await TrackPlayer.reset();
    await TrackPlayer.add(playerTracks);
    await TrackPlayer.play();
  };

  const playTrack = async (track: NoctisTrack, index: number, contextTracks: NoctisTrack[]) => {
    const needsUpdate = await shouldUpdateQueue(contextTracks);

    if (needsUpdate) {
      const playerTracks = contextTracks.map((t) => ({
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

  const handleRename = async () => {
    if (renameValue.trim() && renameValue !== playlist.name) {
      await renamePlaylist(playlist.id, renameValue);
    }
    setIsRenaming(false);
  };

  const handleDelete = () => {
    Alert.alert(
      "Hapus playlist ini?",
      "Lagu asli tidak akan dihapus dari perangkat Anda.",
      [
        { text: "Batal", style: "cancel" },
        { 
          text: "Hapus", 
          style: "destructive", 
          onPress: async () => {
            await deletePlaylist(playlist.id);
            router.back();
          }
        }
      ]
    );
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
        onPress={() => !isEditing && playTrack(item, index, resolvedTracks)}
        disabled={isEditing}
      >
        {isEditing ? (
          <Pressable 
            style={styles.editRemoveBtn}
            onPress={() => removeTrackFromPlaylist(playlist.id, item.id)}
            hitSlop={15}
          >
            <Ionicons name="remove-circle" size={24} color={Colors.textMuted} />
          </Pressable>
        ) : (
          <View style={styles.trackArtwork}>
            {isActive ? (
              <Ionicons name="volume-medium" size={16} color={Colors.textPrimary} />
            ) : (
              <Ionicons name="musical-note" size={16} color={Colors.textMuted} />
            )}
          </View>
        )}
        
        <View style={styles.trackInfo}>
          <Text 
            style={[styles.trackTitle, isActive && !isEditing && styles.activeTrackTitle]} 
            numberOfLines={1}
          >
            {item.title}
          </Text>
          <Text style={styles.trackArtist} numberOfLines={1}>
            {item.artist}
          </Text>
        </View>

        {isEditing && (
          <View style={styles.reorderControls}>
            <Pressable 
              style={[styles.reorderBtn, index === 0 && styles.reorderBtnDisabled]}
              disabled={index === 0}
              onPress={() => reorderPlaylistTracks(playlist.id, index, index - 1)}
              hitSlop={10}
            >
              <Ionicons name="chevron-up" size={24} color={index === 0 ? Colors.textMuted : Colors.textPrimary} />
            </Pressable>
            <Pressable 
              style={[styles.reorderBtn, index === resolvedTracks.length - 1 && styles.reorderBtnDisabled]}
              disabled={index === resolvedTracks.length - 1}
              onPress={() => reorderPlaylistTracks(playlist.id, index, index + 1)}
              hitSlop={10}
            >
              <Ionicons name="chevron-down" size={24} color={index === resolvedTracks.length - 1 ? Colors.textMuted : Colors.textPrimary} />
            </Pressable>
          </View>
        )}
      </AnimatedPressable>
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 20 }]}>
        <View style={styles.headerTop}>
          <Pressable onPress={() => router.back()} hitSlop={20}>
            <Ionicons name="arrow-back" size={24} color={Colors.textPrimary} />
          </Pressable>
          <View style={styles.headerActions}>
            {isEditing ? (
              <Pressable onPress={() => setIsEditing(false)} hitSlop={15}>
                <Text style={styles.doneText}>Done</Text>
              </Pressable>
            ) : (
              <>
                <Pressable onPress={() => setIsEditing(true)} hitSlop={15} style={{marginRight: 20}}>
                  <Ionicons name="pencil" size={20} color={Colors.textPrimary} />
                </Pressable>
                <Pressable onPress={handleDelete} hitSlop={15}>
                  <Ionicons name="trash-outline" size={20} color={Colors.textPrimary} />
                </Pressable>
              </>
            )}
          </View>
        </View>

        {isRenaming ? (
          <TextInput
            style={styles.renameInput}
            value={renameValue}
            onChangeText={setRenameValue}
            onBlur={handleRename}
            onSubmitEditing={handleRename}
            autoFocus
            returnKeyType="done"
          />
        ) : (
          <Pressable onPress={() => { setRenameValue(playlist.name); setIsRenaming(true); }}>
            <Text style={styles.headerTitle}>{playlist.name}</Text>
          </Pressable>
        )}
        <Text style={styles.trackCount}>{resolvedTracks.length} tracks</Text>

        {!isEditing && (
          <View style={styles.playControls}>
            <Pressable 
              style={[styles.playAllBtn, resolvedTracks.length === 0 && styles.playAllBtnDisabled]} 
              onPress={handlePlayAll}
              disabled={resolvedTracks.length === 0}
            >
              <Ionicons name="play" size={20} color={Colors.background} style={{marginRight: 8}} />
              <Text style={styles.playAllText}>Play</Text>
            </Pressable>
            <Pressable 
              style={[styles.shuffleBtn, resolvedTracks.length === 0 && styles.shuffleBtnDisabled]} 
              onPress={handleShuffle}
              disabled={resolvedTracks.length === 0}
            >
              <Ionicons name="shuffle" size={20} color={Colors.textPrimary} />
            </Pressable>
          </View>
        )}
      </View>

      {/* Track List */}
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
            <Text style={styles.emptyText}>Playlist ini masih kosong</Text>
            <Text style={styles.emptySubtext}>Tambahkan lagu dari Library.</Text>
          </View>
        )}
      />

      {activeTrack && !isEditing && <MiniPlayer />}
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
    marginBottom: 16,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  doneText: {
    fontFamily: Typography.primaryMedium,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  headerTitle: {
    fontFamily: Typography.accentMedium,
    fontSize: 42,
    color: Colors.textPrimary,
    letterSpacing: -0.5,
  },
  renameInput: {
    fontFamily: Typography.accentMedium,
    fontSize: 42,
    color: Colors.textPrimary,
    letterSpacing: -0.5,
    borderBottomWidth: 1,
    borderBottomColor: Colors.textPrimary,
    padding: 0,
    margin: 0,
  },
  trackCount: {
    fontFamily: Typography.primaryRegular,
    fontSize: 16,
    color: Colors.textSecondary,
    marginTop: 8,
  },
  playControls: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 24,
  },
  playAllBtn: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: Colors.textPrimary,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  playAllBtnDisabled: {
    opacity: 0.5,
  },
  playAllText: {
    fontFamily: Typography.primaryBold,
    fontSize: 16,
    color: Colors.background,
  },
  shuffleBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  shuffleBtnDisabled: {
    opacity: 0.5,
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
    fontSize: 18,
    color: Colors.textPrimary,
    marginBottom: 8,
  },
  emptySubtext: {
    fontFamily: Typography.primaryRegular,
    fontSize: 15,
    color: Colors.textSecondary,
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
  editRemoveBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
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
  reorderControls: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 16,
  },
  reorderBtn: {
    paddingHorizontal: 8,
  },
  reorderBtnDisabled: {
    opacity: 0.3,
  },
  errorText: {
    fontFamily: Typography.primaryMedium,
    fontSize: 18,
    color: Colors.textPrimary,
    marginBottom: 24,
  },
  backBtn: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: Colors.surface,
    borderRadius: 24,
  },
  backBtnText: {
    fontFamily: Typography.primaryMedium,
    fontSize: 16,
    color: Colors.textPrimary,
  }
});
