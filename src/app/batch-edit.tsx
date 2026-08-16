import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, ScrollView, Pressable, KeyboardAvoidingView, Platform, Alert, Image } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';

import { Colors } from '../theme/colors';
import { Typography } from '../theme/typography';
import { updateTrackMetadata } from '../core/MetadataEditorService';

export default function BatchEditScreen() {
  const { ids } = useLocalSearchParams();
  const router = useRouter();
  
  const [isSaving, setIsSaving] = useState(false);

  // Form states (only what can be bulk edited)
  const [artist, setArtist] = useState('');
  const [album, setAlbum] = useState('');
  const [albumArtist, setAlbumArtist] = useState('');
  const [year, setYear] = useState('');
  const [genre, setGenre] = useState('');
  const [artworkUri, setArtworkUri] = useState<string | null>(null);

  const trackIds = typeof ids === 'string' ? ids.split(',') : [];

  const handlePickArtwork = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      const pickedUri = result.assets[0].uri;
      
      const CACHE_DIR = FileSystem.cacheDirectory + 'noctis/artwork/';
      const dirInfo = await FileSystem.getInfoAsync(CACHE_DIR);
      if (!dirInfo.exists) {
        await FileSystem.makeDirectoryAsync(CACHE_DIR, { intermediates: true });
      }
      
      const ext = pickedUri.split('.').pop() || 'jpg';
      const newPath = CACHE_DIR + `batch_${Date.now()}_manual.${ext}`;
      
      await FileSystem.copyAsync({
        from: pickedUri,
        to: newPath
      });

      setArtworkUri(newPath);
    }
  };

  const handleSave = async () => {
    if (trackIds.length === 0) return;

    // Filter out empty fields so we don't overwrite with empty
    const updates: any = {};
    if (artist.trim()) updates.artist = artist.trim();
    if (album.trim()) updates.album = album.trim();
    if (albumArtist.trim()) updates.albumArtist = albumArtist.trim();
    if (year.trim()) updates.year = year.trim();
    if (genre.trim()) updates.genre = genre.trim();
    
    // Only pass artworkUri if it was explicitly selected here
    const art = artworkUri ? artworkUri : undefined;

    if (Object.keys(updates).length === 0 && !art) {
      Alert.alert('Info', 'Tidak ada field yang diisi. Batal menyimpan.');
      return;
    }

    setIsSaving(true);
    try {
      await Promise.all(trackIds.map(id => updateTrackMetadata(id, updates, art)));
      
      Alert.alert('Sukses', `${trackIds.length} lagu berhasil diperbarui!`, [
        { text: 'OK', onPress: () => router.back() }
      ]);
    } catch (e) {
      console.warn(e);
      Alert.alert('Error', 'Gagal menyimpan batch metadata.');
    } finally {
      setIsSaving(false);
    }
  };

  const renderField = (label: string, value: string, setter: (v: string) => void, placeholder: string = '', keyboardType: any = 'default') => {
    return (
      <View style={styles.fieldContainer}>
        <Text style={styles.label}>{label}</Text>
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
        <View style={{flex: 1, paddingHorizontal: 16}}>
          <Text style={styles.headerTitle}>Batch Edit</Text>
          <Text style={styles.headerSub}>{trackIds.length} lagu terpilih</Text>
        </View>
        <Pressable onPress={handleSave} disabled={isSaving} style={styles.saveButton}>
          <Text style={[styles.saveButtonText, isSaving && { opacity: 0.5 }]}>
            {isSaving ? 'Menyimpan...' : 'Save'}
          </Text>
        </Pressable>
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        
        <View style={styles.infoBox}>
          <Ionicons name="information-circle-outline" size={20} color={Colors.textSecondary} style={{marginRight: 8}} />
          <Text style={styles.infoText}>
            Hanya form yang diisi yang akan menimpa metadata lagu-lagu terpilih. Form kosong tidak akan mengubah data yang sudah ada.
          </Text>
        </View>

        {/* Artwork Picker */}
        <View style={styles.artworkSection}>
          <Pressable style={styles.artworkContainer} onPress={handlePickArtwork}>
            {artworkUri ? (
              <Image source={{ uri: artworkUri }} style={styles.artworkImage} />
            ) : (
              <View style={styles.artworkPlaceholder}>
                <Ionicons name="images-outline" size={40} color={Colors.textMuted} />
              </View>
            )}
            <View style={styles.artworkOverlay}>
              <Ionicons name="camera" size={24} color={Colors.textPrimary} />
            </View>
          </Pressable>
          <Text style={styles.artworkHelpText}>Ketuk untuk mengubah cover masal</Text>
        </View>

        {renderField('Artist', artist, setArtist, 'Ubah nama artis semua lagu...')}
        {renderField('Album', album, setAlbum, 'Ubah nama album semua lagu...')}
        {renderField('Album Artist', albumArtist, setAlbumArtist, 'Artis album...')}
        
        <View style={styles.rowFields}>
          <View style={{ flex: 1, marginRight: 8 }}>
            {renderField('Year', year, setYear, 'Tahun rilis', 'numeric')}
          </View>
          <View style={{ flex: 1, marginLeft: 8 }}>
            {renderField('Genre', genre, setGenre, 'Genre')}
          </View>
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
  headerSub: {
    fontFamily: Typography.primaryRegular,
    fontSize: 12,
    color: Colors.textSecondary,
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
  infoBox: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.05)',
    padding: 16,
    borderRadius: 8,
    marginBottom: 32,
    alignItems: 'flex-start',
  },
  infoText: {
    flex: 1,
    fontFamily: Typography.primaryRegular,
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 20,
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
  label: {
    fontFamily: Typography.primaryMedium,
    fontSize: 14,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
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
  }
});
