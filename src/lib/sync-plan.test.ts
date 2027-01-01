import assert from 'node:assert/strict';
import { test } from 'node:test';

import { nextSync, ringTries } from './sync-plan.ts';

const at = (hour: number, minute = 0, day = 2) => new Date(2027, 0, day, hour, minute).getTime();
const SYNC = { auto: true, last: at(22, 0, 1), tried: at(22, 0, 1), ring: at(20, 0, 1), ringTried: null, ringTries: 0 };
const MORNING = { now: at(7), night: false, sync: SYNC };

test('in the morning the ring app is opened when last night is missing', () => {
  assert.equal(nextSync(MORNING), 'ring');
});

test('the ring app stays closed once last night is there', () => {
  assert.equal(nextSync({ ...MORNING, night: true }), 'quick');
});

test('the ring app stays closed until its shortcut has worked once', () => {
  assert.equal(nextSync({ ...MORNING, sync: { ...SYNC, ring: null } }), 'quick');
});

test('the ring app stays closed before 4, while the night is not over', () => {
  assert.equal(nextSync({ ...MORNING, now: at(1) }), 'quick');
});

test('a night that did not come is tried again after 10 minutes', () => {
  const tried = { ...SYNC, last: at(7), tried: at(7), ringTried: at(7), ringTries: 1 };
  assert.equal(nextSync({ ...MORNING, now: at(7, 9), sync: tried }), null);
  assert.equal(nextSync({ ...MORNING, now: at(7, 10), sync: tried }), 'ring');
});

test('after 3 tries on one day only the quick sync is left, once an hour', () => {
  const tried = { ...SYNC, last: at(8), tried: at(8), ringTried: at(8), ringTries: 3 };
  assert.equal(nextSync({ ...MORNING, now: at(8, 30), sync: tried }), null);
  assert.equal(nextSync({ ...MORNING, now: at(9), sync: tried }), 'quick');
});

test('the tries start again on the next day', () => {
  const tried = { ...SYNC, ringTried: at(9, 0, 1), ringTries: 3 };
  assert.equal(nextSync({ ...MORNING, sync: tried }), 'ring');
  assert.equal(ringTries(tried, at(7)), 0);
  assert.equal(ringTries(tried, at(10, 0, 1)), 3);
});

test('nothing starts by itself with auto sync off', () => {
  assert.equal(nextSync({ ...MORNING, sync: { ...SYNC, auto: false } }), null);
});

test('a clock that was set back does not stop the sync', () => {
  assert.equal(nextSync({ ...MORNING, night: true, sync: { ...SYNC, last: at(9), tried: at(9) } }), 'quick');
});
