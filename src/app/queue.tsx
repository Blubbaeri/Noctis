import React from 'react';
import { View, Text, StyleSheet, FlatList, Pressable, Image } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import TrackPlayer, { Track } from 'react-native-track-player';
import { useQueue } from '../queue/useQueue';
import { QueueService } from '../queue/queueService';
import { Colors } from '../theme/colors';
import { Typography } from '../theme/typography';

function formatTime(seconds: number) {
  if (isNaN(seconds) || seconds === undefined) return '';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

export default function QueueScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { queue, activeIndex } = useQueue();

  const handleBack = () => {
    router.back();
  };

  const handleClearUpNext = async () => {
    await QueueService.clearUpNext();
  };

  const handleSkipTo = async (index: number) => {
    await TrackPlayer.skip(index);
  };

  const handleMoveUp = async (index: number) => {
    if (activeIndex !== undefined && index > activeIndex + 1) {
      await QueueService.move(index, index - 1);
    }
  };

  const handleMoveDown = async (index: number) => {
    if (index < queue.length - 1) {
      await QueueService.move(index, index + 1);
    }
  };

  const handleRemove = async (index: number) => {
    await QueueService.remove(index);
  };

  const currentTrack = activeIndex !== undefined ? queue[activeIndex] : null;
  const upcomingTracks = activeIndex !== undefined ? queue.slice(activeIndex + 1) : [];

  const renderTrackItem = ({ item, index }: { item: Track, index: number }) => {
    const globalIndex = activeIndex !== undefined ? activeIndex + 1 + index : index;
    
    return (
      <Pressable style={styles.trackRow} onPress={() => handleSkipTo(globalIndex)}>
        <View style={styles.artworkContainer}>
          {item.artwork ? (
            <Image source={{ uri: item.artwork }} style={styles.artwork} />
          ) : (
            <View style={styles.fallbackArtwork}>
              <Ionicons name="musical-notes" size={24} color={Colors.textMuted} />
            </View>
          )}
        </View>
        
        <View style={styles.trackInfo}>
          <Text style={styles.trackTitle} numberOfLines={1}>{item.title}</Text>
          <Text style={styles.trackArtist} numberOfLines={1}>
            {item.artist} {item.duration ? `• ${formatTime(item.duration)}` : ''}
          </Text>
        </View>

        <View style={styles.actions}>
          {index > 0 && (
            <Pressable onPress={() => handleMoveUp(globalIndex)} hitSlop={10} style={styles.actionBtn}>
              <Ionicons name="chevron-up" size={20} color={Colors.textSecondary} />
            </Pressable>
          )}
          {index < upcomingTracks.length - 1 && (
            <Pressable onPress={() => handleMoveDown(globalIndex)} hitSlop={10} style={styles.actionBtn}>
              <Ionicons name="chevron-down" size={20} color={Colors.textSecondary} />
            </Pressable>
          )}
          <Pressable onPress={() => handleRemove(globalIndex)} hitSlop={10} style={styles.actionBtn}>
            <Ionicons name="close-circle-outline" size={20} color={Colors.textSecondary} />
          </Pressable>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={handleBack} hitSlop={20}>
          <Ionicons name="arrow-back" size={28} color={Colors.textPrimary} />
        </Pressable>
        <Text style={styles.headerTitle}>QUEUE</Text>
        <View style={{ width: 28 }} />
      </View>

      <FlatList
        data={upcomingTracks}
        keyExtractor={(item, index) => `${item.id}-${index}`}
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
        ListHeaderComponent={
          <View style={styles.listHeader}>
            {currentTrack && (
              <View style={styles.currentSection}>
                <Text style={styles.sectionTitle}>Now Playing</Text>
                <View style={styles.currentTrackCard}>
                  <View style={styles.currentArtworkContainer}>
                    {currentTrack.artwork ? (
                      <Image source={{ uri: currentTrack.artwork }} style={styles.currentArtwork} />
                    ) : (
                      <View style={styles.currentFallbackArtwork}>
                        <Ionicons name="musical-notes" size={32} color={Colors.textPrimary} />
                      </View>
                    )}
                  </View>
                  <View style={styles.currentTrackInfo}>
                    <Text style={styles.currentTrackTitle} numberOfLines={1}>{currentTrack.title}</Text>
                    <Text style={styles.currentTrackArtist} numberOfLines={1}>{currentTrack.artist}</Text>
                  </View>
                  <Ionicons name="volume-medium" size={20} color={Colors.textPrimary} />
                </View>
              </View>
            )}

            <View style={styles.upcomingHeaderRow}>
              <Text style={styles.sectionTitle}>Up Next</Text>
              {upcomingTracks.length > 0 && (
                <Pressable onPress={handleClearUpNext} hitSlop={10}>
                  <Text style={styles.clearButtonText}>Clear</Text>
                </Pressable>
              )}
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>Nothing up next</Text>
          </View>
        }
        renderItem={renderTrackItem}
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
  headerTitle: {
    fontFamily: Typography.primaryMedium,
    fontSize: 14,
    letterSpacing: 2,
    color: Colors.textSecondary,
  },
  listHeader: {
    paddingHorizontal: 24,
  },
  sectionTitle: {
    fontFamily: Typography.accentMedium,
    fontSize: 18,
    color: Colors.textPrimary,
    marginBottom: 12,
  },
  currentSection: {
    marginBottom: 32,
  },
  currentTrackCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    padding: 12,
    borderRadius: 12,
  },
  currentArtworkContainer: {
    width: 56,
    height: 56,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: Colors.background,
    marginRight: 16,
  },
  currentArtwork: {
    width: '100%',
    height: '100%',
  },
  currentFallbackArtwork: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  currentTrackInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  currentTrackTitle: {
    fontFamily: Typography.primaryMedium,
    fontSize: 16,
    color: Colors.textPrimary,
    marginBottom: 4,
  },
  currentTrackArtist: {
    fontFamily: Typography.primaryRegular,
    fontSize: 14,
    color: Colors.textSecondary,
  },
  upcomingHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  clearButtonText: {
    fontFamily: Typography.primaryMedium,
    fontSize: 14,
    color: Colors.textSecondary,
  },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  artworkContainer: {
    width: 48,
    height: 48,
    borderRadius: 6,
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
  trackArtist: {
    fontFamily: Typography.primaryRegular,
    fontSize: 14,
    color: Colors.textSecondary,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginLeft: 12,
  },
  actionBtn: {
    padding: 4,
  },
  emptyContainer: {
    paddingTop: 40,
    alignItems: 'center',
  },
  emptyText: {
    fontFamily: Typography.primaryMedium,
    fontSize: 16,
    color: Colors.textMuted,
  },
});
