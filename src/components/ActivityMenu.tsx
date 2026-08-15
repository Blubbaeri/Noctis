import React from 'react';
import { View, Text, StyleSheet, Modal, Pressable, Platform, KeyboardAvoidingView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Colors } from '../theme/colors';
import { Typography } from '../theme/typography';

type Props = {
  visible: boolean;
  onClose: () => void;
};

export function ActivityMenu({ visible, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const handleNavigate = (route: string) => {
    onClose();
    // setTimeout to allow modal close animation to finish smoothly
    setTimeout(() => {
      router.push(route as any);
    }, 150);
  };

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
          
          <Text style={styles.headerTitle}>Activity</Text>

          <Pressable 
            style={({pressed}) => [styles.actionRow, pressed && styles.actionRowPressed]}
            onPress={() => handleNavigate('/recent')}
          >
            <Ionicons name="time-outline" size={24} color={Colors.textPrimary} />
            <Text style={styles.actionText}>Recently Played</Text>
          </Pressable>

          <Pressable 
            style={({pressed}) => [styles.actionRow, pressed && styles.actionRowPressed]}
            onPress={() => handleNavigate('/most-played')}
          >
            <Ionicons name="stats-chart-outline" size={24} color={Colors.textPrimary} />
            <Text style={styles.actionText}>Most Played</Text>
          </Pressable>

          <Pressable 
            style={({pressed}) => [styles.actionRow, pressed && styles.actionRowPressed]}
            onPress={() => handleNavigate('/history')}
          >
            <Ionicons name="list-outline" size={24} color={Colors.textPrimary} />
            <Text style={styles.actionText}>Listening History</Text>
          </Pressable>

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
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  sheet: {
    backgroundColor: Colors.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 24,
    paddingHorizontal: 24,
  },
  headerTitle: {
    fontFamily: Typography.primaryMedium,
    fontSize: 20,
    color: Colors.textPrimary,
    marginBottom: 20,
    textAlign: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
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
  }
});
