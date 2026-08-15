import * as SQLite from 'expo-sqlite';

let db: SQLite.SQLiteDatabase | null = null;
let isInitialized = false;

export async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (db && isInitialized) {
    return db;
  }
  
  db = await SQLite.openDatabaseAsync('noctis_stats.db');
  
  // Simple migration strategy using user_version
  const result = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const currentVersion = result?.user_version ?? 0;

  if (currentVersion === 0) {
    await db.execAsync(`
      BEGIN TRANSACTION;

      CREATE TABLE IF NOT EXISTS track_stats (
        track_id TEXT PRIMARY KEY,
        play_count INTEGER NOT NULL DEFAULT 0,
        first_played_at INTEGER NOT NULL,
        last_played_at INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_track_stats_last_played ON track_stats (last_played_at DESC);
      CREATE INDEX IF NOT EXISTS idx_track_stats_play_count ON track_stats (play_count DESC);

      CREATE TABLE IF NOT EXISTS listening_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        track_id TEXT NOT NULL,
        played_at INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_listening_history_played_at ON listening_history (played_at DESC);

      PRAGMA user_version = 1;
      
      COMMIT;
    `);
  }

  if (currentVersion < 2) {
    await db.execAsync(`
      BEGIN TRANSACTION;

      CREATE TABLE IF NOT EXISTS track_metadata (
        track_id TEXT PRIMARY KEY,
        title TEXT,
        artist TEXT,
        album TEXT,
        album_artist TEXT,
        artwork_uri TEXT,
        track_number INTEGER,
        year INTEGER,
        source_modified_at INTEGER,
        updated_at INTEGER
      );

      PRAGMA user_version = 2;
      
      COMMIT;
    `);
  }

  isInitialized = true;
  return db;
}
