import { LyricLine, ParsedLyrics } from './types';

export function parseLrc(lrcString: string): ParsedLyrics {
  const lines = lrcString.split(/\r?\n/);
  
  const metadata: ParsedLyrics['metadata'] = {};
  const lyricLines: LyricLine[] = [];
  
  const timeTagRegex = /\[(\d{2,}):(\d{2})(?:\.(\d{2,3}))?\]/g;
  const metadataRegex = /\[([a-z]+):(.*)\]/;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    // Check for metadata
    const metaMatch = trimmed.match(metadataRegex);
    if (metaMatch && !timeTagRegex.test(trimmed)) {
      const [, key, value] = metaMatch;
      if (key === 'offset') {
        metadata.offset = parseInt(value, 10) || 0;
      } else if (key === 'ar' || key === 'ti' || key === 'al' || key === 'by') {
        (metadata as any)[key] = value;
      }
      continue;
    }

    // Check for timestamps
    let match;
    const timestamps: number[] = [];
    
    // Reset regex index
    timeTagRegex.lastIndex = 0;
    
    while ((match = timeTagRegex.exec(trimmed)) !== null) {
      const minutes = parseInt(match[1], 10);
      const seconds = parseInt(match[2], 10);
      let milliseconds = 0;
      
      if (match[3]) {
        // If 2 digits, it's hundredths of a second. If 3, it's thousandths.
        milliseconds = parseInt(match[3], 10);
        if (match[3].length === 2) {
          milliseconds *= 10;
        }
      }
      
      timestamps.push(minutes * 60 + seconds + milliseconds / 1000);
    }
    
    if (timestamps.length > 0) {
      // Extract the text by removing all time tags
      const text = trimmed.replace(timeTagRegex, '').trim();
      
      for (const time of timestamps) {
        lyricLines.push({ time, text });
      }
    }
  }
  
  // Apply offset if available (offset in ms: positive shifts timestamps earlier, negative shifts later)
  // Standard LRC: positive offset means the lyric appears earlier, so we subtract offset from time.
  // We'll follow the standard convention.
  if (metadata.offset) {
    const offsetInSeconds = metadata.offset / 1000;
    for (let i = 0; i < lyricLines.length; i++) {
      lyricLines[i].time -= offsetInSeconds;
    }
  }

  // Sort by time
  lyricLines.sort((a, b) => a.time - b.time);

  return { metadata, lines: lyricLines };
}
