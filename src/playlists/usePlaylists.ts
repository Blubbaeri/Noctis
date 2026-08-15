import { useState, useEffect } from 'react';
import { subscribePlaylists, getPlaylists, getPlaylist } from './playlistService';
import { NoctisPlaylist } from './types';

export function usePlaylists(): NoctisPlaylist[] {
  const [playlists, setPlaylists] = useState<NoctisPlaylist[]>(getPlaylists());

  useEffect(() => {
    const unsubscribe = subscribePlaylists(() => {
      setPlaylists([...getPlaylists()]);
    });
    
    setPlaylists([...getPlaylists()]);

    return unsubscribe;
  }, []);

  return playlists;
}

export function usePlaylist(id: string): NoctisPlaylist | undefined {
  const [playlist, setPlaylist] = useState<NoctisPlaylist | undefined>(getPlaylist(id));

  useEffect(() => {
    const unsubscribe = subscribePlaylists(() => {
      setPlaylist(getPlaylist(id));
    });
    
    setPlaylist(getPlaylist(id));

    return unsubscribe;
  }, [id]);

  return playlist;
}
