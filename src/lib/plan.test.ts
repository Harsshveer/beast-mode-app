import assert from 'node:assert/strict';
import { test } from 'node:test';

import { readBackup } from './backup.ts';
import { addDays } from './days.ts';
import {
  adviceAfter,
  daysOfWeek,
  isExercise,
  mondayOf,
  nextStart,
  PLAN_WEEKS,
  planState,
  weekOf,
  workoutDone,
  workoutOf,
  workoutOn,
} from './plan.ts';

const START = '2027-01-04';
const plan = { weeks: { [START]: 1 }, done: {} };

test('weeks start on Monday', () => {
  assert.equal(mondayOf('2027-01-10'), START);
  assert.equal(nextStart('2026-12-30'), START);
  assert.equal(nextStart(START), START, 'a Monday can start today');
  assert.deepEqual([daysOfWeek('2027-01-06')[0], daysOfWeek('2027-01-06')[6]], [START, '2027-01-10']);
});

test('the plan runs for 4 weeks and then ends', () => {
  assert.deepEqual(planState({ weeks: {} }, START), { is: 'none' });
  assert.deepEqual(planState(plan, '2026-12-30'), { is: 'waiting', start: START });
  assert.deepEqual(planState(plan, START), { is: 'on', week: 1 });
  assert.deepEqual(planState(plan, '2027-01-31'), { is: 'on', week: 4 });
  assert.deepEqual(planState(plan, '2027-02-01'), { is: 'over' });
  const again = { weeks: { [START]: 1, '2027-02-08': 1 } };
  assert.deepEqual(planState(again, '2027-02-03'), { is: 'waiting', start: '2027-02-08' });
});

// Clocks change on 28 March 2027 in Europe and on 14 March in America.
test('weeks are counted right when the clocks change', () => {
  const spring = { weeks: { '2027-03-08': 1 } };
  assert.deepEqual(
    [0, 7, 14, 21, 27, 28].map((ago) => weekOf(spring, addDays('2027-03-08', ago))),
    [1, 2, 3, 4, 4, null],
  );
});

test('a repeated week leaves the weeks before it alone', () => {
  const weeks = { [START]: 1, '2027-01-18': 2 };
  assert.deepEqual(
    [0, 7, 14, 21, 28].map((ago) => weekOf({ weeks }, addDays(START, ago))),
    [1, 2, 2, 3, 4],
  );
});

test('every day of the plan has its workout, Sunday has none', () => {
  for (let week = 1; week <= PLAN_WEEKS; week += 1) {
    for (const [i, day] of daysOfWeek(START).entries()) {
      const workout = workoutOf(week, day);
      if (i === 6) {
        assert.equal(workout, null);
        continue;
      }
      const ids = workout!.exercises.map(({ id }) => id);
      assert.ok(ids.length > 0 && ids.every(isExercise));
      assert.equal(new Set(ids).size, ids.length);
    }
  }
  const names = (day: string) => workoutOn(plan, day)!.exercises.map(({ name, dose }) => `${name} ${dose}`);
  assert.deepEqual(names(START), ['Easy run 2 km', 'Walk 1 km']);
  assert.deepEqual(names('2027-01-18'), ['Easy run 3 km'], 'week 3 has no walk');
  assert.equal(names('2027-01-05')[1], '100 m sprints 4 x, 70% speed');
  assert.equal(workoutOn(plan, '2027-01-30')!.title, 'Test day');
  assert.equal(workoutOn(plan, '2026-12-28'), null);
});

test('a day is done with its last exercise', () => {
  assert.equal(workoutDone(plan, START), false);
  assert.equal(workoutDone({ ...plan, done: { [START]: ['run'] } }, START), false);
  assert.equal(workoutDone({ ...plan, done: { [START]: ['walk', 'run'] } }, START), true);
  assert.equal(workoutDone(plan, '2027-01-10'), false, 'Sunday has nothing to finish');
});

test('advice for the next week', () => {
  assert.deepEqual(
    [6, 5, 4, 3, 2, 0].map((days) => adviceAfter(2, days)),
    [3, 3, 2, 2, 1, 1],
  );
  assert.equal(adviceAfter(1, 0), 1);
});

test('a damaged plan in a backup is refused', () => {
  const file = (bad: unknown) =>
    JSON.stringify({
      ...{ app: 'beast-mode', version: 7, createdAt: '2027-01-04T10:00:00Z', checks: {}, steps: {}, stepGoal: 8000 },
      ...{ health: {}, water: {}, waterGoal: 2000, feels: {}, place: null, runs: [], plan: bad },
    });
  assert.doesNotThrow(() => readBackup(file(plan)));
  for (const bad of [
    undefined,
    null,
    {},
    { weeks: { '2027-01-05': 1 }, done: {} },
    { weeks: { [START]: 5 }, done: {} },
    { weeks: {}, done: { [START]: ['unknown'] } },
    { weeks: {}, done: { [START]: 'run' } },
  ]) {
    assert.throws(() => readBackup(file(bad)), /damaged/);
  }
});
