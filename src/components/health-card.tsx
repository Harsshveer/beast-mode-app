import { SymbolView, type SFSymbol } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';

import { GlassCard } from './glass-card';
import { MainButton } from './main-button';
import type { HealthDay } from '@/lib/health';
import { colors, itemColors, soft } from '@/theme';

const sleepText = (hours: number) => {
  const minutes = Math.round(hours * 60);
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
};

type Tile = { label: string; icon: SFSymbol; color: string; value: string | null };

export function HealthCard({ entry = {}, onSync }: { entry?: HealthDay; onSync: () => void }) {
  const { activeKcal, sleepHours, weightKg } = entry;
  const tiles: Tile[] = [
    { label: 'Burned', icon: 'flame.fill', color: itemColors.workout, value: activeKcal ? `${activeKcal} kcal` : null },
    { label: 'Sleep', icon: 'moon.fill', color: itemColors.sleep, value: sleepHours ? sleepText(sleepHours) : null },
    { label: 'Weight', icon: 'scalemass.fill', color: itemColors.water, value: weightKg ? `${weightKg} kg` : null },
  ];
  return (
    <GlassCard style={styles.card}>
      <Text style={styles.title}>Apple Health</Text>
      <View style={styles.tiles}>
        {tiles.map(({ label, icon, color, value }) => (
          <View key={label} style={[styles.tile, { backgroundColor: soft(color, value ? 0.22 : 0.1) }]}>
            <SymbolView name={icon} size={22} tintColor={color} />
            <Text adjustsFontSizeToFit numberOfLines={1} style={styles.value}>
              {value ?? '–'}
            </Text>
            <Text style={styles.label}>{label}</Text>
          </View>
        ))}
      </View>
      <MainButton label="Sync Health" outline onPress={onSync} />
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: 14 },
  title: { color: colors.text, fontSize: 20, fontWeight: '800' },
  tiles: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, gap: 6, padding: 12, borderRadius: 18, borderCurve: 'continuous' },
  value: { color: colors.text, fontSize: 19, fontWeight: '800', fontVariant: ['tabular-nums'] },
  label: { color: colors.muted, fontSize: 14, fontWeight: '600' },
});
