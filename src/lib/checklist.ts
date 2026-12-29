import { addDays, isSunday } from './days.ts';

export const ITEM_IDS = ['workout', 'steps', 'water', 'protein', 'meals', 'stretching', 'sleep'] as const;
export type ItemId = (typeof ITEM_IDS)[number];

// What was ticked, by day. Days with nothing ticked are missing.
export type Checks = Record<string, ItemId[]>;

export const isItemId = (value: unknown): value is ItemId => ITEM_IDS.includes(value as ItemId);

// Sunday is the rest day, so resting counts as that day's workout.
export const isRestItem = (day: string, item: ItemId) => item === 'workout' && isSunday(day);

export function doneItems(checks: Checks, day: string): ItemId[] {
  return ITEM_IDS.filter((item) => isRestItem(day, item) || checks[day]?.includes(item));
}

const DAY_GOAL = 0.8;
export const ITEMS_NEEDED = Math.ceil(ITEM_IDS.length * DAY_GOAL);

export const dayCounts = (checks: Checks, day: string) => doneItems(checks, day).length >= ITEMS_NEEDED;

// Days in a row that count. Today adds to the streak once it counts, but never breaks it before it is over.
export function currentStreak(checks: Checks, today: string): number {
  let streak = dayCounts(checks, today) ? 1 : 0;
  for (let day = addDays(today, -1); dayCounts(checks, day); day = addDays(day, -1)) streak += 1;
  return streak;
}
