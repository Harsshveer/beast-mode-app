import { StyleSheet, Text, View } from 'react-native';

import { GlassCard } from './glass-card';
import { hoursText, SLEEP_GOAL_HOURS, type HealthDay } from '@/lib/health';
import { colors, type } from '@/theme';

// One night: how long, and how much of each kind of sleep when the ring or watch knows it.
export function SleepCard({ when, entry }: { when: string; entry: HealthDay }) {
  const stages = [
    { label: 'Deep', hours: entry.deepHours, color: colors.greenDark },
    { label: 'Light', hours: entry.lightHours, color: colors.muted },
    { label: 'REM', hours: entry.remHours, color: colors.green },
  ].filter((stage): stage is typeof stage & { hours: number } => stage.hours !== undefined);
  return (
    <GlassCard style={styles.card}>
      <View style={styles.header}>
        <Text style={type.title}>Sleep</Text>
        <Text style={type.small}>{when}</Text>
      </View>
      <View>
        <Text style={type.hero}>{hoursText(entry.sleepHours ?? 0)}</Text>
        <Text style={type.small}>Goal {SLEEP_GOAL_HOURS}h</Text>
      </View>
      {stages.length > 0 && (
        <>
          <View style={styles.bar}>
            {stages.map(({ label, hours, color }) => (
              <View key={label} style={{ flex: hours, backgroundColor: color }} />
            ))}
          </View>
          <View style={styles.stages}>
            {stages.map(({ label, hours, color }) => (
              <View key={label} accessible style={styles.stage}>
                <View style={styles.name}>
                  <View style={[styles.dot, { backgroundColor: color }]} />
                  <Text style={type.small}>{label}</Text>
                </View>
                <Text style={type.title}>{hoursText(hours)}</Text>
              </View>
            ))}
          </View>
        </>
      )}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: 16 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    paddingRight: 24,
  },
  bar: {
    flexDirection: 'row',
    height: 14,
    gap: 2,
    borderRadius: 7,
    overflow: 'hidden',
  },
  stages: { flexDirection: 'row' },
  stage: { flex: 1, gap: 2 },
  name: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
