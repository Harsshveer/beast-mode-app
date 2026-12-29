import { SymbolView, type SFSymbol } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';

import { GlassCard } from './glass-card';
import { Squish } from './motion';
import { STEP_GOAL } from '@/lib/steps';
import { colors } from '@/theme';

type Props = { goal: number; onChange: (goal: number) => void };

export function StepGoalCard({ goal, onChange }: Props) {
  const button = (label: string, icon: SFSymbol, next: number) => {
    const disabled = next < STEP_GOAL.min || next > STEP_GOAL.max;
    return (
      <Squish
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={disabled}
        onPress={() => onChange(next)}
        style={[styles.button, disabled && styles.dim]}
      >
        <SymbolView name={icon} size={24} tintColor={colors.green} />
      </Squish>
    );
  };
  return (
    <GlassCard style={styles.card}>
      <Text style={styles.title}>Daily step goal</Text>
      <View style={styles.row}>
        {button('Lower the goal', 'minus', goal - STEP_GOAL.change)}
        <Text style={styles.goal}>{goal.toLocaleString('en-IN')}</Text>
        {button('Raise the goal', 'plus', goal + STEP_GOAL.change)}
      </View>
      <Text style={styles.body}>Starts today. Past days keep the goal they had.</Text>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12 },
  title: { color: colors.text, fontSize: 20, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  goal: { color: colors.text, fontSize: 32, fontWeight: '800', fontVariant: ['tabular-nums'] },
  button: {
    width: 60,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 27,
    borderCurve: 'continuous',
    borderWidth: 1.5,
    borderColor: colors.green,
  },
  dim: { opacity: 0.4 },
  body: { color: colors.muted, fontSize: 16, lineHeight: 22 },
});
