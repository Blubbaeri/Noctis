export type NoctisTrack = {
  id: string;
  title: string;
  artist: string;
  album?: string;
  duration: number;
  uri: string;
  artwork?: string;
  
  // Future fields
  lyricsUri?: string;
  favorite?: boolean;
  playCount?: number;
  albumId?: string;
  artistId?: string;
  genre?: string;
  year?: number;
  
  // Internal fields
  filename?: string;
};
