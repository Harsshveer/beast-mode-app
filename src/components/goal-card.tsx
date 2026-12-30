import { SymbolView, type SFSymbol } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';

import { GlassCard } from './glass-card';
import { Squish } from './motion';
import { colors, type } from '@/theme';

type Props = {
  title: string;
  note: string;
  goal: number;
  limits: { min: number; max: number; change: number };
  show: (goal: number) => string;
  onChange: (goal: number) => void;
};

export function GoalCard({ title, note, goal, limits, show, onChange }: Props) {
  const button = (label: string, icon: SFSymbol, next: number) => {
    const disabled = next < limits.min || next > limits.max;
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
      <Text style={type.title}>{title}</Text>
      <View style={styles.row}>
        {button(`Lower: ${title}`, 'minus', goal - limits.change)}
        <Text style={type.number}>{show(goal)}</Text>
        {button(`Raise: ${title}`, 'plus', goal + limits.change)}
      </View>
      <Text style={type.small}>{note}</Text>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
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
});
