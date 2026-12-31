import { dayCounts, doneItems, isRestItem, ITEM_IDS, type ItemId } from './checklist.ts';
import { addDays, toDate } from './days.ts';
import type { Data } from './db.ts';
import { hoursText, SLEEP_GOAL_HOURS } from './health.ts';
import { litres, waterOf } from './water.ts';

const number = (value: number) => value.toLocaleString('en-IN');

// The first day with anything saved. Days before it were never tracked, so they are never shown as missed.
export function firstDay({ checks, steps, health, water }: Data): string | null {
  return [checks, steps, health, water].flatMap((days) => Object.keys(days)).sort()[0] ?? null;
}

// How much of an item was done, from 0 to 1. Steps, sleep and water are measured; the rest is done or not.
export function progressOf(data: Data, day: string, item: ItemId): number {
  const { checks, steps, health } = data;
  if (doneItems(checks, day).includes(item)) return 1;
  if (item === 'steps' && steps[day]) return Math.min(steps[day].steps / steps[day].goal, 1);
  if (item === 'sleep') return Math.min((health[day]?.sleepHours ?? 0) / SLEEP_GOAL_HOURS, 1);
  if (item === 'water') return Math.min(waterOf(data, day) / data.waterGoal, 1);
  return 0;
}

// What was really done, next to what was planned.
export function didText(data: Data, day: string, item: ItemId): string {
  const { checks, steps, health } = data;
  if (item === 'steps' && steps[day]) return `${number(steps[day].steps)} of ${number(steps[day].goal)} steps`;
  if (item === 'sleep' && health[day]?.sleepHours) return `Slept ${hoursText(health[day].sleepHours)}`;
  if (item === 'water' && waterOf(data, day)) return `Drank ${litres(waterOf(data, day))}`;
  if (isRestItem(day, item)) return 'Rested';
  return doneItems(checks, day).includes(item) ? 'Done' : 'Not done';
}

export type Column = { label: string; spoken: string; days: string[] };

const shortDate = (day: string) => toDate(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

export function lastDays(today: string): Column[] {
  return [-6, -5, -4, -3, -2, -1, 0].map((offset) => {
    const day = addDays(today, offset);
    const label = toDate(day).toLocaleDateString('en-GB', { weekday: 'short' });
    return { label, spoken: shortDate(day), days: [day] };
  });
}

export function lastWeeks(today: string): Column[] {
  return [-6, -5, -4, -3, -2, -1, 0].map((offset) => {
    const start = addDays(today, offset * 7 - 6);
    const days = [0, 1, 2, 3, 4, 5, 6].map((extra) => addDays(start, extra));
    return { label: shortDate(start), spoken: `the week from ${shortDate(start)}`, days };
  });
}

// One row for each item, one value for each column. null means those days were not tracked yet.
export function progressGrid(data: Data, columns: Column[]): (number | null)[][] {
  const first = firstDay(data);
  return ITEM_IDS.map((item) =>
    columns.map(({ days }) =>
      average(days.filter((day) => first && day >= first).map((day) => progressOf(data, day, item))),
    ),
  );
}

export function average(values: (number | null)[]): number | null {
  const known = values.filter((value) => value !== null);
  return known.length ? known.reduce((sum, value) => sum + value, 0) / known.length : null;
}

export type Month = { cells: (string | null)[]; name: string; counted: number; tracked: number; km: number };

// The first day of the month before or after the one this day is in.
export const nextMonth = (day: string, months: -1 | 1) =>
  `${addDays(`${day.slice(0, 7)}-01`, months < 0 ? -1 : 31).slice(0, 7)}-01`;

// The month around a day, with empty cells so that every week starts on Monday.
export function monthOf(data: Data, day: string, today: string): Month {
  const month = day.slice(0, 7);
  const days: string[] = [];
  for (let next = `${month}-01`; next.startsWith(month); next = addDays(next, 1)) days.push(next);
  const first = firstDay(data);
  const tracked = days.filter((d) => first && d >= first && d <= today);
  return {
    cells: [...Array((toDate(days[0]).getDay() + 6) % 7).fill(null), ...days],
    name: toDate(day).toLocaleDateString('en-GB', { month: 'long' }),
    counted: tracked.filter((d) => dayCounts(data.checks, d)).length,
    tracked: tracked.length,
    km: days.reduce((sum, d) => sum + (data.steps[d]?.meters ?? 0), 0) / 1000,
  };
}
