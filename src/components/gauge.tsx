import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { CountUp, useRunning } from './motion';
import { colors, type } from '@/theme';

const WIDTH = 320;
const RADIUS = WIDTH / 2 - 4;
const TICKS = 61;

// A half circle of small lines, from left to right.
const LINES = Array.from({ length: TICKS }, (_, i) => {
  const angle = Math.PI * (1 - i / (TICKS - 1));
  const point = (r: number) =>
    `${(WIDTH / 2 + r * Math.cos(angle)).toFixed(1)} ${(RADIUS + 6 - r * Math.sin(angle)).toFixed(1)}`;
  return `M${point(RADIUS - 24)}L${point(RADIUS)}`;
});

type Props = { label: string; value: number; goal: number; note: string; format: (value: number) => string };

export function Gauge({ label, value, goal, note, format }: Props) {
  const lit = Math.round(useRunning(Math.min(value / goal, 1)) * TICKS);
  return (
    <View style={styles.gauge}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${WIDTH} ${RADIUS + 10}`}>
        <Path d={LINES.slice(lit).join('')} stroke="rgba(210,255,225,0.32)" strokeWidth={2} strokeLinecap="round" />
        <Path d={LINES.slice(0, lit).join('')} stroke={colors.green} strokeWidth={3.5} strokeLinecap="round" />
      </Svg>
      <View style={styles.words}>
        <Text style={styles.label}>{label}</Text>
        <CountUp value={value} format={format} maxFontSizeMultiplier={1.1} style={styles.value} />
        <Text style={styles.label}>{note}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  gauge: { width: '100%', maxWidth: 380, alignSelf: 'center', aspectRatio: WIDTH / (RADIUS + 10) },
  words: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
  label: { ...type.body, color: colors.text, fontWeight: '500' },
  value: { ...type.number, fontSize: 64, lineHeight: 70, fontWeight: '200', letterSpacing: -3 },
});
