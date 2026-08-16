import React, { useRef, useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable, Dimensions } from 'react-native';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { LyricsState, LyricLine } from '../lyrics/types';
import { Colors } from '../theme/colors';
import { Typography } from '../theme/typography';
import { Ionicons } from '@expo/vector-icons';

type LyricsViewProps = {
  lyricsState: LyricsState & { isDownloading?: boolean };
  onSeek: (time: number) => void;
};

const { width } = Dimensions.get('window');

export function LyricsView({ lyricsState, onSeek }: LyricsViewProps) {
  const flatListRef = useRef<FlatList>(null);
  
  const [isManualScroll, setIsManualScroll] = useState(false);
  const manualScrollTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleScrollBegin = () => {
    setIsManualScroll(true);
    if (manualScrollTimeout.current) {
      clearTimeout(manualScrollTimeout.current);
    }
  };

  const handleScrollEnd = () => {
    if (manualScrollTimeout.current) {
      clearTimeout(manualScrollTimeout.current);
    }
    // Resume auto-scroll after 3 seconds of inactivity
    manualScrollTimeout.current = setTimeout(() => {
      setIsManualScroll(false);
    }, 3000);
  };

  // Auto-scroll logic
  useEffect(() => {
    if (lyricsState.status === 'ready' && lyricsState.activeIndex >= 0 && !isManualScroll) {
      try {
        flatListRef.current?.scrollToIndex({
          index: lyricsState.activeIndex,
          animated: true,
          viewPosition: 0.4, // Position active line slightly above the center
        });
      } catch (e) {
        // Ignore scroll errors (e.g. index out of layout bounds on initial render)
      }
    }
  }, [lyricsState, isManualScroll]);

  // Clean up timeout
  useEffect(() => {
    return () => {
      if (manualScrollTimeout.current) clearTimeout(manualScrollTimeout.current);
    };
  }, []);

  const handleSeek = (time: number) => {
    setIsManualScroll(false); // Stop manual scroll so it auto-scrolls instantly
    onSeek(time);
  };

  if (lyricsState.status === 'idle' || lyricsState.status === 'loading' || lyricsState.isDownloading) {
    return (
      <View style={styles.centerContainer}>
        <Ionicons name="cloud-download-outline" size={48} color={Colors.textMuted} style={styles.iconSpaced} />
        <Text style={styles.emptyText}>Mencari lirik online...</Text>
      </View>
    );
  }

  if (lyricsState.status === 'notFound') {
    return (
      <View style={styles.centerContainer}>
        <Ionicons name="document-text-outline" size={48} color={Colors.textMuted} style={styles.iconSpaced} />
        <Text style={styles.emptyText}>Lirik belum tersedia untuk lagu ini</Text>
      </View>
    );
  }

  if (lyricsState.status === 'error') {
    return (
      <View style={styles.centerContainer}>
        <Ionicons name="warning-outline" size={48} color={Colors.textMuted} style={styles.iconSpaced} />
        <Text style={styles.emptyText}>Gagal memuat lirik</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        ref={flatListRef}
        data={lyricsState.data.lines}
        keyExtractor={(item, index) => `${item.time}-${index}`}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        onScrollBeginDrag={handleScrollBegin}
        onScrollEndDrag={handleScrollEnd}
        onMomentumScrollEnd={handleScrollEnd}
        onScrollToIndexFailed={(info) => {
          // Fallback if item is not rendered yet
          setTimeout(() => {
            flatListRef.current?.scrollToIndex({
              index: info.index,
              animated: false,
              viewPosition: 0.4
            });
          }, 50);
        }}
        renderItem={({ item, index }) => {
          const isActive = lyricsState.activeIndex === index;
          
          return (
            <Pressable 
              onPress={() => handleSeek(item.time)}
              style={({ pressed }) => [
                styles.lineButton,
                pressed && { opacity: 0.5 }
              ]}
            >
              <Text style={[
                styles.lineText,
                isActive ? styles.activeLineText : styles.inactiveLineText
              ]}>
                {item.text}
              </Text>
            </Pressable>
          );
        }}
        ListFooterComponent={() => {
          if (lyricsState.status === 'ready' && lyricsState.data.metadata?.by === 'LRCLIB') {
            return (
              <View style={styles.attributionContainer}>
                <Text style={styles.attributionText}>Powered by LRCLIB</Text>
              </View>
            );
          }
          return null;
        }}
      />
      
      {isManualScroll && (
        <Animated.View entering={FadeIn} exiting={FadeOut} style={styles.resumeButtonContainer}>
          <Pressable 
            style={styles.resumeButton} 
            onPress={() => {
              setIsManualScroll(false);
              if (manualScrollTimeout.current) clearTimeout(manualScrollTimeout.current);
            }}
          >
            <Text style={styles.resumeText}>Kembali ke lirik saat ini</Text>
          </Pressable>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  iconSpaced: {
    marginBottom: 16,
    opacity: 0.5,
  },
  emptyText: {
    fontFamily: Typography.primaryMedium,
    fontSize: 16,
    color: Colors.textMuted,
    textAlign: 'center',
  },
  listContent: {
    paddingHorizontal: 32,
    paddingVertical: 120, // Pad top and bottom to allow scrolling past ends
    gap: 24,
  },
  lineButton: {
    paddingVertical: 4,
  },
  lineText: {
    fontFamily: Typography.primaryMedium,
    fontSize: 22,
    lineHeight: 32,
    textAlign: 'center',
  },
  activeLineText: {
    fontFamily: Typography.primaryBold,
    fontSize: 26, // Slightly larger
    color: Colors.textPrimary,
  },
  inactiveLineText: {
    color: Colors.textMuted, // Muted color
  },
  resumeButtonContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  resumeButton: {
    backgroundColor: Colors.surfaceElevated,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 24,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  resumeText: {
    fontFamily: Typography.primaryMedium,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  attributionContainer: {
    marginTop: 32,
    alignItems: 'center',
  },
  attributionText: {
    fontFamily: Typography.primaryRegular,
    fontSize: 12,
    color: Colors.textMuted,
    opacity: 0.5,
  }
});
