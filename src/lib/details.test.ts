import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ITEM_IDS } from './checklist.ts';
import { factsOf, habitStreak, isHabit, isMeasure, MEASURES, spotsOf } from './details.ts';
import type { Data } from './db.ts';

const TODAY = '2026-12-30';
const data: Data = {
  checks: { '2026-12-28': ['meals'], '2026-12-29': ['meals', 'water'], '2026-12-30': ['water'] },
  steps: {
    '2026-12-30': { steps: 4000, meters: 3000, goal: 8000 },
    '2026-12-29': { steps: 8000, meters: null, goal: 8000 },
    '2026-12-20': { steps: 3000, meters: 2000, goal: 8000 },
  },
  stepGoal: 8000,
  health: { '2026-12-30': { heartRate: 80, heartRateMin: 55, heartRateMax: 150 } },
  ...{
    water: { '2026-12-30': [500] },
    waterGoal: 2000,
    feels: {},
    place: null,
    runs: [],
    plan: { weeks: {}, done: {} },
    nights: {},
  },
};

test('every item of the checklist has a page', () => {
  for (const item of ITEM_IDS) assert.notEqual(isMeasure(item), isHabit(item), item);
  assert.equal(isMeasure('toString') || isHabit('nothing'), false);
});

test('days without a number are gaps, not zeros', () => {
  const spots = spotsOf(MEASURES.steps, data, TODAY, 7);
  assert.equal(spots.length, 7);
  assert.deepEqual(
    spots.map(({ value }) => value),
    [null, null, null, null, null, 8000, 4000],
  );
  assert.equal(spots.at(-1)!.title, 'Today');
  assert.equal(spotsOf(MEASURES.water, data, TODAY, 7)[0].value, null);
});

test('twelve weeks are weekly averages that end today', () => {
  const spots = spotsOf(MEASURES.steps, data, TODAY, 84);
  assert.equal(spots.length, 12);
  assert.equal(spots.at(-1)!.key, TODAY);
  assert.deepEqual([spots.at(-1)!.value, spots.at(-2)!.value], [6000, 3000]);
  assert.equal(new Set(spots.flatMap(({ days }) => days)).size, 84);
});

test('facts are worked out from the measured days only', () => {
  const facts = Object.fromEntries(factsOf(MEASURES.steps, data, TODAY, 7).map(({ label, value }) => [label, value]));
  assert.deepEqual(facts, {
    Average: '6,000 steps',
    'Goal reached': '1 of 2 days',
    Highest: '8,000 steps',
    Lowest: '4,000 steps',
    'Against the 7 days before': '100% more',
  });
  assert.deepEqual(factsOf(MEASURES.sleep, data, TODAY, 7), []);
  assert.equal(MEASURES.heart.more!(data, TODAY), 'Lowest 55, highest 150');
});

test('every page can show a day without any data', () => {
  const empty: Data = { ...data, checks: {}, steps: {}, health: {}, water: {} };
  for (const measure of Object.values(MEASURES)) {
    assert.deepEqual(factsOf(measure, empty, TODAY, 30), [], measure.title);
    assert.ok(spotsOf(measure, empty, TODAY, 30).every(({ value }) => value === null));
  }
});

test('a habit streak does not break before today is over', () => {
  assert.equal(habitStreak(data, 'meals', TODAY), 2);
  assert.equal(habitStreak(data, 'water', TODAY), 2);
  assert.equal(habitStreak(data, 'protein', TODAY), 0);
  // Sunday's rest counts, but not before the first day of tracking.
  assert.equal(habitStreak({ ...data, checks: { '2026-12-28': ['workout'] }, steps: {} }, 'workout', '2026-12-28'), 1);
});
