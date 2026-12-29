import { isItemId, type Checks } from './checklist.ts';
import { isDay } from './days.ts';

export type Backup = { app: 'beast-mode'; version: 1; createdAt: string; checks: Checks };

export function makeBackup(checks: Checks, now: Date): string {
  const backup: Backup = { app: 'beast-mode', version: 1, createdAt: now.toISOString(), checks };
  return JSON.stringify(backup, null, 2);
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
  if (data.version !== 1) throw new Error('This backup is from a newer version of the app. Update the app first.');

  const { checks, createdAt } = data;
  const valid =
    typeof createdAt === 'string' &&
    !Number.isNaN(Date.parse(createdAt)) &&
    typeof checks === 'object' &&
    checks !== null &&
    !Array.isArray(checks) &&
    Object.entries(checks).every(([day, items]) => isDay(day) && Array.isArray(items) && items.every(isItemId));
  if (!valid) throw new Error('This backup file is damaged, so nothing was changed.');
  return data as Backup;
}
