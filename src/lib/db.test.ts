import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';

import type { Checks } from './checklist.ts';
import {
  addDrink,
  loadData,
  loadSync,
  migrate,
  replaceData,
  saveCheck,
  saveFeel,
  saveHealth,
  savePlace,
  saveStepGoal,
  saveSteps,
  saveSync,
  saveWaterGoal,
  undoDrink,
} from './db.ts';

const loadChecks = (db: Parameters<typeof migrate>[0]) => loadData(db).checks;

// Node's SQLite behind the few expo-sqlite methods the app uses.
function open(path = ':memory:') {
  const sqlite = new DatabaseSync(path);
  const db = {
    execSync: (sql: string) => sqlite.exec(sql),
    runSync: (sql: string, ...values: (string | number | null)[]) => sqlite.prepare(sql).run(...values),
    getAllSync: (sql: string, ...values: (string | number)[]) => sqlite.prepare(sql).all(...values),
    getFirstSync: (sql: string, ...values: (string | number)[]) => sqlite.prepare(sql).get(...values) ?? null,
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
  replaceData(db, { checks: restored });
  assert.deepEqual(loadChecks(db), restored);

  assert.throws(() => replaceData(db, { checks: { '2026-12-02': ['water', null as never] } }));
  assert.deepEqual(loadChecks(db), restored);
});

test('data from a newer app is left alone', () => {
  const { db } = open();
  db.execSync('PRAGMA user_version = 99');
  assert.throws(() => migrate(db), /newer version/);
});

const TODAY = '2026-12-30';
const walk = (steps: number, day = TODAY, meters: number | null = null) => [{ day, steps, meters }];

test('everything from build 7 stays after the water update', () => {
  const { db } = open();
  db.execSync(`CREATE TABLE checks (day TEXT NOT NULL, item TEXT NOT NULL, PRIMARY KEY (day, item)) WITHOUT ROWID;
    CREATE TABLE steps (day TEXT PRIMARY KEY NOT NULL, steps INTEGER NOT NULL, meters REAL, goal INTEGER NOT NULL) WITHOUT ROWID;
    CREATE TABLE settings (key TEXT PRIMARY KEY NOT NULL, value NOT NULL) WITHOUT ROWID;
    CREATE TABLE health (day TEXT NOT NULL, kind TEXT NOT NULL, value REAL NOT NULL, PRIMARY KEY (day, kind)) WITHOUT ROWID;
    INSERT INTO checks VALUES ('2026-12-29', 'water'); INSERT INTO steps VALUES ('2026-12-29', 7000, 5000, 9000);
    INSERT INTO settings VALUES ('stepGoal', 9000), ('sync.last', 5); INSERT INTO health VALUES ('2026-12-29', 'hrvMs', 50);
    PRAGMA user_version = 3`);
  migrate(db);
  const { checks, steps, stepGoal, health, water } = loadData(db);
  assert.deepEqual(JSON.parse(JSON.stringify({ checks, steps, stepGoal, health, water })), {
    checks: { '2026-12-29': ['water'] },
    steps: { '2026-12-29': { steps: 7000, meters: 5000, goal: 9000 } },
    stepGoal: 9000,
    health: { '2026-12-29': { hrvMs: 50 } },
    water: {},
  });
  assert.equal(loadSync(db).last, 5);
});

test('ticks saved by the first version stay after the steps update', () => {
  const { db } = open();
  db.execSync('CREATE TABLE checks (day TEXT NOT NULL, item TEXT NOT NULL, PRIMARY KEY (day, item)) WITHOUT ROWID');
  db.execSync("INSERT INTO checks VALUES ('2026-12-29', 'water'); PRAGMA user_version = 1");
  migrate(db);
  migrate(db);
  assert.deepEqual(loadData(db), {
    checks: { '2026-12-29': ['water'] },
    ...{ steps: {}, stepGoal: 8000, health: {}, water: {}, waterGoal: 2000, feels: {}, place: null },
  });
});

test('steps go up, never down, and empty days are not saved', () => {
  const { db } = open();
  migrate(db);
  saveSteps(db, walk(3000, TODAY, 2100));
  saveSteps(db, walk(3500, TODAY));
  saveSteps(db, walk(10, TODAY, 5));
  saveSteps(db, walk(0, '2026-12-28', 0));
  assert.deepEqual({ ...loadData(db).steps[TODAY] }, { steps: 3500, meters: 2100, goal: 8000 });
  assert.deepEqual(Object.keys(loadData(db).steps), [TODAY]);
});

test('reaching the goal ticks steps', () => {
  const { db } = open();
  migrate(db);
  saveSteps(db, walk(7999));
  assert.deepEqual(loadChecks(db), {});
  saveSteps(db, walk(8000));
  saveSteps(db, walk(8001));
  assert.deepEqual(loadChecks(db), { [TODAY]: ['steps'] });
});

test('a new goal changes today only', () => {
  const { db } = open();
  migrate(db);
  saveSteps(db, [...walk(6000, '2026-12-29'), ...walk(6000)]);
  saveStepGoal(db, 6000, TODAY);
  saveSteps(db, walk(6000, '2026-12-29'));
  const { checks, steps, stepGoal } = loadData(db);
  assert.equal(stepGoal, 6000);
  assert.deepEqual(checks, { [TODAY]: ['steps'] });
  assert.deepEqual([steps['2026-12-29'].goal, steps[TODAY].goal], [8000, 6000]);
});

test('restore brings steps back; an old backup without steps leaves them alone', () => {
  const { db } = open();
  migrate(db);
  saveSteps(db, walk(9000));
  replaceData(db, { checks: {} });
  assert.equal(loadData(db).steps[TODAY].steps, 9000);
  const full = {
    checks: { [TODAY]: ['steps'] } as Checks,
    steps: { [TODAY]: { steps: 5, meters: null, goal: 2000 } },
    stepGoal: 2000,
    health: { [TODAY]: { weightKg: 50 } },
    water: { [TODAY]: [500, 250] },
    waterGoal: 3000,
    feels: { [TODAY]: 1 as const },
    place: { name: 'Station', km: 4.5 },
  };
  replaceData(db, full);
  assert.deepEqual(JSON.parse(JSON.stringify(loadData(db))), full);
});

test('Health data is never added to the step counter', () => {
  const { db } = open();
  migrate(db);
  saveSteps(db, walk(5000, TODAY, 3000));
  saveHealth(db, { steps: walk(4000, TODAY, 100), health: [] });
  assert.equal(loadData(db).steps[TODAY].steps, 5000);
  saveHealth(db, { steps: walk(8200, TODAY, 6000), health: [] });
  assert.deepEqual({ ...loadData(db).steps[TODAY] }, { steps: 8200, meters: 6000, goal: 8000 });
  assert.deepEqual(loadChecks(db), { [TODAY]: ['steps'] });
});

test('8 hours of sleep ticks sleep; weight takes the newest value', () => {
  const { db } = open();
  migrate(db);
  const day = TODAY;
  saveHealth(db, {
    steps: [],
    health: [
      { day, kind: 'sleepHours', value: 7.9 },
      { day, kind: 'weightKg', value: 51 },
    ],
  });
  assert.deepEqual(loadChecks(db), {});
  saveHealth(db, {
    steps: [],
    health: [
      { day, kind: 'sleepHours', value: 8 },
      { day, kind: 'weightKg', value: 50 },
    ],
  });
  saveHealth(db, { steps: [], health: [{ day, kind: 'sleepHours', value: 2 }] });
  assert.deepEqual(loadChecks(db), { [day]: ['sleep'] });
  assert.deepEqual({ ...loadData(db).health[day] }, { sleepHours: 8, weightKg: 50 });
});

test('a measured value is replaced by the newest one, a total never goes down', () => {
  const { db } = open();
  migrate(db);
  const send = (heartRate: number, activeKcal: number) =>
    saveHealth(db, {
      steps: [],
      health: [
        { day: TODAY, kind: 'heartRate', value: heartRate },
        { day: TODAY, kind: 'activeKcal', value: activeKcal },
      ],
    });
  send(80, 300);
  send(70, 200);
  assert.deepEqual({ ...loadData(db).health[TODAY] }, { heartRate: 70, activeKcal: 300 });
});

test('auto sync starts after the first sync, and stays off when switched off', () => {
  const { db } = open();
  migrate(db);
  assert.deepEqual(loadSync(db), { auto: false, last: null, tried: null });
  saveSync(db, { last: 1000 });
  assert.equal(loadSync(db).auto, true);
  saveSync(db, { auto: 0 });
  saveSync(db, { last: 2000, tried: 1500 });
  assert.deepEqual(loadSync(db), { auto: false, last: 2000, tried: 1500 });
});

test('drinks tick water at the goal, and undo takes back only the last one', () => {
  const { db } = open();
  migrate(db);
  for (let i = 0; i < 3; i += 1) addDrink(db, TODAY, 500);
  assert.deepEqual(loadChecks(db), {});
  addDrink(db, TODAY, 500);
  assert.deepEqual(loadChecks(db), { [TODAY]: ['water'] });
  addDrink(db, TODAY, 250);
  undoDrink(db, TODAY);
  assert.deepEqual(loadChecks(db), { [TODAY]: ['water'] });
  undoDrink(db, TODAY);
  assert.deepEqual(loadData(db).water, { [TODAY]: [500, 500, 500] });
  assert.deepEqual(loadChecks(db), {});
  undoDrink(db, '2026-12-29');
  assert.deepEqual(loadData(db).water[TODAY].length, 3);
});

test('a tick made by hand stays when a drink below the goal is undone', () => {
  const { db } = open();
  migrate(db);
  saveCheck(db, TODAY, 'water', true);
  addDrink(db, TODAY, 250);
  undoDrink(db, TODAY);
  assert.deepEqual(loadChecks(db), { [TODAY]: ['water'] });
});

test('water from Health and a lower goal can tick water too', () => {
  const { db } = open();
  migrate(db);
  addDrink(db, TODAY, 1000);
  saveHealth(db, { steps: [], health: [{ day: TODAY, kind: 'waterMl', value: 1000 }] });
  assert.deepEqual(loadChecks(db), { [TODAY]: ['water'] });
  addDrink(db, '2026-12-31', 1500);
  saveWaterGoal(db, 1500, '2026-12-31');
  assert.deepEqual(loadChecks(db)['2026-12-31'], ['water']);
});

test('a place and a feeling can be changed and removed', () => {
  const { db } = open();
  migrate(db);
  savePlace(db, { name: 'Station', km: 4.5 });
  saveFeel(db, TODAY, 3);
  saveFeel(db, TODAY, 1);
  assert.deepEqual([loadData(db).place, loadData(db).feels], [{ name: 'Station', km: 4.5 }, { [TODAY]: 1 }]);
  savePlace(db, null);
  assert.equal(loadData(db).place, null);
});
