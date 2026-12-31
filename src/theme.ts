// Black and green. The bright green is only for what matters: done, now, and the main button.
// Blue is only for water.
export const colors = {
  background: '#000000',
  green: '#3DF070',
  greenDark: '#0E8F3B',
  water: '#38B6FF',
  waterDark: '#0B63C7',
  text: '#FFFFFF',
  muted: '#B4C2B8',
  line: 'rgba(210,255,225,0.16)',
  empty: 'rgba(210,255,225,0.18)',
  paper: '#E4ECE3',
  ink: '#0A140D',
  inkMuted: '#4C5A50',
  error: '#FF8A80',
};

export const tintOf = (item: string) => (item === 'water' ? colors.water : colors.green);

// Each kind of sleep also has its own row and name, so the colour is never the only sign.
export const stageColors = {
  awake: colors.paper,
  bed: colors.paper,
  rem: colors.green,
  light: '#7FA98C',
  deep: colors.greenDark,
  asleep: colors.green,
} as const;

export const GAP = 24;

// The same few text styles on every screen.
export const type = {
  hero: { color: colors.text, fontSize: 38, lineHeight: 44, fontWeight: '300', letterSpacing: -1.2 },
  heroStrong: { fontWeight: '600' },
  title: { color: colors.text, fontSize: 19, fontWeight: '600', letterSpacing: -0.3 },
  number: { color: colors.text, fontSize: 28, fontWeight: '400', letterSpacing: -0.8, fontVariant: ['tabular-nums'] },
  body: { color: colors.muted, fontSize: 16, lineHeight: 22 },
  small: { color: colors.muted, fontSize: 14 },
} as const;
