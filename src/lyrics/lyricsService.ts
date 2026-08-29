import * as FileSystem from 'expo-file-system/legacy';
import { NoctisTrack } from '../models/Track';
import { ParsedLyrics } from './types';
import { parseLrc } from './lrcParser';
import { getDb } from '../listening/db';

// Simple in-memory cache
const lyricsCache = new Map<string, ParsedLyrics>();

/**
 * Normalizes a string for loose matching by lowering case and removing special characters
 */
function normalizeString(str: string): string {
  return str.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Cleans common YouTube/Download noise from titles and artists
 */
function cleanNoise(text: string): string {
  let cleaned = text;
  // Remove YTMP3 artifacts
  cleaned = cleaned.replace(/YTMP3GG_|YTMP3|ytmp3/gi, '');
  // Remove brackets/parentheses with noise words
  cleaned = cleaned.replace(/\[\s*(Official Video|Official Audio|Official Music Video|Lyric Video|Lyrics|Audio|Visualizer|Live|MV|4K|HD)\s*\]/gi, '');
  cleaned = cleaned.replace(/\(\s*(Official Video|Official Audio|Official Music Video|Lyric Video|Lyrics|Audio|Visualizer|Live|MV|4K|HD)\s*\)/gi, '');
  // Remove dashes or extra spaces at start/end
  cleaned = cleaned.replace(/[-_]/g, ' ');
  return cleaned.trim();
}

export async function findLyricsForTrack(track: NoctisTrack): Promise<ParsedLyrics | null> {
  if (lyricsCache.has(track.id)) {
    return lyricsCache.get(track.id)!;
  }

  // Phase 1: Only support explicit file:// URIs (from MediaStore/Storage that have been resolved to absolute paths)
  if (!track?.uri || !track.uri.startsWith('file://')) {
    return null;
  }

  try {
    const lastSlashIndex = track.uri.lastIndexOf('/');
    if (lastSlashIndex === -1) return null;

    const directoryUri = track.uri.substring(0, lastSlashIndex + 1);
    const filename = track.uri.substring(lastSlashIndex + 1);
    
    const lastDotIndex = filename.lastIndexOf('.');
    const basename = lastDotIndex !== -1 ? filename.substring(0, lastDotIndex) : filename;
    
    // Priority 1: Exact match with basename
    const exactLrcUri = `${directoryUri}${basename}.lrc`;
    const exactInfo = await FileSystem.getInfoAsync(exactLrcUri);
    
    if (exactInfo.exists) {
      const content = await FileSystem.readAsStringAsync(exactLrcUri, { encoding: FileSystem.EncodingType.UTF8 });
      const parsed = parseLrc(content);
      lyricsCache.set(track.id, parsed);
      return parsed;
    }

    // Priority 2: Loose match in the same directory
    // Note: readDirectoryAsync works on file:// URIs pointing to directories
    try {
      const files = await FileSystem.readDirectoryAsync(directoryUri);
      
      const lrcFiles = files.filter(f => f.toLowerCase().endsWith('.lrc'));
      if (lrcFiles.length > 0) {
        const normalizedTrackTitle = track.title.toLowerCase().trim();
        
        for (const lrcFile of lrcFiles) {
          const normalizedLrc = normalizeString(lrcFile);
          
          // Basic heuristic: check if lrc filename contains the track title
          if (normalizedLrc.includes(normalizedTrackTitle) || 
              (normalizedTrackTitle.includes(normalizedLrc.replace('lrc', '')))) {
            
            const matchUri = `${directoryUri}${lrcFile}`;
            const content = await FileSystem.readAsStringAsync(matchUri, { encoding: FileSystem.EncodingType.UTF8 });
            const parsed = parseLrc(content);
            lyricsCache.set(track.id, parsed);
            return parsed;
          }
        }
      }
    } catch (e) {
      // Ignored: Cannot read directory (permission or scoped storage limit)
      console.warn("Could not read directory for loose matching:", e);
    }
    
    // Phase 2: Check SQLite Cache
    const db = await getDb();
    const row = await db.getFirstAsync<{lrc_content: string, source: string}>('SELECT lrc_content, source FROM offline_lyrics WHERE track_id = ?', [track.id]);
    
    if (row) {
      const parsed = parseLrc(row.lrc_content);
      if (row.source === 'LRCLIB') {
        parsed.metadata = { ...parsed.metadata, by: 'LRCLIB' };
      }
      lyricsCache.set(track.id, parsed);
      return parsed;
    }

    // Phase 3: Fetch from LRCLIB
    const cleanTitle = cleanNoise(track.title || '');
    const cleanArtist = cleanNoise(track.artist || '');
    
    if (cleanTitle && cleanArtist) {
      const url = `https://lrclib.net/api/get?artist_name=${encodeURIComponent(cleanArtist)}&track_name=${encodeURIComponent(cleanTitle)}`;
      
      const response = await fetch(url, {
        headers: { 'User-Agent': 'NoctisMusicPlayer/2.1 (https://github.com/blubbaeri/noctis)' }
      });
      
      if (response.ok) {
        const data = await response.json();
        const lrcContent = data.syncedLyrics || data.plainLyrics;
        
        if (lrcContent) {
          const isSynced = data.syncedLyrics ? 1 : 0;
          await db.runAsync(
            'INSERT OR REPLACE INTO offline_lyrics (track_id, lrc_content, source, is_synced, updated_at) VALUES (?, ?, ?, ?, ?)',
            [track.id, lrcContent, 'LRCLIB', isSynced, Date.now()]
          );

          const parsed = parseLrc(lrcContent);
          parsed.metadata = { ...parsed.metadata, by: 'LRCLIB' };
          lyricsCache.set(track.id, parsed);
          return parsed;
        }
      }
    }
  } catch (error) {
    console.error("Error finding lyrics for track:", error);
  }

  return null;
}

export async function getManualLyrics(trackId: string): Promise<string | null> {
  try {
    const db = await getDb();
    const row = await db.getFirstAsync<{lrc_content: string, source: string}>('SELECT lrc_content, source FROM offline_lyrics WHERE track_id = ?', [trackId]);
    return row ? row.lrc_content : null;
  } catch (error) {
    console.error("Error fetching manual lyrics:", error);
    return null;
  }
}

export async function saveManualLyrics(trackId: string, content: string): Promise<void> {
  try {
    const db = await getDb();
    // Simple heuristic: if it contains a timestamp like [00:15.00], it's synced
    const isSynced = content.match(/\[\d{2}:\d{2}\.\d{2,3}\]/) ? 1 : 0;
    await db.runAsync(
      'INSERT OR REPLACE INTO offline_lyrics (track_id, lrc_content, source, is_synced, updated_at) VALUES (?, ?, ?, ?, ?)',
      [trackId, content.trim(), 'MANUAL', isSynced, Date.now()]
    );
    // Invalidate memory cache so next play fetches the fresh lyrics
    lyricsCache.delete(trackId);
  } catch (error) {
    console.error("Error saving manual lyrics:", error);
    throw error;
  }
}
