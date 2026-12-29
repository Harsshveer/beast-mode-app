import { StyleSheet, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

type Props = { filled: number; columns: number; rows: number; size: number; color: string; empty: string };

// A small grid of dots that fills up from the bottom left.
export function Dots({ filled, columns, rows, size, color, empty }: Props) {
  const gap = size * 0.45;
  const dot = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View style={[styles.columns, { gap }]}>
      {Array.from({ length: columns }, (_, column) => (
        <View key={column} style={[styles.column, { gap }]}>
          {Array.from({ length: rows }, (_, row) => {
            const on = column * rows + row < filled;
            return (
              <View key={row} style={[dot, { backgroundColor: empty }]}>
                {on && (
                  <Animated.View
                    entering={ZoomIn.delay((column + row) * 45).springify()}
                    style={[dot, { backgroundColor: color }]}
                  />
                )}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  columns: { flexDirection: 'row' },
  column: { flexDirection: 'column-reverse' },
});
