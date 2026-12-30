import assert from 'node:assert/strict';
import { test } from 'node:test';

import { makeBackup, readBackup } from './backup.ts';
import { currentStreak, dayCounts, doneItems, ITEM_IDS, ITEMS_NEEDED, type Checks, type ItemId } from './checklist.ts';
import { addDays, isDay, toDay } from './days.ts';
import { average, didText, lastDays, lastWeeks, monthOf, progressGrid } from './history.ts';
import { isHealthUrl, latestWith, readHealthUrl } from './health.ts';
import { dayRange, readableDays } from './steps.ts';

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
  const backup = readBackup(makeBackup({ checks, steps, stepGoal: 9000, health }, new Date('2026-12-29T10:00:00Z')));
  assert.deepEqual([backup.checks, backup.steps, backup.stepGoal, backup.health], [checks, steps, 9000, health]);
  assert.equal(backup.createdAt, '2026-12-29T10:00:00.000Z');
});

test('bad backup files are refused', () => {
  const file = (change: object) =>
    JSON.stringify({ app: 'beast-mode', version: 1, createdAt: '2026-12-29T10:00:00Z', checks: {}, ...change });
  assert.doesNotThrow(() => readBackup(file({})));
  assert.throws(() => readBackup('hello'), /not a Beast Mode backup/);
  assert.throws(() => readBackup('null'), /not a Beast Mode backup/);
  assert.throws(() => readBackup(file({ app: 'other' })), /not a Beast Mode backup/);
  assert.throws(() => readBackup(file({ version: 5 })), /newer version/);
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
    { day: '2026-12-29', kind: 'sleepHours', value: 7.5 },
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

test('other links are not Health links', () => {
  assert.ok(isHealthUrl(link()));
  assert.equal(isHealthUrl('beastmode://settings'), false);
  assert.deepEqual(readHealthUrl(link()), { steps: [], health: [] });
});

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
};

test('progress never counts days before the first saved day', () => {
  const grid = progressGrid(DATA, lastDays('2026-12-30'));
  const row = (item: ItemId) => grid[ITEM_IDS.indexOf(item)];
  assert.deepEqual(row('steps'), [null, null, null, null, 0.5, 0, 1]);
  assert.deepEqual(row('sleep').slice(4), [1, 0, 0.75]);
  assert.equal(average(row('water')), 2 / 3);
  const weeks = progressGrid(DATA, lastWeeks('2026-12-30'));
  assert.deepEqual(weeks[ITEM_IDS.indexOf('water')], [null, null, null, null, null, null, 2 / 3]);
  const empty = { checks: {}, steps: {}, stepGoal: 8000, health: {} };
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
