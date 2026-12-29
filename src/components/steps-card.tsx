import { SymbolView } from 'expo-symbols';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { GlassCard } from './glass-card';
import { MainButton } from './main-button';
import { CountUp } from './motion';
import { ProgressBar } from './progress-bar';
import type { StepDay } from '@/lib/steps';
import type { StepAccess } from '@/lib/use-step-counter';
import { colors, itemColors } from '@/theme';

const withCommas = (value: number) => value.toLocaleString('en-IN');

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

  return (
    <GlassCard style={styles.card}>
      <View style={styles.row}>
        <SymbolView name="shoeprints.fill" size={26} tintColor={itemColors.steps} />
        <Text style={styles.title}>Steps</Text>
        {entry?.meters != null && <Text style={styles.distance}>{(entry.meters / 1000).toFixed(1)} km</Text>}
      </View>

      {steps === null ? (
        <Text style={styles.body}>{isToday ? 'No steps counted yet.' : 'No steps saved for this day.'}</Text>
      ) : (
        <>
          <View style={styles.numbers}>
            <CountUp value={steps} format={withCommas} style={styles.count} />
            <Text style={styles.goal}>/ {withCommas(goal)}</Text>
          </View>
          <ProgressBar progress={steps / goal} color={itemColors.steps} />
        </>
      )}

      {access === 'ask' && (
        <>
          <Text style={styles.body}>Your iPhone already counts your steps. Allow Beast Mode to read them.</Text>
          <MainButton label="Count my steps" onPress={onAsk} />
        </>
      )}
      {access === 'blocked' && (
        <>
          <Text style={styles.body}>
            Step counting is off. In the iPhone's Settings, turn on Motion & Fitness for Beast Mode.
          </Text>
          <MainButton label="Open Settings" outline onPress={() => Linking.openSettings()} />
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
  count: { color: colors.text, fontSize: 46, fontWeight: '900', fontStyle: 'italic', fontVariant: ['tabular-nums'] },
  goal: { color: colors.muted, fontSize: 20, fontWeight: '700' },
  numbers: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  body: { color: colors.muted, fontSize: 16, lineHeight: 22 },
  error: { color: colors.error, fontSize: 15 },
});
