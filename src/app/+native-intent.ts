// Health links carry data, not a page, so they open the Today screen.
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  return path.includes('health?d=') ? '/' : path;
}
