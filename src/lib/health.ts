import { isDay, toDay } from './days.ts';
import type { StepReading } from './steps.ts';

// What the "Beast Mode Health" shortcut can bring from Apple Health. Steps go to the step counter instead.
export const HEALTH_KINDS = ['activeKcal', 'sleepHours', 'weightKg'] as const;
export type HealthKind = (typeof HEALTH_KINDS)[number];
export type HealthDay = Partial<Record<HealthKind, number>>;
export type Health = Record<string, HealthDay>;
export type HealthReading = { day: string; kind: HealthKind; value: number };
export type HealthImport = { steps: StepReading[]; health: HealthReading[] };

export const SLEEP_GOAL_HOURS = 8;
export const sleptEnough = (entry: HealthDay | undefined) => (entry?.sleepHours ?? 0) >= SLEEP_GOAL_HOURS;

const MOST: Record<HealthKind, number> = { activeKcal: 20000, sleepHours: 24, weightKg: 400 };
export const isHealthValue = (kind: string, value: unknown): boolean =>
  HEALTH_KINDS.includes(kind as HealthKind) &&
  typeof value === 'number' &&
  value > 0 &&
  value <= MOST[kind as HealthKind];

const UNITS: Record<string, Record<string, number>> = {
  distance: { km: 1000, m: 1, mi: 1609.344 },
  energy: { kcal: 1, cal: 1, kj: 1 / 4.184 },
  weight: { kg: 1, g: 0.001, lb: 0.45359237, lbs: 0.45359237, st: 6.35029318 },
};

const HOUR = 3600000;
const HEALTH_URL = /^beastmode:\/\/\/?health\?d=(.*)$/s;

export const isHealthUrl = (url: string) => HEALTH_URL.test(url);

// One line per value from the shortcut: kind, start, end, value, unit, with tabs between them.
// Lines that make no sense are skipped, so one odd value never stops the rest.
export function readHealthUrl(url: string): HealthImport {
  const steps = new Map<string, number>();
  const meters = new Map<string, number>();
  const readings: HealthReading[] = [];
  const nights = new Map<string, [number, number][]>();

  for (const line of decodeURIComponent(url.match(HEALTH_URL)?.[1] ?? '').split('\n')) {
    const [kind, startText = '', endText = '', valueText = '', unitText = ''] = line.trim().split('\t');
    const day = startText.slice(0, 10);
    if (!isDay(day)) continue;

    if (kind === 'sleep') {
      const start = Date.parse(startText);
      const end = Date.parse(endText);
      const asleep = !/bed|awake/i.test(valueText);
      if (!asleep || !(end > start) || end - start > 24 * HOUR) continue;
      // Sleep that starts after 6 pm belongs to the next morning.
      const morning = toDay(new Date(start + 6 * HOUR));
      nights.set(morning, [...(nights.get(morning) ?? []), [start, end]]);
      continue;
    }

    const value = Number(valueText.replace(/[,\s]/g, ''));
    if (!(value > 0)) continue;
    const factor = UNITS[kind]?.[unitText.trim().toLowerCase()];
    if (kind === 'steps' && value < 200000) steps.set(day, Math.round(value));
    else if (kind === 'distance' && factor) meters.set(day, value * factor);
    else if (kind === 'energy' && factor) readings.push({ day, kind: 'activeKcal', value: Math.round(value * factor) });
    else if (kind === 'weight' && factor) readings.push({ day, kind: 'weightKg', value: round(value * factor, 1) });
  }

  for (const [day, parts] of nights)
    readings.push({ day, kind: 'sleepHours', value: round(joinedTime(parts) / HOUR, 2) });
  return {
    steps: [...steps].map(([day, count]) => ({ day, steps: count, meters: meters.get(day) ?? null })),
    health: readings.filter(({ kind, value }) => isHealthValue(kind, value)),
  };
}

const round = (value: number, digits: number) => Number(value.toFixed(digits));

// The iPhone and a watch can both save the same night, so overlapping parts count once.
function joinedTime(parts: [number, number][]): number {
  let total = 0;
  let reached = 0;
  for (const [start, end] of parts.sort((a, b) => a[0] - b[0])) {
    total += Math.max(0, end - Math.max(start, reached));
    reached = Math.max(reached, end);
  }
  return total;
}

export function hoursText(hours: number): string {
  const minutes = Math.round(hours * 60);
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}
