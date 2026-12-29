import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';

import type { Checks } from './checklist.ts';
import { loadChecks, migrate, replaceChecks, saveCheck } from './db.ts';

// Node's SQLite behind the few expo-sqlite methods the app uses.
function open(path = ':memory:') {
  const sqlite = new DatabaseSync(path);
  const db = {
    execSync: (sql: string) => sqlite.exec(sql),
    runSync: (sql: string, ...values: string[]) => sqlite.prepare(sql).run(...values),
    getAllSync: (sql: string) => sqlite.prepare(sql).all(),
    getFirstSync: (sql: string) => sqlite.prepare(sql).get() ?? null,
    withTransactionSync: (task: () => void) => {
      sqlite.exec('BEGIN');
      try {
        task();
        sqlite.exec('COMMIT');
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
  };
  return { db: db as unknown as Parameters<typeof migrate>[0], close: () => sqlite.close() };
}

test('ticks survive closing and opening the app', () => {
  const path = join(mkdtempSync(join(tmpdir(), 'beast-')), 'test.db');
  const before = open(path);
  migrate(before.db);
  saveCheck(before.db, '2026-12-29', 'water', true);
  saveCheck(before.db, '2026-12-29', 'water', true);
  saveCheck(before.db, '2026-12-29', 'sleep', true);
  saveCheck(before.db, '2026-12-29', 'sleep', false);
  before.close();

  const after = open(path);
  migrate(after.db);
  assert.deepEqual(loadChecks(after.db), { '2026-12-29': ['water'] });
  after.close();
});

test('restore replaces everything, or nothing if it fails', () => {
  const { db } = open();
  migrate(db);
  saveCheck(db, '2026-12-28', 'steps', true);
  const restored: Checks = { '2026-12-01': ['meals', 'water'] };
  replaceChecks(db, restored);
  assert.deepEqual(loadChecks(db), restored);

  assert.throws(() => replaceChecks(db, { '2026-12-02': ['water', null as never] }));
  assert.deepEqual(loadChecks(db), restored);
});

test('data from a newer app is left alone', () => {
  const { db } = open();
  db.execSync('PRAGMA user_version = 99');
  assert.throws(() => migrate(db), /newer version/);
});
