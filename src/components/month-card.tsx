import { SymbolView } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';

import { Squish } from './motion';
import { doneItems, ITEM_IDS } from '@/lib/checklist';
import { toDate } from '@/lib/days';
import type { Data } from '@/lib/db';
import { firstDay, type Month } from '@/lib/history';
import { colors, type } from '@/theme';

type Props = {
  data: Data;
  month: Month;
  today: string;
  selected: string;
  onSelect: (day: string) => void;
  onMove: (months: -1 | 1) => void;
};

// One square for each day. The more was done, the stronger the green.
export function MonthCard({ data, month, today, selected, onSelect, onMove }: Props) {
  const first = firstDay(data);
  const start = month.cells.find((day) => day !== null)!;
  const arrow = (months: -1 | 1, disabled: boolean) => (
    <Squish
      accessibilityRole="button"
      accessibilityLabel={months < 0 ? 'Earlier month' : 'Later month'}
      disabled={disabled}
      hitSlop={10}
      onPress={() => onMove(months)}
      style={[styles.arrow, disabled && styles.hidden]}
    >
      <SymbolView name={months < 0 ? 'chevron.left' : 'chevron.right'} size={16} tintColor={colors.ink} />
    </Squish>
  );
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        {arrow(-1, !first || first >= start)}
        <Text style={[type.title, styles.ink]}>
          {month.name} {start.slice(0, 4)}
        </Text>
        {arrow(1, start.slice(0, 7) >= today.slice(0, 7))}
      </View>
      <View style={styles.grid}>
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((name) => (
          <View key={name} style={styles.cell}>
            <Text maxFontSizeMultiplier={1.1} style={styles.weekday}>
              {name}
            </Text>
          </View>
        ))}
        {month.cells.map((day, i) => {
          if (!day) return <View key={`empty${i}`} style={styles.cell} />;
          const tracked = first !== null && day >= first && day <= today;
          const part = tracked ? doneItems(data.checks, day).length / ITEM_IDS.length : 0;
          return (
            <View key={day} style={styles.cell}>
              <Squish
                accessibilityRole="button"
                accessibilityState={{ selected: day === selected, disabled: !tracked }}
                accessibilityLabel={`${toDate(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}, ${tracked ? `${Math.round(part * ITEM_IDS.length)} of ${ITEM_IDS.length} done` : 'not tracked'}`}
                disabled={!tracked}
                onPress={() => onSelect(day)}
                style={[
                  styles.day,
                  tracked && { backgroundColor: `rgba(20,175,75,${0.1 + part * 0.75})` },
                  day === selected && styles.selected,
                ]}
              >
                <Text maxFontSizeMultiplier={1.1} style={[styles.date, !tracked && styles.untracked]}>
                  {toDate(day).getDate()}
                </Text>
              </Squish>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, gap: 12, borderRadius: 28, borderCurve: 'continuous', backgroundColor: colors.paper },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  hidden: { opacity: 0 },
  ink: { color: colors.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, padding: 2.5 },
  weekday: { color: colors.inkMuted, fontSize: 12, textAlign: 'center' },
  day: { height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderCurve: 'continuous' },
  selected: { borderWidth: 2.5, borderColor: colors.ink },
  date: { color: colors.ink, fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
  untracked: { color: colors.inkMuted, fontWeight: '400' },
});
