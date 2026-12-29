import type { SQLiteDatabase } from 'expo-sqlite';

import { isItemId, type Checks, type ItemId } from './checklist.ts';

type Db = Pick<SQLiteDatabase, 'execSync' | 'runSync' | 'getAllSync' | 'getFirstSync' | 'withTransactionSync'>;

// Only ever add to the end: each phone runs the steps it has not run yet, so updates keep the data.
const MIGRATIONS = ['CREATE TABLE checks (day TEXT NOT NULL, item TEXT NOT NULL, PRIMARY KEY (day, item)) WITHOUT ROWID'];

export function migrate(db: Db) {
  const version = db.getFirstSync<{ user_version: number }>('PRAGMA user_version')?.user_version ?? 0;
  if (version > MIGRATIONS.length) {
    throw new Error('Your data was saved by a newer version of the app. Install the newer version again.');
  }
  for (let step = version; step < MIGRATIONS.length; step += 1) {
    db.withTransactionSync(() => {
      db.execSync(MIGRATIONS[step]);
      db.execSync(`PRAGMA user_version = ${step + 1}`);
    });
  }
}

export function loadChecks(db: Db): Checks {
  const checks: Checks = {};
  for (const { day, item } of db.getAllSync<{ day: string; item: string }>('SELECT day, item FROM checks')) {
    if (isItemId(item)) (checks[day] ??= []).push(item);
  }
  return checks;
}

export function saveCheck(db: Db, day: string, item: ItemId, done: boolean) {
  if (done) db.runSync('INSERT INTO checks (day, item) VALUES (?, ?) ON CONFLICT DO NOTHING', day, item);
  else db.runSync('DELETE FROM checks WHERE day = ? AND item = ?', day, item);
}

// All or nothing: if one row fails, the old data stays.
export function replaceChecks(db: Db, checks: Checks) {
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM checks');
    for (const [day, items] of Object.entries(checks)) {
      for (const item of items) saveCheck(db, day, item, true);
    }
  });
}
