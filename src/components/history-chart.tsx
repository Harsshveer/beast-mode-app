import * as Haptics from 'expo-haptics';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

import { useRunning } from './motion';
import type { Spot } from '@/lib/details';
import { colors, type } from '@/theme';

const HEIGHT = 190;
const TOP = 10;

type Props = {
  spots: Spot[];
  total: boolean;
  goal?: number;
  blue?: boolean;
  show: (value: number) => string;
  selected: string;
  onSelect: (key: string) => void;
};

// Slide a finger over the chart to read each day. Totals are bars from zero, measured values are a line.
export function HistoryChart({ spots, total, goal, blue, show, selected, onSelect }: Props) {
  const [width, setWidth] = useState(0);
  const grown = useRunning(1);
  const current = useRef(selected);
  current.current = selected;

  const [bright, dark] = blue ? [colors.water, colors.waterDark] : [colors.green, colors.greenDark];
  const known = spots.flatMap(({ value }) => (value === null ? [] : [value]));
  const high = Math.max(...known, goal ?? 0);
  const low = total ? 0 : Math.min(...known);
  const room = total ? 0 : Math.max((high - low) * 0.15, high * 0.01, 0.5);
  const [bottom, top] = [low - room, high + room || 1];
  const slot = width / spots.length;
  const x = (i: number) => (i + 0.5) * slot;
  const y = (value: number) => TOP + (HEIGHT - TOP) * (1 - ((value - bottom) / (top - bottom)) * (total ? grown : 1));

  const pick = ({ nativeEvent }: GestureResponderEvent) => {
    if (!slot) return;
    const next = spots[Math.min(Math.max(Math.floor(nativeEvent.locationX / slot), 0), spots.length - 1)].key;
    if (next === current.current) return;
    current.current = next;
    Haptics.selectionAsync();
    onSelect(next);
  };
  const at = spots.findIndex(({ key }) => key === selected);
  const move = (by: number) => onSelect(spots[Math.min(Math.max(at + by, 0), spots.length - 1)].key);
  const chosen = spots[at];

  const dots = spots.flatMap(({ key, value }, i) => (value === null ? [] : [{ key, x: x(i), y: y(value) }]));
  const bar = Math.min(slot * 0.62, 26);
  const every = spots.length > 12 ? 7 : spots.length > 7 ? 3 : 1;

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={`${chosen.title}: ${chosen.value === null ? 'nothing saved' : show(chosen.value)}`}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={({ nativeEvent }) => move(nativeEvent.actionName === 'increment' ? 1 : -1)}
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
    >
      <View onStartShouldSetResponder={() => true} onResponderGrant={pick} onResponderMove={pick} style={styles.touch}>
        {width > 0 && (
          <Svg pointerEvents="none" width={width} height={HEIGHT}>
            <Rect x={at * slot} y={0} width={slot} height={HEIGHT} rx={6} fill="rgba(210,255,225,0.08)" />
            {total ? (
              dots.map((dot) => (
                <Rect
                  key={dot.key}
                  x={dot.x - bar / 2}
                  y={Math.min(dot.y, HEIGHT - 3)}
                  width={bar}
                  height={Math.max(HEIGHT - dot.y, 3)}
                  rx={Math.min(bar / 2, 4)}
                  fill={dot.key === selected ? bright : dark}
                />
              ))
            ) : (
              <>
                <Path
                  d={dots.map((dot, i) => `${i ? 'L' : 'M'}${dot.x.toFixed(1)} ${dot.y.toFixed(1)}`).join('')}
                  stroke={colors.greenDark}
                  strokeWidth={2.5}
                  strokeLinejoin="round"
                  fill="none"
                />
                {dots.map((dot) => (
                  <Circle
                    key={dot.key}
                    cx={dot.x}
                    cy={dot.y}
                    r={dot.key === selected ? 6 : spots.length > 12 ? 2.5 : 4}
                    fill={dot.key === selected ? colors.green : colors.muted}
                  />
                ))}
              </>
            )}
            {goal !== undefined && (
              <Line x1={0} x2={width} y1={y(goal)} y2={y(goal)} stroke={colors.muted} strokeDasharray="3 4" />
            )}
          </Svg>
        )}
      </View>
      <View style={styles.labels}>
        {spots.map(({ key, label }, i) => (
          <View key={key} style={styles.label}>
            {i % every === 0 && (
              <Text maxFontSizeMultiplier={1.1} style={[type.small, styles.word, key === selected && styles.on]}>
                {label}
              </Text>
            )}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  touch: { height: HEIGHT },
  labels: { flexDirection: 'row', height: 24, marginTop: 6 },
  label: { flex: 1, alignItems: 'center' },
  word: { width: 60, textAlign: 'center' },
  on: { color: colors.text, fontWeight: '600' },
});
