import { StyleSheet, Text, View } from 'react-native';

import { GlassCard } from './glass-card';
import { MainButton } from './main-button';
import type { HealthDay } from '@/lib/health';
import { type } from '@/theme';

export function HealthCard({ entry = {}, onSync }: { entry?: HealthDay; onSync: () => void }) {
  const values = [
    { label: 'Burned', value: entry.activeKcal ? `${entry.activeKcal} kcal` : '–' },
    { label: 'Weight', value: entry.weightKg ? `${entry.weightKg} kg` : '–' },
  ];
  return (
    <GlassCard style={styles.card}>
      <Text style={type.title}>Apple Health</Text>
      <View style={styles.values}>
        {values.map(({ label, value }) => (
          <View key={label} style={styles.value}>
            <Text style={type.small}>{label}</Text>
            <Text style={type.number}>{value}</Text>
          </View>
        ))}
      </View>
      <MainButton label="Sync Health" outline onPress={onSync} />
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: 16 },
  values: { flexDirection: 'row' },
  value: { flex: 1, gap: 2 },
});
