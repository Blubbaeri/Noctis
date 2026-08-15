import { getDb } from './db';
import { TrackStats, ListeningHistoryEntry } from './types';

// Simple pub/sub to notify UI hooks when DB changes
type Listener = () => void;
const listeners = new Set<Listener>();

export function subscribeStats(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notifyListeners() {
  for (const listener of listeners) {
    listener();
  }
}

const HISTORY_LIMIT = 1000;

export async function recordPlay(trackId: string): Promise<void> {
  try {
    const db = await getDb();
    const now = Date.now();

    await db.withTransactionAsync(async () => {
      // Upsert track_stats
      await db.runAsync(
        `INSERT INTO track_stats (track_id, play_count, first_played_at, last_played_at) 
         VALUES (?, 1, ?, ?) 
         ON CONFLICT(track_id) DO UPDATE SET 
         play_count = play_count + 1,
         last_played_at = excluded.last_played_at;`,
        [trackId, now, now]
      );

      // Insert into history
      await db.runAsync(
        `INSERT INTO listening_history (track_id, played_at) VALUES (?, ?);`,
        [trackId, now]
      );

      // Cleanup oldest entries if over limit
      await db.runAsync(
        `DELETE FROM listening_history 
         WHERE id NOT IN (
           SELECT id FROM listening_history 
           ORDER BY played_at DESC 
           LIMIT ?
         );`,
        [HISTORY_LIMIT]
      );
    });

    // Notify UI that stats have changed
    notifyListeners();
  } catch (error) {
    console.error('Failed to record play transaction', error);
  }
}

export async function getRecentlyPlayed(limit: number = 20): Promise<TrackStats[]> {
  try {
    const db = await getDb();
    const rows = await db.getAllAsync<TrackStats>(
      `SELECT track_id as trackId, play_count as playCount, first_played_at as firstPlayedAt, last_played_at as lastPlayedAt 
       FROM track_stats 
       ORDER BY last_played_at DESC 
       LIMIT ?;`,
      [limit]
    );
    return rows;
  } catch (error) {
    console.error('Error fetching recently played', error);
    return [];
  }
}

export async function getMostPlayed(limit: number = 20): Promise<TrackStats[]> {
  try {
    const db = await getDb();
    const rows = await db.getAllAsync<TrackStats>(
      `SELECT track_id as trackId, play_count as playCount, first_played_at as firstPlayedAt, last_played_at as lastPlayedAt 
       FROM track_stats 
       ORDER BY play_count DESC, last_played_at DESC 
       LIMIT ?;`,
      [limit]
    );
    return rows;
  } catch (error) {
    console.error('Error fetching most played', error);
    return [];
  }
}

export async function getListeningHistory(limit: number = 50): Promise<ListeningHistoryEntry[]> {
  try {
    const db = await getDb();
    const rows = await db.getAllAsync<ListeningHistoryEntry>(
      `SELECT id, track_id as trackId, played_at as playedAt 
       FROM listening_history 
       ORDER BY played_at DESC 
       LIMIT ?;`,
      [limit]
    );
    return rows;
  } catch (error) {
    console.error('Error fetching listening history', error);
    return [];
  }
}
