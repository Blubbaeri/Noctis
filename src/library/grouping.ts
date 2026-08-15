import { NoctisTrack } from '../models/Track';
import { 
  normalizeDisplayAlbum, 
  normalizeDisplayArtist, 
  generateAlbumKey, 
  generateArtistKey, 
  encodeSafeId 
} from './normalization';

export type AlbumGroup = {
  id: string;
  title: string;
  artist: string;
  tracks: NoctisTrack[];
  artwork?: string;
  year?: number;
};

export type ArtistGroup = {
  id: string;
  name: string;
  tracks: NoctisTrack[];
  albums: AlbumGroup[];
  trackCount: number;
  albumCount: number;
  artwork?: string;
};

export function groupAlbums(tracks: NoctisTrack[]): AlbumGroup[] {
  const map = new Map<string, AlbumGroup>();

  for (const track of tracks) {
    const artistIdentity = track.albumArtist || track.artist || 'Unknown Artist';
    const albumName = track.album || 'Unknown Album';
    
    const key = generateAlbumKey(artistIdentity, albumName);
    const safeId = encodeSafeId(key);
    
    if (!map.has(key)) {
      map.set(key, {
        id: safeId,
        title: normalizeDisplayAlbum(albumName),
        artist: normalizeDisplayArtist(artistIdentity),
        tracks: [],
        artwork: track.artwork, // First artwork found
        year: track.year, // First year found
      });
    }

    const group = map.get(key)!;
    group.tracks.push(track);
    
    // Update artwork/year if not present initially but found in another track
    if (!group.artwork && track.artwork) {
      group.artwork = track.artwork;
    }
    if (!group.year && track.year) {
      group.year = track.year;
    }
  }

  const result = Array.from(map.values());

  // Sort tracks inside each album
  for (const album of result) {
    album.tracks.sort((a, b) => {
      // If both have track numbers, sort ascending
      if (a.trackNumber !== undefined && b.trackNumber !== undefined) {
        return a.trackNumber - b.trackNumber;
      }
      // If only one has track number, keep it where it is or prefer trackNumber (user said retain stable library order if missing)
      // We will just let stable sort handle it (0) for missing parts if we can't compare.
      return 0; 
    });
  }

  // Sort albums alphabetically, unknowns at bottom
  result.sort((a, b) => {
    if (a.title === 'Unknown Album' && b.title !== 'Unknown Album') return 1;
    if (a.title !== 'Unknown Album' && b.title === 'Unknown Album') return -1;
    
    const titleCmp = a.title.localeCompare(b.title);
    if (titleCmp !== 0) return titleCmp;
    
    return a.artist.localeCompare(b.artist);
  });

  return result;
}

export function groupArtists(tracks: NoctisTrack[]): ArtistGroup[] {
  const map = new Map<string, ArtistGroup>();

  for (const track of tracks) {
    const artistName = track.artist || 'Unknown Artist';
    const key = generateArtistKey(artistName);
    const safeId = encodeSafeId(key);

    if (!map.has(key)) {
      map.set(key, {
        id: safeId,
        name: normalizeDisplayArtist(artistName),
        tracks: [],
        albums: [],
        trackCount: 0,
        albumCount: 0,
        artwork: track.artwork,
      });
    }

    const group = map.get(key)!;
    group.tracks.push(track);
    group.trackCount++;
    
    if (!group.artwork && track.artwork) {
      group.artwork = track.artwork;
    }
  }

  const result = Array.from(map.values());

  // Now, for each artist, generate their albums from their tracks
  for (const artist of result) {
    // We can just reuse groupAlbums for the artist's tracks!
    // But wait, groupAlbums uses albumArtist preferred. 
    // If we have a compilation track where albumArtist="Various Artists", 
    // groupAlbums will group it under "Various Artists", not this artist.
    // That's exactly what we might want, OR we want to show it in their album list.
    // Usually, an artist's album list shows albums they contributed to. 
    // Reusing groupAlbums(artist.tracks) will group them correctly based on the track's metadata.
    artist.albums = groupAlbums(artist.tracks);
    artist.albumCount = artist.albums.length;
    
    // Tracks order for artist: 
    // User said: Album -> trackNumber.
    artist.tracks.sort((a, b) => {
      const albumA = normalizeDisplayAlbum(a.album).toLowerCase();
      const albumB = normalizeDisplayAlbum(b.album).toLowerCase();
      if (albumA !== albumB) return albumA.localeCompare(albumB);
      
      if (a.trackNumber !== undefined && b.trackNumber !== undefined) {
        return a.trackNumber - b.trackNumber;
      }
      return 0;
    });
  }

  // Sort artists alphabetically, unknown at bottom
  result.sort((a, b) => {
    if (a.name === 'Unknown Artist' && b.name !== 'Unknown Artist') return 1;
    if (a.name !== 'Unknown Artist' && b.name === 'Unknown Artist') return -1;
    return a.name.localeCompare(b.name);
  });

  return result;
}
