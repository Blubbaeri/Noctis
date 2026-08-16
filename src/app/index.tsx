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
import { Typography } from '../theme/typography';
import { Colors } from '../theme/colors';
import MiniPlayer from '../components/MiniPlayer';
import { initFavorites, isFavorite, toggleFavorite } from '../favorites/favoriteService';
import { useFavorites } from '../favorites/useFavorites';
import { shouldUpdateQueue } from '../utils/queueContext';
import { TextInput } from 'react-native';
import { initPlaylists } from '../playlists/playlistService';
import { usePlaylists } from '../playlists/usePlaylists';
import { TrackContextMenu } from '../components/TrackContextMenu';
import { ActivityMenu } from '../components/ActivityMenu';
import { BrowseMenu } from '../components/BrowseMenu';
import { useRouter } from 'expo-router';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export default function LibraryScreen() {
  const insets = useSafeAreaInsets();
  const [isPlayerReady, setIsPlayerReady] = useState(false);
  const [tracks, setTracks] = useState<NoctisTrack[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchMode, setIsSearchMode] = useState(false);
  const [filterMode, setFilterMode] = useState<'all' | 'favorites' | 'playlists'>('all');

  const favorites = useFavorites();
  const playlists = usePlaylists();
  
  const [contextMenuVisible, setContextMenuVisible] = useState(false);
  const [contextTrack, setContextTrack] = useState<NoctisTrack | null>(null);

  const [activityMenuVisible, setActivityMenuVisible] = useState(false);
  const [browseMenuVisible, setBrowseMenuVisible] = useState(false);

  // Multi-select state
  const [isMultiSelectMode, setIsMultiSelectMode] = useState(false);
  const [selectedTrackIds, setSelectedTrackIds] = useState<Set<string>>(new Set());

  const [permissionResponse, requestPermission] = MediaLibrary.usePermissions();
  const activeTrack = useActiveTrack();
  const router = useRouter();

  useEffect(() => {
    async function init() {
      await initFavorites();
      await initPlaylists();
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

  // Subscribe to incremental metadata enrichment
  useEffect(() => {
    const { onMetadataEnriched } = require('../core/metadataService');
    const unsubscribe = onMetadataEnriched((updatedTracks: NoctisTrack[]) => {
      setTracks(prev => {
        // Only update if we actually have these tracks
        if (prev.length === 0) return prev;
        
        const next = [...prev];
        let changed = false;
        
        for (const updated of updatedTracks) {
          const idx = next.findIndex(t => t.id === updated.id);
          if (idx !== -1) {
            next[idx] = { ...next[idx], ...updated };
            changed = true;
          }
        }
        
        return changed ? next : prev;
      });
    });

    return () => unsubscribe();
  }, []);

  const handleScan = async () => {
    setIsScanning(true);
    const scannedTracks = await scanLocalMusic();
    setTracks(scannedTracks);
    setIsScanning(false);
  };

  const displayedTracks = React.useMemo(() => {
    let result = tracks;

    if (filterMode === 'favorites') {
      result = result.filter(t => favorites.has(t.id));
    }

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim().replace(/\s+/g, ' ');
      result = result.filter(t => {
        const titleMatch = t.title.toLowerCase().includes(query);
        const artistMatch = t.artist?.toLowerCase().includes(query) || false;
        const albumMatch = t.album?.toLowerCase().includes(query) || false;
        return titleMatch || artistMatch || albumMatch;
      });
    }

    return result;
  }, [tracks, searchQuery, filterMode, favorites]);

  const playTrack = async (track: NoctisTrack, index: number) => {
    if (!isPlayerReady) return;

    const needsUpdate = await shouldUpdateQueue(displayedTracks);

    if (needsUpdate) {
      const playerTracks = displayedTracks.map((t) => ({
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

    // Play the specific track by resolving its index within the new queue
    // It should be the same as 'index' if we just set it.
    // However, if the track was already playing and we didn't reset, skip might interrupt it unnecessarily.
    if (!needsUpdate && activeTrack?.id === track.id) {
      await TrackPlayer.play();
      return;
    }

    await TrackPlayer.skip(index);
    await TrackPlayer.play();
  };

  const toggleSelection = (trackId: string) => {
    setSelectedTrackIds(prev => {
      const next = new Set(prev);
      if (next.has(trackId)) {
        next.delete(trackId);
        if (next.size === 0) setIsMultiSelectMode(false);
      } else {
        next.add(trackId);
      }
      return next;
    });
  };

  const handleLongPress = (track: NoctisTrack) => {
    if (filterMode === 'playlists') return; // no batch edit for playlist rows yet
    setIsMultiSelectMode(true);
    toggleSelection(track.id);
  };

  const handleBatchEdit = () => {
    const ids = Array.from(selectedTrackIds).join(',');
    setIsMultiSelectMode(false);
    setSelectedTrackIds(new Set());
    router.push(`/batch-edit?ids=${ids}`);
  };

  const renderItem = ({ item, index }: { item: NoctisTrack; index: number }) => {
    const isActive = activeTrack?.id === item.id;
    const isSelected = selectedTrackIds.has(item.id);

    return (
      <AnimatedPressable 
        entering={FadeIn.delay(index * 20).duration(400)}
        style={({ pressed }: { pressed: boolean }) => [
          styles.trackRow,
          isMultiSelectMode && isSelected && styles.trackRowSelected,
          { opacity: pressed ? 0.7 : 1 }
        ]}
        onPress={() => {
          if (isMultiSelectMode) {
            toggleSelection(item.id);
          } else {
            playTrack(item, index);
          }
        }}
        onLongPress={() => handleLongPress(item)}
      >
        <View style={styles.trackArtwork}>
          {isMultiSelectMode ? (
            <Ionicons 
              name={isSelected ? "checkmark-circle" : "ellipse-outline"} 
              size={20} 
              color={isSelected ? Colors.primary : Colors.textMuted} 
            />
          ) : isActive ? (
            <Ionicons name="volume-medium" size={16} color={Colors.textPrimary} />
          ) : (
            <Ionicons name="musical-note" size={16} color={Colors.textMuted} />
          )}
        </View>
        <View style={styles.trackInfo}>
          <Text 
            style={[styles.trackTitle, isActive && !isMultiSelectMode && styles.activeTrackTitle]} 
            numberOfLines={1}
          >
            {item.title}
          </Text>
          <Text style={styles.trackArtist} numberOfLines={1}>
            {item.artist}
          </Text>
        </View>
        
        {!isMultiSelectMode && (
          <>
            <Pressable 
              onPress={(e) => {
                e.stopPropagation();
                toggleFavorite(item.id);
              }} 
              hitSlop={15}
              style={styles.favoriteButton}
            >
              <Ionicons 
                name={favorites.has(item.id) ? "heart" : "heart-outline"} 
                size={20} 
                color={favorites.has(item.id) ? Colors.textPrimary : Colors.textMuted} 
              />
            </Pressable>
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
          </>
        )}
      </AnimatedPressable>
    );
  };

  const renderPlaylistRow = ({ item }: { item: any }) => {
    return (
      <Pressable 
        style={({ pressed }: { pressed: boolean }) => [
          styles.trackRow,
          { opacity: pressed ? 0.7 : 1 }
        ]}
        onPress={() => router.push(`/playlist/${item.id}` as any)}
      >
        <View style={styles.trackArtwork}>
          <Ionicons name="list" size={16} color={Colors.textMuted} />
        </View>
        <View style={styles.trackInfo}>
          <Text style={styles.trackTitle} numberOfLines={1}>{item.name}</Text>
          <Text style={styles.trackArtist} numberOfLines={1}>{item.trackIds.length} tracks</Text>
        </View>
      </Pressable>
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
      <FlatList<any>
        data={filterMode === 'playlists' ? playlists : displayedTracks}
        keyExtractor={(item) => item.id}
        renderItem={filterMode === 'playlists' ? renderPlaylistRow : renderItem}
        contentContainerStyle={[
          styles.listContent, 
          { paddingTop: insets.top + 20, paddingBottom: activeTrack ? 120 : insets.bottom + 40 }
        ]}
        ListEmptyComponent={() => (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>
              {filterMode === 'playlists' 
                ? "Belum ada playlist." 
                : tracks.length === 0 ? "Belum ada lagu." : "Tidak ada lagu yang cocok."}
            </Text>
          </View>
        )}
        ListHeaderComponent={() => (
          <View style={styles.header}>
            <View style={styles.headerTop}>
              {isMultiSelectMode ? (
                <View style={styles.multiSelectHeader}>
                  <Pressable onPress={() => {
                    setIsMultiSelectMode(false);
                    setSelectedTrackIds(new Set());
                  }}>
                    <Ionicons name="close" size={28} color={Colors.textPrimary} />
                  </Pressable>
                  <Text style={styles.multiSelectTitle}>{selectedTrackIds.size} Selected</Text>
                  <Pressable onPress={handleBatchEdit} style={styles.batchEditButton}>
                    <Ionicons name="create-outline" size={20} color={Colors.background} style={{marginRight: 6}} />
                    <Text style={styles.batchEditButtonText}>Edit</Text>
                  </Pressable>
                </View>
              ) : isSearchMode ? (
                <View style={styles.searchContainer}>
                  <Pressable onPress={() => {
                    setIsSearchMode(false);
                    setSearchQuery('');
                  }}>
                    <Ionicons name="arrow-back" size={24} color={Colors.textPrimary} style={styles.searchIcon} />
                  </Pressable>
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Search..."
                    placeholderTextColor={Colors.textMuted}
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    autoFocus
                    autoCorrect={false}
                  />
                  {searchQuery.length > 0 && (
                    <Pressable onPress={() => setSearchQuery('')}>
                      <Ionicons name="close-circle" size={20} color={Colors.textMuted} />
                    </Pressable>
                  )}
                </View>
              ) : (
                <>
                  <Text style={styles.headerTitle}>Library</Text>
                  <View style={styles.headerActions}>
                    <Pressable onPress={() => router.push('/repair-center' as any)} hitSlop={15} style={{marginRight: 20}}>
                      <Ionicons name="build-outline" size={24} color={Colors.textPrimary} />
                    </Pressable>
                    <Pressable onPress={() => setBrowseMenuVisible(true)} hitSlop={15} style={{marginRight: 20}}>
                      <Ionicons name="grid-outline" size={24} color={Colors.textPrimary} />
                    </Pressable>
                    <Pressable onPress={() => setActivityMenuVisible(true)} hitSlop={15} style={{marginRight: 20}}>
                      <Ionicons name="time-outline" size={24} color={Colors.textPrimary} />
                    </Pressable>
                    <Pressable onPress={() => setIsSearchMode(!isSearchMode)} hitSlop={15}>
                      <Ionicons name="search" size={24} color={Colors.textPrimary} />
                    </Pressable>
                  </View>
                </>
              )}
            </View>
            
            {/* Filters */}
            {!isSearchMode && (
              <View style={styles.filtersContainer}>
                <Pressable 
                  style={[styles.filterChip, filterMode === 'all' && styles.activeFilterChip]}
                  onPress={() => setFilterMode('all')}
                >
                  <Text style={[styles.filterText, filterMode === 'all' && styles.activeFilterText]}>All</Text>
                </Pressable>
                <Pressable 
                  style={[styles.filterChip, filterMode === 'favorites' && styles.activeFilterChip]}
                  onPress={() => setFilterMode('favorites')}
                >
                  <Text style={[styles.filterText, filterMode === 'favorites' && styles.activeFilterText]}>Favorites</Text>
                </Pressable>
                <Pressable 
                  style={[styles.filterChip, filterMode === 'playlists' && styles.activeFilterChip]}
                  onPress={() => setFilterMode('playlists')}
                >
                  <Text style={[styles.filterText, filterMode === 'playlists' && styles.activeFilterText]}>Playlists</Text>
                </Pressable>
              </View>
            )}
            
            {filterMode === 'playlists' && (
              <Pressable 
                style={({pressed}) => [styles.createPlaylistButton, { opacity: pressed ? 0.7 : 1 }]}
                onPress={() => {
                  setContextTrack(null);
                  setContextMenuVisible(true);
                  // By default TrackContextMenu is for tracks, but if track is null it shouldn't show.
                  // We need a specific create playlist modal or we can just reuse a simple alert, 
                  // or create it directly. Since TrackContextMenu handles new playlist, we could expose a new playlist mode.
                  // Let's navigate to a new route, or just create it with a default name and let user rename it.
                  // Or we can add an imperative ref to TrackContextMenu to show just the New Playlist view.
                  // For now, let's just create a basic one:
                  // The user can create from TrackContextMenu or we can create a "New Playlist..." entry here
                  // wait, the easiest is to just create it with a prompt or default name "New Playlist" and let them rename it.
                  import('../playlists/playlistService').then(s => s.createPlaylist('New Playlist'));
                }}
              >
                <Ionicons name="add" size={20} color={Colors.textPrimary} style={{marginRight: 8}} />
                <Text style={styles.createPlaylistText}>New Playlist</Text>
              </Pressable>
            )}
          </View>
        )}
      />
      
      {activeTrack && <MiniPlayer />}
      <TrackContextMenu 
        visible={contextMenuVisible}
        track={contextTrack}
        onClose={() => setContextMenuVisible(false)}
      />
      <ActivityMenu 
        visible={activityMenuVisible}
        onClose={() => setActivityMenuVisible(false)}
      />
      <BrowseMenu
        visible={browseMenuVisible}
        onClose={() => setBrowseMenuVisible(false)}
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
    marginBottom: 24,
    paddingHorizontal: 24,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    height: 50,
  },
  headerTitle: {
    fontFamily: Typography.accentMedium,
    fontSize: 42,
    color: Colors.textPrimary,
    letterSpacing: -0.5,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  searchContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 40,
  },
  searchIcon: {
    marginRight: 12,
  },
  searchInput: {
    flex: 1,
    fontFamily: Typography.primaryMedium,
    fontSize: 16,
    color: Colors.textPrimary,
    height: '100%',
  },
  filtersContainer: {
    flexDirection: 'row',
    marginTop: 24,
    gap: 12,
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: Colors.surface,
  },
  activeFilterChip: {
    backgroundColor: Colors.textPrimary,
  },
  filterText: {
    fontFamily: Typography.primaryMedium,
    fontSize: 14,
    color: Colors.textSecondary,
  },
  activeFilterText: {
    color: Colors.background,
  },
  emptyContainer: {
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 64,
  },
  emptyText: {
    fontFamily: Typography.primaryMedium,
    fontSize: 16,
    color: Colors.textMuted,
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
  trackRowSelected: {
    backgroundColor: 'rgba(255,255,255,0.05)',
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
    paddingRight: 16,
  },
  favoriteButton: {
    padding: 4,
  },
  contextButton: {
    padding: 4,
    marginLeft: 8,
  },
  createPlaylistButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    marginTop: 8,
  },
  createPlaylistText: {
    fontFamily: Typography.primaryMedium,
    fontSize: 16,
    color: Colors.textPrimary,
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
  },
  multiSelectHeader: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 40,
  },
  multiSelectTitle: {
    fontFamily: Typography.primaryBold,
    fontSize: 18,
    color: Colors.textPrimary,
  },
  batchEditButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.textPrimary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  batchEditButtonText: {
    fontFamily: Typography.primaryBold,
    fontSize: 14,
    color: Colors.background,
  }
});
