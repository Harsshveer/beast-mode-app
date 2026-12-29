import { StyleSheet, Text, View } from 'react-native';

import { Dots } from './dots';
import { Squish } from './motion';
import { dayCounts, doneItems, ITEM_IDS, type Checks } from '@/lib/checklist';
import { addDays, toDate } from '@/lib/days';
import { colors, type } from '@/theme';

type Props = { checks: Checks; today: string; selected: string; onSelect: (day: string) => void };

// The last 7 days: one dot for each finished item. A tap opens that day, so a forgotten tick can still be added.
export function WeekCard({ checks, today, selected, onSelect }: Props) {
  const days = [-6, -5, -4, -3, -2, -1, 0].map((offset) => addDays(today, offset));
  const counted = days.filter((day) => dayCounts(checks, day)).length;
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={[type.title, styles.ink]}>Last 7 days</Text>
        <Text style={[type.small, styles.inkMuted]}>{counted} of 7 counted</Text>
      </View>
      <View style={styles.days}>
        {days.map((day) => {
          const date = toDate(day);
          const done = doneItems(checks, day).length;
          const isSelected = day === selected;
          const counts = dayCounts(checks, day);
          return (
            <Squish
              key={day}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`${date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}, ${done} of ${ITEM_IDS.length} done`}
              onPress={() => onSelect(day)}
              style={[styles.day, isSelected && styles.selected]}
            >
              <Dots
                filled={done}
                columns={1}
                rows={ITEM_IDS.length}
                size={11}
                color={isSelected ? colors.greenDark : colors.ink}
                empty="rgba(10,20,13,0.12)"
              />
              <Text maxFontSizeMultiplier={1.2} style={[type.small, styles.inkMuted]}>
                {date.toLocaleDateString('en-GB', { weekday: 'narrow' })}
              </Text>
              <View style={[styles.date, counts && styles.counts]}>
                <Text maxFontSizeMultiplier={1.1} style={[styles.dateText, counts && styles.countsText]}>
                  {date.getDate()}
                </Text>
              </View>
            </Squish>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 20, gap: 16, borderRadius: 28, borderCurve: 'continuous', backgroundColor: colors.paper },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  ink: { color: colors.ink },
  inkMuted: { color: colors.inkMuted },
  days: { flexDirection: 'row', marginHorizontal: -8 },
  day: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: 10, borderRadius: 16, borderCurve: 'continuous' },
  selected: { backgroundColor: 'rgba(14,143,59,0.16)' },
  date: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  counts: { backgroundColor: colors.ink },
  dateText: { color: colors.ink, fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
  countsText: { color: colors.green },
});
