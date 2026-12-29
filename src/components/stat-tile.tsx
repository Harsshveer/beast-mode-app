import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { GlassCard } from './glass-card';
import { type } from '@/theme';

// One number with its small picture.
export function StatTile({
  label,
  value,
  note,
  children,
}: {
  label: string;
  value: string;
  note: string;
  children?: ReactNode;
}) {
  return (
    <GlassCard style={styles.tile}>
      <View style={styles.words}>
        <Text style={type.small}>{label}</Text>
        <Text adjustsFontSizeToFit numberOfLines={1} style={type.number}>
          {value}
        </Text>
        <Text style={type.small}>{note}</Text>
      </View>
      {children}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  tile: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 16 },
  words: { flex: 1, gap: 2 },
});
