import type { SQLiteDatabase } from 'expo-sqlite';

import { isItemId, type Checks, type ItemId } from './checklist.ts';
import { isDay } from './days.ts';
import { SLEEP_GOAL_HOURS, STAGE_KINDS, TOTALS, type Health, type HealthImport, type HealthKind } from './health.ts';
import { isPlace, type Place } from './journey.ts';
import { isExercise, isMonday, isPlanWeek, itemsOfPlan, workoutDone, type Plan } from './plan.ts';
import { summaryOf, type Point, type Run, type RunSummary, type Sport } from './run.ts';
import { isNight, timeIn, type Night, type Nights } from './sleep.ts';
import { isStepGoal, STEP_GOAL, type StepDay, type StepReading, type Steps } from './steps.ts';
import { isFeel, type Feel, type Feels } from './stress.ts';
import { isDrink, isWaterGoal, WATER_GOAL, waterOf, type Water } from './water.ts';
import type { WidgetTap } from './widget-data.ts';

export type Db = Pick<SQLiteDatabase, 'execSync' | 'runSync' | 'getAllSync' | 'getFirstSync' | 'withTransactionSync'>;

export type Data = {
  checks: Checks;
  steps: Steps;
  stepGoal: number;
  health: Health;
  nights: Nights;
  water: Water;
  waterGoal: number;
  feels: Feels;
  place: Place | null;
  // Newest first, without the places. A run still being recorded is not in here.
  runs: RunSummary[];
  plan: Plan;
};

// Only ever add to the end: each phone runs the steps it has not run yet, so updates keep the data.
const MIGRATIONS = [
  'CREATE TABLE checks (day TEXT NOT NULL, item TEXT NOT NULL, PRIMARY KEY (day, item)) WITHOUT ROWID',
  `CREATE TABLE steps (day TEXT PRIMARY KEY NOT NULL, steps INTEGER NOT NULL, meters REAL, goal INTEGER NOT NULL) WITHOUT ROWID;
   CREATE TABLE settings (key TEXT PRIMARY KEY NOT NULL, value NOT NULL) WITHOUT ROWID;`,
  'CREATE TABLE health (day TEXT NOT NULL, kind TEXT NOT NULL, value REAL NOT NULL, PRIMARY KEY (day, kind)) WITHOUT ROWID',
  `CREATE TABLE water (id INTEGER PRIMARY KEY AUTOINCREMENT, day TEXT NOT NULL, ml INTEGER NOT NULL);
   CREATE TABLE feels (day TEXT PRIMARY KEY NOT NULL, feel INTEGER NOT NULL) WITHOUT ROWID;`,
  // A run without a summary is still being recorded. A part without an end is running now.
  `CREATE TABLE runs (id INTEGER PRIMARY KEY AUTOINCREMENT, sport TEXT NOT NULL, source TEXT NOT NULL, weightKg REAL, summary TEXT);
   CREATE TABLE run_parts (run INTEGER NOT NULL, part INTEGER NOT NULL, started INTEGER NOT NULL, ended INTEGER, PRIMARY KEY (run, part)) WITHOUT ROWID;
   CREATE TABLE run_points (run INTEGER NOT NULL, part INTEGER NOT NULL, t INTEGER NOT NULL, lat REAL NOT NULL, lon REAL NOT NULL, alt REAL, PRIMARY KEY (run, part, t)) WITHOUT ROWID;`,
  `CREATE TABLE plan_weeks (monday TEXT PRIMARY KEY NOT NULL, week INTEGER NOT NULL) WITHOUT ROWID;
   CREATE TABLE plan_done (day TEXT NOT NULL, exercise TEXT NOT NULL, PRIMARY KEY (day, exercise)) WITHOUT ROWID;`,
  'CREATE TABLE nights (day TEXT PRIMARY KEY NOT NULL, night TEXT NOT NULL) WITHOUT ROWID',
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
  // Runs saved before sprints were counted. Their places are still there, so count them now.
  const old = db.getAllSync<{ id: number }>(
    `SELECT id FROM runs WHERE summary IS NOT NULL AND summary NOT LIKE '%"sprints"%'`,
  );
  for (const { id } of old) saveSummary(db, id);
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
    nights: loadNights(db),
    water: loadWater(db),
    waterGoal: loadWaterGoal(db),
    feels,
    place: loadPlace(db),
    runs: loadRuns(db),
    plan: loadPlan(db),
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
export function saveHealth(db: Db, { steps, health, nights = {} }: HealthImport) {
  db.withTransactionSync(() => {
    putSteps(db, steps);
    const older = new Set(Object.keys(nights).filter((day) => !putNight(db, day, nights[day])));
    for (const { day, kind, value } of health) {
      if (older.has(day) && SLEEP_KINDS.includes(kind)) continue;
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

const SLEEP_KINDS: HealthKind[] = ['sleepHours', ...Object.values(STAGE_KINDS)];

function loadNights(db: Db): Nights {
  const nights: Nights = {};
  for (const { day, night } of db.getAllSync<{ day: string; night: string }>('SELECT day, night FROM nights')) {
    const saved: unknown = JSON.parse(night);
    if (isNight(saved)) nights[day] = saved;
  }
  return nights;
}

// The oldest night can arrive cut short, so a shorter one never replaces what is saved. A night that is
// replaced also gets new totals, so that the hours of each kind of sleep always fit together.
function putNight(db: Db, day: string, night: Night): boolean {
  const saved = loadNights(db)[day];
  if (saved && timeIn(saved.parts) > timeIn(night.parts)) return false;
  const beats = [...new Map([...(saved?.beats ?? []), ...night.beats])].sort((a, b) => a[0] - b[0]);
  db.runSync(
    'INSERT INTO nights (day, night) VALUES (?, ?) ON CONFLICT (day) DO UPDATE SET night = excluded.night',
    day,
    JSON.stringify({ parts: night.parts, beats }),
  );
  for (const kind of SLEEP_KINDS) db.runSync('DELETE FROM health WHERE day = ? AND kind = ?', day, kind);
  return true;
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
  const before = drankEnough(db, day);
  change();
  const after = drankEnough(db, day);
  if (before !== after) saveCheck(db, day, 'water', after);
}

const putDrink = (db: Db, day: string, ml: number) =>
  changeWater(db, day, () => db.runSync('INSERT INTO water (day, ml) VALUES (?, ?)', day, ml));

export const addDrink = (db: Db, day: string, ml: number) => db.withTransactionSync(() => putDrink(db, day, ml));

export const undoDrink = (db: Db, day: string) =>
  db.withTransactionSync(() =>
    changeWater(db, day, () =>
      db.runSync('DELETE FROM water WHERE id = (SELECT max(id) FROM water WHERE day = ?)', day),
    ),
  );

export function saveWaterGoal(db: Db, goal: number, today: string) {
  db.withTransactionSync(() => {
    putSetting(db, 'waterGoal', goal);
    if (drankEnough(db, today)) saveCheck(db, today, 'water', true);
  });
}

const isTap = (value: unknown): value is WidgetTap => {
  const tap = value as Partial<{ at: unknown; day: unknown; ml: unknown; item: unknown; done: unknown }> | null;
  if (typeof tap?.at !== 'number' || !isDay(tap.day)) return false;
  return isDrink(tap.ml) || (isItemId(tap.item) && typeof tap.done === 'boolean');
};

// Saves what was tapped on a widget. A tap stays in the widget until the app writes new data there,
// so the time of the last saved one keeps it from being counted twice.
export function saveWidgetTaps(db: Db, taps: unknown[]): boolean {
  const last = Number(getSetting(db, 'widget.tap') ?? 0);
  const fresh = taps.filter(isTap).filter(({ at }) => at > last);
  db.withTransactionSync(() => {
    for (const tap of fresh) {
      if ('ml' in tap) putDrink(db, tap.day, tap.ml);
      else saveCheck(db, tap.day, tap.item, tap.done);
      putSetting(db, 'widget.tap', tap.at);
    }
  });
  return fresh.length > 0;
}

function loadPlan(db: Db): Plan {
  const plan: Plan = { weeks: {}, done: {} };
  for (const { monday, week } of db.getAllSync<{ monday: string; week: number }>('SELECT * FROM plan_weeks')) {
    if (isMonday(monday) && isPlanWeek(week)) plan.weeks[monday] = week;
  }
  for (const { day, exercise } of db.getAllSync<{ day: string; exercise: string }>('SELECT * FROM plan_done')) {
    if (isExercise(exercise)) (plan.done[day] ??= []).push(exercise);
  }
  return plan;
}

// From this Monday on the plan goes on with this week of it. Weeks before that Monday stay as they were.
export function savePlanWeek(db: Db, monday: string, week: number) {
  if (!isMonday(monday) || !isPlanWeek(week)) throw new Error('The plan has no such week.');
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM plan_weeks WHERE monday >= ?', monday);
    db.runSync('INSERT INTO plan_weeks (monday, week) VALUES (?, ?)', monday, week);
  });
}

const putExercise = (db: Db, day: string, exercise: string) =>
  db.runSync('INSERT INTO plan_done (day, exercise) VALUES (?, ?) ON CONFLICT DO NOTHING', day, exercise);

// The last exercise of a day ticks Workout. Taking one back takes that tick away again.
export function saveExercise(db: Db, day: string, exercise: string, done: boolean) {
  if (!isExercise(exercise)) throw new Error('The plan has no such exercise.');
  db.withTransactionSync(() => {
    const before = workoutDone(loadPlan(db), day);
    if (done) putExercise(db, day, exercise);
    else db.runSync('DELETE FROM plan_done WHERE day = ? AND exercise = ?', day, exercise);
    const after = workoutDone(loadPlan(db), day);
    if (before !== after) for (const item of itemsOfPlan(day)) saveCheck(db, day, item, after);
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
  // The ring shortcut: when it last came back, when it last started by itself, and how often on that day.
  ring: number | null;
  ringTried: number | null;
  ringTries: number;
  // For each kind the shortcut asked for: how many values came the last time, and when.
  arrived: Record<string, [count: number, at: number]>;
};
export type SyncChange = Partial<Record<'auto' | 'last' | 'tried' | 'ring' | 'ringTried' | 'ringTries', number>>;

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
    ring: saved('ring'),
    ringTried: saved('ringTried'),
    ringTries: saved('ringTries') ?? 0,
    arrived: loadArrived(db),
  };
}

function loadArrived(db: Db): SyncState['arrived'] {
  const saved = getSetting(db, 'arrived');
  return typeof saved === 'string' ? JSON.parse(saved) : {};
}

export function saveArrived(db: Db, arrived: Record<string, number>, now: number) {
  const all = loadArrived(db);
  for (const [kind, count] of Object.entries(arrived)) all[kind] = [count, now];
  putSetting(db, 'arrived', JSON.stringify(all));
}

export function saveSync(db: Db, change: SyncChange) {
  db.withTransactionSync(() => {
    for (const [key, value] of Object.entries(change)) putSetting(db, `sync.${key}`, value);
  });
}

// The newest weight, however old it is.
export const lastWeight = (health: Health): number | null =>
  Object.keys(health)
    .sort()
    .map((day) => health[day].weightKg)
    .findLast((kg) => kg !== undefined) ?? null;

export const saveWeight = (db: Db, day: string, kg: number) =>
  saveHealth(db, { steps: [], health: [{ day, kind: 'weightKg', value: kg }] });

export const savePressure = (db: Db, day: string, high: number, low: number) =>
  saveHealth(db, {
    steps: [],
    health: [
      { day, kind: 'systolic', value: high },
      { day, kind: 'diastolic', value: low },
    ],
  });

type RunRow = { id: number; sport: Sport; source: Run['source']; weightKg: number | null; summary: string | null };

function loadRuns(db: Db): RunSummary[] {
  return db
    .getAllSync<RunRow>('SELECT * FROM runs WHERE summary IS NOT NULL')
    .map(({ summary, ...run }) => ({ ...JSON.parse(summary!), ...run }))
    .sort((a, b) => b.started - a.started);
}

export function loadRun(db: Db, id: number): Run | null {
  const run = db.getFirstSync<RunRow>('SELECT * FROM runs WHERE id = ?', id);
  if (!run) return null;
  const parts = db
    .getAllSync<{ started: number; ended: number | null }>(
      'SELECT started, ended FROM run_parts WHERE run = ? ORDER BY part',
      id,
    )
    .map((part) => ({ started: part.started, ended: part.ended, points: [] as Point[] }));
  for (const { part, t, lat, lon, alt } of db.getAllSync<{
    part: number;
    t: number;
    lat: number;
    lon: number;
    alt: number | null;
  }>('SELECT part, t, lat, lon, alt FROM run_points WHERE run = ? ORDER BY part, t', id)) {
    parts[part].points.push([t, lat, lon, alt]);
  }
  return { sport: run.sport, source: run.source, weightKg: run.weightKg, parts };
}

export const loadAllRuns = (db: Db): Run[] =>
  db
    .getAllSync<{ id: number }>('SELECT id FROM runs WHERE summary IS NOT NULL ORDER BY id')
    .map(({ id }) => loadRun(db, id)!);

const saveSummary = (db: Db, id: number) =>
  db.runSync('UPDATE runs SET summary = ? WHERE id = ?', JSON.stringify(summaryOf(loadRun(db, id)!)), id);

const putPoint = (db: Db, run: number, part: number, [t, lat, lon, alt]: Point) =>
  db.runSync(
    'INSERT INTO run_points (run, part, t, lat, lon, alt) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING',
    run,
    part,
    t,
    lat,
    lon,
    alt,
  );

function putRun(db: Db, run: Run): number {
  const id = db.runSync(
    'INSERT INTO runs (sport, source, weightKg, summary) VALUES (?, ?, ?, ?)',
    run.sport,
    run.source,
    run.weightKg,
    JSON.stringify(summaryOf(run)),
  ).lastInsertRowId;
  run.parts.forEach(({ started, ended, points }, part) => {
    db.runSync('INSERT INTO run_parts (run, part, started, ended) VALUES (?, ?, ?, ?)', id, part, started, ended);
    for (const point of points) putPoint(db, id, part, point);
  });
  return id;
}

export function addRun(db: Db, run: Run): number {
  const started = run.parts[0].started;
  if (loadRuns(db).some((saved) => saved.started === started)) throw new Error('This run is already saved.');
  let id = 0;
  db.withTransactionSync(() => {
    id = putRun(db, run);
  });
  return id;
}

function dropRun(db: Db, id: number) {
  for (const table of ['run_points', 'run_parts']) db.runSync(`DELETE FROM ${table} WHERE run = ?`, id);
  db.runSync('DELETE FROM runs WHERE id = ?', id);
}

export const deleteRun = (db: Db, id: number) => db.withTransactionSync(() => dropRun(db, id));

// The run being recorded now, if there is one. Paused means that its last part has ended.
export type ActiveRun = { id: number; part: number; started: number; paused: boolean };

export function loadActive(db: Db): ActiveRun | null {
  const row = db.getFirstSync<{ id: number; part: number; started: number; ended: number | null }>(
    `SELECT id, part, started, ended FROM runs JOIN run_parts ON run = id WHERE summary IS NULL
     ORDER BY id DESC, part DESC LIMIT 1`,
  );
  return row && { id: row.id, part: row.part, started: row.started, paused: row.ended !== null };
}

export function startRun(db: Db, sport: Sport, weightKg: number | null, now: number) {
  if (loadActive(db)) throw new Error('A run is already being recorded.');
  db.withTransactionSync(() => {
    const id = db.runSync(
      "INSERT INTO runs (sport, source, weightKg) VALUES (?, 'app', ?)",
      sport,
      weightKg,
    ).lastInsertRowId;
    db.runSync('INSERT INTO run_parts (run, part, started) VALUES (?, 0, ?)', id, now);
  });
}

export function pauseRun(db: Db, now: number) {
  const active = loadActive(db);
  if (!active || active.paused) return;
  const { id, part, started } = active;
  db.runSync('UPDATE run_parts SET ended = ? WHERE run = ? AND part = ?', Math.max(now, started), id, part);
}

export function resumeRun(db: Db, now: number) {
  const active = loadActive(db);
  if (!active?.paused) return;
  db.runSync('INSERT INTO run_parts (run, part, started) VALUES (?, ?, ?)', active.id, active.part + 1, now);
}

export function lastPoint(db: Db, { id, part }: ActiveRun): Point | undefined {
  const row = db.getFirstSync<{ t: number; lat: number; lon: number; alt: number | null }>(
    'SELECT t, lat, lon, alt FROM run_points WHERE run = ? AND part = ? ORDER BY t DESC LIMIT 1',
    id,
    part,
  );
  return row ? [row.t, row.lat, row.lon, row.alt] : undefined;
}

export const addPoint = (db: Db, { id, part }: ActiveRun, point: Point) => putPoint(db, id, part, point);

// Closes the run and works out its totals once. Gives back its id.
export function finishRun(db: Db, now: number): number {
  const active = loadActive(db);
  if (!active) throw new Error('No run is being recorded.');
  db.withTransactionSync(() => {
    pauseRun(db, now);
    saveSummary(db, active.id);
  });
  return active.id;
}

// What a backup file holds: everything, with the full runs.
export type FullData = Omit<Data, 'runs'> & { runs: Run[] };

// All or nothing: if one row fails, the old data stays. Parts missing from an older backup are left alone.
export function replaceData(db: Db, backup: { checks: Checks } & Partial<FullData>) {
  const { checks, steps, stepGoal, health, nights, water, waterGoal, feels, place, runs, plan } = backup;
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
    if (nights) {
      db.runSync('DELETE FROM nights');
      for (const [day, night] of Object.entries(nights)) {
        db.runSync('INSERT INTO nights (day, night) VALUES (?, ?)', day, JSON.stringify(night));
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
    if (runs) {
      const saved = db.getAllSync<{ id: number }>('SELECT id FROM runs WHERE summary IS NOT NULL');
      for (const { id } of saved) dropRun(db, id);
      for (const run of runs) putRun(db, run);
    }
    if (plan) {
      for (const table of ['plan_weeks', 'plan_done']) db.runSync(`DELETE FROM ${table}`);
      for (const [monday, week] of Object.entries(plan.weeks)) {
        db.runSync('INSERT INTO plan_weeks (monday, week) VALUES (?, ?)', monday, week);
      }
      for (const [day, exercises] of Object.entries(plan.done)) {
        for (const exercise of exercises) putExercise(db, day, exercise);
      }
    }
  });
}
