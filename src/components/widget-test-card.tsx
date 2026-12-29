import { requireNativeModule } from 'expo';
import { useCallback, useEffect, useState } from 'react';
import { AppState, StyleSheet, Text } from 'react-native';

import { GlassCard } from './glass-card';
import { GoldButton } from './gold-button';
import { colors } from '@/theme';
import TestHomeWidget from '@/widgets/TestHomeWidget';
import TestLockWidget from '@/widgets/TestLockWidget';

// Added by patches/expo-widgets: which shared storage this signed build can use.
const { storageInfo } = requireNativeModule<{ storageInfo: string }>('ExpoWidgets');

// Keeps the two test widgets working until the real ones replace them.
export function WidgetTestCard() {
  const [count, setCount] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const save = useCallback((next: number) => {
    const props = { count: next, linked: true };
    TestHomeWidget.updateSnapshot(props);
    TestLockWidget.updateSnapshot(props);
    setCount(next);
  }, []);

  // The home widget has its own +1 button, so its saved count is the one to trust.
  const sync = useCallback(async () => {
    try {
      const entries = await TestHomeWidget.getTimeline();
      save(entries.at(-1)?.props.count ?? 0);
      setError(null);
    } catch (e) {
      setError(String(e));
    }
  }, [save]);

  useEffect(() => {
    sync();
    const subscription = AppState.addEventListener('change', (state) => state === 'active' && sync());
    return () => subscription.remove();
  }, [sync]);

  return (
    <GlassCard style={styles.card}>
      <Text style={styles.title}>Widget test: {count}</Text>
      <Text style={styles.body}>Only a test number. The real widgets come in Part 4.</Text>
      <GoldButton label="+1" outline onPress={() => save(count + 1)} />
      <Text style={styles.small}>Storage: {storageInfo}</Text>
      {error && <Text style={[styles.small, { color: colors.error }]}>{error}</Text>}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12 },
  title: { color: colors.text, fontSize: 20, fontWeight: '700' },
  body: { color: colors.muted, fontSize: 16, lineHeight: 22 },
  small: { color: colors.muted, fontSize: 13 },
});
