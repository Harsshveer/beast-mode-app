import { addDays } from './days.ts';
import type { Health, HealthKind } from './health.ts';

// How the user says they feel: 1 calm, 2 okay, 3 stressed.
export type Feel = 1 | 2 | 3;
export type Feels = Record<string, Feel>;
export const isFeel = (value: unknown): value is Feel => value === 1 || value === 2 || value === 3;

export const LEVELS = ['Low', 'Usual', 'Raised', 'High'] as const;
export type Level = (typeof LEVELS)[number];
export const DAYS_NEEDED = 5;
const DAYS_BACK = 30;

export type Stress =
  // `place` is the spot on the meter, from 0 to 1, with a quarter for each level.
  { level: Level; place: number; day: string } | { level: null; known: number };

const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
const spread = (values: number[]) => Math.sqrt(mean(values.map((value) => (value - mean(values)) ** 2)));

// An estimate, not the ring's own score, which never reaches Apple Health. Stress tends to lower the heart rate
// variability and raise the resting heart rate, so today is compared with this person's own usual days.
export function stressOf(health: Health, today: string): Stress {
  const past = (day: string, kind: HealthKind) =>
    Array.from({ length: DAYS_BACK }, (_, back) => health[addDays(day, -back - 1)]?.[kind]).filter(
      (value) => value !== undefined,
    );
  const day = [today, addDays(today, -1)].find((d) => health[d]?.hrvMs !== undefined);
  const usual = past(day ?? addDays(today, 1), 'hrvMs').map(Math.log);
  if (!day || usual.length < DAYS_NEEDED) return { level: null, known: Math.min(usual.length, DAYS_NEEDED) };

  // The smallest spread keeps a few very equal days from turning a tiny change into a big one.
  const signs = [(mean(usual) - Math.log(health[day].hrvMs!)) / Math.max(spread(usual), 0.12)];
  const resting = health[day].restingHeartRate;
  const usualResting = past(day, 'restingHeartRate');
  if (resting !== undefined && usualResting.length >= DAYS_NEEDED) {
    signs.push((resting - mean(usualResting)) / Math.max(spread(usualResting), 2.5));
  }
  const place = Math.min(Math.max((mean(signs) + 1.5) / 4, 0.02), 0.98);
  return { level: LEVELS[Math.floor(place * LEVELS.length)], place, day };
}
