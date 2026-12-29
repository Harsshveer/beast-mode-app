import type { ItemId } from '@/lib/checklist';

export const colors = {
  background: '#000000',
  volt: '#D2FF1F',
  gold: '#FFC83D',
  text: '#FFFFFF',
  muted: '#B8B8C2',
  line: 'rgba(255,255,255,0.14)',
  error: '#FF8A80',
};

// Every item keeps its own colour everywhere in the app.
export const itemColors: Record<ItemId, string> = {
  workout: '#FF4B3E',
  steps: '#D2FF1F',
  water: '#22C8FF',
  protein: '#FF3D9A',
  meals: '#FF9F1C',
  stretching: '#1FE6A8',
  sleep: '#9B7BFF',
};

// A soft version of a #RRGGBB colour, for backgrounds.
export const soft = (color: string, strength = 0.18) =>
  `${color}${Math.round(strength * 255)
    .toString(16)
    .padStart(2, '0')}`;
