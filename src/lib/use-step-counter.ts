import { Pedometer } from 'expo-sensors';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { dayRange, readableDays, type StepReading } from './steps';

// "ask": not asked yet. "blocked": switched off in the iPhone's Settings.
export type StepAccess = 'checking' | 'ask' | 'blocked' | 'unavailable' | 'on';

// patches/expo-sensors adds the distance the iPhone measured.
type Counted = { steps: number; distanceInMeters?: number };

async function readDay(day: string): Promise<StepReading> {
  const { steps, distanceInMeters }: Counted = await Pedometer.getStepCountAsync(...dayRange(day));
  return { day, steps, meters: distanceInMeters ?? null };
}

async function findAccess(): Promise<StepAccess> {
  if (!(await Pedometer.isAvailableAsync())) return 'unavailable';
  const { granted, status } = await Pedometer.getPermissionsAsync();
  if (granted) return 'on';
  return status === 'undetermined' ? 'ask' : 'blocked';
}

// Reads the last 7 days whenever the app opens, then follows today while you walk.
export function useStepCounter(today: string, save: (readings: StepReading[]) => void) {
  const [access, setAccess] = useState<StepAccess>('checking');
  const [error, setError] = useState<string | null>(null);

  const read = useCallback(
    async (days: string[]) => {
      try {
        save(await Promise.all(days.map(readDay)));
        setError(null);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    },
    [save],
  );

  useEffect(() => {
    const check = () => findAccess().then(setAccess, (e) => setError(String(e)));
    check();
    const subscription = AppState.addEventListener('change', (state) => state === 'active' && check());
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (access !== 'on') return;
    const readAll = () => read(readableDays(today));
    readAll();
    const opened = AppState.addEventListener('change', (state) => state === 'active' && readAll());
    const walking = Pedometer.watchStepCount(() => read([today]));
    return () => {
      opened.remove();
      walking.remove();
    };
  }, [access, today, read]);

  const ask = useCallback(async () => {
    try {
      await Pedometer.requestPermissionsAsync();
      setAccess(await findAccess());
    } catch (e) {
      setError(String(e));
    }
  }, []);

  return { access, error, ask };
}
