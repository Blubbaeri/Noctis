import React from 'react';
import { View, Text, StyleSheet, Pressable, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../theme/colors';
import { Typography } from '../../theme/typography';
import { NoctisTrack } from '../../models/Track';

type Props = {
  track: NoctisTrack;
  onPress: () => void;
};

export function TrackCard({ track, onPress }: Props) {
  return (
    <Pressable 
      style={({ pressed }) => [
        styles.card,
        { opacity: pressed ? 0.7 : 1 }
      ]}
      onPress={onPress}
    >
      <View style={styles.artworkContainer}>
        {track.artwork && !track.artwork.includes('picsum') ? (
          <Image source={{ uri: track.artwork }} style={styles.artwork} />
        ) : (
          <Ionicons name="musical-notes" size={32} color={Colors.textMuted} />
        )}
      </View>
      <Text style={styles.title} numberOfLines={1}>
        {track.title}
      </Text>
      <Text style={styles.artist} numberOfLines={1}>
        {track.artist || 'Unknown Artist'}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 140,
    marginRight: 16,
  },
  artworkContainer: {
    width: 140,
    height: 140,
    backgroundColor: Colors.surface,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    overflow: 'hidden',
  },
  artwork: {
    width: '100%',
    height: '100%',
  },
  title: {
    fontFamily: Typography.primaryMedium,
    fontSize: 15,
    color: Colors.textPrimary,
    marginBottom: 4,
  },
  artist: {
    fontFamily: Typography.primaryRegular,
    fontSize: 13,
    color: Colors.textSecondary,
  },
});
