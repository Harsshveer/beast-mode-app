import assert from 'node:assert/strict';
import { test } from 'node:test';

import { readHealthUrl, UNREADABLE } from './health.ts';
import { recoveryOf } from './recovery.ts';
import { isNight, joinParts, nightFacts, sleepHabits, spanText, stageOf, type Night, type Stage } from './sleep.ts';

const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute).getTime();
const iso = (time: number) => {
  const date = new Date(time);
  const pad = (n: number) => String(n).padStart(2, '0');
  const offset = -date.getTimezoneOffset();
  const zone = `${offset < 0 ? '-' : '+'}${pad(Math.floor(Math.abs(offset) / 60))}:${pad(Math.abs(offset) % 60)}`;
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}${zone}`;
};
const link = (text: string) => `beastmode://health?d=${encodeURIComponent(text)}`;
const list = (kind: string, ...columns: (string | number)[][]) =>
  `@${kind}\n${columns.map((column) => column.join('\n')).join('\n@@\n')}`;

// Lies down at 23:30, asleep from 23:45 to 04:30, awake for 15 minutes at 02:00.
const pieces: [number, number, string][] = [
  [at(30, 23, 30), at(30, 23, 45), 'In Bed'],
  [at(30, 23, 45), at(31, 0, 30), 'Core'],
  [at(31, 0, 30), at(31, 1, 30), 'Deep'],
  [at(31, 1, 30), at(31, 2), 'REM'],
  [at(31, 2), at(31, 2, 15), 'Awake'],
  [at(31, 2, 15), at(31, 4), 'Asleep Core'],
  [at(31, 4), at(31, 4, 30), 'Asleep REM'],
];
const sleepList = list(
  'sleep',
  pieces.map(([start]) => iso(start)),
  pieces.map(([, , word]) => word),
  pieces.map(([, end]) => iso(end)),
);
const night: Night = {
  parts: pieces.map(([start, end, word]) => [start, end, stageOf(word)]),
  beats: [
    [at(31, 1), 52],
    [at(31, 3), 48],
    [at(31, 3, 30), 56],
  ],
};

test('the words of Apple Health become kinds of sleep', () => {
  const words = ['In Bed', 'Awake', 'Asleep', 'Asleep Unspecified', 'Core', 'Asleep Core', 'Deep', 'Asleep REM'];
  assert.deepEqual(words.map(stageOf), ['bed', 'awake', 'asleep', 'asleep', 'light', 'light', 'deep', 'rem']);
});

test('at each moment only the most exact source counts', () => {
  const parts = joinParts([
    [0, 100, 'bed'],
    [10, 90, 'asleep'],
    [20, 40, 'deep'],
    [40, 50, 'deep'],
    [50, 60, 'awake'],
    [200, 150, 'rem'],
  ]);
  assert.deepEqual(parts, [
    [0, 10, 'bed'],
    [10, 20, 'asleep'],
    [20, 50, 'deep'],
    [50, 60, 'awake'],
    [60, 90, 'asleep'],
    [90, 100, 'bed'],
  ]);
});

test('whole columns from the shortcut become a night with its heart rate', () => {
  const times = [at(30, 14), at(31, 1), at(31, 3), at(31, 9)];
  const { nights, health, arrived } = readHealthUrl(
    link([sleepList, list('heart', times.map(iso), ['90', '52', '48', '100 count/min']), '@hrv\n\n@@\n'].join('\n')),
  );
  assert.deepEqual(arrived, { sleep: 7, heart: 4, hrv: 0 });
  assert.deepEqual(nights!['2026-12-31'].parts, night.parts);
  assert.deepEqual(nights!['2026-12-31'].beats, [
    [at(31, 1), 52],
    [at(31, 3), 48],
  ]);
  const values = Object.fromEntries(health.map(({ day, kind, value }) => [`${day} ${kind}`, value]));
  assert.equal(values['2026-12-31 sleepHours'], 4.5);
  assert.equal(values['2026-12-31 deepHours'], 1);
  // The list starts in the middle of the 30th, so only the 31st gets an average.
  assert.equal(values['2026-12-30 heartRate'], undefined);
  assert.equal(values['2026-12-31 heartRate'], 67);
});

test('columns that do not fit together are never guessed', () => {
  const { nights, arrived } = readHealthUrl(link(list('sleep', [iso(at(31, 1)), iso(at(31, 2))], ['Deep'], [])));
  assert.deepEqual([nights, arrived], [{}, { sleep: UNREADABLE }]);
});

test('a night says when, how long and how often', () => {
  const facts = nightFacts(night)!;
  assert.deepEqual(
    [facts.from, facts.fellAsleep, facts.wokeUp, facts.to],
    [at(30, 23, 30), at(30, 23, 45), at(31, 4, 30), at(31, 4, 30)],
  );
  assert.deepEqual([spanText(facts.asleep), spanText(facts.awake), facts.wakeUps], ['4h 30m', '15 min', 1]);
  assert.equal(facts.share, 0.9);
  assert.deepEqual([spanText(facts.longest), facts.staged, facts.naps.length], ['2h 15m', true, 0]);
  assert.deepEqual(
    facts.stages.map(({ stage, time, blocks }) => [stage, spanText(time), blocks]),
    [
      ['deep', '1h 0m', 1],
      ['rem', '1h 0m', 2],
      ['light', '2h 30m', 2],
    ],
  );
  assert.deepEqual(facts.heart, { average: 52, lowest: [at(31, 3), 48] });
  assert.equal(nightFacts({ parts: [[1, 2, 'bed']], beats: [] }), null);
  assert.equal(nightFacts(undefined), null);
});

test('an afternoon nap is not part of the night', () => {
  const nap: [number, number, Stage] = [at(31, 14), at(31, 14, 40), 'asleep'];
  const facts = nightFacts({ ...night, parts: [...night.parts, nap] })!;
  assert.equal(facts.wokeUp, at(31, 4, 30));
  assert.deepEqual(facts.naps, [nap]);
});

test('usual times work around midnight', () => {
  const sleep = (start: number, end: number): Night => ({ parts: [[start, end, 'asleep']], beats: [] });
  const nights = { '2026-12-30': sleep(at(29, 23, 40), at(30, 6)), '2026-12-31': sleep(at(31, 0, 20), at(31, 7)) };
  const habits = sleepHabits(nights, ['2026-12-29', '2026-12-30', '2026-12-31'], 8)!;
  assert.deepEqual([habits.nights, habits.bedtime, habits.wakeTime, habits.spread], [2, '00:00', '06:30', 40]);
  assert.equal(habits.sleepBy, '22:30');
  assert.equal(habits.missing.toFixed(2), '3.00');
  assert.equal(sleepHabits({}, ['2026-12-31'], 8), null);
});

test('recovery needs data, and a very short night caps it', () => {
  assert.equal(recoveryOf({ health: {} }, '2026-12-31'), null);
  const short = recoveryOf({ health: { '2026-12-31': { sleepHours: 4.5 } } }, '2026-12-31')!;
  assert.deepEqual([short.score, short.level, short.signs.length, short.known], [40, 'Rest first', 1, 0]);

  const usual = Object.fromEntries(
    [26, 27, 28, 29, 30].map((d) => [`2026-12-${d}`, { hrvMs: 50, restingHeartRate: 60 }]),
  );
  const good = recoveryOf(
    { health: { ...usual, '2026-12-31': { sleepHours: 8.5, hrvMs: 60, restingHeartRate: 56 } } },
    '2026-12-31',
  )!;
  assert.deepEqual([good.level, good.signs.length, good.known], ['Ready', 3, 5]);
  const tired = recoveryOf(
    { health: { ...usual, '2026-12-31': { sleepHours: 6.5, hrvMs: 38, restingHeartRate: 68 } } },
    '2026-12-31',
  )!;
  assert.ok(tired.score < good.score && tired.level !== 'Ready');
});

test('a damaged night is not taken from a backup', () => {
  assert.ok(isNight(night));
  for (const bad of [null, {}, { parts: [[2, 1, 'deep']], beats: [] }, { parts: [[1, 2, 'x']], beats: [] }]) {
    assert.equal(isNight(bad), false);
  }
});
