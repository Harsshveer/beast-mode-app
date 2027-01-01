import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';

import type { Checks } from './checklist.ts';
import {
  addDrink,
  addPoint,
  addRun,
  deleteRun,
  finishRun,
  lastPoint,
  lastWeight,
  loadActive,
  loadAllRuns,
  loadData,
  loadRun,
  loadSync,
  migrate,
  pauseRun,
  replaceData,
  resumeRun,
  saveArrived,
  saveCheck,
  saveExercise,
  saveFeel,
  saveHealth,
  savePlace,
  savePlanWeek,
  savePressure,
  saveStepGoal,
  saveSteps,
  saveSync,
  saveWaterGoal,
  saveWeight,
  saveWidgetTaps,
  startRun,
  undoDrink,
} from './db.ts';
import { workoutOn } from './plan.ts';
import type { Point, Run } from './run.ts';

const loadChecks = (db: Parameters<typeof migrate>[0]) => loadData(db).checks;

// Node's SQLite behind the few expo-sqlite methods the app uses.
function open(path = ':memory:') {
  const sqlite = new DatabaseSync(path);
  const db = {
    execSync: (sql: string) => sqlite.exec(sql),
    runSync: (sql: string, ...values: (string | number | null)[]) => ({
      lastInsertRowId: Number(sqlite.prepare(sql).run(...values).lastInsertRowid),
    }),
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
const NO_PLAN = { weeks: {}, done: {} };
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

test('everything from build 8 stays after the run update', () => {
  const { db } = open();
  migrate(db);
  for (const table of ['runs', 'run_parts', 'run_points', 'plan_weeks', 'plan_done', 'nights'])
    db.execSync(`DROP TABLE ${table}`);
  db.execSync('PRAGMA user_version = 4');
  addDrink(db, TODAY, 500);
  saveFeel(db, TODAY, 2);
  savePlace(db, { name: 'Station', km: 4.5 });
  saveSteps(db, walk(5000));
  migrate(db);
  const { water, feels, place, steps, runs } = loadData(db);
  assert.deepEqual(plain([water, feels, place, runs]), [
    { [TODAY]: [500] },
    { [TODAY]: 2 },
    { name: 'Station', km: 4.5 },
    [],
  ]);
  assert.equal(steps[TODAY].steps, 5000);
});

test('ticks saved by the first version stay after the steps update', () => {
  const { db } = open();
  db.execSync('CREATE TABLE checks (day TEXT NOT NULL, item TEXT NOT NULL, PRIMARY KEY (day, item)) WITHOUT ROWID');
  db.execSync("INSERT INTO checks VALUES ('2026-12-29', 'water'); PRAGMA user_version = 1");
  migrate(db);
  migrate(db);
  assert.deepEqual(loadData(db), {
    checks: { '2026-12-29': ['water'] },
    ...{ steps: {}, stepGoal: 8000, health: {}, water: {}, waterGoal: 2000, feels: {}, place: null, runs: [] },
    plan: NO_PLAN,
    nights: {},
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
  assert.deepEqual(JSON.parse(JSON.stringify(loadData(db))), { ...full, runs: [], plan: NO_PLAN, nights: {} });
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

const NEVER = { last: null, tried: null, ring: null, ringTried: null, ringTries: 0, arrived: {} };

test('the ring tries are remembered', () => {
  const { db } = open();
  migrate(db);
  saveSync(db, { ring: 1000, ringTried: 2000, ringTries: 2 });
  assert.deepEqual(loadSync(db), { ...NEVER, auto: false, ring: 1000, ringTried: 2000, ringTries: 2 });
});

test('auto sync starts after the first sync, and stays off when switched off', () => {
  const { db } = open();
  migrate(db);
  assert.deepEqual(loadSync(db), { ...NEVER, auto: false });
  saveSync(db, { last: 1000 });
  assert.equal(loadSync(db).auto, true);
  saveSync(db, { auto: 0 });
  saveSync(db, { last: 2000, tried: 1500 });
  assert.deepEqual(loadSync(db), { ...NEVER, auto: false, last: 2000, tried: 1500 });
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

const T = Date.UTC(2026, 11, 30, 6);
const at = (seconds: number, lat = 10): Point => [T + seconds * 1000, lat, -40, 100];
const plain = (value: unknown) => JSON.parse(JSON.stringify(value));

test('a run is recorded with a break, and survives closing the app in the middle', () => {
  const path = join(mkdtempSync(join(tmpdir(), 'beast-')), 'test.db');
  const before = open(path);
  migrate(before.db);
  assert.equal(loadActive(before.db), null);
  startRun(before.db, 'run', 70, T);
  assert.throws(() => startRun(before.db, 'run', 70, T), /already/);
  addPoint(before.db, loadActive(before.db)!, at(1));
  addPoint(before.db, loadActive(before.db)!, at(1));
  addPoint(before.db, loadActive(before.db)!, at(60, 10.002));
  assert.deepEqual(loadData(before.db).runs, [], 'not in the list before it is finished');
  before.close();

  const { db, close } = open(path);
  migrate(db);
  assert.deepEqual(lastPoint(db, loadActive(db)!), at(60, 10.002));
  pauseRun(db, T + 70000);
  pauseRun(db, T + 90000);
  assert.equal(loadActive(db)!.paused, true);
  resumeRun(db, T + 100000);
  resumeRun(db, T + 101000);
  assert.equal(lastPoint(db, loadActive(db)!), undefined, 'the way during the break is not counted');
  addPoint(db, loadActive(db)!, at(101, 10.01));
  addPoint(db, loadActive(db)!, at(130, 10.011));
  const id = finishRun(db, T + 130000);
  assert.equal(loadActive(db), null);
  assert.throws(() => finishRun(db, T), /No run/);

  const [run] = loadData(db).runs;
  assert.deepEqual([run.id, run.sport, run.source, run.weightKg, run.started], [id, 'run', 'app', 70, T]);
  assert.deepEqual([run.meters, run.movingMs], [334, 100000]);
  assert.deepEqual(plain(loadRun(db, id)!.parts), [
    { started: T, ended: T + 70000, points: [at(1), at(60, 10.002)] },
    { started: T + 100000, ended: T + 130000, points: [at(101, 10.01), at(130, 10.011)] },
  ]);
  deleteRun(db, id);
  assert.equal(loadRun(db, id), null);
  assert.deepEqual(db.getAllSync('SELECT * FROM run_points'), []);
  close();
});

test('the same run file is only added once, and runs come back from a backup', () => {
  const { db } = open();
  migrate(db);
  const old: Run = {
    sport: 'walk',
    source: 'file',
    weightKg: null,
    parts: [{ started: T, ended: T + 9000, points: [at(1), at(9, 10.001)] }],
  };
  const later: Run = { ...old, parts: [{ started: T + 1e6, ended: T + 2e6, points: [] }] };
  addRun(db, later);
  addRun(db, old);
  assert.throws(() => addRun(db, old), /already saved/);
  assert.deepEqual(
    loadData(db).runs.map(({ started }) => started),
    [T + 1e6, T],
  );
  const saved = plain(loadAllRuns(db));
  deleteRun(db, loadData(db).runs[0].id);
  startRun(db, 'run', null, T + 3e6);
  replaceData(db, { checks: {}, runs: saved });
  assert.deepEqual(plain(loadAllRuns(db)), saved);
  assert.equal(loadActive(db)!.started, T + 3e6, 'a run going on is not lost by a restore');
  replaceData(db, { checks: {} });
  assert.equal(loadData(db).runs.length, 2, 'an older backup leaves runs alone');
});

test('the newest weight is used', () => {
  const { db } = open();
  migrate(db);
  assert.equal(lastWeight(loadData(db).health), null);
  saveWeight(db, '2026-12-01', 51);
  saveWeight(db, '2026-12-20', 52);
  saveHealth(db, { steps: [], health: [{ day: TODAY, kind: 'heartRate', value: 70 }] });
  assert.equal(lastWeight(loadData(db).health), 52);
});

test('a second blood pressure on a day replaces the first', () => {
  const { db } = open();
  migrate(db);
  savePressure(db, TODAY, 128, 82);
  savePressure(db, TODAY, 118, 76);
  assert.deepEqual(loadData(db).health[TODAY], { systolic: 118, diastolic: 76 });
});

test('taps on a widget are saved once, damaged ones never', () => {
  const { db } = open();
  migrate(db);
  saveWaterGoal(db, 1000, TODAY);
  const taps = [
    { at: 1000, day: TODAY, ml: 500 },
    { at: 2000, day: TODAY, item: 'meals', done: true },
    { at: 3000, day: TODAY, ml: 500 },
    { at: 4000, day: TODAY, item: 'nonsense', done: true },
    { at: 5000, day: TODAY, ml: -5 },
    { at: 6000, day: 'today', ml: 250 },
    null,
  ];
  assert.equal(saveWidgetTaps(db, taps), true);
  assert.deepEqual(plain(loadData(db).water[TODAY]), [500, 500]);
  assert.deepEqual([...loadChecks(db)[TODAY]!].sort(), ['meals', 'water']);
  assert.equal(saveWidgetTaps(db, taps), false, 'reading the same taps again adds nothing');
  assert.equal(saveWidgetTaps(db, [...taps, { at: 7000, day: TODAY, item: 'meals', done: false }]), true);
  assert.deepEqual(plain(loadData(db).water[TODAY]), [500, 500]);
  assert.deepEqual(loadChecks(db)[TODAY], ['water']);
});

test('runs saved before sprints were counted get their count', () => {
  const { db } = open();
  migrate(db);
  // Seven places a second apart, 6 metres each.
  const points = Array.from({ length: 7 }, (_, i): Point => [1.8e12 + i * 1000, 10 + (i * 6) / 111195, -40, null]);
  const id = addRun(db, {
    ...{ sport: 'run', source: 'app', weightKg: null },
    parts: [{ started: points[0][0], ended: points[6][0], points }],
  });
  db.runSync("UPDATE runs SET summary = json_remove(summary, '$.sprints') WHERE id = ?", id);
  assert.equal(loadData(db).runs[0].sprints, undefined);
  migrate(db);
  assert.equal(loadData(db).runs[0].sprints, 1);
  assert.equal(loadData(db).runs[0].meters, 36);
});

test('everything from build 11 stays after the plan update', () => {
  const path = join(mkdtempSync(join(tmpdir(), 'beast-')), 'test.db');
  const before = open(path);
  migrate(before.db);
  saveCheck(before.db, TODAY, 'water', true);
  saveSteps(before.db, walk(5000));
  before.db.execSync('DROP TABLE plan_weeks; DROP TABLE plan_done; DROP TABLE nights; PRAGMA user_version = 5');
  before.close();
  const after = open(path);
  migrate(after.db);
  const data = loadData(after.db);
  assert.deepEqual([data.checks, data.steps[TODAY].steps], [{ [TODAY]: ['water'] }, 5000]);
  assert.deepEqual(data.plan, NO_PLAN);
  after.close();
});

test('everything from build 12 stays after the sleep update', () => {
  const { db } = open();
  migrate(db);
  db.execSync('DROP TABLE nights; PRAGMA user_version = 6');
  saveCheck(db, TODAY, 'water', true);
  db.runSync("INSERT INTO health (day, kind, value) VALUES (?, 'sleepHours', 6)", TODAY);
  savePlanWeek(db, '2027-01-04', 1);
  migrate(db);
  const data = loadData(db);
  assert.deepEqual(plain([data.checks, data.health, data.plan.weeks, data.nights]), [
    { [TODAY]: ['water'] },
    { [TODAY]: { sleepHours: 6 } },
    { '2027-01-04': 1 },
    {},
  ]);
});

test('the last exercise ticks the workout, taking one back unticks it', () => {
  const { db } = open();
  migrate(db);
  savePlanWeek(db, '2027-01-04', 1);
  const finish = (day: string) => {
    const ids = workoutOn(loadData(db).plan, day)!.exercises.map(({ id }) => id);
    ids.forEach((id, i) => {
      assert.equal(loadChecks(db)[day], undefined, `nothing ticked before exercise ${i + 1}`);
      saveExercise(db, day, id, true);
    });
    return ids;
  };
  const [first] = finish('2027-01-04');
  assert.deepEqual(loadChecks(db)['2027-01-04'], ['workout']);
  saveExercise(db, '2027-01-04', first, false);
  assert.equal(loadChecks(db)['2027-01-04'], undefined);
  finish('2027-01-07');
  assert.deepEqual(loadChecks(db)['2027-01-07'], ['stretching', 'workout'], 'Thursday is for stretching');

  saveCheck(db, '2027-01-05', 'workout', true);
  saveExercise(db, '2027-01-05', 'strides', true);
  saveExercise(db, '2027-01-05', 'strides', false);
  assert.deepEqual(loadChecks(db)['2027-01-05'], ['workout'], 'a tick made by hand stays');
  assert.throws(() => saveExercise(db, '2027-01-05', 'unknown', true));
});

test('a repeated week changes only what comes after it, and the plan comes back from a backup', () => {
  const { db } = open();
  migrate(db);
  savePlanWeek(db, '2027-01-04', 1);
  savePlanWeek(db, '2027-01-18', 2);
  assert.deepEqual(loadData(db).plan.weeks, { '2027-01-04': 1, '2027-01-18': 2 });
  savePlanWeek(db, '2027-01-11', 1);
  assert.deepEqual(loadData(db).plan.weeks, { '2027-01-04': 1, '2027-01-11': 1 });
  assert.throws(() => savePlanWeek(db, '2027-01-12', 1), /no such week/);
  assert.throws(() => savePlanWeek(db, '2027-01-18', 5), /no such week/);

  saveExercise(db, '2027-01-04', 'run', true);
  const { checks, plan } = loadData(db);
  const other = open();
  migrate(other.db);
  savePlanWeek(other.db, '2027-02-01', 3);
  replaceData(other.db, { checks });
  assert.deepEqual(loadData(other.db).plan.weeks, { '2027-02-01': 3 }, 'an older backup leaves the plan alone');
  replaceData(other.db, { checks, plan });
  assert.deepEqual(loadData(other.db).plan, plan);
});

test('a longer night replaces a shorter one, never the other way round', () => {
  const { db } = open();
  migrate(db);
  const day = '2026-12-31';
  const save = (hours: number, deep: number, beats: [number, number][] = []) =>
    saveHealth(db, {
      steps: [],
      health: [
        { day, kind: 'sleepHours', value: hours },
        { day, kind: 'deepHours', value: deep },
      ],
      nights: { [day]: { parts: [[0, hours * 3600000, 'deep']], beats } },
    });
  save(4, 3, [[5, 50]]);
  save(4.5, 1, [[9, 48]]);
  save(2, 2);
  const { health, nights } = loadData(db);
  // Deep sleep went down with the better night, so the parts still add up.
  assert.deepEqual({ ...health[day] }, { sleepHours: 4.5, deepHours: 1 });
  assert.deepEqual(nights[day].beats, [
    [5, 50],
    [9, 48],
  ]);
  replaceData(db, { checks: {}, nights: {} });
  assert.deepEqual(loadData(db).nights, {});
});

test('what arrived is remembered for each kind', () => {
  const { db } = open();
  migrate(db);
  assert.deepEqual(loadSync(db).arrived, {});
  saveArrived(db, { sleep: 0, heart: 40 }, 1000);
  saveArrived(db, { sleep: 12 }, 2000);
  assert.deepEqual(loadSync(db).arrived, { sleep: [12, 2000], heart: [40, 1000] });
});
