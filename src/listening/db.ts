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

  if (currentVersion < 3) {
    await db.execAsync(`
      BEGIN TRANSACTION;

      ALTER TABLE track_metadata ADD COLUMN genre TEXT;
      
      ALTER TABLE track_metadata ADD COLUMN raw_title TEXT;
      ALTER TABLE track_metadata ADD COLUMN raw_artist TEXT;
      ALTER TABLE track_metadata ADD COLUMN raw_album TEXT;
      ALTER TABLE track_metadata ADD COLUMN raw_album_artist TEXT;
      ALTER TABLE track_metadata ADD COLUMN raw_track_number INTEGER;
      ALTER TABLE track_metadata ADD COLUMN raw_year INTEGER;
      ALTER TABLE track_metadata ADD COLUMN raw_genre TEXT;
      
      ALTER TABLE track_metadata ADD COLUMN title_source TEXT;
      ALTER TABLE track_metadata ADD COLUMN artist_source TEXT;
      ALTER TABLE track_metadata ADD COLUMN album_source TEXT;
      ALTER TABLE track_metadata ADD COLUMN album_artist_source TEXT;
      ALTER TABLE track_metadata ADD COLUMN track_number_source TEXT;
      ALTER TABLE track_metadata ADD COLUMN year_source TEXT;
      ALTER TABLE track_metadata ADD COLUMN genre_source TEXT;
      ALTER TABLE track_metadata ADD COLUMN artwork_source TEXT;
      
      ALTER TABLE track_metadata ADD COLUMN metadata_status TEXT;

      PRAGMA user_version = 3;
      
      COMMIT;
    `);
  }

  if (currentVersion < 4) {
    await db.execAsync(`
      BEGIN TRANSACTION;

      CREATE TABLE IF NOT EXISTS offline_lyrics (
        track_id TEXT PRIMARY KEY,
        lrc_content TEXT NOT NULL,
        source TEXT DEFAULT 'LRCLIB',
        is_synced INTEGER DEFAULT 1,
        updated_at INTEGER NOT NULL
      );

      PRAGMA user_version = 4;
      
      COMMIT;
    `);
  }

  isInitialized = true;
  return db;
}
