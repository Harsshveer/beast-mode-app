// One night, piece by piece: when each kind of sleep was, and the heart rate during it.
// Times are in milliseconds.
export const STAGES = ['bed', 'asleep', 'awake', 'light', 'rem', 'deep'] as const;
export type Stage = (typeof STAGES)[number];
export type SleepPart = [start: number, end: number, stage: Stage];
export type Beat = [at: number, bpm: number];
export type Night = { parts: SleepPart[]; beats: Beat[] };
export type Nights = Record<string, Night>;

const MINUTE = 60000;
const HOUR = 60 * MINUTE;
// A longer break than this makes two sleeps of one night, like a nap in the afternoon.
const BREAK = 90 * MINUTE;

const isAsleep = (stage: Stage) => stage !== 'bed' && stage !== 'awake';

// The words Apple's Shortcuts uses, like "In Bed", "Asleep Core" or only "Core".
export function stageOf(word: string): Stage {
  if (/bed/i.test(word)) return 'bed';
  if (/awake/i.test(word)) return 'awake';
  if (/deep/i.test(word)) return 'deep';
  if (/\brem\b/i.test(word)) return 'rem';
  if (/core|light/i.test(word)) return 'light';
  return 'asleep';
}

// An iPhone, a ring and a watch can all save the same night. At each moment only the most exact one counts:
// the order of STAGES goes from the least to the most exact.
export function joinParts(parts: SleepPart[]): SleepPart[] {
  const valid = parts.filter(([start, end]) => end > start);
  const times = [...new Set(valid.flatMap(([start, end]) => [start, end]))].sort((a, b) => a - b);
  const joined: SleepPart[] = [];
  for (let i = 1; i < times.length; i += 1) {
    const [from, to] = [times[i - 1], times[i]];
    let best = -1;
    for (const [start, end, stage] of valid) {
      if (start <= from && end >= to) best = Math.max(best, STAGES.indexOf(stage));
    }
    if (best < 0) continue;
    const last = joined.at(-1);
    if (last && last[1] === from && last[2] === STAGES[best]) last[1] = to;
    else joined.push([from, to, STAGES[best]]);
  }
  return joined;
}

export function timeIn(parts: SleepPart[], stage?: Stage): number {
  return parts
    .filter(([, , one]) => (stage ? one === stage : isAsleep(one)))
    .reduce((sum, [start, end]) => sum + end - start, 0);
}

export type NightFacts = {
  // The main sleep, from lying down to getting up. Without "in bed" data these are the sleep itself.
  parts: SleepPart[];
  from: number;
  to: number;
  fellAsleep: number;
  wokeUp: number;
  asleep: number;
  awake: number;
  // Asleep out of the time in bed, from 0 to 1.
  share: number;
  wakeUps: number;
  // Sleep without waking up.
  longest: number;
  stages: { stage: Stage; time: number; share: number; blocks: number; longest: SleepPart }[];
  staged: boolean;
  naps: SleepPart[];
  heart: { average: number; lowest: Beat } | null;
};

export function nightFacts(night: Night | undefined): NightFacts | null {
  const sleeping = night?.parts.filter(([, , stage]) => isAsleep(stage)) ?? [];
  if (!night || !sleeping.length) return null;

  const groups: SleepPart[][] = [];
  for (const part of sleeping) {
    const group = groups.at(-1);
    if (group && part[0] - group.at(-1)![1] <= BREAK) group.push(part);
    else groups.push([part]);
  }
  const main = groups.reduce((best, group) => (timeIn(group) > timeIn(best) ? group : best));
  const [fellAsleep, wokeUp] = [main[0][0], main.at(-1)![1]];

  // Lying awake just before and after belongs to the night too.
  let [from, to] = [fellAsleep, wokeUp];
  for (const [start, end] of night.parts.toReversed()) if (end === from || (start < from && end > from)) from = start;
  for (const [start, end] of night.parts) if (start === to || (start < to && end > to)) to = end;
  const parts = night.parts.filter(([start, end]) => start >= from && end <= to);

  const asleep = timeIn(main);
  const between = parts.filter(([start, end, stage]) => !isAsleep(stage) && start >= fellAsleep && end <= wokeUp);
  const wakes = between.filter(([start, end]) => end - start >= MINUTE);
  let longest = 0;
  let run = 0;
  for (const [start, end, stage] of parts) {
    if (isAsleep(stage)) run += end - start;
    else if (end - start >= MINUTE) run = 0;
    longest = Math.max(longest, run);
  }

  const stages = (['deep', 'rem', 'light', 'asleep'] as const).flatMap((stage) => {
    const blocks = main.filter(([, , one]) => one === stage);
    if (!blocks.length) return [];
    const time = timeIn(blocks);
    const best = blocks.reduce((a, b) => (b[1] - b[0] > a[1] - a[0] ? b : a));
    return [{ stage, time, share: time / asleep, blocks: blocks.length, longest: best }];
  });
  const beats = night.beats.filter(([at]) => at >= fellAsleep && at <= wokeUp);
  return {
    parts,
    from,
    to,
    fellAsleep,
    wokeUp,
    asleep,
    awake: between.reduce((sum, [start, end]) => sum + end - start, 0),
    share: asleep / (to - from),
    wakeUps: wakes.length,
    longest,
    stages,
    staged: stages.some(({ stage }) => stage !== 'asleep'),
    naps: groups
      .filter((group) => group !== main)
      .map((group) => [group[0][0], group.at(-1)![1], 'asleep'] satisfies SleepPart),
    heart: beats.length
      ? {
          average: Math.round(beats.reduce((sum, [, bpm]) => sum + bpm, 0) / beats.length),
          lowest: beats.reduce((a, b) => (b[1] < a[1] ? b : a)),
        }
      : null,
  };
}

const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
// Minutes after 18:00, so that 23:50 and 00:10 are close to each other.
const evening = (time: number) => {
  const date = new Date(time);
  return (date.getHours() * 60 + date.getMinutes() + 6 * 60) % (24 * 60);
};
const fromEvening = (minutes: number) => {
  const all = (Math.round(minutes) + 18 * 60) % (24 * 60);
  return `${String(Math.floor(all / 60)).padStart(2, '0')}:${String(all % 60).padStart(2, '0')}`;
};

export type SleepHabits = {
  nights: number;
  average: number;
  bedtime: string;
  wakeTime: string;
  // Minutes between the earliest and the latest time of falling asleep.
  spread: number;
  // Hours missing to the goal, over the nights that are known.
  missing: number;
  // When to be asleep to reach the goal with the usual time of getting up.
  sleepBy: string;
};

export function sleepHabits(nights: Nights, days: string[], goalHours: number): SleepHabits | null {
  const known = days.flatMap((day) => nightFacts(nights[day]) ?? []);
  if (!known.length) return null;
  const starts = known.map(({ fellAsleep }) => evening(fellAsleep));
  const ends = known.map(({ wokeUp }) => evening(wokeUp));
  const slept = known.map(({ asleep, naps }) => (asleep + timeIn(naps)) / HOUR);
  return {
    nights: known.length,
    average: mean(slept),
    bedtime: fromEvening(mean(starts)),
    wakeTime: fromEvening(mean(ends)),
    spread: Math.max(...starts) - Math.min(...starts),
    missing: slept.reduce((sum, hours) => sum + Math.max(goalHours - hours, 0), 0),
    sleepBy: fromEvening(mean(ends) - goalHours * 60 + 24 * 60),
  };
}

export const clock = (time: number) =>
  new Date(time).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

export const spanText = (time: number) => {
  const minutes = Math.round(time / MINUTE);
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
};

export const isNight = (value: unknown): value is Night => {
  const night = value as Partial<Night> | null;
  const isTime = (time: unknown) => typeof time === 'number' && Number.isFinite(time);
  return (
    Array.isArray(night?.parts) &&
    night.parts.every(
      (part) =>
        Array.isArray(part) && isTime(part[0]) && isTime(part[1]) && part[1] > part[0] && STAGES.includes(part[2]),
    ) &&
    Array.isArray(night.beats) &&
    night.beats.every((beat) => Array.isArray(beat) && isTime(beat[0]) && isTime(beat[1]))
  );
};
