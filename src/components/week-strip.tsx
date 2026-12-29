import { StyleSheet, Text, View } from 'react-native';

import { Squish } from './motion';
import { ProgressRing } from './progress-ring';
import { dayCounts, doneItems, ITEM_IDS, type Checks } from '@/lib/checklist';
import { addDays, toDate } from '@/lib/days';
import { colors, soft } from '@/theme';

type Props = { checks: Checks; today: string; selected: string; onSelect: (day: string) => void };

// The last 7 days, so a forgotten tick can still be added.
export function WeekStrip({ checks, today, selected, onSelect }: Props) {
  const days = [-6, -5, -4, -3, -2, -1, 0].map((offset) => addDays(today, offset));
  return (
    <View style={styles.row}>
      {days.map((day) => {
        const date = toDate(day);
        const done = doneItems(checks, day).length;
        const isSelected = day === selected;
        return (
          <Squish
            key={day}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={`${date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}, ${done} of ${ITEM_IDS.length} done`}
            onPress={() => onSelect(day)}
            style={[styles.day, isSelected && styles.selected]}
          >
            <Text maxFontSizeMultiplier={1.2} style={styles.weekday}>
              {date.toLocaleDateString('en-GB', { weekday: 'short' })}
            </Text>
            <ProgressRing
              color={dayCounts(checks, day) ? colors.gold : colors.volt}
              progress={done / ITEM_IDS.length}
              size={34}
              width={4}
            >
              <Text maxFontSizeMultiplier={1.1} style={[styles.date, dayCounts(checks, day) && styles.counts]}>
                {date.getDate()}
              </Text>
            </ProgressRing>
          </Squish>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: 8, borderRadius: 16, borderCurve: 'continuous' },
  selected: { backgroundColor: soft(colors.volt) },
  weekday: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  date: { color: colors.text, fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  counts: { color: colors.gold },
});
