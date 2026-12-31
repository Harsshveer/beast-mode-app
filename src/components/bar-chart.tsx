import { StyleSheet, Text, View } from 'react-native';

import { Squish, useRunning } from './motion';
import { colors, type } from '@/theme';

const HEIGHT = 150;
const LABEL = 24;

export type Bar = { key: string; label: string; spoken: string; value: number | null };
type Props = { bars: Bar[]; goal?: number; blue?: boolean; selected: string; onSelect: (key: string) => void };

// One bar for each day. A tap picks a day. A day without a number has no bar, only its place.
export function BarChart({ bars, goal, blue, selected, onSelect }: Props) {
  const grown = useRunning(1);
  const most = Math.max(...bars.map(({ value }) => value ?? 0), goal ?? 0, 1);
  return (
    <View>
      <View style={styles.bars}>
        {bars.map(({ key, label, spoken, value }) => {
          const on = key === selected;
          return (
            <Squish
              key={key}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={spoken}
              onPress={() => onSelect(key)}
              style={styles.day}
            >
              <View style={styles.track}>
                {value ? (
                  <View
                    style={[
                      styles.bar,
                      { height: Math.max((value / most) * HEIGHT * grown, 4) },
                      blue && styles.blue,
                      on && (blue ? styles.blueOn : styles.selected),
                    ]}
                  />
                ) : (
                  <View style={styles.none} />
                )}
              </View>
              <Text maxFontSizeMultiplier={1.2} style={[styles.label, on && styles.labelOn]}>
                {label}
              </Text>
            </Squish>
          );
        })}
      </View>
      {goal !== undefined && (
        <View pointerEvents="none" style={[styles.goal, { bottom: LABEL + (goal / most) * HEIGHT }]} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bars: { flexDirection: 'row' },
  day: { flex: 1, alignItems: 'center' },
  track: { height: HEIGHT, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'flex-end' },
  bar: {
    width: 20,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    backgroundColor: colors.greenDark,
  },
  selected: { backgroundColor: colors.green },
  blue: { backgroundColor: colors.waterDark },
  blueOn: { backgroundColor: colors.water },
  none: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.empty },
  label: { ...type.small, height: LABEL, lineHeight: LABEL },
  labelOn: { color: colors.text, fontWeight: '600' },
  goal: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderTopWidth: 1,
    borderColor: colors.muted,
    borderStyle: 'dashed',
  },
});
