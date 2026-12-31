import { isItemId, type Checks } from './checklist.ts';
import { isDay } from './days.ts';
import type { FullData } from './db.ts';
import { isHealthValue } from './health.ts';
import { isPlace } from './journey.ts';
import { isExercise, isMonday, isPlanWeek, type Plan } from './plan.ts';
import { isRun } from './run.ts';
import { isNight } from './sleep.ts';
import { isStepGoal, type StepDay } from './steps.ts';
import { isFeel } from './stress.ts';
import { isDrink, isWaterGoal } from './water.ts';

// Version 1 had only the checklist. Version 2 added steps, version 3 Apple Health, version 4 more kinds of it,
// version 5 water, how the day felt, and the user's own place, version 6 runs with their maps,
// version 7 the workout plan, version 8 the nights piece by piece.
export type Backup = {
  app: 'beast-mode';
  version: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  createdAt: string;
  checks: Checks;
} & Partial<FullData>;

export function makeBackup(data: FullData, now: Date): string {
  const backup: Backup = {
    app: 'beast-mode',
    version: 8,
    createdAt: now.toISOString(),
    ...data,
  };
  return JSON.stringify(backup);
}

const isRecordOf = (value: unknown, isEntry: (entry: unknown) => boolean) =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  Object.entries(value).every(([day, entry]) => isDay(day) && isEntry(entry));

const isDrinkList = (value: unknown) => Array.isArray(value) && value.every(isDrink);
const isItemList = (value: unknown) => Array.isArray(value) && value.every(isItemId);

function isStepDay(value: unknown): boolean {
  if (typeof value !== 'object' || value === null) return false;
  const { steps, meters, goal } = value as Partial<StepDay>;
  return (
    Number.isInteger(steps) &&
    steps! >= 0 &&
    (meters === null || (Number.isFinite(meters) && meters! >= 0)) &&
    isStepGoal(goal)
  );
}

const isHealthDay = (value: unknown) =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  Object.entries(value).every(([kind, amount]) => isHealthValue(kind, amount));

function isPlan(value: unknown): value is Plan {
  const plan = value as Partial<Plan> | null | undefined;
  return (
    isRecordOf(plan?.weeks, isPlanWeek) &&
    Object.keys(plan!.weeks!).every(isMonday) &&
    isRecordOf(plan?.done, (list) => Array.isArray(list) && list.every(isExercise))
  );
}

// Checks the whole file before anything on the phone is replaced.
export function readBackup(text: string): Backup {
  let data: Partial<Backup> | null;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('This file is not a backup of this app.');
  }
  if (data?.app !== 'beast-mode') throw new Error('This file is not a backup of this app.');
  if (![1, 2, 3, 4, 5, 6, 7, 8].includes(data.version as number)) {
    throw new Error('This backup is from a newer version of the app. Update the app first.');
  }

  const { app, version = 1, checks, createdAt, steps, stepGoal, health } = data;
  const { water, waterGoal, feels, place, runs, plan, nights } = data;
  const valid =
    typeof createdAt === 'string' &&
    !Number.isNaN(Date.parse(createdAt)) &&
    isRecordOf(checks, isItemList) &&
    (version === 1 || (isRecordOf(steps, isStepDay) && isStepGoal(stepGoal))) &&
    (version < 3 || isRecordOf(health, isHealthDay)) &&
    (version < 5 ||
      (isRecordOf(water, isDrinkList) &&
        isWaterGoal(waterGoal) &&
        isRecordOf(feels, isFeel) &&
        (place === null || isPlace(place)))) &&
    (version < 6 || (Array.isArray(runs) && runs.every(isRun))) &&
    (version < 7 || isPlan(plan)) &&
    (version < 8 || isRecordOf(nights, isNight));
  if (!valid) throw new Error('This backup file is damaged, so nothing was changed.');
  return {
    app,
    version,
    createdAt,
    checks: checks!,
    ...(version >= 2 && { steps, stepGoal }),
    ...(version >= 3 && { health }),
    ...(version >= 5 && { water, waterGoal, feels, place }),
    ...(version >= 6 && { runs }),
    ...(version >= 7 && { plan }),
    ...(version >= 8 && { nights }),
  };
}
