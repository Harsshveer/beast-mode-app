import type { SFSymbol } from 'expo-symbols';

import { isRestItem, type ItemId } from './checklist.ts';

type Look = { title: string; hint: string; icon: SFSymbol };

const LOOKS: Record<ItemId, Look> = {
  workout: { title: 'Workout', hint: 'Warm-up, training, cool-down', icon: 'figure.run' },
  steps: { title: 'Steps', hint: 'Daily step goal reached', icon: 'shoeprints.fill' },
  water: { title: 'Water', hint: 'Daily water goal reached', icon: 'drop.fill' },
  protein: { title: 'Protein', hint: 'Daily protein goal reached', icon: 'bolt.fill' },
  meals: { title: 'Meals', hint: 'Ate all planned meals', icon: 'fork.knife' },
  stretching: { title: 'Stretching', hint: '5 to 10 minutes', icon: 'figure.flexibility' },
  sleep: { title: 'Sleep', hint: '8 hours or more last night', icon: 'moon.fill' },
};
const REST: Look = { title: 'Rest day', hint: 'Sunday rest counts. A light walk is enough.', icon: 'leaf.fill' };

export const lookOf = (day: string, item: ItemId) => (isRestItem(day, item) ? REST : LOOKS[item]);
export const itemTitle = (item: ItemId) => LOOKS[item].title;
