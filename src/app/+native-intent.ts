// Health links carry data, not a page: a running app stays where it is, a new one starts on Today.
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  if (!path.includes('health?d=')) return path;
  return initial ? '/' : null;
}
