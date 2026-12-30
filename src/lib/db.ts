import type { SQLiteDatabase } from 'expo-sqlite';

import { isItemId, type Checks, type ItemId } from './checklist.ts';
import { SLEEP_GOAL_HOURS, TOTALS, type Health, type HealthImport, type HealthKind } from './health.ts';
import { isPlace, type Place } from './journey.ts';
import { isStepGoal, STEP_GOAL, type StepDay, type StepReading, type Steps } from './steps.ts';
import { isFeel, type Feel, type Feels } from './stress.ts';
import { isWaterGoal, WATER_GOAL, waterOf, type Water } from './water.ts';

type Db = Pick<SQLiteDatabase, 'execSync' | 'runSync' | 'getAllSync' | 'getFirstSync' | 'withTransactionSync'>;

export type Data = {
  checks: Checks;
  steps: Steps;
  stepGoal: number;
  health: Health;
  water: Water;
  waterGoal: number;
  feels: Feels;
  place: Place | null;
};

// Only ever add to the end: each phone runs the steps it has not run yet, so updates keep the data.
const MIGRATIONS = [
  'CREATE TABLE checks (day TEXT NOT NULL, item TEXT NOT NULL, PRIMARY KEY (day, item)) WITHOUT ROWID',
  `CREATE TABLE steps (day TEXT PRIMARY KEY NOT NULL, steps INTEGER NOT NULL, meters REAL, goal INTEGER NOT NULL) WITHOUT ROWID;
   CREATE TABLE settings (key TEXT PRIMARY KEY NOT NULL, value NOT NULL) WITHOUT ROWID;`,
  'CREATE TABLE health (day TEXT NOT NULL, kind TEXT NOT NULL, value REAL NOT NULL, PRIMARY KEY (day, kind)) WITHOUT ROWID',
  `CREATE TABLE water (id INTEGER PRIMARY KEY AUTOINCREMENT, day TEXT NOT NULL, ml INTEGER NOT NULL);
   CREATE TABLE feels (day TEXT PRIMARY KEY NOT NULL, feel INTEGER NOT NULL) WITHOUT ROWID;`,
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
  for (const { day, ...entry } of db.getAllSync<StepDay & { day: string }>(
    'SELECT day, steps, meters, goal FROM steps',
  )) {
    steps[day] = entry;
  }
  const health: Health = {};
  for (const { day, kind, value } of db.getAllSync<{
    day: string;
    kind: HealthKind;
    value: number;
  }>('SELECT day, kind, value FROM health')) {
    (health[day] ??= {})[kind] = value;
  }
  const feels: Feels = {};
  for (const { day, feel } of db.getAllSync<{ day: string; feel: unknown }>('SELECT day, feel FROM feels')) {
    if (isFeel(feel)) feels[day] = feel;
  }
  return {
    checks,
    steps,
    stepGoal: loadStepGoal(db),
    health,
    water: loadWater(db),
    waterGoal: loadWaterGoal(db),
    feels,
    place: loadPlace(db),
  };
}

export function saveCheck(db: Db, day: string, item: ItemId, done: boolean) {
  if (done) db.runSync('INSERT INTO checks (day, item) VALUES (?, ?) ON CONFLICT DO NOTHING', day, item);
  else db.runSync('DELETE FROM checks WHERE day = ? AND item = ?', day, item);
}

const getSetting = (db: Db, key: string): unknown =>
  db.getFirstSync<{ value: unknown }>('SELECT value FROM settings WHERE key = ?', key)?.value;

function loadStepGoal(db: Db): number {
  const saved = getSetting(db, 'stepGoal');
  return isStepGoal(saved) ? saved : STEP_GOAL.start;
}

function loadWater(db: Db): Water {
  const water: Water = {};
  for (const { day, ml } of db.getAllSync<{ day: string; ml: number }>('SELECT day, ml FROM water ORDER BY id')) {
    (water[day] ??= []).push(ml);
  }
  return water;
}

function loadWaterGoal(db: Db): number {
  const saved = getSetting(db, 'waterGoal');
  return isWaterGoal(saved) ? saved : WATER_GOAL.start;
}

function loadPlace(db: Db): Place | null {
  const place = { name: getSetting(db, 'place.name'), km: getSetting(db, 'place.km') };
  return isPlace(place) ? place : null;
}

const TICK_REACHED = `INSERT INTO checks (day, item) SELECT day, 'steps' FROM steps WHERE day = ? AND steps >= goal
  ON CONFLICT DO NOTHING`;

// A saved day never goes down: the iPhone slowly forgets old steps. Each day keeps the goal it had.
export function saveSteps(db: Db, readings: StepReading[]) {
  db.withTransactionSync(() => putSteps(db, readings));
}

function putSteps(db: Db, readings: StepReading[]) {
  const goal = loadStepGoal(db);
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
}

// Apple Health already joins the iPhone and a watch, so its steps are compared with ours and never added.
// Totals only grow, because the oldest day can arrive cut short. Measured values take the newest one.
export function saveHealth(db: Db, { steps, health }: HealthImport) {
  db.withTransactionSync(() => {
    putSteps(db, steps);
    for (const { day, kind, value } of health) {
      db.runSync(
        `INSERT INTO health (day, kind, value) VALUES (?, ?, ?) ON CONFLICT (day, kind) DO UPDATE
         SET value = CASE WHEN ? THEN max(value, excluded.value) ELSE excluded.value END`,
        day,
        kind,
        value,
        TOTALS.includes(kind) ? 1 : 0,
      );
      if (kind === 'sleepHours' && value >= SLEEP_GOAL_HOURS) saveCheck(db, day, 'sleep', true);
      if (kind === 'waterMl' && drankEnough(db, day)) saveCheck(db, day, 'water', true);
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

const putSetting = (db: Db, key: string, value: number | string) =>
  db.runSync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
    key,
    value,
  );
const putStepGoal = (db: Db, goal: number) => putSetting(db, 'stepGoal', goal);

function drankEnough(db: Db, day: string): boolean {
  const taps = db.getAllSync<{ ml: number }>('SELECT ml FROM water WHERE day = ?', day).map(({ ml }) => ml);
  const waterMl = db.getFirstSync<{ value: number }>(
    "SELECT value FROM health WHERE day = ? AND kind = 'waterMl'",
    day,
  )?.value;
  return waterOf({ water: { [day]: taps }, health: { [day]: { waterMl } } }, day) >= loadWaterGoal(db);
}

// Reaching the goal ticks Water. Undoing the drink that reached it takes that tick away again.
function changeWater(db: Db, day: string, change: () => void) {
  db.withTransactionSync(() => {
    const before = drankEnough(db, day);
    change();
    const after = drankEnough(db, day);
    if (before !== after) saveCheck(db, day, 'water', after);
  });
}

export const addDrink = (db: Db, day: string, ml: number) =>
  changeWater(db, day, () => db.runSync('INSERT INTO water (day, ml) VALUES (?, ?)', day, ml));

export const undoDrink = (db: Db, day: string) =>
  changeWater(db, day, () => db.runSync('DELETE FROM water WHERE id = (SELECT max(id) FROM water WHERE day = ?)', day));

export function saveWaterGoal(db: Db, goal: number, today: string) {
  db.withTransactionSync(() => {
    putSetting(db, 'waterGoal', goal);
    if (drankEnough(db, today)) saveCheck(db, today, 'water', true);
  });
}

export const saveFeel = (db: Db, day: string, feel: Feel) =>
  db.runSync(
    'INSERT INTO feels (day, feel) VALUES (?, ?) ON CONFLICT (day) DO UPDATE SET feel = excluded.feel',
    day,
    feel,
  );

export const savePlace = (db: Db, place: Place | null) => db.withTransactionSync(() => putPlace(db, place));

function putPlace(db: Db, place: Place | null) {
  db.runSync("DELETE FROM settings WHERE key LIKE 'place.%'");
  for (const [key, value] of Object.entries(place ?? {})) putSetting(db, `place.${key}`, value);
}

// Belongs to this iPhone, so it is not part of a backup. Times are in milliseconds.
export type SyncState = {
  auto: boolean;
  last: number | null;
  tried: number | null;
};

// Auto sync starts by itself after the first sync that worked, unless it was switched off.
export function loadSync(db: Db): SyncState {
  const rows = db.getAllSync<{ key: string; value: unknown }>(
    "SELECT key, value FROM settings WHERE key LIKE 'sync.%'",
  );
  const saved = (key: string) => {
    const value = rows.find((row) => row.key === `sync.${key}`)?.value;
    return typeof value === 'number' ? value : null;
  };
  const last = saved('last');
  return {
    auto: (saved('auto') ?? (last === null ? 0 : 1)) === 1,
    last,
    tried: saved('tried'),
  };
}

export function saveSync(db: Db, change: Partial<Record<keyof SyncState, number>>) {
  db.withTransactionSync(() => {
    for (const [key, value] of Object.entries(change)) putSetting(db, `sync.${key}`, value);
  });
}

// All or nothing: if one row fails, the old data stays. Parts missing from an older backup are left alone.
export function replaceData(db: Db, backup: { checks: Checks } & Partial<Data>) {
  const { checks, steps, stepGoal, health, water, waterGoal, feels, place } = backup;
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
    if (health) {
      db.runSync('DELETE FROM health');
      for (const [day, entry] of Object.entries(health)) {
        for (const [kind, value] of Object.entries(entry)) {
          db.runSync('INSERT INTO health (day, kind, value) VALUES (?, ?, ?)', day, kind, value);
        }
      }
    }
    if (water) {
      db.runSync('DELETE FROM water');
      for (const [day, drinks] of Object.entries(water)) {
        for (const ml of drinks) db.runSync('INSERT INTO water (day, ml) VALUES (?, ?)', day, ml);
      }
    }
    if (feels) {
      db.runSync('DELETE FROM feels');
      for (const [day, feel] of Object.entries(feels)) saveFeel(db, day, feel);
    }
    if (stepGoal !== undefined) putStepGoal(db, stepGoal);
    if (waterGoal !== undefined) putSetting(db, 'waterGoal', waterGoal);
    if (place !== undefined) putPlace(db, place);
  });
}
