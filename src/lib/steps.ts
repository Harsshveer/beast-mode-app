import { addDays, toDate } from './days.ts';

export type StepDay = { steps: number; meters: number | null; goal: number };
export type Steps = Record<string, StepDay>;
export type StepReading = { day: string; steps: number; meters: number | null };

export const STEP_GOAL = { start: 8000, min: 2000, max: 20000, change: 500 };

export const isStepGoal = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= STEP_GOAL.min && (value as number) <= STEP_GOAL.max;

export const reachedStepGoal = (entry: StepDay | undefined) => !!entry && entry.steps >= entry.goal;

// The iPhone keeps about 7 days of steps, so these are the days that can still be read.
export const readableDays = (today: string) => [-6, -5, -4, -3, -2, -1, 0].map((offset) => addDays(today, offset));

const midnight = (day: string) => new Date(toDate(day).setHours(0, 0, 0, 0));

export const dayRange = (day: string): [start: Date, end: Date] => [midnight(day), midnight(addDays(day, 1))];
