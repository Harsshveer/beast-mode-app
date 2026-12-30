import { StyleSheet, View } from 'react-native';

import { colors } from '@/theme';

const HEIGHT = 44;
const DOT = 7;

// The last 7 days as dots, higher for a higher value. A day without a value has no dot.
export function Trend({ values }: { values: (number | undefined)[] }) {
  const known = values.filter((value) => value !== undefined);
  if (known.length < 2) return null;
  const low = Math.min(...known);
  const span = Math.max(...known) - low;
  return (
    <View style={styles.row}>
      {values.map((value, index) => (
        <View key={index} style={styles.day}>
          {value !== undefined && (
            <View
              style={[
                styles.dot,
                {
                  bottom: (span ? (value - low) / span : 0.5) * (HEIGHT - DOT),
                },
                index === values.length - 1 && styles.now,
              ]}
            />
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', height: HEIGHT, gap: 3 },
  day: {
    width: DOT,
    height: HEIGHT,
    borderRadius: DOT / 2,
    backgroundColor: 'rgba(210,255,225,0.07)',
  },
  dot: {
    position: 'absolute',
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    backgroundColor: colors.muted,
  },
  now: { backgroundColor: colors.green },
});
