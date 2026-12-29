import { openDatabaseSync } from 'expo-sqlite';
import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import type { Checks, ItemId } from './checklist';
import { addDays, toDate, toDay } from './days';
import { loadChecks, migrate, replaceChecks, saveCheck } from './db';

function openStore() {
  const db = openDatabaseSync('beast-mode.db');
  migrate(db);
  return { db, checks: loadChecks(db) };
}

type Store = {
  checks: Checks;
  setCheck: (day: string, item: ItemId, done: boolean) => void;
  replaceAll: (checks: Checks) => void;
};

const StoreContext = createContext<Store | null>(null);

// The phone's database is the truth; the copy in memory is only for drawing the screens.
export function StoreProvider({ children }: { children: ReactNode }) {
  const [{ db, checks: saved }] = useState(openStore);
  const [checks, setChecks] = useState(saved);

  const setCheck = useCallback(
    (day: string, item: ItemId, done: boolean) => {
      saveCheck(db, day, item, done);
      setChecks(loadChecks(db));
    },
    [db],
  );
  const replaceAll = useCallback(
    (next: Checks) => {
      replaceChecks(db, next);
      setChecks(loadChecks(db));
    },
    [db],
  );
  const store = useMemo(() => ({ checks, setCheck, replaceAll }), [checks, setCheck, replaceAll]);
  return <StoreContext value={store}>{children}</StoreContext>;
}

export function useStore(): Store {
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
