import { useEffect } from 'react';
import { Alert, Linking } from 'react-native';

import { isHealthUrl, readHealthUrl, type HealthImport } from './health';

// The shortcut opens the app with the Health numbers inside the link.
export function useHealthLinks(save: (data: HealthImport) => void) {
  useEffect(() => {
    const receive = (url: string | null | undefined) => {
      if (!url || !isHealthUrl(url)) return;
      try {
        save(readHealthUrl(url));
      } catch (error) {
        Alert.alert('Health sync failed', error instanceof Error ? error.message : String(error));
      }
    };
    Linking.getInitialURL().then(receive);
    const subscription = Linking.addEventListener('url', ({ url }) => receive(url));
    return () => subscription.remove();
  }, [save]);
}
