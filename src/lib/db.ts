import type { SQLiteDatabase } from 'expo-sqlite';

import { isItemId, type Checks, type ItemId } from './checklist.ts';
import { isStepGoal, STEP_GOAL, type StepDay, type StepReading, type Steps } from './steps.ts';

type Db = Pick<SQLiteDatabase, 'execSync' | 'runSync' | 'getAllSync' | 'getFirstSync' | 'withTransactionSync'>;

export type Data = { checks: Checks; steps: Steps; stepGoal: number };

// Only ever add to the end: each phone runs the steps it has not run yet, so updates keep the data.
const MIGRATIONS = [
  'CREATE TABLE checks (day TEXT NOT NULL, item TEXT NOT NULL, PRIMARY KEY (day, item)) WITHOUT ROWID',
  `CREATE TABLE steps (day TEXT PRIMARY KEY NOT NULL, steps INTEGER NOT NULL, meters REAL, goal INTEGER NOT NULL) WITHOUT ROWID;
   CREATE TABLE settings (key TEXT PRIMARY KEY NOT NULL, value NOT NULL) WITHOUT ROWID;`,
];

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

export function loadData(db: Db): Data {
  const checks: Checks = {};
  for (const { day, item } of db.getAllSync<{ day: string; item: string }>('SELECT day, item FROM checks')) {
    if (isItemId(item)) (checks[day] ??= []).push(item);
  }
  const steps: Steps = {};
  for (const { day, ...entry } of db.getAllSync<StepDay & { day: string }>('SELECT day, steps, meters, goal FROM steps')) {
    steps[day] = entry;
  }
  return { checks, steps, stepGoal: loadStepGoal(db) };
}

export function saveCheck(db: Db, day: string, item: ItemId, done: boolean) {
  if (done) db.runSync('INSERT INTO checks (day, item) VALUES (?, ?) ON CONFLICT DO NOTHING', day, item);
  else db.runSync('DELETE FROM checks WHERE day = ? AND item = ?', day, item);
}

function loadStepGoal(db: Db): number {
  const saved = db.getFirstSync<{ value: unknown }>("SELECT value FROM settings WHERE key = 'stepGoal'")?.value;
  return isStepGoal(saved) ? saved : STEP_GOAL.start;
}

const TICK_REACHED = `INSERT INTO checks (day, item) SELECT day, 'steps' FROM steps WHERE day = ? AND steps >= goal
  ON CONFLICT DO NOTHING`;

// A saved day never goes down: the iPhone slowly forgets old steps. Each day keeps the goal it had.
export function saveSteps(db: Db, readings: StepReading[]) {
  const goal = loadStepGoal(db);
  db.withTransactionSync(() => {
    for (const { day, steps, meters } of readings) {
      if (steps <= 0) continue;
      db.runSync(
        `INSERT INTO steps (day, steps, meters, goal) VALUES (?, ?, ?, ?)
         ON CONFLICT (day) DO UPDATE SET steps = excluded.steps, meters = coalesce(excluded.meters, meters)
         WHERE excluded.steps >= steps`,
        day,
        steps,
        meters,
        goal,
      );
      db.runSync(TICK_REACHED, day);
    }
  });
}

// A new goal starts today, so finished days and the streak stay as they were.
export function saveStepGoal(db: Db, goal: number, today: string) {
  db.withTransactionSync(() => {
    putStepGoal(db, goal);
    db.runSync('UPDATE steps SET goal = ? WHERE day = ?', goal, today);
    db.runSync(TICK_REACHED, today);
  });
}

const putStepGoal = (db: Db, goal: number) =>
  db.runSync(
    "INSERT INTO settings (key, value) VALUES ('stepGoal', ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value",
    goal,
  );

// All or nothing: if one row fails, the old data stays. Parts missing from an older backup are left alone.
export function replaceData(db: Db, { checks, steps, stepGoal }: { checks: Checks } & Partial<Data>) {
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM checks');
    for (const [day, items] of Object.entries(checks)) {
      for (const item of items) saveCheck(db, day, item, true);
    }
    if (steps) {
      db.runSync('DELETE FROM steps');
      for (const [day, entry] of Object.entries(steps)) {
        db.runSync(
          'INSERT INTO steps (day, steps, meters, goal) VALUES (?, ?, ?, ?)',
          day,
          entry.steps,
          entry.meters,
          entry.goal,
        );
      }
    }
    if (stepGoal !== undefined) putStepGoal(db, stepGoal);
  });
}
