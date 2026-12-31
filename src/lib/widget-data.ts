import { currentStreak, doneItems, ITEM_IDS, ITEMS_NEEDED, type ItemId } from './checklist.ts';
import { addDays } from './days.ts';
import type { Data } from './db.ts';
import { SLEEP_GOAL_HOURS } from './health.ts';
import { lookOf } from './looks.ts';
import { clockText, kmText, paceText, runDay, SHAPE_SIZE } from './run.ts';
import { waterOf } from './water.ts';

// Something tapped on a widget. The app writes it to the database the next time it is open.
export type WidgetTap = { at: number; day: string } & ({ ml: number } | { item: ItemId; done: boolean });

// sleep: hours of the night that ended on this day.
export type WidgetDay = { done: ItemId[]; water: number; steps?: number; sleep?: number };

// Everything all widgets show. Values that are not known are left out, because the shared storage cannot hold null.
export type WidgetProps = {
  at: number;
  // The last 7 days. The widget reads its own clock, so after midnight it starts a new, empty day by itself.
  days: Record<string, WidgetDay>;
  // Days in a row up to and including this day.
  streak: { day: string; days: number };
  items: { id: ItemId; icon: string; title: string }[];
  needed: number;
  stepGoal: number;
  waterGoal: number;
  sleepGoal: number;
  // The newest blood pressure of the last 7 days.
  pressure?: { day: string; high: number; low: number };
  runs: { day: string; meters: number; sprints: number }[];
  lastRun?: { km: string; time: string; pace: string; dots: number[][] };
  // Steps the widget counted itself, added by patches/expo-widgets.
  live?: { day: string; steps: number; at: number };
  taps: WidgetTap[];
  // The widgets that show the same data, so that a tap on one also changes the others.
  shared: string[];
};

export const WIDGET_KINDS = ['BeastToday', 'BeastWater', 'BeastRun', 'BeastLock'];

export const NO_DATA: WidgetProps = {
  at: 0,
  days: {},
  streak: { day: '', days: 0 },
  items: ITEM_IDS.map((id) => {
    const { icon, title } = lookOf('2024-01-01', id);
    return { id, icon: String(icon), title };
  }),
  needed: ITEMS_NEEDED,
  stepGoal: 8000,
  waterGoal: 2000,
  sleepGoal: SLEEP_GOAL_HOURS,
  runs: [],
  taps: [],
  shared: WIDGET_KINDS,
};

const DOTS = 44;

// The drawn way as evenly spaced dots, because widgets cannot draw free lines.
export function dotsOf(shape: [number, number][][]): number[][] {
  const lengthOf = (line: [number, number][]) =>
    line.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - line[i][0], y - line[i][1]), 0);
  const total = shape.reduce((sum, line) => sum + lengthOf(line), 0);
  if (!total) return [];
  const gap = Math.max(total / DOTS, SHAPE_SIZE / 25);
  return shape.flatMap((line) => {
    const dots: number[][] = [[...line[0]]];
    let left = gap;
    for (let i = 1; i < line.length; i += 1) {
      const [[ax, ay], [bx, by]] = [line[i - 1], line[i]];
      const length = Math.hypot(bx - ax, by - ay);
      let at = left;
      for (; at <= length; at += gap) {
        dots.push([Math.round(ax + ((bx - ax) * at) / length), Math.round(ay + ((by - ay) * at) / length)]);
      }
      left = at - length;
    }
    return dots;
  });
}

export function widgetProps(data: Data, today: string, now: number): WidgetProps {
  const days: WidgetProps['days'] = {};
  for (let ago = 6; ago >= 0; ago -= 1) {
    const day = addDays(today, -ago);
    const steps = data.steps[day]?.steps;
    const sleep = data.health[day]?.sleepHours;
    days[day] = {
      done: doneItems(data.checks, day),
      water: waterOf(data, day),
      ...(steps !== undefined && { steps }),
      ...(sleep !== undefined && { sleep }),
    };
  }
  const last = data.runs[0];
  // Only a day with both numbers counts.
  const pressure = Object.keys(days)
    .map((day) => ({ day, high: data.health[day]?.systolic, low: data.health[day]?.diastolic }))
    .findLast(({ high, low }) => high && low) as WidgetProps['pressure'];
  return {
    ...NO_DATA,
    at: now,
    days,
    // Without today, so the widget can add today itself when it is ticked there.
    streak: { day: addDays(today, -1), days: currentStreak(data.checks, addDays(today, -1)) },
    stepGoal: data.stepGoal,
    waterGoal: data.waterGoal,
    runs: data.runs
      .map((run) => ({ day: runDay(run), meters: run.meters, sprints: run.sprints }))
      .filter(({ day }) => day > addDays(today, -7) && day <= today),
    ...(pressure && { pressure }),
    ...(last && {
      lastRun: {
        km: kmText(last.meters),
        time: clockText(last.movingMs),
        pace: paceText(last.meters, last.movingMs),
        dots: dotsOf(last.shape),
      },
    }),
  };
}
