import { useEffect, useRef } from 'react';
import { Alert, AppState, Linking } from 'react-native';

import { isHealthUrl, readHealthUrl } from './health';
import { syncHealth } from './health-shortcut';
import { loadActive } from './db';
import { openDb } from './open-db';
import { useStore } from './store';

const HOUR = 3600000;

// The shortcut opens the app with the Health numbers inside the link. With auto sync on, opening the app
// starts the shortcut, at most once an hour. The time is saved first, so coming back never starts it again.
export function useHealthSync() {
  const { sync, addHealth, setSync } = useStore();
  const state = useRef(sync);
  useEffect(() => {
    state.current = sync;
  }, [sync]);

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
        const { auto, last, tried } = state.current;
        const since = Date.now() - Math.max(last ?? 0, tried ?? 0);
        if (!auto || AppState.currentState !== 'active' || (since >= 0 && since < HOUR)) return;
        // The Shortcuts app must not jump in front of the map during a run.
        if (loadActive(openDb())) return;
        setSync({ tried: Date.now() });
        syncHealth();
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
