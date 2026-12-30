import { openDatabaseSync } from 'expo-sqlite';
import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import type { Backup } from './backup';
import type { ItemId } from './checklist';
import { addDays, toDate, toDay } from './days';
import {
  loadData,
  loadSync,
  migrate,
  replaceData,
  saveCheck,
  saveHealth,
  saveStepGoal,
  saveSteps,
  saveSync,
  type Data,
  type SyncState,
} from './db';
import type { HealthImport } from './health';
import type { StepReading } from './steps';

function openStore() {
  const db = openDatabaseSync('beast-mode.db');
  migrate(db);
  return { db, saved: loadData(db), savedSync: loadSync(db) };
}

type Actions = {
  setCheck: (day: string, item: ItemId, done: boolean) => void;
  addSteps: (readings: StepReading[]) => void;
  addHealth: (data: HealthImport) => void;
  setStepGoal: (goal: number) => void;
  restore: (backup: Backup) => void;
  setSync: (change: Partial<Record<keyof SyncState, number>>) => void;
};

const StoreContext = createContext<(Actions & { data: Data; sync: SyncState }) | null>(null);

// The phone's database is the truth; the copy in memory is only for drawing the screens.
export function StoreProvider({ children }: { children: ReactNode }) {
  const [{ db, saved, savedSync }] = useState(openStore);
  const [data, setData] = useState(saved);
  const [sync, setSync] = useState(savedSync);

  const actions = useMemo<Actions>(() => {
    const reload = () => setData(loadData(db));
    return {
      setCheck: (day, item, done) => {
        saveCheck(db, day, item, done);
        reload();
      },
      addSteps: (readings) => {
        saveSteps(db, readings);
        reload();
      },
      addHealth: (health) => {
        saveHealth(db, health);
        saveSync(db, { last: Date.now() });
        setSync(loadSync(db));
        reload();
      },
      setStepGoal: (goal) => {
        saveStepGoal(db, goal, toDay(new Date()));
        reload();
      },
      restore: (backup) => {
        replaceData(db, backup);
        reload();
      },
      setSync: (change) => {
        saveSync(db, change);
        setSync(loadSync(db));
      },
    };
  }, [db]);

  const store = useMemo(() => ({ data, sync, ...actions }), [data, sync, actions]);
  return <StoreContext value={store}>{children}</StoreContext>;
}

export function useStore() {
  const store = use(StoreContext);
  if (!store) throw new Error('StoreProvider is missing');
  return store;
}

// Moves to the new day at midnight, and when the app is opened again.
export function useToday(): string {
  const [today, setToday] = useState(() => toDay(new Date()));
  useEffect(() => {
    const refresh = () => setToday(toDay(new Date()));
    const midnight = toDate(addDays(today, 1)).setHours(0, 0, 1);
    const timer = setTimeout(refresh, Math.max(midnight - Date.now(), 1000));
    const subscription = AppState.addEventListener('change', (state) => state === 'active' && refresh());
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [today]);
  return today;
}
