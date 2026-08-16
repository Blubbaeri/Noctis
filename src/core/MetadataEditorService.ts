import { getDb } from '../listening/db';
import { TrackMetadata, notifyMetadataUpdated } from './metadataService';
import { NoctisTrack } from '../models/Track';
import { NoctisTrack } from '../models/Track';

export type EditableTrackMetadata = {
  title: string;
  artist: string;
  album: string;
  albumArtist: string;
  trackNumber: string; // string for input form
  year: string;
  genre: string;
};

export async function getTrackMetadata(trackId: string): Promise<TrackMetadata | null> {
  const db = await getDb();
  return await db.getFirstAsync<TrackMetadata>('SELECT * FROM track_metadata WHERE track_id = ?', [trackId]);
}

export async function updateTrackMetadata(
  trackId: string, 
  updates: Partial<EditableTrackMetadata>, 
  artworkUri?: string | null
): Promise<void> {
  const db = await getDb();
  const now = Date.now();
  
  // Build dynamic update query
  const sets: string[] = ['updated_at = ?'];
  const values: any[] = [now];

  if (updates.title !== undefined) {
    sets.push('title = ?', 'title_source = ?');
    values.push(updates.title, 'manual');
  }
  if (updates.artist !== undefined) {
    sets.push('artist = ?', 'artist_source = ?');
    values.push(updates.artist, 'manual');
  }
  if (updates.album !== undefined) {
    sets.push('album = ?', 'album_source = ?');
    values.push(updates.album, 'manual');
  }
  if (updates.albumArtist !== undefined) {
    sets.push('album_artist = ?', 'album_artist_source = ?');
    values.push(updates.albumArtist, 'manual');
  }
  if (updates.genre !== undefined) {
    sets.push('genre = ?', 'genre_source = ?');
    values.push(updates.genre, 'manual');
  }
  if (updates.trackNumber !== undefined) {
    const num = parseInt(updates.trackNumber, 10);
    sets.push('track_number = ?', 'track_number_source = ?');
    values.push(isNaN(num) ? null : num, 'manual');
  }
  if (updates.year !== undefined) {
    const num = parseInt(updates.year, 10);
    sets.push('year = ?', 'year_source = ?');
    values.push(isNaN(num) ? null : num, 'manual');
  }
  if (artworkUri !== undefined) {
    sets.push('artwork_uri = ?', 'artwork_source = ?');
    values.push(artworkUri, 'manual');
  }

  values.push(trackId);

  await db.runAsync(`UPDATE track_metadata SET ${sets.join(', ')} WHERE track_id = ?`, values);

  // Notify UI
  const partialTrack: any = { id: trackId };
  if (updates.title !== undefined) partialTrack.title = updates.title;
  if (updates.artist !== undefined) partialTrack.artist = updates.artist;
  if (updates.album !== undefined) partialTrack.album = updates.album;
  if (updates.albumArtist !== undefined) partialTrack.albumArtist = updates.albumArtist;
  if (artworkUri !== undefined) partialTrack.artwork = artworkUri;
  if (updates.trackNumber !== undefined) partialTrack.trackNumber = parseInt(updates.trackNumber, 10);
  if (updates.year !== undefined) partialTrack.year = parseInt(updates.year, 10);
  
  notifyMetadataUpdated([partialTrack as NoctisTrack]);
}

export async function resetTrackMetadata(trackId: string): Promise<void> {
  // Re-run resolver by forcing a source_modified_at reset so MediaScanner picks it up, 
  // or just clear the manual fields and copy from raw_*.
  const db = await getDb();
  const now = Date.now();
  
  await db.runAsync(`
    UPDATE track_metadata SET 
      title = raw_title, title_source = 'embedded',
      artist = raw_artist, artist_source = 'embedded',
      album = raw_album, album_source = 'embedded',
      album_artist = raw_album_artist, album_artist_source = 'embedded',
      track_number = raw_track_number, track_number_source = 'embedded',
      year = raw_year, year_source = 'embedded',
      genre = raw_genre, genre_source = 'embedded',
      updated_at = ?
    WHERE track_id = ?
  `, [now, trackId]);

  // Fetch it to get the raw values and send to UI
  const row = await db.getFirstAsync<TrackMetadata>('SELECT * FROM track_metadata WHERE track_id = ?', [trackId]);
  if (row) {
    notifyMetadataUpdated([{
      id: trackId,
      title: row.title || 'Unknown Title',
      artist: row.artist || 'Unknown Artist',
      album: row.album || 'Unknown Album',
      albumArtist: row.album_artist || undefined,
      trackNumber: row.track_number || undefined,
      year: row.year || undefined,
      artwork: row.artwork_uri || undefined,
    } as any]);
  }
}
