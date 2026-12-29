import { requireNativeModule } from 'expo';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';

import TestHomeWidget from './widgets/TestHomeWidget';
import TestLockWidget from './widgets/TestLockWidget';

// Added by patches/expo-widgets: which shared storage this signed build can use.
const { storageInfo } = requireNativeModule<{ storageInfo: string }>('ExpoWidgets');
const storageWorks = !storageInfo.includes('error');

export default function App() {
  const [count, setCount] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const save = useCallback((next: number) => {
    try {
      const props = { count: next, linked: true };
      TestHomeWidget.updateSnapshot(props);
      TestLockWidget.updateSnapshot(props);
      setCount(next);
      setError(null);
    } catch (e) {
      setError(String(e));
    }
  }, []);

  // The home widget has its own +1 button, so its saved count is the one to trust.
  const sync = useCallback(async () => {
    try {
      const entries = await TestHomeWidget.getTimeline();
      save(entries.at(-1)?.props.count ?? 0);
    } catch (e) {
      setError(String(e));
    }
  }, [save]);

  useEffect(() => {
    sync();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') sync();
    });
    return () => subscription.remove();
  }, [sync]);

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <Text style={styles.title}>BEAST MODE</Text>
      <Text style={styles.subtitle}>Widget test, not real fitness data</Text>

      <View style={styles.card}>
        <Text style={styles.label}>Test count</Text>
        <Text style={styles.count}>{count}</Text>
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={() => save(count + 1)}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      >
        <Text style={styles.buttonText}>+1</Text>
      </Pressable>

      <Text style={[styles.status, { color: storageWorks ? '#BBB' : '#FF8A80' }]}>Storage: {storageInfo}</Text>
      <Text style={styles.hint}>The widgets should say "Linked to app" and show this same number.</Text>
      {error && <Text style={[styles.status, { color: '#FF8A80' }]}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center', padding: 24, gap: 20 },
  title: { color: '#D4AF37', fontSize: 32, fontWeight: '800', letterSpacing: 2 },
  subtitle: { color: '#BBB', fontSize: 16 },
  card: {
    alignSelf: 'stretch',
    alignItems: 'center',
    padding: 28,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(212,175,55,0.35)',
    backgroundColor: 'rgba(255,255,255,0.07)',
  },
  label: { color: '#BBB', fontSize: 18 },
  count: { color: '#FFF', fontSize: 88, fontWeight: '800' },
  button: { alignSelf: 'stretch', alignItems: 'center', padding: 20, borderRadius: 24, backgroundColor: '#D4AF37' },
  pressed: { opacity: 0.7 },
  buttonText: { color: '#000', fontSize: 28, fontWeight: '800' },
  status: { fontSize: 14, textAlign: 'center' },
  hint: { color: '#BBB', fontSize: 16, textAlign: 'center' },
});
