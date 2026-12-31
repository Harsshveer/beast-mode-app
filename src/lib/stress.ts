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

export const meanOf = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
export const spreadOf = (values: number[]) => Math.sqrt(meanOf(values.map((value) => (value - meanOf(values)) ** 2)));

// What was measured on the days before this one.
export const usualDays = (health: Health, day: string, kind: HealthKind): number[] =>
  Array.from({ length: DAYS_BACK }, (_, back) => health[addDays(day, -back - 1)]?.[kind]).filter(
    (value) => value !== undefined,
  );

// An estimate, not the ring's own score, which never reaches Apple Health. Stress tends to lower the heart rate
// variability and raise the resting heart rate, so today is compared with this person's own usual days.
export function stressOf(health: Health, today: string): Stress {
  const day = [today, addDays(today, -1)].find((d) => health[d]?.hrvMs !== undefined);
  const usual = usualDays(health, day ?? addDays(today, 1), 'hrvMs').map(Math.log);
  if (!day || usual.length < DAYS_NEEDED) return { level: null, known: Math.min(usual.length, DAYS_NEEDED) };

  // The smallest spread keeps a few very equal days from turning a tiny change into a big one.
  const signs = [(meanOf(usual) - Math.log(health[day].hrvMs!)) / Math.max(spreadOf(usual), 0.12)];
  const resting = health[day].restingHeartRate;
  const usualResting = usualDays(health, day, 'restingHeartRate');
  if (resting !== undefined && usualResting.length >= DAYS_NEEDED) {
    signs.push((resting - meanOf(usualResting)) / Math.max(spreadOf(usualResting), 2.5));
  }
  const place = Math.min(Math.max((meanOf(signs) + 1.5) / 4, 0.02), 0.98);
  return { level: LEVELS[Math.floor(place * LEVELS.length)], place, day };
}
