import * as Haptics from 'expo-haptics';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

import { clock, spanText, type Beat, type NightFacts, type Stage } from '@/lib/sleep';
import { colors, stageColors, type } from '@/theme';

export const STAGE_NAMES: Record<Stage, string> = {
  awake: 'Awake',
  bed: 'In bed, awake',
  rem: 'REM',
  light: 'Light',
  deep: 'Deep',
  asleep: 'Asleep',
};
const LANE = 34;
const BLOCK = 20;
const HEART = 74;
const HOUR = 3600000;

type Props = { facts: NightFacts; beats: Beat[]; heart?: boolean };

// The night from left to right, one row for each kind of sleep. A finger on it reads any moment.
export function Hypnogram({ facts, beats, heart = false }: Props) {
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const last = useRef<number | null>(null);
  const { parts, from, to, staged } = facts;

  const lanes: Stage[] = staged ? ['awake', 'rem', 'light', 'deep'] : ['awake', 'asleep'];
  // A ring that only sometimes knows the kind of sleep: "asleep" goes with light sleep.
  const laneOf = (stage: Stage) => {
    const row = lanes.indexOf(stage === 'bed' ? 'awake' : stage);
    return row >= 0 ? row : lanes.indexOf('light');
  };
  const height = lanes.length * LANE;
  const x = (time: number) => ((time - from) / (to - from)) * width;
  const middle = (stage: Stage) => laneOf(stage) * LANE + LANE / 2;

  const pick = ({ nativeEvent }: GestureResponderEvent) => {
    if (!width) return;
    const time = from + (Math.min(Math.max(nativeEvent.locationX, 0), width - 1) / width) * (to - from);
    const index = parts.findIndex(([start, end]) => time >= start && time < end);
    if (index < 0 || index === last.current) return;
    last.current = index;
    Haptics.selectionAsync();
    setPicked(index);
  };
  const chosen = picked === null ? null : parts[picked];

  // Full hours, at most about five, so that the labels never touch.
  const every = Math.max(1, Math.ceil((to - from) / HOUR / 5));
  const first = new Date(from);
  first.setMinutes(0, 0, 0);
  const hours: number[] = [];
  for (let time = first.getTime() + HOUR; time < to; time += every * HOUR) hours.push(time);

  const inside = beats.filter(([at]) => at >= from && at <= to);
  const rates = inside.map(([, bpm]) => bpm);
  const [low, high] = [Math.min(...rates), Math.max(...rates)];
  const heartY = (bpm: number) => 8 + (HEART - 16) * (1 - (bpm - low) / Math.max(high - low, 1));

  return (
    <View style={styles.all}>
      <Text accessibilityLiveRegion="polite" style={[type.body, styles.chosen]}>
        {chosen
          ? `${STAGE_NAMES[chosen[2]]}, ${clock(chosen[0])} to ${clock(chosen[1])}, ${spanText(chosen[1] - chosen[0])}`
          : 'Slide your finger over the night.'}
      </Text>
      <View style={styles.row}>
        <View style={styles.names}>
          {lanes.map((stage) => (
            <Text key={stage} maxFontSizeMultiplier={1.1} style={[type.small, styles.name]}>
              {STAGE_NAMES[stage]}
            </Text>
          ))}
        </View>
        <View
          accessible
          accessibilityLabel={facts.stages
            .map(({ stage, time }) => `${STAGE_NAMES[stage]} ${spanText(time)}`)
            .join(', ')}
          onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderTerminationRequest={() => false}
          onResponderGrant={pick}
          onResponderMove={pick}
          style={[styles.chart, { height }]}
        >
          {width > 0 && (
            <Svg pointerEvents="none" width={width} height={height}>
              {lanes.map((stage, row) => (
                <Line
                  key={stage}
                  x1={0}
                  x2={width}
                  y1={(row + 0.5) * LANE}
                  y2={(row + 0.5) * LANE}
                  stroke={colors.line}
                />
              ))}
              {parts
                .slice(1)
                .map(([start, , stage], i) =>
                  laneOf(stage) === laneOf(parts[i][2]) || parts[i][1] !== start ? null : (
                    <Line
                      key={start}
                      x1={x(start)}
                      x2={x(start)}
                      y1={middle(parts[i][2])}
                      y2={middle(stage)}
                      stroke="rgba(210,255,225,0.35)"
                      strokeWidth={1}
                    />
                  ),
                )}
              {parts.map(([start, end, stage], i) => (
                <Rect
                  key={start}
                  x={x(start)}
                  y={middle(stage) - BLOCK / 2}
                  width={Math.max(x(end) - x(start), 2)}
                  height={BLOCK}
                  rx={Math.min(4, (x(end) - x(start)) / 2)}
                  fill={stageColors[stage]}
                  opacity={picked === null || picked === i ? 1 : 0.45}
                />
              ))}
            </Svg>
          )}
        </View>
      </View>
      <View style={styles.row}>
        <View style={styles.names} />
        <View style={styles.hours}>
          {hours.map((time) => (
            <Text key={time} maxFontSizeMultiplier={1.1} style={[type.small, styles.hour, { left: x(time) - 24 }]}>
              {clock(time)}
            </Text>
          ))}
        </View>
      </View>
      {heart && inside.length >= 5 && (
        <View style={styles.row}>
          <View style={[styles.names, styles.rates]}>
            <Text style={type.small}>{high}</Text>
            <Text style={type.small}>{low} bpm</Text>
          </View>
          <View accessible accessibilityLabel={`Heart rate from ${low} to ${high}`} style={styles.chart}>
            <Svg width={width} height={HEART}>
              <Path
                d={inside
                  .map(([at, bpm], i) => `${i ? 'L' : 'M'}${x(at).toFixed(1)} ${heartY(bpm).toFixed(1)}`)
                  .join('')}
                stroke={colors.green}
                strokeWidth={2}
                strokeLinejoin="round"
                fill="none"
              />
              {facts.heart && (
                <Circle cx={x(facts.heart.lowest[0])} cy={heartY(facts.heart.lowest[1])} r={4.5} fill={colors.text} />
              )}
            </Svg>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: 8 },
  chosen: { color: colors.text, minHeight: 22, fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row' },
  names: { width: 56 },
  name: { height: LANE, lineHeight: LANE },
  chart: { flex: 1 },
  hours: { flex: 1, height: 20 },
  hour: { position: 'absolute', width: 48, textAlign: 'center', fontVariant: ['tabular-nums'] },
  rates: { justifyContent: 'space-between', height: HEART },
});
