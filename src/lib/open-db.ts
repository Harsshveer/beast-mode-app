import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

import { migrate } from './db';

let db: SQLiteDatabase | undefined;

// One connection for the screens and for the run tracker, which can wake up before any screen exists.
export function openDb(): SQLiteDatabase {
  if (!db) {
    const opened = openDatabaseSync('beast-mode.db');
    migrate(opened);
    db = opened;
  }
  return db;
}
