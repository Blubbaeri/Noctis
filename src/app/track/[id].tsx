import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TextInput, ScrollView, Pressable, KeyboardAvoidingView, Platform, Alert, Image } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';

import { Colors } from '../../theme/colors';
import { Typography } from '../../theme/typography';
import { getTrackMetadata, updateTrackMetadata, resetTrackMetadata } from '../../core/MetadataEditorService';
import { TrackMetadata } from '../../core/metadataService';

export default function TrackDetailsScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  
  const [metadata, setMetadata] = useState<TrackMetadata | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Form states
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [album, setAlbum] = useState('');
  const [albumArtist, setAlbumArtist] = useState('');
  const [trackNumber, setTrackNumber] = useState('');
  const [year, setYear] = useState('');
  const [genre, setGenre] = useState('');
  const [artworkUri, setArtworkUri] = useState<string | null>(null);

  useEffect(() => {
    if (typeof id === 'string') {
      loadMetadata(id);
    }
  }, [id]);

  const loadMetadata = async (trackId: string) => {
    const data = await getTrackMetadata(trackId);
    if (data) {
      setMetadata(data);
      setTitle(data.title || '');
      setArtist(data.artist || '');
      setAlbum(data.album || '');
      setAlbumArtist(data.album_artist || '');
      setTrackNumber(data.track_number ? data.track_number.toString() : '');
      setYear(data.year ? data.year.toString() : '');
      setGenre(data.genre || '');
      setArtworkUri(data.artwork_uri || null);
    }
  };

  const handlePickArtwork = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      const pickedUri = result.assets[0].uri;
      
      // Save it to our cache dir
      const CACHE_DIR = FileSystem.cacheDirectory + 'noctis/artwork/';
      const dirInfo = await FileSystem.getInfoAsync(CACHE_DIR);
      if (!dirInfo.exists) {
        await FileSystem.makeDirectoryAsync(CACHE_DIR, { intermediates: true });
      }
      
      const safeId = (id as string).replace(/[^a-zA-Z0-9]/g, '_');
      const ext = pickedUri.split('.').pop() || 'jpg';
      const newPath = CACHE_DIR + safeId + '_manual.' + ext;
      
      await FileSystem.copyAsync({
        from: pickedUri,
        to: newPath
      });

      setArtworkUri(newPath);
    }
  };

  const handleSave = async () => {
    if (!id || typeof id !== 'string') return;
    setIsSaving(true);
    try {
      await updateTrackMetadata(id, {
        title,
        artist,
        album,
        albumArtist,
        trackNumber,
        year,
        genre
      }, artworkUri);

      Alert.alert('Sukses', 'Metadata berhasil disimpan!', [
        { text: 'OK', onPress: () => router.back() }
      ]);
    } catch (e) {
      console.warn(e);
      Alert.alert('Error', 'Gagal menyimpan metadata.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = () => {
    if (!id || typeof id !== 'string') return;
    Alert.alert(
      'Reset Metadata',
      'Kembalikan semua form ke metadata asli dari file? Perubahan manual akan hilang.',
      [
        { text: 'Batal', style: 'cancel' },
        { 
          text: 'Reset', 
          style: 'destructive',
          onPress: async () => {
            await resetTrackMetadata(id);
            await loadMetadata(id);
            Alert.alert('Selesai', 'Metadata telah direset ke bawaan asli file.');
          }
        }
      ]
    );
  };

  if (!metadata) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Memuat metadata...</Text>
      </View>
    );
  }

  const renderField = (label: string, value: string, setter: (v: string) => void, source: string | null, placeholder: string = '', keyboardType: any = 'default') => {
    const sourceLabel = source === 'manual' ? 'Manual' : source === 'filename' ? 'Filename' : source === 'embedded' ? 'File Tag' : 'Unknown';
    const sourceColor = source === 'manual' ? Colors.primary : Colors.textMuted;
    
    return (
      <View style={styles.fieldContainer}>
        <View style={styles.labelRow}>
          <Text style={styles.label}>{label}</Text>
          <Text style={[styles.sourceLabel, { color: sourceColor }]}>{sourceLabel}</Text>
        </View>
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={setter}
          placeholder={placeholder}
          placeholderTextColor={Colors.textMuted}
          keyboardType={keyboardType}
        />
      </View>
    );
  };

  return (
    <KeyboardAvoidingView 
      style={styles.container} 
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={Colors.textPrimary} />
        </Pressable>
        <Text style={styles.headerTitle}>Edit Metadata</Text>
        <Pressable onPress={handleSave} disabled={isSaving} style={styles.saveButton}>
          <Text style={[styles.saveButtonText, isSaving && { opacity: 0.5 }]}>
            {isSaving ? 'Menyimpan...' : 'Save'}
          </Text>
        </Pressable>
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        
        {/* Artwork Picker */}
        <View style={styles.artworkSection}>
          <Pressable style={styles.artworkContainer} onPress={handlePickArtwork}>
            {artworkUri ? (
              <Image source={{ uri: artworkUri }} style={styles.artworkImage} />
            ) : (
              <View style={styles.artworkPlaceholder}>
                <Ionicons name="image-outline" size={40} color={Colors.textMuted} />
              </View>
            )}
            <View style={styles.artworkOverlay}>
              <Ionicons name="camera" size={24} color={Colors.textPrimary} />
            </View>
          </Pressable>
          <Text style={styles.artworkHelpText}>Ketuk untuk mengubah cover</Text>
        </View>

        {renderField('Title', title, setTitle, metadata.title_source, 'Judul lagu...')}
        {renderField('Artist', artist, setArtist, metadata.artist_source, 'Nama artis...')}
        {renderField('Album', album, setAlbum, metadata.album_source, 'Nama album...')}
        {renderField('Album Artist', albumArtist, setAlbumArtist, metadata.album_artist_source, 'Artis album...')}
        
        <View style={styles.rowFields}>
          <View style={{ flex: 1, marginRight: 8 }}>
            {renderField('Track #', trackNumber, setTrackNumber, metadata.track_number_source, 'No.', 'numeric')}
          </View>
          <View style={{ flex: 1, marginLeft: 8 }}>
            {renderField('Year', year, setYear, metadata.year_source, 'Tahun', 'numeric')}
          </View>
        </View>

        {renderField('Genre', genre, setGenre, metadata.genre_source, 'Genre...')}

        <Pressable style={styles.resetButton} onPress={handleReset}>
          <Ionicons name="refresh-outline" size={20} color={Colors.error} />
          <Text style={styles.resetButtonText}>Reset ke Metadata Asli</Text>
        </Pressable>

        {/* Display raw metadata for debugging/info */}
        <View style={styles.rawInfoContainer}>
          <Text style={styles.rawInfoTitle}>Raw File Metadata:</Text>
          <Text style={styles.rawInfoText}>Title: {metadata.raw_title || 'N/A'}</Text>
          <Text style={styles.rawInfoText}>Artist: {metadata.raw_artist || 'N/A'}</Text>
          <Text style={styles.rawInfoText}>Album: {metadata.raw_album || 'N/A'}</Text>
        </View>

      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontFamily: Typography.primaryMedium,
    color: Colors.textSecondary,
    fontSize: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 50,
    paddingBottom: 16,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  backButton: {
    padding: 8,
    marginLeft: -8,
  },
  headerTitle: {
    fontFamily: Typography.primaryBold,
    fontSize: 18,
    color: Colors.textPrimary,
  },
  saveButton: {
    paddingVertical: 6,
    paddingHorizontal: 16,
    backgroundColor: Colors.primary,
    borderRadius: 16,
  },
  saveButtonText: {
    fontFamily: Typography.primaryBold,
    fontSize: 14,
    color: Colors.background,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 24,
    paddingBottom: 40,
  },
  artworkSection: {
    alignItems: 'center',
    marginBottom: 32,
  },
  artworkContainer: {
    width: 160,
    height: 160,
    borderRadius: 12,
    backgroundColor: Colors.surface,
    overflow: 'hidden',
    position: 'relative',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  artworkImage: {
    width: '100%',
    height: '100%',
  },
  artworkPlaceholder: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  artworkOverlay: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 20,
    padding: 8,
  },
  artworkHelpText: {
    fontFamily: Typography.primaryRegular,
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 12,
  },
  fieldContainer: {
    marginBottom: 20,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  label: {
    fontFamily: Typography.primaryMedium,
    fontSize: 14,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  sourceLabel: {
    fontFamily: Typography.primaryMedium,
    fontSize: 10,
    textTransform: 'uppercase',
  },
  input: {
    backgroundColor: Colors.surface,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontFamily: Typography.primaryMedium,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  rowFields: {
    flexDirection: 'row',
  },
  resetButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
    padding: 16,
    backgroundColor: 'rgba(255, 69, 58, 0.1)',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 69, 58, 0.3)',
  },
  resetButtonText: {
    fontFamily: Typography.primaryMedium,
    fontSize: 15,
    color: Colors.error,
    marginLeft: 8,
  },
  rawInfoContainer: {
    marginTop: 40,
    padding: 16,
    backgroundColor: Colors.surface,
    borderRadius: 8,
  },
  rawInfoTitle: {
    fontFamily: Typography.primaryBold,
    fontSize: 12,
    color: Colors.textMuted,
    marginBottom: 8,
  },
  rawInfoText: {
    fontFamily: Typography.primaryRegular,
    fontSize: 12,
    color: Colors.textMuted,
    marginBottom: 4,
  }
});
