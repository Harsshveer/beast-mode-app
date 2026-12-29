import assert from 'node:assert/strict';
import { test } from 'node:test';

import { makeBackup, readBackup } from './backup.ts';
import { currentStreak, dayCounts, doneItems, ITEM_IDS, ITEMS_NEEDED, type Checks, type ItemId } from './checklist.ts';
import { addDays, isDay, toDay } from './days.ts';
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
  const steps = { '2026-12-29': { steps: 4200, meters: 3010.5, goal: 8000 }, '2026-12-28': { steps: 1, meters: null, goal: 8000 } };
  const backup = readBackup(makeBackup({ checks, steps, stepGoal: 9000 }, new Date('2026-12-29T10:00:00Z')));
  assert.deepEqual([backup.checks, backup.steps, backup.stepGoal], [checks, steps, 9000]);
  assert.equal(backup.createdAt, '2026-12-29T10:00:00.000Z');
});

test('bad backup files are refused', () => {
  const file = (change: object) =>
    JSON.stringify({ app: 'beast-mode', version: 1, createdAt: '2026-12-29T10:00:00Z', checks: {}, ...change });
  assert.doesNotThrow(() => readBackup(file({})));
  assert.throws(() => readBackup('hello'), /not a Beast Mode backup/);
  assert.throws(() => readBackup('null'), /not a Beast Mode backup/);
  assert.throws(() => readBackup(file({ app: 'other' })), /not a Beast Mode backup/);
  assert.throws(() => readBackup(file({ version: 3 })), /newer version/);
  const damaged = [[], null, { '2026-02-30': [] }, { '2026-12-29': ['eggs'] }, { '2026-12-29': 'water' }];
  for (const checks of damaged) assert.throws(() => readBackup(file({ checks })), /damaged/);
  assert.throws(() => readBackup(file({ createdAt: 'yesterday' })), /damaged/);
});

test('bad steps in a backup are refused', () => {
  const file = (steps: unknown, stepGoal: unknown = 8000) =>
    JSON.stringify({ app: 'beast-mode', version: 2, createdAt: '2026-12-29T10:00:00Z', checks: {}, steps, stepGoal });
  const day = { steps: 10, meters: null, goal: 8000 };
  assert.doesNotThrow(() => readBackup(file({ '2026-12-29': day })));
  for (const bad of [undefined, [], { '2026-02-30': day }, ...[{ steps: -1 }, { steps: 1.5 }, { meters: 'x' }, { goal: 0 }].map((change) => ({ '2026-12-29': { ...day, ...change } }))]) {
    assert.throws(() => readBackup(file(bad)), /damaged/);
  }
  assert.throws(() => readBackup(file({}, 1)), /damaged/);
});

test('a day runs from midnight to midnight, for the last 7 days', () => {
  const [start, end] = dayRange('2026-12-31');
  assert.deepEqual([start, end], [new Date(2026, 11, 31), new Date(2027, 0, 1)]);
  assert.deepEqual([readableDays('2027-01-02')[0], readableDays('2027-01-02').length], ['2026-12-27', 7]);
});
