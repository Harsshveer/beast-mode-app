import type { Data } from './db.ts';
import { hoursText, SLEEP_GOAL_HOURS, type Health } from './health.ts';
import { DAYS_NEEDED, meanOf, spreadOf, usualDays } from './stress.ts';

export type RecoverySign = { label: string; value: string; note: string; points: number };
export const RECOVERY_LEVELS = ['Rest first', 'Take it steady', 'Ready'] as const;
export type Recovery = {
  score: number;
  level: (typeof RECOVERY_LEVELS)[number];
  advice: string;
  signs: RecoverySign[];
  // Earlier days with HRV, up to the number needed to know what is usual.
  known: number;
};

const ADVICE = {
  'Rest first':
    'Keep today light: an easy walk, stretching or a rest day. Leave sprints and hard sets for another day, and go to bed early tonight.',
  'Take it steady': 'Training is fine at an easy pace. Stop a little earlier than usual, eat well and sleep early.',
  Ready: 'Your body looks rested. A good day for the hard part of your plan, after a proper warm-up.',
};

const limit = (points: number) => Math.round(Math.min(Math.max(points, 0), 100));

// 60 is a usual day. One usual step better or worse is 25 points.
function against(health: Health, day: string, kind: 'hrvMs' | 'restingHeartRate') {
  const value = health[day]?.[kind];
  const usual = usualDays(health, day, kind);
  if (value === undefined || usual.length < DAYS_NEEDED) return null;
  if (kind === 'hrvMs') {
    const logs = usual.map(Math.log);
    const step = Math.max(spreadOf(logs), 0.12);
    return {
      value,
      usual: Math.round(Math.exp(meanOf(logs))),
      points: 60 + (25 * (Math.log(value) - meanOf(logs))) / step,
    };
  }
  const step = Math.max(spreadOf(usual), 2.5);
  return { value, usual: Math.round(meanOf(usual)), points: 60 - (25 * (value - meanOf(usual))) / step };
}

// Our own estimate from last night's sleep and the heart against its usual days. The ring's score never
// reaches Apple Health. After a very short night nothing else can make the day look good.
export function recoveryOf({ health }: Pick<Data, 'health'>, day: string): Recovery | null {
  const slept = health[day]?.sleepHours;
  const hrv = against(health, day, 'hrvMs');
  const resting = against(health, day, 'restingHeartRate');
  const signs: (RecoverySign & { weight: number })[] = [];
  if (slept !== undefined) {
    signs.push({
      label: 'Sleep',
      value: hoursText(slept),
      note: `Goal ${SLEEP_GOAL_HOURS}h`,
      points: limit((slept / SLEEP_GOAL_HOURS) * 100),
      weight: 50,
    });
  }
  if (hrv) {
    signs.push({
      label: 'HRV',
      value: `${hrv.value} ms`,
      note: `Usual ${hrv.usual}, higher is better`,
      points: limit(hrv.points),
      weight: 30,
    });
  }
  if (resting) {
    signs.push({
      label: 'Resting heart rate',
      value: `${resting.value} bpm`,
      note: `Usual ${resting.usual}, lower is better`,
      points: limit(resting.points),
      weight: 20,
    });
  }
  if (!signs.length) return null;
  const all = signs.reduce((sum, { weight }) => sum + weight, 0);
  const most = slept === undefined ? 100 : slept < 5 ? 40 : slept < 6 ? 60 : 100;
  const score = Math.min(limit(signs.reduce((sum, { points, weight }) => sum + points * weight, 0) / all), most);
  const level = RECOVERY_LEVELS[score < 45 ? 0 : score < 70 ? 1 : 2];
  return {
    score,
    level,
    advice: ADVICE[level],
    signs: signs.map(({ weight: _, ...sign }) => sign),
    known: Math.min(usualDays(health, day, 'hrvMs').length, DAYS_NEEDED),
  };
}
