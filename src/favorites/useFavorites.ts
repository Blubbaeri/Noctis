import { useState, useEffect } from 'react';
import { subscribeFavorites, getFavoriteTrackIds, isFavorite } from './favoriteService';

export function useFavorites() {
  const [favorites, setFavorites] = useState<Set<string>>(getFavoriteTrackIds());

  useEffect(() => {
    // When the service notifies us of a change, update state
    const unsubscribe = subscribeFavorites(() => {
      setFavorites(new Set(getFavoriteTrackIds()));
    });
    
    // Also do an initial sync in case it changed before subscription
    setFavorites(new Set(getFavoriteTrackIds()));

    return unsubscribe;
  }, []);

  return favorites;
}

export function useIsFavorite(trackId?: string): boolean {
  const [isFav, setIsFav] = useState<boolean>(trackId ? isFavorite(trackId) : false);

  useEffect(() => {
    if (!trackId) {
      setIsFav(false);
      return;
    }

    const unsubscribe = subscribeFavorites(() => {
      setIsFav(isFavorite(trackId));
    });

    setIsFav(isFavorite(trackId));

    return unsubscribe;
  }, [trackId]);

  return isFav;
}
