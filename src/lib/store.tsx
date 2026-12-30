import { openDatabaseSync } from 'expo-sqlite';
import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import type { Backup } from './backup';
import type { ItemId } from './checklist';
import { addDays, toDate, toDay } from './days';
import {
  addDrink,
  loadData,
  loadSync,
  migrate,
  replaceData,
  saveCheck,
  saveFeel,
  saveHealth,
  savePlace,
  saveStepGoal,
  saveSteps,
  saveSync,
  saveWaterGoal,
  undoDrink,
  type Data,
  type SyncState,
} from './db';
import type { HealthImport } from './health';
import type { Place } from './journey';
import type { StepReading } from './steps';
import type { Feel } from './stress';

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
  drink: (day: string, ml: number) => void;
  undoDrink: (day: string) => void;
  setWaterGoal: (goal: number) => void;
  setFeel: (day: string, feel: Feel) => void;
  setPlace: (place: Place | null) => void;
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
      drink: (day, ml) => {
        addDrink(db, day, ml);
        reload();
      },
      undoDrink: (day) => {
        undoDrink(db, day);
        reload();
      },
      setWaterGoal: (goal) => {
        saveWaterGoal(db, goal, toDay(new Date()));
        reload();
      },
      setFeel: (day, feel) => {
        saveFeel(db, day, feel);
        reload();
      },
      setPlace: (place) => {
        savePlace(db, place);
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
