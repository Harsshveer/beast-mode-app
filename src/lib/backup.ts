import { isItemId, type Checks } from './checklist.ts';
import { isDay } from './days.ts';
import type { Data } from './db.ts';
import { isStepGoal, type StepDay, type Steps } from './steps.ts';

// Version 1 had only the checklist. Version 2 added steps.
export type Backup = { app: 'beast-mode'; version: 1 | 2; createdAt: string; checks: Checks; steps?: Steps; stepGoal?: number };

export function makeBackup({ checks, steps, stepGoal }: Data, now: Date): string {
  const backup: Backup = { app: 'beast-mode', version: 2, createdAt: now.toISOString(), checks, steps, stepGoal };
  return JSON.stringify(backup, null, 2);
}

const isRecordOf = (value: unknown, isEntry: (entry: unknown) => boolean) =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  Object.entries(value).every(([day, entry]) => isDay(day) && isEntry(entry));

const isItemList = (value: unknown) => Array.isArray(value) && value.every(isItemId);

function isStepDay(value: unknown): boolean {
  if (typeof value !== 'object' || value === null) return false;
  const { steps, meters, goal } = value as Partial<StepDay>;
  return (
    Number.isInteger(steps) && steps! >= 0 && (meters === null || (Number.isFinite(meters) && meters! >= 0)) && isStepGoal(goal)
  );
}

// Checks the whole file before anything on the phone is replaced.
export function readBackup(text: string): Backup {
  let data: Partial<Backup> | null;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('This file is not a Beast Mode backup.');
  }
  if (data?.app !== 'beast-mode') throw new Error('This file is not a Beast Mode backup.');
  if (data.version !== 1 && data.version !== 2) {
    throw new Error('This backup is from a newer version of the app. Update the app first.');
  }

  const { version, checks, createdAt, steps, stepGoal } = data;
  const valid =
    typeof createdAt === 'string' &&
    !Number.isNaN(Date.parse(createdAt)) &&
    isRecordOf(checks, isItemList) &&
    (version === 1 || (isRecordOf(steps, isStepDay) && isStepGoal(stepGoal)));
  if (!valid) throw new Error('This backup file is damaged, so nothing was changed.');
  return version === 1 ? { app: 'beast-mode', version, createdAt, checks: checks! } : (data as Backup);
}
