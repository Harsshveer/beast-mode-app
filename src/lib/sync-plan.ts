import { toDay } from './days.ts';
import type { SyncState } from './db.ts';

const MINUTE = 60000;
const PAUSE = 60 * MINUTE;
const RING_PAUSE = 10 * MINUTE;
const RING_TRIES = 3;
// Before this hour the night is not over, so nothing is missing yet.
const MORNING_HOUR = 4;

type RingTries = Pick<SyncState, 'ringTried' | 'ringTries'>;

export const ringTries = ({ ringTried, ringTries: tries }: RingTries, now: number) =>
  ringTried !== null && toDay(new Date(ringTried)) === toDay(new Date(now)) ? tries : 0;

// Which shortcut starts by itself when the app is opened. The ring's app gives Apple Health its numbers only
// while it is open, so 'ring' opens it first. That takes a while, so it happens only when last night is missing.
export function nextSync({
  now,
  night,
  sync,
}: {
  now: number;
  night: boolean;
  sync: Omit<SyncState, 'arrived'>;
}): 'ring' | 'quick' | null {
  if (!sync.auto) return null;
  // A time in the future comes from a clock that was set back, and counts as long ago.
  const waited = (time: number | null, pause: number) => time === null || time > now || now - time >= pause;
  const ring =
    sync.ring !== null &&
    !night &&
    new Date(now).getHours() >= MORNING_HOUR &&
    ringTries(sync, now) < RING_TRIES &&
    waited(sync.ringTried, RING_PAUSE);
  if (ring) return 'ring';
  return waited(sync.last, PAUSE) && waited(sync.tried, PAUSE) ? 'quick' : null;
}
