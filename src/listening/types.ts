export type TrackStats = {
  trackId: string;
  playCount: number;
  firstPlayedAt: number;
  lastPlayedAt: number;
};

export type ListeningHistoryEntry = {
  id: number;
  trackId: string;
  playedAt: number;
};
