import { StyleSheet, Text, View } from 'react-native';

import { GlassCard } from './glass-card';
import { useRunning } from './motion';
import type { Data } from '@/lib/db';
import { recoveryOf } from '@/lib/recovery';
import { DAYS_NEEDED } from '@/lib/stress';
import { colors, type } from '@/theme';

function Bar({ points }: { points: number }) {
  const grown = useRunning(points);
  return (
    <View style={styles.bar}>
      <View style={[styles.fill, { width: `${Math.max(grown, 2)}%` }]} />
    </View>
  );
}

// How rested the body is, what that is based on, and what to do with it today.
export function RecoveryCard({ data, day }: { data: Data; day: string }) {
  const recovery = recoveryOf(data, day);
  return (
    <GlassCard style={styles.card}>
      <Text style={type.title}>Recovery</Text>
      {!recovery ? (
        <Text style={type.body}>Shows here after the first night from your ring.</Text>
      ) : (
        <>
          <View accessible>
            <Text style={type.hero}>{recovery.level}</Text>
            <Text style={type.small}>{recovery.score} of 100</Text>
          </View>
          <Bar points={recovery.score} />
          <Text style={[type.body, styles.advice]}>{recovery.advice}</Text>
          {recovery.signs.map(({ label, value, note, points }) => (
            <View key={label} accessible style={styles.sign}>
              <View style={styles.words}>
                <Text style={[type.body, styles.advice]}>{label}</Text>
                <Text style={[type.title, styles.value]}>{value}</Text>
              </View>
              <Bar points={points} />
              <Text style={type.small}>{note}</Text>
            </View>
          ))}
          {recovery.known < DAYS_NEEDED && (
            <Text style={type.small}>
              Learning your usual heart rhythm: {recovery.known} of {DAYS_NEEDED} days with HRV. Then it counts here
              too.
            </Text>
          )}
        </>
      )}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: 14 },
  advice: { color: colors.text },
  sign: { gap: 6 },
  words: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 },
  value: { fontVariant: ['tabular-nums'] },
  bar: { height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: colors.empty },
  fill: { height: 8, borderRadius: 4, backgroundColor: colors.green },
});
