import { FilenameParseResult } from './FilenameParser';

export type MetadataSource = 'manual' | 'filename' | 'embedded' | 'fallback';

export type ResolvedField<T> = {
  value: T | null;
  source: MetadataSource;
};

export type RawEmbeddedMetadata = {
  title: string | null;
  artist: string | null;
  album: string | null;
  albumArtist: string | null;
  trackNumber: number | null;
  year: number | null;
  genre: string | null;
};

export type DatabaseMetadata = {
  // Current values
  title: string | null;
  artist: string | null;
  album: string | null;
  album_artist: string | null;
  track_number: number | null;
  year: number | null;
  genre: string | null;

  // Sources
  title_source: MetadataSource | null;
  artist_source: MetadataSource | null;
  album_source: MetadataSource | null;
  album_artist_source: MetadataSource | null;
  track_number_source: MetadataSource | null;
  year_source: MetadataSource | null;
  genre_source: MetadataSource | null;
};

function resolveStringField(
  manualValue: string | null,
  filenameValue: string | null,
  embeddedValue: string | null,
  filenameConfidence: 'HIGH' | 'MEDIUM' | 'LOW',
  fallbackValue: string
): ResolvedField<string> {
  // 1. MANUAL
  if (manualValue !== null) {
    return { value: manualValue, source: 'manual' };
  }

  // 2. FILENAME HIGH CONFIDENCE
  if (filenameValue && filenameConfidence === 'HIGH') {
    return { value: filenameValue, source: 'filename' };
  }

  // 3. EMBEDDED
  if (embeddedValue && embeddedValue !== 'Unknown Artist' && embeddedValue !== 'Unknown Album') {
    return { value: embeddedValue, source: 'embedded' };
  }

  // 4. FILENAME MEDIUM CONFIDENCE (Not implemented yet, but we treat HIGH as the only filename override for now)
  if (filenameValue && filenameConfidence === 'MEDIUM') {
    return { value: filenameValue, source: 'filename' };
  }

  // 5. FALLBACK
  return { value: fallbackValue, source: 'fallback' };
}

function resolveNumberField(
  manualValue: number | null,
  filenameValue: number | null,
  embeddedValue: number | null
): ResolvedField<number> {
  if (manualValue !== null) return { value: manualValue, source: 'manual' };
  if (embeddedValue !== null) return { value: embeddedValue, source: 'embedded' };
  if (filenameValue !== null) return { value: filenameValue, source: 'filename' };
  return { value: null, source: 'fallback' };
}

export function resolveMetadata(
  filenameResult: FilenameParseResult,
  embedded: RawEmbeddedMetadata,
  existingDb: DatabaseMetadata | null
) {
  // If we have an existing DB entry, we only care about manual overrides
  const manualTitle = existingDb?.title_source === 'manual' ? existingDb.title : null;
  const manualArtist = existingDb?.artist_source === 'manual' ? existingDb.artist : null;
  const manualAlbum = existingDb?.album_source === 'manual' ? existingDb.album : null;
  const manualAlbumArtist = existingDb?.album_artist_source === 'manual' ? existingDb.album_artist : null;
  const manualTrackNum = existingDb?.track_number_source === 'manual' ? existingDb.track_number : null;
  const manualYear = existingDb?.year_source === 'manual' ? existingDb.year : null;
  const manualGenre = existingDb?.genre_source === 'manual' ? existingDb.genre : null;

  return {
    title: resolveStringField(manualTitle, filenameResult.title, embedded.title, filenameResult.confidence, 'Unknown Title'),
    artist: resolveStringField(manualArtist, filenameResult.artist, embedded.artist, filenameResult.confidence, 'Unknown Artist'),
    album: resolveStringField(manualAlbum, null, embedded.album, 'LOW', 'Unknown Album'),
    albumArtist: resolveStringField(manualAlbumArtist, null, embedded.albumArtist, 'LOW', 'Unknown Artist'),
    trackNumber: resolveNumberField(manualTrackNum, filenameResult.trackNumber, embedded.trackNumber),
    year: resolveNumberField(manualYear, null, embedded.year),
    genre: resolveStringField(manualGenre, null, embedded.genre, 'LOW', 'Unknown Genre'),
  };
}
