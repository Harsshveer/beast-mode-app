import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import type { Backup } from './backup';
import type { ItemId } from './checklist';
import { addDays, toDate, toDay } from './days';
import {
  addDrink,
  addRun,
  deleteRun,
  loadData,
  loadSync,
  replaceData,
  saveArrived,
  saveCheck,
  saveExercise,
  saveFeel,
  saveHealth,
  savePlace,
  savePlanWeek,
  saveStepGoal,
  saveSteps,
  saveSync,
  saveWaterGoal,
  savePressure,
  saveWeight,
  saveWidgetTaps,
  undoDrink,
  type Data,
  type SyncChange,
  type SyncState,
} from './db';
import { openDb } from './open-db';
import type { HealthImport } from './health';
import type { Place } from './journey';
import type { Run } from './run';
import { finishTracking } from './run-tracker';
import type { StepReading } from './steps';
import type { Feel } from './stress';

function openStore() {
  const db = openDb();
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
  setWeight: (day: string, kg: number) => void;
  setPressure: (day: string, high: number, low: number) => void;
  setPlanWeek: (monday: string, week: number) => void;
  setExercise: (day: string, exercise: string, done: boolean) => void;
  finishRun: () => Promise<number>;
  importRun: (run: Run) => number;
  removeRun: (id: number) => void;
  // True when there was something new.
  addWidgetTaps: (taps: unknown[]) => boolean;
  restore: (backup: Backup) => void;
  setSync: (change: SyncChange) => void;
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
        const now = Date.now();
        saveArrived(db, health.arrived ?? {}, now);
        saveSync(db, { last: now, ...(health.ring && { ring: now }) });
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
      setWeight: (day, kg) => {
        saveWeight(db, day, kg);
        reload();
      },
      setPressure: (day, high, low) => {
        savePressure(db, day, high, low);
        reload();
      },
      setPlanWeek: (monday, week) => {
        savePlanWeek(db, monday, week);
        reload();
      },
      setExercise: (day, exercise, done) => {
        saveExercise(db, day, exercise, done);
        reload();
      },
      finishRun: async () => {
        const id = await finishTracking();
        reload();
        return id;
      },
      importRun: (run) => {
        const id = addRun(db, run);
        reload();
        return id;
      },
      removeRun: (id) => {
        deleteRun(db, id);
        reload();
      },
      addWidgetTaps: (taps) => {
        const fresh = saveWidgetTaps(db, taps);
        if (fresh) reload();
        return fresh;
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
