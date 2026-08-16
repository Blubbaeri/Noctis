export type FilenameParseResult = {
  artist: string | null;
  title: string | null;
  trackNumber: number | null;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
};

/**
 * Cleans up common noise from YouTube-to-MP3 filenames and music releases.
 */
function cleanNoise(text: string): string {
  let cleaned = text;

  // Common prefixes
  cleaned = cleaned.replace(/^(YTMP3GG_YouTube_|YTDown_YouTube_)/i, '');
  
  // Common tags in brackets or parentheses
  cleaned = cleaned.replace(/\[\s*(Official Video|Official Audio|Official Music Video|Lyric Video|Lyrics|Audio|Visualizer|Live|MV)\s*\]/gi, '');
  cleaned = cleaned.replace(/\(\s*(Official Video|Official Audio|Official Music Video|Lyric Video|Lyrics|Audio|Visualizer|Live|MV)\s*\)/gi, '');
  
  // Audio qualities
  cleaned = cleaned.replace(/\[\s*(HD|4K|HQ|1080p|720p)\s*\]/gi, '');
  cleaned = cleaned.replace(/\(\s*(HD|4K|HQ|1080p|720p)\s*\)/gi, '');

  return cleaned.trim();
}

/**
 * Parses a filename to extract Artist, Title, and Track Number.
 */
export function parseFilename(filename: string): FilenameParseResult {
  // Remove extension
  let baseName = filename.replace(/\.[^/.]+$/, '');
  
  baseName = cleanNoise(baseName);

  let trackNumber: number | null = null;
  let artist: string | null = null;
  let title: string | null = null;
  let confidence: 'HIGH' | 'MEDIUM' | 'LOW' = 'LOW';

  // Check for Track Number prefix (e.g. "01 - " or "01. ")
  const trackMatch = baseName.match(/^(\d{1,3})[\s\.\-]+(.+)$/);
  if (trackMatch) {
    trackNumber = parseInt(trackMatch[1], 10);
    baseName = trackMatch[2].trim();
  }

  // Common pattern: Artist - Title
  // Supports -, –, —
  const splitMatch = baseName.match(/^(.*?)[\s]+[\-–—]+[\s]+(.*)$/);
  
  if (splitMatch) {
    artist = splitMatch[1].trim();
    title = splitMatch[2].trim();
    confidence = 'HIGH';
  } else {
    // If no distinct separator, we assume the whole thing might be the title
    title = baseName;
    confidence = 'LOW';
  }

  // If the parsed artist or title looks weird (e.g. "Track 1"), downgrade confidence
  if (artist && (artist.toLowerCase().includes('track') || artist.length > 50)) {
    confidence = 'LOW';
  }

  return {
    artist,
    title,
    trackNumber,
    confidence
  };
}
