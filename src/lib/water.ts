import type { Health } from './health.ts';

// What was tapped, by day: one number in millilitres for each drink.
export type Water = Record<string, number[]>;

export const WATER_GOAL = { start: 2000, min: 1000, max: 4000, change: 250 };
export const DRINKS = [250, 500] as const;

export const isWaterGoal = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= WATER_GOAL.min && (value as number) <= WATER_GOAL.max;
export const isDrink = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) > 0 && (value as number) <= 2000;

// Drinks tapped here, plus drinks logged in another app that shares them with Apple Health.
export const waterOf = ({ water, health }: { water: Water; health: Health }, day: string): number =>
  (water[day] ?? []).reduce((sum, ml) => sum + ml, 0) + (health[day]?.waterMl ?? 0);

export const litres = (ml: number) => `${Number((ml / 1000).toFixed(2))} L`;
