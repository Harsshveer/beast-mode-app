import type { SFSymbol } from 'expo-symbols';

import { doneItems, isItemId, ITEM_IDS, ITEMS_NEEDED, type ItemId } from './checklist.ts';
import { addDays, toDate } from './days.ts';
import type { Data } from './db.ts';
import { hoursText, SLEEP_GOAL_HOURS, type HealthKind } from './health.ts';
import { average, firstDay } from './history.ts';
import { recoveryOf } from './recovery.ts';
import { LEVELS, stressOf } from './stress.ts';
import { litres, waterOf } from './water.ts';

const number = (value: number) => Math.round(value).toLocaleString('en-IN');
const digits = (value: number) => Number(value.toFixed(1)).toLocaleString('en-IN');

export type Measure = {
  title: string;
  icon: SFSymbol;
  of: (data: Data, day: string) => number | undefined;
  show: (value: number) => string;
  goal?: (data: Data) => number;
  // Adds up during the day, so its bars start at zero. All others are a line between their own low and high.
  total: boolean;
  // More about one day, under its number.
  more?: (data: Data, day: string) => string | null;
  about: string[];
};

const fromHealth = (kind: HealthKind) => (data: Data, day: string) => data.health[day]?.[kind];

export const MEASURES = {
  steps: {
    title: 'Steps',
    icon: 'shoeprints.fill',
    of: ({ steps }, day) => steps[day]?.steps,
    show: (value) => `${number(value)} steps`,
    goal: ({ stepGoal }) => stepGoal,
    total: true,
    more: ({ steps }, day) => {
      const meters = steps[day]?.meters;
      return meters ? `${(meters / 1000).toFixed(1)} km` : null;
    },
    about: [
      'Counted by your iPhone in your pocket. If your ring counted more that day, its number from Apple Health is used. The two are never added together.',
      'Steps through the day count just as much as one long walk. Taking the stairs and walking during calls are the easy ones.',
    ],
  },
  distance: {
    title: 'Distance',
    icon: 'map.fill',
    of: ({ steps }, day) => steps[day]?.meters ?? undefined,
    show: (value) => `${(value / 1000).toFixed(1)} km`,
    total: true,
    more: ({ steps }, day) => (steps[day] ? `${number(steps[day].steps)} steps` : null),
    about: [
      'How far you walked and ran, worked out by your iPhone from your steps. A run recorded with the map is more exact, because it uses GPS.',
    ],
  },
  burned: {
    title: 'Burned',
    icon: 'flame.fill',
    of: fromHealth('activeKcal'),
    show: (value) => `${number(value)} kcal`,
    total: true,
    about: [
      'Energy from moving, on top of what your body uses at rest. It comes from your ring through Apple Health.',
      'Rings and watches only estimate this and can be far off. Use it to compare your own days, not to decide how much to eat.',
    ],
  },
  food: {
    title: 'Food',
    icon: 'fork.knife',
    of: fromHealth('foodKcal'),
    show: (value) => `${number(value)} kcal`,
    total: true,
    about: [
      'Food that an app logged and shared with Apple Health. A ring cannot see what you eat, so nothing appears by itself.',
      'You need enough food to train and grow. Regular meals matter more than hitting one exact number.',
    ],
  },
  water: {
    title: 'Water',
    icon: 'drop.fill',
    of: (data, day) => waterOf(data, day) || undefined,
    show: litres,
    goal: ({ waterGoal }) => waterGoal,
    total: true,
    more: ({ water }, day) => {
      const taps = water[day]?.length;
      return taps ? `${taps} ${taps === 1 ? 'drink' : 'drinks'}` : null;
    },
    about: [
      'What you tapped here, plus drinks another app shared with Apple Health.',
      'You need more on hot days and when you train. Spread it over the day instead of drinking a lot at once.',
    ],
  },
  sleep: {
    title: 'Sleep',
    icon: 'moon.fill',
    of: fromHealth('sleepHours'),
    show: hoursText,
    goal: () => SLEEP_GOAL_HOURS,
    total: true,
    more: ({ health }, day) => {
      const { deepHours, lightHours, remHours } = health[day] ?? {};
      const stages = [
        ['Deep', deepHours],
        ['Light', lightHours],
        ['REM', remHours],
      ].flatMap(([name, hours]) => (typeof hours === 'number' ? [`${name} ${hoursText(hours)}`] : []));
      return stages.join('  ·  ') || null;
    },
    about: [
      'The night that ended on this morning, from your ring. The total is quite good. The split into deep, light and REM is only a guess, so do not worry about one night.',
      'Deep sleep comes mostly in the first half of the night and repairs the body. REM comes more towards the morning and helps memory and learning. So a short night cuts off mostly REM.',
      'Teenagers need 8 to 10 hours, adults 7 or more. Muscles recover and grow during sleep. Going to bed at the same time helps the most.',
    ],
  },
  heart: {
    title: 'Heart rate',
    icon: 'heart.fill',
    of: fromHealth('heartRate'),
    show: (value) => `${number(value)} bpm`,
    total: false,
    more: ({ health }, day) => {
      const { heartRateMin: low, heartRateMax: high } = health[day] ?? {};
      return low && high ? `Lowest ${low}, highest ${high}` : null;
    },
    about: [
      'The average of the day. It goes up when you move, and also with heat, coffee, stress or fever.',
      'A fast heart during a workout is normal. If it races while you rest, or you feel dizzy or have chest pain, tell a parent and see a doctor.',
    ],
  },
  resting: {
    title: 'Resting heart rate',
    icon: 'heart.circle.fill',
    of: fromHealth('restingHeartRate'),
    show: (value) => `${number(value)} bpm`,
    total: false,
    about: [
      'How fast your heart beats when you are calm. For most people it is between 60 and 100, and lower is common in people who train.',
      'Training for months can slowly bring it down. A few days above your usual can mean poor sleep, stress or an illness starting.',
    ],
  },
  hrv: {
    title: 'HRV',
    icon: 'waveform.path.ecg',
    of: fromHealth('hrvMs'),
    show: (value) => `${number(value)} ms`,
    total: false,
    about: [
      'Heart rate variability: the tiny differences in time between two heartbeats. More of it usually means that your body is rested.',
      'It is different for every person, so compare it only with your own usual days, never with a friend.',
    ],
  },
  pressure: {
    title: 'Blood pressure',
    icon: 'gauge.with.needle.fill',
    of: fromHealth('systolic'),
    show: (value) => `${number(value)} mmHg`,
    total: false,
    more: ({ health }, day) => {
      const { systolic, diastolic } = health[day] ?? {};
      return systolic && diastolic ? `${systolic} over ${diastolic}` : null;
    },
    about: [
      'The line shows the upper number, the pressure while the heart beats. The lower one is the pressure between two beats.',
      'A ring can only estimate it. A cuff on the arm is the right way to measure. If numbers worry you, have them checked by a doctor.',
    ],
  },
  oxygen: {
    title: 'Blood oxygen',
    icon: 'lungs.fill',
    of: fromHealth('oxygen'),
    show: (value) => `${number(value)}%`,
    total: false,
    about: [
      'How much oxygen your blood carries. Usually it is between 95 and 100%.',
      'Cold fingers or a loose ring often give a low number that is wrong. If it stays low, or it is hard to breathe, see a doctor.',
    ],
  },
  breathing: {
    title: 'Breathing',
    icon: 'wind',
    of: fromHealth('breathing'),
    show: (value) => `${digits(value)} a minute`,
    total: false,
    about: [
      'Breaths in one minute, mostly measured during sleep. At rest 12 to 20 is common.',
      'It hardly changes from night to night. A clear jump can come with a cold or fever.',
    ],
  },
  temperature: {
    title: 'Temperature',
    icon: 'thermometer.medium',
    of: fromHealth('temperatureC'),
    show: (value) => `${digits(value)} °C`,
    total: false,
    about: [
      'A ring measures the skin of your finger, which is colder than your body and changes with the room.',
      'It is not a fever test. If you feel ill, use a real thermometer.',
    ],
  },
  vo2: {
    title: 'VO2 max',
    icon: 'figure.run',
    of: fromHealth('vo2max'),
    show: (value) => `${digits(value)} ml/kg/min`,
    total: false,
    about: [
      'How much oxygen your body can use at full effort. It is a good sign of fitness, and this number is an estimate.',
      'Regular running slowly raises it. Look at months, not days.',
    ],
  },
  weight: {
    title: 'Weight',
    icon: 'scalemass.fill',
    of: fromHealth('weightKg'),
    show: (value) => `${digits(value)} kg`,
    total: false,
    about: [
      'Water and food move it by a kilo or two from one day to the next, so look at the weeks.',
      'Building muscle and growing taller both add weight, and that is good. Talk to a parent and a doctor before trying to lose any.',
      'The run tracker uses it to estimate the calories of a run.',
    ],
  },
  recovery: {
    title: 'Recovery',
    icon: 'bolt.heart.fill',
    of: (data, day) => recoveryOf(data, day)?.score,
    show: (value) => `${number(value)} of 100`,
    total: true,
    more: (data, day) => recoveryOf(data, day)?.level ?? null,
    about: [
      "An estimate of this app, not your ring's own score, which never reaches Apple Health. Half of it is last night's sleep. The rest is your HRV and resting heart rate against your own last 30 days.",
      'After less than 5 hours of sleep it stays at 40 or lower, whatever your heart says.',
      'Sleep, food and easy days are what raise it. If you feel ill or in pain, rest even when the number is high, and tell a parent.',
    ],
  },
  stress: {
    title: 'Stress',
    icon: 'brain.head.profile',
    of: ({ health }, day) => {
      const stress = stressOf(health, day);
      return stress.level && stress.day === day ? stress.place * 100 : undefined;
    },
    show: (value) => LEVELS[Math.min(Math.floor((value / 100) * LEVELS.length), LEVELS.length - 1)],
    total: true,
    more: ({ feels }, day) => (feels[day] ? `You said: ${['Calm', 'Okay', 'Stressed'][feels[day] - 1]}` : null),
    about: [
      "An estimate, not your ring's own score, which never reaches Apple Health. It compares your HRV and resting heart rate with your own last 30 days.",
      'Hard training, a bad night, heat or a cold look the same to your heart as worry does. How you feel is worth more than the meter.',
      'If stress stays high for many days, talk to a parent or someone you trust.',
    ],
  },
  checklist: {
    title: 'Checklist',
    icon: 'checklist',
    of: (data, day) => {
      const first = firstDay(data);
      return first && day >= first ? doneItems(data.checks, day).length : undefined;
    },
    show: (value) => `${digits(value)} of ${ITEM_IDS.length}`,
    goal: () => ITEMS_NEEDED,
    total: true,
    about: [
      `A day counts for your streak when ${ITEMS_NEEDED} of the ${ITEM_IDS.length} items are done. So one missed item never breaks it.`,
      'On Sunday the workout is a rest day and ticks itself.',
    ],
  },
} satisfies Record<string, Measure>;

export type MeasureId = keyof typeof MEASURES;
export const isMeasure = (id: string): id is MeasureId => Object.hasOwn(MEASURES, id);

// These are only done or not done, so they get a calendar instead of a chart.
export const HABITS: Record<Exclude<ItemId, MeasureId>, string[]> = {
  workout: [
    'Warm up for 10 minutes, train, then cool down. Clean, slow movements beat more repeats.',
    'Muscles grow on the days between, so rest days are part of the plan. Stop when something hurts sharply, and ask a coach or doctor.',
  ],
  protein: [
    'Protein is what muscles are repaired with. Put some in every meal instead of all of it in one.',
    'Good sources: chicken, fish, dal, rajma, chana, soya, paneer, curd and milk. Normal food is enough, powders are not needed.',
  ],
  meals: [
    'Three proper meals and one or two snacks keep your energy even and help you grow.',
    'Do not skip a meal because of a missed workout. The body needs food on rest days too.',
  ],
  stretching: [
    'Five to ten minutes, best after training or in the evening when the muscles are warm.',
    'Hold each stretch for 20 to 30 seconds and breathe. It should pull, never hurt.',
  ],
};
export type HabitId = keyof typeof HABITS;
export const isHabit = (id: string): id is HabitId => isItemId(id) && !isMeasure(id);

export const RANGES = [
  { value: 7, label: '7 days' },
  { value: 30, label: '30 days' },
  { value: 84, label: '12 weeks' },
] as const;
export type Range = (typeof RANGES)[number]['value'];

export type Spot = { key: string; days: string[]; label: string; title: string; value: number | null };

const date = (day: string, options: Intl.DateTimeFormatOptions) => toDate(day).toLocaleDateString('en-GB', options);

// The chart's days from old to new. Twelve weeks are shown as the average day of each week.
export function spotsOf(measure: Measure, data: Data, today: string, range: Range): Spot[] {
  const size = range === 84 ? 7 : 1;
  return Array.from({ length: range / size }, (_, i) => {
    const last = addDays(today, i * size + size - range);
    const days = Array.from({ length: size }, (_, j) => addDays(last, j + 1 - size));
    const values = days.map((day) => measure.of(data, day) ?? null);
    return {
      key: last,
      days,
      label: range === 7 ? date(last, { weekday: 'short' }) : date(days[0], { day: 'numeric', month: 'short' }),
      title:
        size === 7
          ? `Week from ${date(days[0], { day: 'numeric', month: 'long' })}, average`
          : last === today
            ? 'Today'
            : date(last, { weekday: 'long', day: 'numeric', month: 'long' }),
      value: average(values),
    };
  });
}

export type Fact = { label: string; value: string };

// The same range of days just before is what "before" means.
export function factsOf(measure: Measure, data: Data, today: string, range: Range): Fact[] {
  const values = (end: string) =>
    Array.from({ length: range }, (_, i) => measure.of(data, addDays(end, -i))).filter((value) => value !== undefined);
  const now = values(today);
  if (!now.length) return [];
  const mean = average(now)!;
  const before = average(values(addDays(today, -range)));
  const goal = measure.goal?.(data);
  const change = before ? Math.round((mean / before - 1) * 100) : null;
  const reached = goal === undefined ? 0 : now.filter((value) => value >= goal).length;
  return [
    { label: 'Average', value: measure.show(mean) },
    ...(goal === undefined ? [] : [{ label: 'Goal reached', value: `${reached} of ${now.length} days` }]),
    { label: 'Highest', value: measure.show(Math.max(...now)) },
    { label: 'Lowest', value: measure.show(Math.min(...now)) },
    ...(change === null || measure === MEASURES.stress
      ? []
      : [
          {
            label: `Against the ${range === 84 ? '12 weeks' : `${range} days`} before`,
            value: change === 0 ? 'The same' : `${Math.abs(change)}% ${change > 0 ? 'more' : 'less'}`,
          },
        ]),
  ];
}

// Days in a row up to today. Today only adds, because it is not over yet.
export function habitStreak(data: Data, item: ItemId, today: string): number {
  const done = (day: string) => doneItems(data.checks, day).includes(item);
  const first = firstDay(data);
  let streak = done(today) ? 1 : 0;
  for (let day = addDays(today, -1); first && day >= first && done(day); day = addDays(day, -1)) streak += 1;
  return streak;
}
