import React, { useState } from 'react';
import { View, Text, StyleSheet, Modal, Pressable, TextInput, FlatList, KeyboardAvoidingView, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../theme/colors';
import { Typography } from '../theme/typography';
import { NoctisTrack } from '../models/Track';
import { usePlaylists } from '../playlists/usePlaylists';
import { createPlaylist, addTrackToPlaylist } from '../playlists/playlistService';
import { QueueService } from '../queue/queueService';
import { useRouter } from 'expo-router';

type Props = {
  visible: boolean;
  track: NoctisTrack | null;
  onClose: () => void;
};

type ViewState = 'main' | 'playlists' | 'new_playlist';

export function TrackContextMenu({ visible, track, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const playlists = usePlaylists();
  const [viewState, setViewState] = useState<ViewState>('main');
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  // Reset state when modal opens
  React.useEffect(() => {
    if (visible) {
      setViewState('main');
      setNewPlaylistName('');
      setFeedback(null);
    }
  }, [visible]);

  const showFeedbackAndClose = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => {
      onClose();
    }, 1500);
  };

  const handleAddToPlaylist = async (playlistId: string) => {
    if (!track) return;
    const added = await addTrackToPlaylist(playlistId, track.id);
    if (added) {
      showFeedbackAndClose('Berhasil ditambahkan.');
    } else {
      showFeedbackAndClose('Sudah ada di playlist.');
    }
  };

  const handleCreateNewPlaylist = async () => {
    if (!track) return;
    const trimmed = newPlaylistName.trim();
    if (!trimmed) return;

    try {
      await createPlaylist(trimmed, track.id);
      showFeedbackAndClose(`Ditambahkan ke "${trimmed}"`);
    } catch (e) {
      // ignore
    }
  };


  const handlePlayNext = async () => {
    if (!track) return;
    await QueueService.playNext(track);
    showFeedbackAndClose('Memutar selanjutnya.');
  };

  const handleAddToQueue = async () => {
    if (!track) return;
    await QueueService.addToQueue(track);
    showFeedbackAndClose('Ditambahkan ke antrean.');
  };

  if (!track) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView 
        style={styles.overlay} 
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={styles.backdrop} onPress={onClose} />
        
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]}>
          
          {/* Header Track Info */}
          <View style={styles.trackInfoHeader}>
            <View style={styles.artworkPlaceholder}>
              <Ionicons name="musical-note" size={24} color={Colors.textMuted} />
            </View>
            <View style={styles.trackInfoText}>
              <Text style={styles.trackTitle} numberOfLines={1}>{track.title}</Text>
              <Text style={styles.trackArtist} numberOfLines={1}>{track.artist}</Text>
            </View>
          </View>

          <View style={styles.divider} />

          {feedback ? (
            <View style={styles.feedbackContainer}>
              <Ionicons name="checkmark-circle-outline" size={24} color={Colors.textPrimary} style={{marginBottom: 8}} />
              <Text style={styles.feedbackText}>{feedback}</Text>
            </View>
          ) : viewState === 'main' ? (
            <View>
              <Pressable 
                style={({pressed}) => [styles.actionRow, pressed && styles.actionRowPressed]}
                onPress={handlePlayNext}
              >
                <Ionicons name="play-skip-forward-outline" size={24} color={Colors.textPrimary} />
                <Text style={styles.actionText}>Play Next</Text>
              </Pressable>
              
              <Pressable 
                style={({pressed}) => [styles.actionRow, pressed && styles.actionRowPressed]}
                onPress={handleAddToQueue}
              >
                <Ionicons name="add-circle-outline" size={24} color={Colors.textPrimary} />
                <Text style={styles.actionText}>Add to Queue</Text>
              </Pressable>

              <Pressable 
                style={({pressed}) => [styles.actionRow, pressed && styles.actionRowPressed]}
                onPress={() => setViewState('playlists')}
              >
                <Ionicons name="list" size={24} color={Colors.textPrimary} />
                <Text style={styles.actionText}>Add to Playlist</Text>
              </Pressable>

              <Pressable 
                style={({pressed}) => [styles.actionRow, pressed && styles.actionRowPressed]}
                onPress={() => {
                  onClose();
                  router.push(`/track/${track.id}`);
                }}
              >
                <Ionicons name="create-outline" size={24} color={Colors.textPrimary} />
                <Text style={styles.actionText}>Edit Metadata</Text>
              </Pressable>
            </View>
          ) : viewState === 'playlists' ? (
            <View style={styles.playlistsContainer}>
              <Pressable style={styles.backRow} onPress={() => setViewState('main')}>
                <Ionicons name="arrow-back" size={20} color={Colors.textSecondary} />
                <Text style={styles.backText}>Back</Text>
              </Pressable>
              
              <Pressable 
                style={({pressed}) => [styles.actionRow, pressed && styles.actionRowPressed, { marginTop: 8 }]}
                onPress={() => setViewState('new_playlist')}
              >
                <View style={styles.newPlaylistIcon}>
                  <Ionicons name="add" size={20} color={Colors.background} />
                </View>
                <Text style={styles.actionText}>New Playlist</Text>
              </Pressable>

              <FlatList
                data={playlists}
                keyExtractor={(item) => item.id}
                style={{ maxHeight: 250, marginTop: 8 }}
                renderItem={({ item }) => (
                  <Pressable 
                    style={({pressed}) => [styles.playlistRow, pressed && styles.actionRowPressed]}
                    onPress={() => handleAddToPlaylist(item.id)}
                  >
                    <Ionicons name="musical-notes-outline" size={20} color={Colors.textSecondary} style={{marginRight: 16}} />
                    <View style={{flex: 1}}>
                      <Text style={styles.playlistName} numberOfLines={1}>{item.name}</Text>
                      <Text style={styles.playlistCount}>{item.trackIds.length} tracks</Text>
                    </View>
                  </Pressable>
                )}
                ListEmptyComponent={() => (
                  <Text style={styles.emptyText}>Belum ada playlist.</Text>
                )}
              />
            </View>
          ) : viewState === 'new_playlist' ? (
            <View style={styles.newPlaylistContainer}>
              <Pressable style={styles.backRow} onPress={() => setViewState('playlists')}>
                <Ionicons name="arrow-back" size={20} color={Colors.textSecondary} />
                <Text style={styles.backText}>Back</Text>
              </Pressable>
              
              <Text style={styles.newPlaylistTitle}>Give your playlist a name</Text>
              <TextInput
                style={styles.input}
                placeholder="Playlist name..."
                placeholderTextColor={Colors.textMuted}
                value={newPlaylistName}
                onChangeText={setNewPlaylistName}
                autoFocus
                maxLength={60}
              />
              <Pressable 
                style={[styles.createButton, !newPlaylistName.trim() && styles.createButtonDisabled]}
                onPress={handleCreateNewPlaylist}
                disabled={!newPlaylistName.trim()}
              >
                <Text style={[styles.createButtonText, !newPlaylistName.trim() && styles.createButtonTextDisabled]}>
                  Create
                </Text>
              </Pressable>
            </View>
          ) : null}

        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  sheet: {
    backgroundColor: Colors.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 24,
    paddingHorizontal: 24,
    minHeight: 250,
  },
  trackInfoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  artworkPlaceholder: {
    width: 48,
    height: 48,
    backgroundColor: Colors.surface,
    borderRadius: 4,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  trackInfoText: {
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
  divider: {
    height: 1,
    backgroundColor: Colors.divider,
    marginBottom: 16,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 8,
  },
  actionRowPressed: {
    backgroundColor: Colors.surface,
  },
  actionText: {
    fontFamily: Typography.primaryMedium,
    fontSize: 16,
    color: Colors.textPrimary,
    marginLeft: 16,
  },
  playlistsContainer: {
    flex: 1,
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    marginBottom: 8,
  },
  backText: {
    fontFamily: Typography.primaryMedium,
    fontSize: 14,
    color: Colors.textSecondary,
    marginLeft: 8,
  },
  newPlaylistIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.textPrimary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  playlistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 8,
  },
  playlistName: {
    fontFamily: Typography.primaryMedium,
    fontSize: 16,
    color: Colors.textPrimary,
    marginBottom: 2,
  },
  playlistCount: {
    fontFamily: Typography.primaryRegular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  emptyText: {
    fontFamily: Typography.primaryRegular,
    fontSize: 14,
    color: Colors.textMuted,
    textAlign: 'center',
    marginTop: 24,
  },
  newPlaylistContainer: {
    
  },
  newPlaylistTitle: {
    fontFamily: Typography.primaryMedium,
    fontSize: 18,
    color: Colors.textPrimary,
    marginBottom: 16,
    textAlign: 'center',
  },
  input: {
    backgroundColor: Colors.surface,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontFamily: Typography.primaryMedium,
    fontSize: 16,
    color: Colors.textPrimary,
    marginBottom: 24,
  },
  createButton: {
    backgroundColor: Colors.textPrimary,
    borderRadius: 24,
    paddingVertical: 14,
    alignItems: 'center',
  },
  createButtonDisabled: {
    backgroundColor: Colors.surfaceElevated,
  },
  createButtonText: {
    fontFamily: Typography.primaryBold,
    fontSize: 15,
    color: Colors.background,
  },
  createButtonTextDisabled: {
    color: Colors.textMuted,
  },
  feedbackContainer: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  feedbackText: {
    fontFamily: Typography.primaryMedium,
    fontSize: 16,
    color: Colors.textPrimary,
  }
});
