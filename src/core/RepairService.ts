import { getDb } from '../listening/db';
import { TrackMetadata } from './metadataService';
import { parseFilename } from './FilenameParser';
import { updateTrackMetadata } from './MetadataEditorService';

export type RepairIssue = {
  trackId: string;
  type: 'MISSING_ARTIST' | 'MISSING_ALBUM' | 'SUSPICIOUS_TITLE' | 'MISSING_ARTWORK';
  track: TrackMetadata;
  suggestion: {
    artist?: string;
    title?: string;
    confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  } | null;
};

export async function detectIssues(): Promise<RepairIssue[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<TrackMetadata>('SELECT * FROM track_metadata');
  
  const issues: RepairIssue[] = [];

  for (const track of rows) {
    // Determine issues
    let missingArtist = false;
    let missingAlbum = false;
    let suspiciousTitle = false;
    let missingArtwork = false;

    if (!track.artist || track.artist === 'Unknown Artist') missingArtist = true;
    if (!track.album || track.album === 'Unknown Album') missingAlbum = true;
    if (!track.artwork_uri) missingArtwork = true;
    
    // Suspicious title: contains common noise or is same as "Unknown Title"
    if (!track.title || track.title === 'Unknown Title') {
      suspiciousTitle = true;
    } else if (/YTMP3|Official|Audio|Video|Lyrics/i.test(track.title) && track.title_source !== 'manual') {
      suspiciousTitle = true;
    }

    if (!missingArtist && !missingAlbum && !suspiciousTitle && !missingArtwork) continue;

    // Generate suggestions based on filename (since track_id is usually the uri, we can parse it)
    const filename = (track.track_id.split('/').pop() || '').replace(/\.[^/.]+$/, '');
    const parseResult = parseFilename(filename);

    let suggestion = null;
    if (parseResult.confidence !== 'LOW') {
      suggestion = {
        artist: parseResult.artist || undefined,
        title: parseResult.title || undefined,
        confidence: parseResult.confidence
      };
    }

    if (missingArtist) {
      issues.push({ trackId: track.track_id, type: 'MISSING_ARTIST', track, suggestion });
    }
    if (missingAlbum && !missingArtist) {
      issues.push({ trackId: track.track_id, type: 'MISSING_ALBUM', track, suggestion: null });
    }
    if (suspiciousTitle && !missingArtist && !missingAlbum) {
      issues.push({ trackId: track.track_id, type: 'SUSPICIOUS_TITLE', track, suggestion });
    }
    if (missingArtwork && !missingArtist && !missingAlbum && !suspiciousTitle) {
      issues.push({ trackId: track.track_id, type: 'MISSING_ARTWORK', track, suggestion: null });
    }
  }

  return issues;
}

export async function applySuggestion(issue: RepairIssue): Promise<void> {
  if (!issue.suggestion) return;

  const updates: any = {};
  if (issue.suggestion.artist && issue.type === 'MISSING_ARTIST') {
    updates.artist = issue.suggestion.artist;
  }
  if (issue.suggestion.title && issue.type === 'SUSPICIOUS_TITLE') {
    updates.title = issue.suggestion.title;
  }

  if (Object.keys(updates).length > 0) {
    await updateTrackMetadata(issue.trackId, updates);
  }
}
