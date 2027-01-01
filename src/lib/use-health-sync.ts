import { useEffect, useRef } from 'react';
import { Alert, AppState, Linking } from 'react-native';

import { isHealthUrl, readHealthUrl } from './health';
import { toDay } from './days';
import { loadActive } from './db';
import { syncHealth, syncRing } from './health-shortcut';
import { openDb } from './open-db';
import { useStore } from './store';
import { nextSync, ringTries } from './sync-plan';

// The shortcut opens the app with the Health numbers inside the link. With auto sync on, opening the app
// starts a shortcut when nextSync says so. The time is saved first, so coming back never starts it again.
export function useHealthSync() {
  const { data, sync, addHealth, setSync } = useStore();
  const state = useRef({ data, sync });
  useEffect(() => {
    state.current = { data, sync };
  }, [data, sync]);

  useEffect(() => {
    const receive = (url: string | null | undefined) => {
      if (!url || !isHealthUrl(url)) return;
      try {
        addHealth(readHealthUrl(url));
      } catch (error) {
        Alert.alert('Health sync failed', error instanceof Error ? error.message : String(error));
      }
    };
    Linking.getInitialURL().then(receive);
    const subscription = Linking.addEventListener('url', ({ url }) => receive(url));
    return () => subscription.remove();
  }, [addHealth]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    // Waits a moment, so that a link that opened the app is read first.
    const start = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (AppState.currentState !== 'active') return;
        const { data: saved, sync: times } = state.current;
        const now = Date.now();
        const night = saved.health[toDay(new Date(now))]?.sleepHours !== undefined;
        const next = nextSync({ now, night, sync: times });
        if (next === null) return;
        // The Shortcuts app must not jump in front of the map during a run.
        if (loadActive(openDb())) return;
        if (next === 'ring') {
          setSync({ tried: now, ringTried: now, ringTries: ringTries(times, now) + 1 });
          syncRing();
        } else {
          setSync({ tried: now });
          syncHealth();
        }
      }, 1200);
    };
    start();
    const subscription = AppState.addEventListener('change', (next) => next === 'active' && start());
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [setSync]);
}
