import { Alert, StyleSheet, Text, View } from 'react-native';

import { Choice } from './choice';
import { GlassCard } from './glass-card';
import { useRunning } from './motion';
import { useStore } from '@/lib/store';
import { DAYS_NEEDED, LEVELS, stressOf, type Feel } from '@/lib/stress';
import { colors, type } from '@/theme';

const FEELS = [
  { value: 1, label: 'Calm', place: 0.125 },
  { value: 2, label: 'Okay', place: 0.375 },
  { value: 3, label: 'Stressed', place: 0.875 },
] as const;
const SHADES = ['rgba(61,240,112,0.22)', 'rgba(61,240,112,0.42)', 'rgba(61,240,112,0.68)', colors.green];
const PIN = 6;

function Meter({ place }: { place: number | null }) {
  const at = useRunning(place ?? 0);
  return (
    <View style={styles.meter}>
      <View style={styles.bar}>
        {SHADES.map((color) => (
          <View key={color} style={[styles.part, { backgroundColor: color }]} />
        ))}
      </View>
      {place !== null && (
        <View pointerEvents="none" style={styles.pinRoom}>
          <View style={[styles.pin, { left: `${at * 100}%` }]} />
        </View>
      )}
      <View style={styles.names}>
        {LEVELS.map((level) => (
          <Text key={level} maxFontSizeMultiplier={1.2} style={[type.small, styles.name]}>
            {level}
          </Text>
        ))}
      </View>
    </View>
  );
}

// The ring's own stress score stays in its app, so this compares the heart with its usual days, and asks.
export function StressCard({ today }: { today: string }) {
  const { data, setFeel } = useStore();
  const stress = stressOf(data.health, today);
  const feel = data.feels[today];
  const felt = FEELS.find(({ value }) => value === feel);

  const place = stress.level ? stress.place : (felt?.place ?? null);
  const word = stress.level ?? felt?.label ?? 'Not known yet';
  const source = stress.level
    ? `Your ring ${stress.day === today ? 'today' : 'yesterday'}, against your usual days`
    : felt
      ? 'From your answer today'
      : 'Tell how you feel, or sync your ring';
  const learning = stress.level
    ? null
    : stress.known < DAYS_NEEDED
      ? `Learning your usual heart rhythm: ${stress.known} of ${DAYS_NEEDED} days with HRV.`
      : 'No HRV from the ring since yesterday.';
  const high = stress.level === 'High' || feel === 3;

  const answer = (value: Feel) => {
    try {
      setFeel(today, value);
    } catch (error) {
      Alert.alert('Could not save', String(error));
    }
  };

  return (
    <GlassCard style={styles.card}>
      <View accessible style={styles.words}>
        <Text style={type.title}>Stress</Text>
        <Text style={type.hero}>{word}</Text>
        <Text style={type.small}>{source}</Text>
      </View>
      <Meter place={place} />
      <Text style={type.title}>How do you feel today?</Text>
      <Choice options={FEELS} value={feel ?? null} onChange={(value) => value && answer(value)} />
      {high && (
        <Text style={[type.body, styles.tip]}>
          Try two slow minutes: breathe in for 4 seconds, out for 6. If it stays for days, talk to a parent or someone
          you trust.
        </Text>
      )}
      {learning && <Text style={type.small}>{learning}</Text>}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: 16 },
  words: { gap: 2 },
  meter: { gap: 8 },
  bar: { flexDirection: 'row', gap: 2, height: 14, borderRadius: 7, overflow: 'hidden' },
  part: { flex: 1 },
  pinRoom: { position: 'absolute', top: -5, left: 0, right: PIN },
  pin: {
    position: 'absolute',
    width: PIN,
    height: 24,
    borderRadius: PIN / 2,
    backgroundColor: colors.text,
  },
  names: { flexDirection: 'row' },
  name: { flex: 1, textAlign: 'center' },
  tip: { color: colors.text },
});
