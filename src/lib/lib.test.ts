import assert from 'node:assert/strict';
import { test } from 'node:test';

import { makeBackup, readBackup } from './backup.ts';
import { currentStreak, dayCounts, doneItems, ITEM_IDS, ITEMS_NEEDED, type Checks, type ItemId } from './checklist.ts';
import { addDays, isDay, toDay } from './days.ts';
import { average, didText, lastDays, lastWeeks, monthOf, progressGrid } from './history.ts';
import { isHealthUrl, latestWith, readHealthUrl, type Health } from './health.ts';
import { isPlace, journeyOf } from './journey.ts';
import type { Run } from './run.ts';
import { dayRange, readableDays } from './steps.ts';
import { stressOf } from './stress.ts';
import { litres, waterOf } from './water.ts';
import { dotsOf, widgetProps } from './widget-data.ts';

const NOON = Date.UTC(2026, 11, 29, 12);
const RUN: Run = {
  ...{ sport: 'run', source: 'app', weightKg: null },
  parts: [{ started: NOON, ended: NOON + 9000, points: [[NOON + 1000, 10, -40, 3.5]] }],
};

// 2026-12-27 is a Sunday.
const first = (count: number): ItemId[] => ITEM_IDS.slice(0, count);

test('days move across months and years', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2028-03-01', -1), '2028-02-29');
  assert.equal(toDay(new Date(2026, 0, 5, 0, 1)), '2026-01-05');
  assert.equal(toDay(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
});

test('impossible days are rejected', () => {
  assert.ok(isDay('2026-12-29'));
  for (const bad of ['2026-02-30', '2026-13-01', '29-12-2026', '', 5, null]) assert.equal(isDay(bad), false);
});

test('a day counts at 80%: 6 of 7', () => {
  assert.equal(ITEMS_NEEDED, 6);
  assert.equal(dayCounts({ '2026-12-29': first(5) }, '2026-12-29'), false);
  assert.equal(dayCounts({ '2026-12-29': first(6) }, '2026-12-29'), true);
});

test('Sunday rest counts as the workout, but does not fill the day alone', () => {
  assert.deepEqual(doneItems({}, '2026-12-27'), ['workout']);
  assert.equal(dayCounts({}, '2026-12-27'), false);
  assert.equal(dayCounts({ '2026-12-27': ['steps', 'water', 'protein', 'meals', 'sleep'] }, '2026-12-27'), true);
  assert.deepEqual(doneItems({}, '2026-12-28'), []);
});

test('streak', () => {
  const checks: Checks = { '2026-12-26': first(6), '2026-12-27': first(6), '2026-12-28': first(7) };
  assert.equal(currentStreak({}, '2026-12-29'), 0);
  assert.equal(currentStreak(checks, '2026-12-29'), 3, 'an unfinished today does not break it');
  assert.equal(currentStreak({ ...checks, '2026-12-29': first(6) }, '2026-12-29'), 4);
  assert.equal(currentStreak(checks, '2026-12-30'), 0, 'a missed day breaks it');
  assert.equal(currentStreak({ ...checks, '2026-12-27': first(2) }, '2026-12-29'), 1);
});

test('a backup comes back the same', () => {
  const checks: Checks = { '2026-12-28': first(7), '2026-12-29': ['water'] };
  const steps = {
    '2026-12-29': { steps: 4200, meters: 3010.5, goal: 8000 },
    '2026-12-28': { steps: 1, meters: null, goal: 8000 },
  };
  const health = { '2026-12-29': { sleepHours: 8.25, activeKcal: 300 } };
  const data = {
    checks,
    steps,
    stepGoal: 9000,
    health,
    water: { '2026-12-29': [250, 500] },
    waterGoal: 2250,
    feels: { '2026-12-29': 2 as const },
    place: { name: 'Station', km: 3 },
    runs: [RUN],
    plan: { weeks: { '2026-12-28': 1 }, done: { '2026-12-29': ['strides'] } },
    nights: {
      '2026-12-29': { parts: [[1, 2, 'deep'] as [number, number, 'deep']], beats: [[1, 50] as [number, number]] },
    },
  };
  const backup = readBackup(makeBackup(data, new Date('2026-12-29T10:00:00Z')));
  const { app, version, createdAt, ...rest } = backup;
  assert.deepEqual(rest, data);
  assert.deepEqual([app, version, createdAt], ['beast-mode', 8, '2026-12-29T10:00:00.000Z']);
  assert.equal(readBackup(makeBackup({ ...data, place: null }, new Date())).place, null);
  assert.equal(backup.createdAt, '2026-12-29T10:00:00.000Z');
});

test('bad backup files are refused', () => {
  const file = (change: object) =>
    JSON.stringify({ app: 'beast-mode', version: 1, createdAt: '2026-12-29T10:00:00Z', checks: {}, ...change });
  assert.doesNotThrow(() => readBackup(file({})));
  assert.throws(() => readBackup('hello'), /not a backup of this app/);
  assert.throws(() => readBackup('null'), /not a backup of this app/);
  assert.throws(() => readBackup(file({ app: 'other' })), /not a backup of this app/);
  assert.throws(() => readBackup(file({ version: 9 })), /newer version/);
  const damaged = [[], null, { '2026-02-30': [] }, { '2026-12-29': ['eggs'] }, { '2026-12-29': 'water' }];
  for (const checks of damaged) assert.throws(() => readBackup(file({ checks })), /damaged/);
  assert.throws(() => readBackup(file({ createdAt: 'yesterday' })), /damaged/);
});

test('bad steps in a backup are refused', () => {
  const file = (steps: unknown, stepGoal: unknown = 8000) =>
    JSON.stringify({ app: 'beast-mode', version: 2, createdAt: '2026-12-29T10:00:00Z', checks: {}, steps, stepGoal });
  const day = { steps: 10, meters: null, goal: 8000 };
  assert.doesNotThrow(() => readBackup(file({ '2026-12-29': day })));
  for (const bad of [
    undefined,
    [],
    { '2026-02-30': day },
    ...[{ steps: -1 }, { steps: 1.5 }, { meters: 'x' }, { goal: 0 }].map((change) => ({
      '2026-12-29': { ...day, ...change },
    })),
  ]) {
    assert.throws(() => readBackup(file(bad)), /damaged/);
  }
  assert.throws(() => readBackup(file({}, 1)), /damaged/);
});

test('a day runs from midnight to midnight, for the last 7 days', () => {
  const [start, end] = dayRange('2026-12-31');
  assert.deepEqual([start, end], [new Date(2026, 11, 31), new Date(2027, 0, 1)]);
  assert.deepEqual([readableDays('2027-01-02')[0], readableDays('2027-01-02').length], ['2026-12-27', 7]);
});

test('older backups still open, and bad Health values are refused', () => {
  const file = (change: object) =>
    JSON.stringify({
      app: 'beast-mode',
      createdAt: '2026-12-29T10:00:00Z',
      checks: {},
      steps: {},
      stepGoal: 8000,
      ...change,
    });
  assert.equal(readBackup(file({ version: 1 })).steps, undefined);
  assert.deepEqual(
    [readBackup(file({ version: 2 })).stepGoal, readBackup(file({ version: 2 })).health],
    [8000, undefined],
  );
  for (const health of [
    undefined,
    { '2026-12-29': { mood: 5 } },
    { '2026-12-29': { sleepHours: 30 } },
    { '2026-12-29': 1 },
  ]) {
    assert.throws(() => readBackup(file({ version: 3, health })), /damaged/);
  }
});

const link = (...lines: string[][]) =>
  `beastmode://health?d=${encodeURIComponent(lines.map((l) => l.join('\t')).join('\n'))}`;
const local = (day: number, hour: number, minute = 0) => {
  const date = new Date(2026, 11, day, hour, minute);
  const pad = (n: number) => String(n).padStart(2, '0');
  const offset = -date.getTimezoneOffset();
  const zone = `${offset < 0 ? '-' : '+'}${pad(Math.floor(Math.abs(offset) / 60))}:${pad(Math.abs(offset) % 60)}`;
  return `2026-12-${pad(day)}T${pad(hour)}:${pad(minute)}:00${zone}`;
};

test('daily totals from Health are read in any common unit', () => {
  const [a, b] = [local(29, 0), local(30, 0)];
  const { steps, health } = readHealthUrl(
    link(
      ['steps', a, b, '5,241', 'count'],
      ['steps', b, b, '0', 'count'],
      ['distance', a, b, '2', 'mi'],
      ['energy', a, b, '418.4', 'kJ'],
      ['weight', a, b, '110', 'lb'],
      ['weight', a, b, 'heavy', 'kg'],
      ['', '', ''],
    ),
  );
  assert.deepEqual(steps, [{ day: '2026-12-29', steps: 5241, meters: 3218.688 }]);
  assert.deepEqual(health, [
    { day: '2026-12-29', kind: 'activeKcal', value: 100 },
    { day: '2026-12-29', kind: 'weightKg', value: 49.9 },
  ]);
});

test('a night belongs to its morning, and overlapping parts count once', () => {
  const { health } = readHealthUrl(
    link(
      ['sleep', local(28, 22), local(29, 7), 'In Bed', ''],
      ['sleep', local(28, 23), local(29, 2), 'Core', ''],
      ['sleep', local(29, 1), local(29, 6, 30), 'Asleep', ''],
      ['sleep', local(29, 3), local(29, 4), 'Awake', ''],
      ['sleep', local(29, 5), local(29, 4), 'REM', ''],
    ),
  );
  assert.deepEqual(health, [
    { day: '2026-12-29', kind: 'sleepHours', value: 6.5 },
    { day: '2026-12-29', kind: 'lightHours', value: 3 },
  ]);
});

test('ring values are averaged for the day, and odd ones are left out', () => {
  const values = (...lines: [string, string][]) => {
    const { health } = readHealthUrl(link(...lines.map(([kind, list]) => [kind, local(29, 9), '', list])));
    return Object.fromEntries(health.map((reading) => [reading.kind, reading.value]));
  };
  assert.deepEqual(values(['heart', '60 70 80 0 900 x']), { heartRate: 70, heartRateMin: 60, heartRateMax: 80 });
  assert.deepEqual(values(['resting', '58'], ['resting', '60'], ['hrv', '42.4'], ['breathing', '14.2 14.4']), {
    restingHeartRate: 59,
    hrvMs: 42,
    breathing: 14.3,
  });
  assert.deepEqual(values(['oxygen', '0.97 0.99'], ['temperature', '98.6'], ['vo2', '44.1']), {
    oxygen: 98,
    temperatureC: 37,
    vo2max: 44.1,
  });
  assert.deepEqual(values(['systolic', '118'], ['diastolic', '76']), { systolic: 118, diastolic: 76 });
  assert.deepEqual(values(['oxygen', ''], ['heart', '']), {});
});

test('the newest value of the last week is shown, never an older one', () => {
  const health = { '2026-12-20': { hrvMs: 40 }, '2026-12-28': { hrvMs: 50 }, '2026-12-29': { oxygen: 97 } };
  assert.deepEqual(latestWith(health, 'hrvMs', '2026-12-30'), { day: '2026-12-28', entry: { hrvMs: 50 } });
  assert.equal(latestWith({ '2026-12-20': { hrvMs: 40 } }, 'hrvMs', '2026-12-30'), null);
});

test('a link says whether the ring shortcut sent it', () => {
  assert.equal(readHealthUrl(link()).ring, undefined);
  const fromRing = link().replace('?d=', '?from=ring&d=');
  assert.ok(isHealthUrl(fromRing));
  assert.equal(readHealthUrl(fromRing).ring, true);
});

test('other links are not Health links', () => {
  assert.ok(isHealthUrl(link()));
  assert.equal(isHealthUrl('beastmode://settings'), false);
  assert.deepEqual(readHealthUrl(link()), { steps: [], health: [], nights: {}, arrived: {} });
});

const NO_EXTRAS = { water: {}, waterGoal: 2000, feels: {}, place: null };
const DATA = {
  checks: {
    '2026-12-28': ['workout', 'water', 'protein', 'meals', 'stretching', 'sleep'],
    '2026-12-30': ['water'],
  } as Checks,
  steps: {
    '2026-12-28': { steps: 4000, meters: 2500, goal: 8000 },
    '2026-12-30': { steps: 9000, meters: 6500, goal: 8000 },
  },
  stepGoal: 8000,
  health: { '2026-12-30': { sleepHours: 6 } },
  ...NO_EXTRAS,
};

test('progress never counts days before the first saved day', () => {
  const grid = progressGrid(DATA, lastDays('2026-12-30'));
  const row = (item: ItemId) => grid[ITEM_IDS.indexOf(item)];
  assert.deepEqual(row('steps'), [null, null, null, null, 0.5, 0, 1]);
  assert.deepEqual(row('sleep').slice(4), [1, 0, 0.75]);
  assert.equal(average(row('water')), 2 / 3);
  const weeks = progressGrid(DATA, lastWeeks('2026-12-30'));
  assert.deepEqual(weeks[ITEM_IDS.indexOf('water')], [null, null, null, null, null, null, 2 / 3]);
  const empty = { checks: {}, steps: {}, stepGoal: 8000, health: {}, ...NO_EXTRAS };
  assert.equal(average(progressGrid(empty, lastDays('2026-12-30')).flat()), null);
});

test('the month starts on Monday and counts only tracked days', () => {
  const month = monthOf(DATA, '2026-12-05', '2026-12-30');
  assert.equal(month.cells.indexOf('2026-12-01'), 1);
  assert.equal(month.cells.length, 32);
  assert.deepEqual([month.counted, month.tracked, month.km], [1, 3, 9]);
  assert.equal(monthOf(DATA, '2026-11-30', '2026-12-30').tracked, 0);
});

test('done is shown with real numbers where they exist', () => {
  const did = (day: string, item: ItemId) => didText(DATA, day, item);
  assert.equal(did('2026-12-30', 'steps'), '9,000 of 8,000 steps');
  assert.equal(did('2026-12-30', 'sleep'), 'Slept 6h 0m');
  assert.deepEqual([did('2026-12-28', 'sleep'), did('2026-12-29', 'sleep')], ['Done', 'Not done']);
  assert.equal(did('2026-12-27', 'workout'), 'Rested');
});

test('bad water, feelings and places in a backup are refused', () => {
  const good = { water: { '2026-12-29': [250] }, waterGoal: 2000, feels: { '2026-12-29': 3 }, place: null };
  const file = (change: object) =>
    JSON.stringify({
      ...{ app: 'beast-mode', version: 5, createdAt: '2026-12-29T10:00:00Z', checks: {}, steps: {}, stepGoal: 8000 },
      ...{ health: {}, ...good, ...change },
    });
  assert.doesNotThrow(() => readBackup(file({})));
  for (const bad of [
    { water: undefined },
    { water: { '2026-12-29': [-250] } },
    { water: { '2026-12-29': 250 } },
    { waterGoal: 50 },
    { feels: { '2026-12-29': 4 } },
    { place: { name: '', km: 2 } },
    { place: { name: 'Far', km: 'x' } },
  ]) {
    assert.throws(() => readBackup(file(bad)), /damaged/);
  }
  assert.equal(readBackup(file({ version: 4 })).water, undefined);
  assert.equal(readBackup(file({})).runs, undefined);
  assert.deepEqual(readBackup(file({ version: 6, runs: [RUN] })).runs, [RUN]);
  for (const runs of [undefined, {}, [null], [{ ...RUN, parts: [] }]]) {
    assert.throws(() => readBackup(file({ version: 6, runs })), /damaged/);
  }
});

test('water adds the taps and what another app logged', () => {
  const day = '2026-12-30';
  const data = { ...DATA, water: { [day]: [250, 500] }, health: { [day]: { waterMl: 300 } } };
  assert.equal(waterOf(data, day), 1050);
  assert.equal(waterOf(data, '2026-12-29'), 0);
  assert.equal(didText(data, day, 'water'), 'Drank 1.05 L');
  assert.deepEqual([litres(2000), litres(250)], ['2 L', '0.25 L']);
});

test('water and food from Health are read in common units', () => {
  const day = local(30, 0);
  const read = readHealthUrl(
    link(
      ['water', day, day, '1.5', 'L'],
      ['food', day, day, '1,850', 'kcal'],
      ['water', local(29, 0), day, '10', 'fl oz_us'],
    ),
  );
  assert.deepEqual(read.health, [
    { day: '2026-12-30', kind: 'waterMl', value: 1500 },
    { day: '2026-12-30', kind: 'foodKcal', value: 1850 },
    { day: '2026-12-29', kind: 'waterMl', value: 296 },
  ]);
});

test('distance is told as a walk to a place', () => {
  const place = { name: 'Station', km: 10 };
  assert.deepEqual(journeyOf(5, place), { part: 0.5, text: '50% of the way to Station' });
  assert.equal(journeyOf(10, place).text, 'Like walking from home to Station');
  assert.deepEqual(journeyOf(24.9, place), { part: 1, text: 'Like walking from home to Station 2.4 times' });
  assert.equal(journeyOf(9.999, place).text, '99% of the way to Station', 'never says 100% too early');
  assert.match(journeyOf(1.8, null).text, /^50% of the length of Marine Drive/);
  assert.match(journeyOf(20, null).text, /^As far as the height of Mount Everest, 2.2 times$/);
  assert.ok(isPlace(place));
  for (const bad of [null, { name: ' ', km: 5 }, { name: 'A', km: 0 }, { name: 'A', km: NaN }, { name: 'A' }]) {
    assert.equal(isPlace(bad), false);
  }
});

test('stress waits for enough usual days, then compares with them', () => {
  const days = (hrv: number[], resting?: number[]): Health =>
    Object.fromEntries(
      hrv.map((hrvMs, i) => [
        addDays('2026-12-30', i - hrv.length + 1),
        { hrvMs, ...(resting && { restingHeartRate: resting[i] }) },
      ]),
    );
  const level = (health: Health) => stressOf(health, '2026-12-30').level;
  assert.deepEqual(stressOf({}, '2026-12-30'), { level: null, known: 0 });
  assert.deepEqual(stressOf(days([50, 52, 48]), '2026-12-30'), { level: null, known: 2 });
  assert.equal(level(days([50, 52, 48, 51, 49, 50])), 'Usual');
  assert.equal(level(days([50, 52, 48, 51, 49, 30])), 'High');
  assert.equal(level(days([50, 52, 48, 51, 49, 44])), 'Raised');
  assert.equal(level(days([50, 52, 48, 51, 49, 70])), 'Low');
  assert.equal(level(days([50, 52, 48, 51, 49, 50], [60, 61, 59, 60, 60, 72])), 'High');
  const old = days([50, 52, 48, 51, 49, 50]);
  assert.deepEqual(stressOf(old, '2027-01-02'), { level: null, known: 5 }, 'old values are not news');
});

test('the drawn way becomes a few evenly spaced dots', () => {
  assert.deepEqual(dotsOf([]), []);
  assert.deepEqual(dotsOf([[[5, 5]]]), [], 'one place is no way');
  const square: [number, number][] = [
    [0, 0],
    [100, 0],
    [100, 100],
    [0, 100],
    [0, 0],
  ];
  const dots = dotsOf([square]);
  assert.ok(dots.length > 35 && dots.length <= 46, `${dots.length} dots`);
  for (let i = 1; i < dots.length; i += 1) {
    const step = Math.hypot(dots[i][0] - dots[i - 1][0], dots[i][1] - dots[i - 1][1]);
    assert.ok(step < 11, `gap of ${step}`);
  }
});

test('widgets get a week without unknown values', () => {
  const today = '2026-12-29';
  const data = {
    checks: { '2026-12-28': first(6), [today]: first(2) },
    steps: { [today]: { steps: 4200, goal: 8000, meters: null } },
    stepGoal: 8000,
    health: {
      '2026-12-27': { systolic: 118, diastolic: 76 },
      '2026-12-28': { systolic: 119 },
      [today]: { sleepHours: 7.25 },
    },
    water: { [today]: [250, 500] },
    waterGoal: 2000,
    runs: [],
  } as unknown as Parameters<typeof widgetProps>[0];
  const props = widgetProps(data, today, NOON);
  assert.deepEqual(
    Object.keys(props.days),
    [6, 5, 4, 3, 2, 1, 0].map((ago) => addDays(today, -ago)),
  );
  assert.deepEqual(props.days[today], { done: first(2), water: 750, steps: 4200, sleep: 7.25 });
  assert.equal('sleep' in props.days['2026-12-28'], false);
  assert.deepEqual(props.pressure, { day: '2026-12-27', high: 118, low: 76 });
  assert.deepEqual(props.streak, { day: '2026-12-28', days: 1 });
  // The shared storage refuses null, and a missing value must not look like 0.
  assert.equal(JSON.stringify(props).includes('null'), false);
  assert.equal('steps' in props.days['2026-12-28'], false);
  assert.equal('lastRun' in props, false);
});
