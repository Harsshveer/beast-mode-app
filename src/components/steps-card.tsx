import { SymbolView } from 'expo-symbols';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { GlassCard } from './glass-card';
import { GoldButton } from './gold-button';
import { reachedStepGoal, type StepDay } from '@/lib/steps';
import type { StepAccess } from '@/lib/use-step-counter';
import { colors } from '@/theme';

type Props = {
  entry: StepDay | undefined;
  goal: number;
  isToday: boolean;
  access: StepAccess;
  error: string | null;
  onAsk: () => void;
};

export function StepsCard({ entry, goal: currentGoal, isToday, access, error, onAsk }: Props) {
  // Never shows 0 for a day that was not measured.
  const steps = entry?.steps ?? (isToday && access === 'on' && !error ? 0 : null);
  const goal = entry?.goal ?? currentGoal;
  const reached = reachedStepGoal(entry);

  return (
    <GlassCard style={styles.card}>
      <View style={styles.row}>
        <SymbolView name="shoeprints.fill" size={26} tintColor={reached ? colors.gold : colors.muted} />
        <Text style={styles.title}>Steps</Text>
        {entry?.meters != null && <Text style={styles.distance}>{(entry.meters / 1000).toFixed(1)} km</Text>}
      </View>

      {steps === null ? (
        <Text style={styles.body}>{isToday ? 'No steps counted yet.' : 'No steps saved for this day.'}</Text>
      ) : (
        <>
          <Text style={styles.count}>
            {steps.toLocaleString('en-IN')}
            <Text style={styles.goal}> / {goal.toLocaleString('en-IN')}</Text>
          </Text>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${Math.min(steps / goal, 1) * 100}%` }]} />
          </View>
        </>
      )}

      {access === 'ask' && (
        <>
          <Text style={styles.body}>Your iPhone already counts your steps. Allow Beast Mode to read them.</Text>
          <GoldButton label="Count my steps" onPress={onAsk} />
        </>
      )}
      {access === 'blocked' && (
        <>
          <Text style={styles.body}>
            Step counting is off. In the iPhone's Settings, turn on Motion & Fitness for Beast Mode.
          </Text>
          <GoldButton label="Open Settings" outline onPress={() => Linking.openSettings()} />
        </>
      )}
      {access === 'unavailable' && <Text style={styles.body}>This phone cannot count steps.</Text>}
      {error && <Text style={styles.error}>Could not read the steps: {error}</Text>}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { flex: 1, color: colors.text, fontSize: 20, fontWeight: '700' },
  distance: { color: colors.muted, fontSize: 18, fontWeight: '600', fontVariant: ['tabular-nums'] },
  count: { color: colors.text, fontSize: 40, fontWeight: '800', fontVariant: ['tabular-nums'] },
  goal: { color: colors.muted, fontSize: 20, fontWeight: '700' },
  track: { height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: colors.line },
  fill: { height: '100%', borderRadius: 5, backgroundColor: colors.gold },
  body: { color: colors.muted, fontSize: 16, lineHeight: 22 },
  error: { color: colors.error, fontSize: 15 },
});
