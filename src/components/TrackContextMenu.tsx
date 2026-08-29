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
import { saveManualLyrics, getManualLyrics } from '../lyrics/lyricsService';
import TrackPlayer from 'react-native-track-player';

type Props = {
  visible: boolean;
  track: NoctisTrack | null;
  onClose: () => void;
};

type ViewState = 'main' | 'playlists' | 'new_playlist' | 'edit_lyrics' | 'sync_lyrics';

export function TrackContextMenu({ visible, track, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const playlists = usePlaylists();
  const [viewState, setViewState] = useState<ViewState>('main');
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  
  const [manualLyricsText, setManualLyricsText] = useState('');
  const [isSavingLyrics, setIsSavingLyrics] = useState(false);
  const [syncLines, setSyncLines] = useState<{text: string, time?: number}[]>([]);
  const [currentSyncIndex, setCurrentSyncIndex] = useState(0);
  const [isPlayingSync, setIsPlayingSync] = useState(false);

  // Reset state when modal opens
  React.useEffect(() => {
    if (visible) {
      queueMicrotask(() => {
        setViewState('main');
        setNewPlaylistName('');
        setFeedback(null);
        setManualLyricsText('');
        setIsSavingLyrics(false);
      });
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

  const openLyricsEditor = async () => {
    if (!track) return;
    setViewState('edit_lyrics');
    setManualLyricsText('Loading...');
    const existing = await getManualLyrics(track.id);
    setManualLyricsText(existing || '');
  };

  const handleSaveLyrics = async () => {
    if (!track) return;
    setIsSavingLyrics(true);
    try {
      await saveManualLyrics(track.id, manualLyricsText);
      showFeedbackAndClose('Lirik berhasil disimpan!');
    } catch (e) {
      setFeedback('Gagal menyimpan lirik.');
      setTimeout(() => setFeedback(null), 2000);
    } finally {
      setIsSavingLyrics(false);
    }
  };

  const startSync = async () => {
    if (!track) return;
    const lines = manualLyricsText.split('\n').filter(l => l.trim().length > 0);
    if (lines.length === 0) return;
    setSyncLines(lines.map(l => ({text: l})));
    setCurrentSyncIndex(0);
    setViewState('sync_lyrics');
    
    const currentTrackIndex = await TrackPlayer.getActiveTrackIndex();
    const currentQueue = await TrackPlayer.getQueue();
    if (currentTrackIndex !== undefined && currentQueue[currentTrackIndex]?.id === track.id) {
      await TrackPlayer.seekTo(0);
      await TrackPlayer.play();
      setIsPlayingSync(true);
    } else {
      await QueueService.playNext(track);
      await TrackPlayer.skipToNext();
      await TrackPlayer.play();
      setIsPlayingSync(true);
    }
  };

  const handleTogglePlaySync = async () => {
    const state = await TrackPlayer.getPlaybackState();
    if (state.state === 'playing') {
      await TrackPlayer.pause();
      setIsPlayingSync(false);
    } else {
      await TrackPlayer.play();
      setIsPlayingSync(true);
    }
  };

  const handleRewindSync = async () => {
    const pos = await TrackPlayer.getProgress();
    await TrackPlayer.seekTo(Math.max(0, pos.position - 5));
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    const ms = Math.floor((seconds - Math.floor(seconds)) * 100);
    return `[${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}.${ms.toString().padStart(2, '0')}]`;
  };

  const finishSync = async (finalLines: {text: string, time?: number}[]) => {
    await TrackPlayer.pause();
    setIsPlayingSync(false);
    const lrcText = finalLines.map(l => l.time !== undefined ? `${formatTime(l.time)}${l.text}` : l.text).join('\n');
    setManualLyricsText(lrcText);
    setViewState('edit_lyrics');
  };

  const handleTapSync = async () => {
    const pos = await TrackPlayer.getProgress();
    const time = pos.position;
    
    let finalLines = syncLines;
    setSyncLines(prev => {
      const next = [...prev];
      if (next[currentSyncIndex]) {
        next[currentSyncIndex] = { ...next[currentSyncIndex], time };
      }
      finalLines = next;
      return next;
    });

    if (currentSyncIndex < syncLines.length - 1) {
      setCurrentSyncIndex(currentSyncIndex + 1);
    } else {
      setTimeout(() => finishSync(finalLines), 100);
    }
  };

  const hasTimestamps = /\[\d{2}:\d{2}\.\d{2,3}\]/.test(manualLyricsText);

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
        
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 20 }, viewState === 'edit_lyrics' && { height: '85%' }]}>
          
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
                onPress={openLyricsEditor}
              >
                <Ionicons name="document-text-outline" size={24} color={Colors.textPrimary} />
                <Text style={styles.actionText}>Tambah/Edit Lirik</Text>
              </Pressable>

              <Pressable 
                style={({pressed}) => [styles.actionRow, pressed && styles.actionRowPressed]}
                onPress={() => {
                  onClose();
                  router.push(`/track/${track.id}` as any);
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
          ) : viewState === 'edit_lyrics' ? (
            <View style={styles.editLyricsContainer}>
              <Pressable style={styles.backRow} onPress={() => setViewState('main')}>
                <Ionicons name="arrow-back" size={20} color={Colors.textSecondary} />
                <Text style={styles.backText}>Back</Text>
              </Pressable>
              
              <Text style={styles.newPlaylistTitle}>Tambah/Edit Lirik</Text>
              <Text style={styles.lyricsHelpText}>Paste teks lirik di sini. Format .lrc didukung penuh.</Text>
              
              <TextInput
                style={styles.lyricsInput}
                placeholder="Paste lirik lagu di sini..."
                placeholderTextColor={Colors.textMuted}
                value={manualLyricsText}
                onChangeText={setManualLyricsText}
                multiline
                textAlignVertical="top"
              />
              
              {!hasTimestamps && manualLyricsText.trim().length > 0 && (
                <Pressable 
                  style={styles.syncButton}
                  onPress={startSync}
                >
                  <Ionicons name="timer-outline" size={20} color={Colors.background} style={{marginRight: 8}} />
                  <Text style={styles.syncButtonText}>Mulai Sinkronisasi (Tap to Sync)</Text>
                </Pressable>
              )}
              
              <Pressable 
                style={[styles.createButton, isSavingLyrics && styles.createButtonDisabled]}
                onPress={handleSaveLyrics}
                disabled={isSavingLyrics}
              >
                <Text style={styles.createButtonText}>
                  {isSavingLyrics ? "Menyimpan..." : "Simpan Lirik"}
                </Text>
              </Pressable>
            </View>
          ) : viewState === 'sync_lyrics' ? (
            <View style={styles.syncContainer}>
              <View style={styles.syncHeader}>
                <Pressable onPress={() => finishSync(syncLines)} style={styles.syncCancel}>
                  <Text style={styles.syncCancelText}>Batal</Text>
                </Pressable>
                <Text style={styles.syncTitle}>Sinkronisasi Lirik</Text>
                <View style={{width: 40}} />
              </View>

              <View style={styles.syncControls}>
                <Pressable onPress={handleRewindSync} style={styles.syncControlBtn}>
                  <Ionicons name="play-back-outline" size={28} color={Colors.textPrimary} />
                  <Text style={styles.syncControlText}>-5s</Text>
                </Pressable>
                <Pressable onPress={handleTogglePlaySync} style={styles.syncControlBtnPrimary}>
                  <Ionicons name={isPlayingSync ? "pause" : "play"} size={32} color={Colors.background} />
                </Pressable>
              </View>

              <View style={styles.syncLinesContainer}>
                {syncLines.slice(Math.max(0, currentSyncIndex - 1), currentSyncIndex + 4).map((line, idx) => {
                  const realIndex = Math.max(0, currentSyncIndex - 1) + idx;
                  return (
                    <Text 
                      key={realIndex} 
                      style={[
                        styles.syncLine,
                        realIndex === currentSyncIndex && styles.syncLineActive,
                        realIndex < currentSyncIndex && styles.syncLineDone
                      ]}
                      numberOfLines={2}
                    >
                      {line.text}
                    </Text>
                  );
                })}
              </View>

              <Pressable style={styles.tapButton} onPress={handleTapSync}>
                <Text style={styles.tapButtonText}>TAP (Tandai)</Text>
                <Text style={styles.tapButtonSub}>Baris ke {currentSyncIndex + 1} / {syncLines.length}</Text>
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
    maxHeight: '90%', // Ensure it doesn't overflow the screen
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
  },
  editLyricsContainer: {
    flex: 1,
    minHeight: 400,
  },
  lyricsHelpText: {
    fontFamily: Typography.primaryRegular,
    fontSize: 12,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: 16,
  },
  lyricsInput: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontFamily: Typography.primaryRegular,
    fontSize: 14,
    color: Colors.textPrimary,
    marginBottom: 16,
    minHeight: 200,
  },
  syncButton: {
    flexDirection: 'row',
    backgroundColor: Colors.primary,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  syncButtonText: {
    fontFamily: Typography.primaryBold,
    fontSize: 14,
    color: Colors.background,
  },
  syncContainer: {
    flex: 1,
    minHeight: 500,
  },
  syncHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  syncCancel: {
    padding: 8,
  },
  syncCancelText: {
    color: Colors.textSecondary,
    fontFamily: Typography.primaryMedium,
    fontSize: 16,
  },
  syncTitle: {
    color: Colors.textPrimary,
    fontFamily: Typography.primaryBold,
    fontSize: 16,
  },
  syncControls: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  syncControlBtn: {
    alignItems: 'center',
    marginHorizontal: 16,
  },
  syncControlText: {
    color: Colors.textSecondary,
    fontFamily: Typography.primaryMedium,
    fontSize: 12,
    marginTop: 4,
  },
  syncControlBtnPrimary: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.textPrimary,
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: 16,
  },
  syncLinesContainer: {
    flex: 1,
    marginVertical: 16,
  },
  syncLine: {
    fontFamily: Typography.primaryMedium,
    fontSize: 16,
    color: Colors.textMuted,
    textAlign: 'center',
    marginVertical: 6,
  },
  syncLineActive: {
    color: Colors.textPrimary,
    fontFamily: Typography.primaryBold,
    fontSize: 20,
  },
  syncLineDone: {
    color: Colors.textSecondary,
  },
  tapButton: {
    backgroundColor: Colors.textPrimary,
    borderRadius: 16,
    paddingVertical: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  tapButtonText: {
    color: Colors.background,
    fontFamily: Typography.primaryBold,
    fontSize: 24,
    marginBottom: 4,
  },
  tapButtonSub: {
    color: Colors.background,
    opacity: 0.7,
    fontFamily: Typography.primaryMedium,
    fontSize: 12,
  }
});
