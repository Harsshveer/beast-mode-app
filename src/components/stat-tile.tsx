import type { Href } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { GlassCard } from './glass-card';
import { Zoom } from './zoom';
import { type } from '@/theme';

// One number with its small picture. A tap opens everything about it.
export function StatTile({
  href,
  label,
  value,
  note,
  children,
}: {
  href: Href;
  label: string;
  value: string;
  note: string;
  children?: ReactNode;
}) {
  return (
    <Zoom href={href} style={styles.zoom}>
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
    </Zoom>
  );
}

const styles = StyleSheet.create({
  zoom: { flex: 1 },
  tile: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 16 },
  words: { flex: 1, gap: 2 },
});
