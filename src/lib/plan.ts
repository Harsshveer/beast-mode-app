import type { ItemId } from './checklist.ts';
import { addDays, isDay, toDate } from './days.ts';

export const PLAN_WEEKS = 4;

// How much to do in each of the 4 weeks. null means that this exercise is not part of that week.
type Doses = readonly [string | null, string | null, string | null, string | null];
type PlanExercise = { id: string; name: string; how: string; doses: Doses };
type PlanDay = { title: string; about: string; exercises: PlanExercise[]; lastWeek?: { title: string; about: string } };

const every = (dose: string): Doses => [dose, dose, dose, dose];
const first3 = (one: string | null, two: string, three: string): Doses => [one, two, three, null];
const test = (id: string, name: string, how: string): PlanExercise => ({
  id,
  name,
  how,
  doses: [null, null, null, 'Your best'],
});

// Monday to Saturday. Week 3 is the hardest, week 4 is easy on purpose, so that the body catches up.
// Never rename an id: finished exercises are saved with it.
const DAYS: PlanDay[] = [
  {
    title: '3 km',
    about: 'So slow that you can still talk. Out of breath? Walk, then jog again.',
    exercises: [
      { id: 'run', name: 'Easy run', how: 'One steady pace, short steps.', doses: ['2 km', '2.5 km', '3 km', '2 km'] },
      { id: 'walk', name: 'Walk', how: 'Straight after the run, no break.', doses: ['1 km', '0.5 km', null, '1 km'] },
    ],
  },
  {
    title: '100 m sprints',
    about: 'Start a run in the app for the whole session and do not pause it. It counts your sprints.',
    exercises: [
      {
        id: 'strides',
        name: 'Easy 50 m runs',
        how: 'Each one a little faster than the last.',
        doses: every('3 times'),
      },
      {
        id: 'sprints',
        name: '100 m sprints',
        how: 'Build up speed over the first 20 m and slow down gently. Walk back, 3 minutes of rest each time.',
        doses: ['4 x, 70% speed', '4 x, 80% speed', '4 x, 90% speed', '3 x, 70% speed'],
      },
    ],
  },
  {
    title: 'Chest, shoulders and abs',
    about: 'Rest 60 to 90 seconds between sets.',
    exercises: [
      {
        id: 'push-ups',
        name: 'Push-ups',
        how: 'Body in one line, chest close to the ground.',
        doses: ['3 x 12', '3 x 14', '4 x 12', '2 x 12'],
      },
      {
        id: 'pike-push-ups',
        name: 'Pike push-ups',
        how: 'Hips high, lower your head slowly towards the ground.',
        doses: ['3 x 6', '3 x 7', '3 x 8', '2 x 6'],
      },
      {
        id: 'band-row',
        name: 'Band row',
        how: 'Pull your elbows back and squeeze the shoulder blades.',
        doses: ['3 x 12', '3 x 13', '3 x 15', '2 x 12'],
      },
      {
        id: 'side-raise',
        name: 'Dumbbell side raise',
        how: 'Light weight, up to shoulder height, no swinging.',
        doses: ['3 x 10', '3 x 12', '3 x 14', '2 x 10'],
      },
      {
        id: 'plank',
        name: 'Plank',
        how: 'Belly tight, hips do not hang.',
        doses: ['3 x 30 s', '3 x 35 s', '3 x 40 s', '2 x 30 s'],
      },
    ],
  },
  {
    title: 'Stretching and band',
    about: 'A recovery day with a light band. You should not get tired.',
    exercises: [
      { id: 'pull-apart', name: 'Band pull-apart', how: 'Arms straight, open them wide.', doses: every('2 x 15') },
      { id: 'face-pull', name: 'Band face pull', how: 'Pull towards your face, elbows high.', doses: every('2 x 15') },
      {
        id: 'shoulder-turn',
        name: 'Shoulder turn with band',
        how: 'Elbow at your side, turn the hand outwards.',
        doses: every('2 x 15'),
      },
      {
        id: 'band-bridge',
        name: 'Glute bridge with band',
        how: 'Band above the knees, lift your hips.',
        doses: every('2 x 15'),
      },
      {
        id: 'side-steps',
        name: 'Side steps with band',
        how: 'Knees slightly bent, slow steps.',
        doses: every('2 x 15'),
      },
      {
        id: 'leg-stretch',
        name: 'Leg stretches',
        how: 'Calf, hamstring, front thigh, hip and glute, each side. It should pull, never hurt.',
        doses: every('2 x 30 s'),
      },
      {
        id: 'chest-stretch',
        name: 'Chest stretch',
        how: 'Hand on a wall, turn away slowly.',
        doses: every('2 x 30 s'),
      },
    ],
  },
  {
    title: 'Back, biceps and abs',
    about: 'Rest 90 seconds between sets. No bar? Do band pull-downs instead, 3 x 12.',
    exercises: [
      {
        id: 'pull-ups',
        name: 'Pull-ups with band help',
        how: 'Band on the bar and under a foot or knee. Come down slowly.',
        doses: ['4 x 4', '4 x 5', '4 x 6', '2 x 4'],
      },
      {
        id: 'slow-row',
        name: 'Slow band row',
        how: '3 seconds on the way back.',
        doses: ['3 x 10', '3 x 12', '3 x 14', '2 x 10'],
      },
      {
        id: 'curl',
        name: 'Band biceps curl',
        how: 'Elbows stay at your sides.',
        doses: ['3 x 12', '3 x 13', '3 x 15', '2 x 12'],
      },
      {
        id: 'more-push-ups',
        name: 'Push-ups',
        how: 'Easy ones, clean form.',
        doses: ['2 x 10', '2 x 12', '2 x 14', '1 x 10'],
      },
      {
        id: 'knee-raises',
        name: 'Knee raises',
        how: 'Hanging, or lying on your back.',
        doses: ['3 x 8', '3 x 10', '3 x 12', '2 x 8'],
      },
      {
        id: 'side-plank',
        name: 'Side plank, each side',
        how: 'Hips high, body in one line.',
        doses: ['2 x 20 s', '2 x 25 s', '2 x 30 s', '2 x 20 s'],
      },
    ],
  },
  {
    title: 'Legs and badminton footwork',
    about: 'Rest 60 to 90 seconds. Played badminton today? Skip the jumps and the footwork.',
    lastWeek: {
      title: 'Test day',
      about: 'Rest 3 minutes between the tests and write your numbers down. They decide the next month.',
    },
    exercises: [
      {
        id: 'squats',
        name: 'Squats with dumbbells',
        how: 'Heels on the ground, knees follow the toes.',
        doses: first3('3 x 12', '3 x 14', '3 x 16'),
      },
      {
        id: 'split-squats',
        name: 'Split squats, each leg',
        how: 'One foot in front, straight down and up.',
        doses: first3('2 x 8', '3 x 8', '3 x 10'),
      },
      {
        id: 'hip-thrust',
        name: 'One-leg hip thrust, each leg',
        how: 'Push through the heel, hips level.',
        doses: first3('2 x 8', '3 x 8', '3 x 10'),
      },
      {
        id: 'calf-raises',
        name: 'Calf raises',
        how: 'All the way up, slowly down.',
        doses: first3('3 x 15', '3 x 18', '3 x 20'),
      },
      {
        id: 'squat-jumps',
        name: 'Small squat jumps',
        how: 'Land softly, with bent knees.',
        doses: first3(null, '2 x 5', '3 x 5'),
      },
      {
        id: 'footwork',
        name: 'Six-corner footwork',
        how: '20 seconds on, 40 seconds of rest.',
        doses: first3('4 rounds', '5 rounds', '6 rounds'),
      },
      test('test-push-ups', 'Most push-ups', 'Stop when the form breaks.'),
      test('test-pull-ups', 'Most pull-ups', 'Without the band, all the way down each time.'),
      test('test-plank', 'Longest plank', 'Stop when your hips drop.'),
      test('test-jump', 'Highest jump', 'Touch a wall and measure from your standing reach. Best of 3.'),
    ],
  },
];

const EXERCISE_IDS = new Set(DAYS.flatMap(({ exercises }) => exercises.map(({ id }) => id)));
export const isExercise = (value: unknown): value is string => EXERCISE_IDS.has(value as string);
export const isPlanWeek = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 1 && (value as number) <= PLAN_WEEKS;

// `weeks` says which week of the plan starts on a Monday. The Mondays after it count on from there, so repeating
// a week never changes the weeks before it. `done` holds the finished exercises by day.
export type Plan = { weeks: Record<string, number>; done: Record<string, string[]> };

// 0 is Monday, 6 is Sunday.
const placeInWeek = (day: string) => (toDate(day).getDay() + 6) % 7;
export const mondayOf = (day: string) => addDays(day, -placeInWeek(day));
export const isMonday = (day: unknown): day is string => isDay(day) && placeInWeek(day) === 0;
// Today, if today is a Monday.
export const nextStart = (today: string) => (isMonday(today) ? today : addDays(mondayOf(today), 7));

const weeksBetween = (from: string, to: string) =>
  Math.round((toDate(to).getTime() - toDate(from).getTime()) / (7 * 24 * 60 * 60 * 1000));

// The week of the plan a day is in, or null before it starts and after it ends.
export function weekOf({ weeks }: Pick<Plan, 'weeks'>, day: string): number | null {
  const monday = mondayOf(day);
  const from = Object.keys(weeks)
    .filter((start) => start <= monday)
    .sort()
    .at(-1);
  if (!from) return null;
  const week = weeks[from] + weeksBetween(from, monday);
  return week <= PLAN_WEEKS ? week : null;
}

export type PlanState = { is: 'none' | 'over' } | { is: 'waiting'; start: string } | { is: 'on'; week: number };

export function planState({ weeks }: Pick<Plan, 'weeks'>, day: string): PlanState {
  const week = weekOf({ weeks }, day);
  if (week) return { is: 'on', week };
  const starts = Object.keys(weeks).sort();
  const start = starts.find((monday) => monday > day);
  if (start) return { is: 'waiting', start };
  return { is: starts.length && starts[0] <= day ? 'over' : 'none' };
}

export type Exercise = { id: string; name: string; how: string; dose: string };
export type Workout = { title: string; about: string; exercises: Exercise[] };

// What the plan says for a week and a day of it. Sunday has no workout.
export function workoutOf(week: number, day: string): Workout | null {
  const plan = DAYS[placeInWeek(day)];
  if (!plan) return null;
  const { title, about, exercises, lastWeek } = plan;
  return {
    ...(week === PLAN_WEEKS && lastWeek ? lastWeek : { title, about }),
    exercises: exercises.flatMap(({ id, name, how, doses }) => {
      const dose = doses[week - 1];
      return dose ? [{ id, name, how, dose }] : [];
    }),
  };
}

export function workoutOn(plan: Pick<Plan, 'weeks'>, day: string): Workout | null {
  const week = weekOf(plan, day);
  return week ? workoutOf(week, day) : null;
}

// True once every exercise of that day is ticked.
export function workoutDone(plan: Plan, day: string): boolean {
  const workout = workoutOn(plan, day);
  return !!workout && workout.exercises.every(({ id }) => plan.done[day]?.includes(id));
}

// Items of the checklist that a finished day of the plan ticks. Thursday is a stretching day.
export const itemsOfPlan = (day: string): ItemId[] =>
  placeInWeek(day) === 3 ? ['workout', 'stretching'] : ['workout'];

export const daysOfWeek = (day: string): string[] => {
  const monday = mondayOf(day);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
};

// 5 or 6 finished days: go on. 3 or 4: the same week again. Fewer: one week back.
export const adviceAfter = (week: number, daysDone: number) =>
  Math.max(1, week + (daysDone >= 5 ? 1 : daysDone >= 3 ? 0 : -1));
