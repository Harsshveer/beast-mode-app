import { addDays, isDay, toDay } from './days.ts';
import { joinParts, stageOf, timeIn, type Beat, type Nights, type SleepPart, type Stage } from './sleep.ts';
import type { StepReading } from './steps.ts';

// What our shortcut can bring from Apple Health, with the smallest and largest value we believe.
// Steps go to the step counter instead. A smart ring gets here through its own app, which writes to Apple Health.
const RANGE = {
  activeKcal: [0.01, 20000],
  sleepHours: [0.01, 24],
  deepHours: [0.01, 24],
  lightHours: [0.01, 24],
  remHours: [0.01, 24],
  heartRate: [20, 260],
  heartRateMin: [20, 260],
  heartRateMax: [20, 260],
  restingHeartRate: [20, 200],
  hrvMs: [1, 500],
  oxygen: [50, 100],
  breathing: [3, 80],
  temperatureC: [25, 45],
  vo2max: [5, 100],
  systolic: [50, 260],
  diastolic: [30, 200],
  weightKg: [0.01, 400],
  waterMl: [1, 20000],
  foodKcal: [1, 20000],
} as const;
export type HealthKind = keyof typeof RANGE;
export const HEALTH_KINDS = Object.keys(RANGE) as HealthKind[];
// These build up during a day or a night. For all others the newest value is the right one.
export const TOTALS: HealthKind[] = [
  'activeKcal',
  'sleepHours',
  'deepHours',
  'lightHours',
  'remHours',
  'waterMl',
  'foodKcal',
];
export type HealthDay = Partial<Record<HealthKind, number>>;
export type Health = Record<string, HealthDay>;
export type HealthReading = { day: string; kind: HealthKind; value: number };
export type HealthImport = {
  steps: StepReading[];
  health: HealthReading[];
  nights?: Nights;
  // How many values came for each kind the shortcut asked for. UNREADABLE when they do not fit together.
  arrived?: Record<string, number>;
  // Sent by the shortcut that opens the ring's app first.
  ring?: boolean;
};
export const UNREADABLE = -1;
export const STAGE_KINDS = { deep: 'deepHours', light: 'lightHours', rem: 'remHours' } as const;

export const SLEEP_GOAL_HOURS = 8;
export const sleptEnough = (entry: HealthDay | undefined) => (entry?.sleepHours ?? 0) >= SLEEP_GOAL_HOURS;

export const isHealthValue = (kind: string, value: unknown): boolean =>
  Object.hasOwn(RANGE, kind) &&
  typeof value === 'number' &&
  value >= RANGE[kind as HealthKind][0] &&
  value <= RANGE[kind as HealthKind][1];

// Measured now and then, so one line can hold many values with spaces between them.
// The unit is not sent with a list, so the size of the number shows which of the common units it is.
const MEASURED: Record<string, { kind: HealthKind; digits: number; convert?: (value: number) => number }> = {
  heart: { kind: 'heartRate', digits: 0 },
  resting: { kind: 'restingHeartRate', digits: 0 },
  hrv: {
    kind: 'hrvMs',
    digits: 0,
    convert: (value) => (value < 1 ? value * 1000 : value),
  },
  oxygen: {
    kind: 'oxygen',
    digits: 0,
    convert: (value) => (value <= 1 ? value * 100 : value),
  },
  breathing: { kind: 'breathing', digits: 1 },
  temperature: {
    kind: 'temperatureC',
    digits: 1,
    convert: (value) => (value > 60 ? (value - 32) / 1.8 : value),
  },
  vo2: { kind: 'vo2max', digits: 1 },
  systolic: { kind: 'systolic', digits: 0 },
  diastolic: { kind: 'diastolic', digits: 0 },
};

const ENERGY = { kcal: 1, cal: 1, kj: 1 / 4.184 };
const UNITS: Record<string, Record<string, number>> = {
  distance: { km: 1000, m: 1, mi: 1609.344 },
  energy: ENERGY,
  food: ENERGY,
  water: { ml: 1, l: 1000, 'fl oz': 29.5735, 'fl oz us': 29.5735 },
  weight: { kg: 1, g: 0.001, lb: 0.45359237, lbs: 0.45359237, st: 6.35029318 },
};

// Kinds with one value for a day, and how many digits to keep.
const DAILY: Record<string, { kind: HealthKind; digits: number }> = {
  energy: { kind: 'activeKcal', digits: 0 },
  food: { kind: 'foodKcal', digits: 0 },
  water: { kind: 'waterMl', digits: 0 },
  weight: { kind: 'weightKg', digits: 1 },
};

// Measured many times a day.
const CUT_SHORT = new Set(['heart', 'hrv', 'oxygen', 'breathing', 'temperature']);

const HOUR = 3600000;
const HEALTH_URL = /^beastmode:\/\/\/?health\?(from=ring&)?d=(.*)$/s;

export const isHealthUrl = (url: string) => HEALTH_URL.test(url);

type Line = [kind: string, start: string, end: string, value: string, unit: string];

// Daily totals come as one line per value: kind, start, end, value, unit, with tabs between them.
// Long lists come as whole columns, because that is much faster in a shortcut: "@sleep", then all starts,
// "@@", all values, "@@", all ends. A list that has only its name means that Apple Health has none.
function linesOf(text: string): { lines: Line[]; lists: Set<string>; arrived: Record<string, number> } {
  const lines: Line[] = [];
  const arrived: Record<string, number> = {};
  const blocks: { kind: string; columns: string[][] }[] = [];
  let block: (typeof blocks)[number] | null = null;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (line.startsWith('@@')) block?.columns.push([]);
    else if (line.startsWith('@')) blocks.push((block = { kind: line.slice(1), columns: [[]] }));
    else if (line.includes('\t')) {
      const [kind, start = '', end = '', value = '', unit = ''] = line.split('\t');
      arrived[kind] = (arrived[kind] ?? 0) + 1;
      lines.push([kind, start, end, value, unit]);
    } else if (line) block?.columns.at(-1)!.push(line);
  }
  for (const { kind, columns } of blocks) {
    const [starts, values = [], ends] = columns;
    const fits = starts.length === values.length && (!ends || ends.length === starts.length);
    arrived[kind] = fits ? starts.length : UNREADABLE;
    if (fits) starts.forEach((start, i) => lines.push([kind, start, ends?.[i] ?? '', values[i], '']));
  }
  return { lines, lists: new Set(blocks.map(({ kind }) => kind)), arrived };
}

// Lines that make no sense are skipped, so one odd value never stops the rest.
export function readHealthUrl(url: string): HealthImport {
  const steps = new Map<string, number>();
  const meters = new Map<string, number>();
  const readings: HealthReading[] = [];
  // Per day and kind: the parts of a night, and the measured values.
  const slept = new Map<string, SleepPart[]>();
  const beats: Beat[] = [];
  const measured = new Map<string, Partial<Record<HealthKind, number[]>>>();

  const { lines, lists, arrived } = linesOf(decodeURIComponent(url.match(HEALTH_URL)?.[2] ?? ''));
  for (const [kind, startText, endText, valueText, unitText] of lines) {
    const day = startText.slice(0, 10);
    if (!isDay(day)) continue;

    if (kind === 'sleep') {
      const start = Date.parse(startText);
      const end = Date.parse(endText);
      if (!(end > start) || end - start > 24 * HOUR) continue;
      // Sleep that starts after 6 pm belongs to the next morning.
      const morning = toDay(new Date(start + 6 * HOUR));
      slept.set(morning, [...(slept.get(morning) ?? []), [start, end, stageOf(valueText)]]);
      continue;
    }

    const measure = MEASURED[kind];
    if (measure) {
      const values = valueText
        .split(/\s+/)
        .map(Number)
        .map(measure.convert ?? ((value) => value))
        .filter((value) => isHealthValue(measure.kind, value));
      const entry = measured.get(day) ?? {};
      measured.set(day, entry);
      (entry[measure.kind] ??= []).push(...values);
      const at = Date.parse(startText);
      if (kind === 'heart' && lists.has(kind) && values.length === 1 && at) beats.push([at, Math.round(values[0])]);
      continue;
    }

    const value = Number(valueText.replace(/[,\s]/g, ''));
    if (!(value > 0)) continue;
    const factor = UNITS[kind]?.[unitText.trim().toLowerCase().replace('_', ' ')];
    if (kind === 'steps' && value < 200000) steps.set(day, Math.round(value));
    else if (kind === 'distance' && factor) meters.set(day, value * factor);
    else if (DAILY[kind] && factor) {
      readings.push({ day, kind: DAILY[kind].kind, value: round(value * factor, DAILY[kind].digits) });
    }
  }

  beats.sort((a, b) => a[0] - b[0]);
  const nights: Nights = {};
  for (const [day, all] of slept) {
    const parts = joinParts(all);
    const hours = (stage?: Stage) => round(timeIn(parts, stage) / HOUR, 2);
    if (!hours()) continue;
    const [from, to] = [parts[0][0], parts.at(-1)![1]];
    nights[day] = { parts, beats: beats.filter(([at]) => at >= from && at <= to) };
    readings.push({ day, kind: 'sleepHours', value: hours() });
    for (const [stage, kind] of Object.entries(STAGE_KINDS)) {
      if (hours(stage as Stage)) readings.push({ day, kind, value: hours(stage as Stage) });
    }
  }
  for (const [name, { kind, digits }] of Object.entries(MEASURED)) {
    const days = [...measured.keys()].filter((day) => measured.get(day)![kind]?.length).sort();
    // A list starts in the middle of its first day, so that day would get a wrong average.
    for (const day of lists.has(name) && days.length > 1 && CUT_SHORT.has(name) ? days.slice(1) : days) {
      const values = measured.get(day)![kind]!;
      readings.push({
        day,
        kind,
        value: round(values.reduce((sum, value) => sum + value, 0) / values.length, digits),
      });
      if (kind !== 'heartRate') continue;
      readings.push({
        day,
        kind: 'heartRateMin',
        value: Math.round(Math.min(...values)),
      });
      readings.push({
        day,
        kind: 'heartRateMax',
        value: Math.round(Math.max(...values)),
      });
    }
  }
  return {
    steps: [...steps].map(([day, count]) => ({
      day,
      steps: count,
      meters: meters.get(day) ?? null,
    })),
    health: readings.filter(({ kind, value }) => isHealthValue(kind, value)),
    nights,
    arrived,
    ...(url.match(HEALTH_URL)?.[1] && { ring: true }),
  };
}

const round = (value: number, digits: number) => Number(value.toFixed(digits));

export function hoursText(hours: number): string {
  const minutes = Math.round(hours * 60);
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

export type Latest = { day: string; entry: HealthDay };

// The newest day of the last week that has this kind. Older values would look like news, so they are left out.
export function latestWith(health: Health, kind: HealthKind, today: string): Latest | null {
  for (let back = 0; back < 7; back += 1) {
    const day = addDays(today, -back);
    if (health[day]?.[kind] !== undefined) return { day, entry: health[day] };
  }
  return null;
}
