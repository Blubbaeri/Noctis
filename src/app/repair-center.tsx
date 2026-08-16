import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { Colors } from '../theme/colors';
import { Typography } from '../theme/typography';
import { detectIssues, applySuggestion, RepairIssue } from '../core/RepairService';

export default function RepairCenterScreen() {
  const router = useRouter();
  
  const [issues, setIssues] = useState<RepairIssue[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState<'ALL' | 'MISSING_ARTIST' | 'MISSING_ALBUM' | 'MISSING_ARTWORK' | 'SUSPICIOUS_TITLE'>('ALL');

  useEffect(() => {
    loadIssues();
  }, []);

  const loadIssues = async () => {
    setIsLoading(true);
    const foundIssues = await detectIssues();
    setIssues(foundIssues);
    setIsLoading(false);
  };

  const handleApply = async (issue: RepairIssue) => {
    await applySuggestion(issue);
    // Remove from local list
    setIssues(prev => prev.filter(i => i.trackId !== issue.trackId));
  };

  const displayedIssues = issues.filter(i => activeFilter === 'ALL' || i.type === activeFilter);

  const getIssueLabel = (type: string) => {
    switch(type) {
      case 'MISSING_ARTIST': return 'Artist Kosong';
      case 'MISSING_ALBUM': return 'Album Kosong';
      case 'MISSING_ARTWORK': return 'Cover Kosong';
      case 'SUSPICIOUS_TITLE': return 'Judul Mencurigakan';
      default: return 'Bermasalah';
    }
  };

  const renderIssue = ({ item }: { item: RepairIssue }) => {
    return (
      <View style={styles.issueCard}>
        <View style={styles.issueHeader}>
          <Text style={styles.issueType}>{getIssueLabel(item.type)}</Text>
          <Text style={styles.issueTrackTitle} numberOfLines={1}>{item.track.title || 'Unknown'}</Text>
          <Text style={styles.issueTrackArtist} numberOfLines={1}>{item.track.artist || 'Unknown'}</Text>
        </View>

        {item.suggestion ? (
          <View style={styles.suggestionBox}>
            <View style={styles.suggestionHeader}>
              <Text style={styles.suggestionTitle}>Saran Perbaikan</Text>
              <View style={[styles.confidenceBadge, item.suggestion.confidence === 'HIGH' ? styles.confidenceHigh : styles.confidenceMedium]}>
                <Text style={styles.confidenceText}>{item.suggestion.confidence}</Text>
              </View>
            </View>
            {item.suggestion.title && <Text style={styles.suggestionValue}>Title: <Text style={{color: Colors.textPrimary}}>{item.suggestion.title}</Text></Text>}
            {item.suggestion.artist && <Text style={styles.suggestionValue}>Artist: <Text style={{color: Colors.textPrimary}}>{item.suggestion.artist}</Text></Text>}
            
            <View style={styles.actionRow}>
              <Pressable style={styles.applyButton} onPress={() => handleApply(item)}>
                <Ionicons name="checkmark" size={16} color={Colors.background} style={{marginRight: 4}} />
                <Text style={styles.applyButtonText}>Terapkan</Text>
              </Pressable>
              <Pressable style={styles.editButton} onPress={() => router.push(`/track/${item.trackId}` as any)}>
                <Text style={styles.editButtonText}>Edit Manual</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={styles.suggestionBox}>
            <Text style={styles.noSuggestionText}>Sistem tidak menemukan saran otomatis.</Text>
            <Pressable style={[styles.editButton, { marginTop: 12 }]} onPress={() => router.push(`/track/${item.trackId}` as any)}>
              <Text style={styles.editButtonText}>Edit Manual</Text>
            </Pressable>
          </View>
        )}
      </View>
    );
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator color={Colors.primary} size="large" />
        <Text style={styles.loadingText}>Memindai masalah metadata...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={Colors.textPrimary} />
        </Pressable>
        <View style={{flex: 1, paddingHorizontal: 16}}>
          <Text style={styles.headerTitle}>Metadata Repair</Text>
          <Text style={styles.headerSub}>{issues.length} lagu perlu perhatian</Text>
        </View>
      </View>

      <View style={styles.filterScrollWrapper}>
        <FlatList 
          horizontal
          showsHorizontalScrollIndicator={false}
          data={['ALL', 'MISSING_ARTIST', 'SUSPICIOUS_TITLE', 'MISSING_ALBUM', 'MISSING_ARTWORK'] as const}
          keyExtractor={item => item}
          contentContainerStyle={styles.filterScroll}
          renderItem={({item}) => (
            <Pressable 
              style={[styles.filterChip, activeFilter === item && styles.filterChipActive]}
              onPress={() => setActiveFilter(item)}
            >
              <Text style={[styles.filterText, activeFilter === item && styles.filterTextActive]}>
                {item === 'ALL' ? 'Semua' : getIssueLabel(item)}
              </Text>
            </Pressable>
          )}
        />
      </View>

      <FlatList
        data={displayedIssues}
        keyExtractor={item => item.trackId}
        renderItem={renderIssue}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={() => (
          <View style={styles.emptyContainer}>
            <Ionicons name="checkmark-circle-outline" size={48} color={Colors.primary} style={{marginBottom: 16}} />
            <Text style={styles.emptyTitle}>Semua Rapi!</Text>
            <Text style={styles.emptyDesc}>Tidak ditemukan masalah metadata di kategori ini.</Text>
          </View>
        )}
      />
    </View>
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
    fontSize: 14,
    marginTop: 16,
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
  filterScrollWrapper: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  filterScroll: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: Colors.surface,
  },
  filterChipActive: {
    backgroundColor: Colors.textPrimary,
  },
  filterText: {
    fontFamily: Typography.primaryMedium,
    fontSize: 14,
    color: Colors.textSecondary,
  },
  filterTextActive: {
    color: Colors.background,
  },
  listContent: {
    padding: 16,
    paddingBottom: 40,
  },
  issueCard: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  issueHeader: {
    marginBottom: 12,
  },
  issueType: {
    fontFamily: Typography.primaryBold,
    fontSize: 12,
    color: Colors.error,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  issueTrackTitle: {
    fontFamily: Typography.primaryMedium,
    fontSize: 16,
    color: Colors.textPrimary,
    marginBottom: 2,
  },
  issueTrackArtist: {
    fontFamily: Typography.primaryRegular,
    fontSize: 14,
    color: Colors.textSecondary,
  },
  suggestionBox: {
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  suggestionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  suggestionTitle: {
    fontFamily: Typography.primaryMedium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  confidenceBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  confidenceHigh: {
    backgroundColor: 'rgba(46, 213, 115, 0.2)',
  },
  confidenceMedium: {
    backgroundColor: 'rgba(255, 165, 2, 0.2)',
  },
  confidenceText: {
    fontFamily: Typography.primaryBold,
    fontSize: 10,
    color: Colors.textPrimary,
  },
  suggestionValue: {
    fontFamily: Typography.primaryRegular,
    fontSize: 14,
    color: Colors.textSecondary,
    marginBottom: 4,
  },
  noSuggestionText: {
    fontFamily: Typography.primaryRegular,
    fontSize: 13,
    color: Colors.textMuted,
  },
  actionRow: {
    flexDirection: 'row',
    marginTop: 12,
    gap: 12,
  },
  applyButton: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: Colors.textPrimary,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 8,
  },
  applyButtonText: {
    fontFamily: Typography.primaryBold,
    fontSize: 13,
    color: Colors.background,
  },
  editButton: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: Colors.surfaceElevated,
  },
  editButtonText: {
    fontFamily: Typography.primaryMedium,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
    marginTop: 40,
  },
  emptyTitle: {
    fontFamily: Typography.primaryBold,
    fontSize: 18,
    color: Colors.textPrimary,
    marginBottom: 8,
  },
  emptyDesc: {
    fontFamily: Typography.primaryRegular,
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
  }
});
