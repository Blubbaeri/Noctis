import React from 'react';
import { View, Text, StyleSheet, Pressable, Modal, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../theme/colors';
import { Typography } from '../theme/typography';
import { useRouter } from 'expo-router';

interface BrowseMenuProps {
  visible: boolean;
  onClose: () => void;
}

export function BrowseMenu({ visible, onClose }: BrowseMenuProps) {
  const router = useRouter();

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          <View style={styles.header}>
            <Text style={styles.title}>Browse</Text>
          </View>
          
          <Pressable 
            style={({ pressed }) => [styles.item, pressed && styles.pressed]}
            onPress={() => {
              onClose();
              router.push('/albums' as any);
            }}
          >
            <Ionicons name="albums-outline" size={24} color={Colors.textPrimary} />
            <Text style={styles.itemText}>Albums</Text>
          </Pressable>

          <Pressable 
            style={({ pressed }) => [styles.item, pressed && styles.pressed]}
            onPress={() => {
              onClose();
              router.push('/artists' as any);
            }}
          >
            <Ionicons name="people-outline" size={24} color={Colors.textPrimary} />
            <Text style={styles.itemText}>Artists</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.background,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingBottom: 32,
    paddingTop: 16,
  },
  header: {
    paddingHorizontal: 24,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
    marginBottom: 8,
  },
  title: {
    fontFamily: Typography.accentMedium,
    fontSize: 24,
    color: Colors.textPrimary,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 24,
  },
  itemText: {
    fontFamily: Typography.primaryMedium,
    fontSize: 16,
    color: Colors.textPrimary,
    marginLeft: 16,
  },
  pressed: {
    backgroundColor: Colors.surface,
  },
});
