import { useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import Svg, { G, Path, Text as SvgText } from 'react-native-svg';

import { useRunning } from './motion';
import { colors } from '@/theme';

const SIZE = 340;
const HEIGHT = 300;
const MARGIN = 18;
const TILT = 0.78;
const BAR = 0.36;
const TALLEST = 2.4;
const START_TURN = -0.62;

type Props = {
  rows: string[];
  columns: string[];
  values: (number | null)[][];
  selected: number | null;
  spoken: string;
};

type Point = [number, number];

// Bars in 3D, drawn by hand: turn every corner, flatten it, and paint from back to front.
export function Graph3D({ rows, columns, values, selected, spoken }: Props) {
  const [turn, setTurn] = useState(START_TURN);
  const grown = useRunning(1);
  const turnAtStart = useRef(START_TURN);
  const latest = useRef(turn);
  latest.current = turn;

  // Only sideways moves turn the graph, so the page still scrolls.
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, { dx, dy }) => Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy),
        onPanResponderGrant: () => {
          turnAtStart.current = latest.current;
        },
        onPanResponderMove: (_, { dx }) => setTurn(turnAtStart.current + dx / 110),
        onPanResponderTerminationRequest: () => false,
      }),
    [],
  );

  const angle = turn - (1 - grown) * 0.9;
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  const midX = (columns.length - 1) / 2;
  const midZ = (rows.length - 1) / 2;
  const scale = SIZE / (Math.hypot(columns.length, rows.length) + 1.8);
  const depth = (x: number, z: number) => (x - midX) * sin + (z - midZ) * cos;
  const flat = (x: number, y: number, z: number): Point => {
    const near = depth(x, z);
    const zoom = scale * (1 + near * 0.022);
    const across = (x - midX) * cos - (z - midZ) * sin;
    return [SIZE / 2 + across * zoom, HEIGHT * 0.54 + (near * Math.sin(TILT) - y * Math.cos(TILT)) * zoom];
  };
  const shape = (points: Point[]) => `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`;
  // Points that run clockwise on the screen face the viewer.
  const faces = ([a, b, c]: Point[]) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0;

  const bars = values
    .flatMap((row, z) => row.map((value, x) => ({ x, z, value })))
    .sort((a, b) => depth(a.x, a.z) - depth(b.x, b.z));

  return (
    <View {...pan.panHandlers} accessible accessibilityRole="image" accessibilityLabel={spoken} style={styles.graph}>
      <Svg width="100%" height="100%" viewBox={`${-MARGIN} 0 ${SIZE + 2 * MARGIN} ${HEIGHT}`}>
        {bars.map(({ x, z, value }) => {
          const [l, r, b, f] = [x - BAR, x + BAR, z - BAR, z + BAR];
          const lid = (y: number): Point[] => [flat(l, y, b), flat(r, y, b), flat(r, y, f), flat(l, y, f)];
          const base = lid(0);
          const faded = selected !== null && selected !== z ? 0.22 : 1;
          const key = `${x}-${z}`;
          if (!value) {
            // Outline only: not tracked yet. Filled tile: tracked, but nothing done.
            return (
              <Path
                key={key}
                d={shape(base)}
                fill={value === null ? 'none' : colors.empty}
                stroke={colors.line}
                strokeWidth={0.7}
                opacity={faded}
              />
            );
          }
          const top = lid(value * TALLEST * grown);
          const sides = [0, 1, 2, 3].map((i) => {
            const j = (i + 1) % 4;
            return { i, points: [top[j], top[i], base[i], base[j]] };
          });
          return (
            <G key={key} opacity={faded}>
              {sides.map(
                ({ i, points }) =>
                  faces(points) && <Path key={i} d={shape(points)} fill={i % 2 ? '#0C7A33' : '#14A046'} />,
              )}
              <Path d={shape(top)} fill={value === 1 ? colors.green : '#7FCF97'} />
            </G>
          );
        })}
        {columns.map((label, x) => {
          // Dates are too long to fit under every bar.
          if (label.length > 3 && x % 2) return null;
          const [px, py] = flat(x, 0, cos > 0 ? rows.length - 0.1 : -0.9);
          return (
            <SvgText key={`c${x}`} x={px} y={py + 4} fill={colors.muted} fontSize={11.5} textAnchor="middle">
              {label}
            </SvgText>
          );
        })}
        {rows.map((label, z) => {
          const right = sin < 0;
          const [px, py] = flat(right ? -0.7 : columns.length - 0.3, 0, z);
          return (
            <SvgText
              key={`r${z}`}
              x={px}
              y={py + 4}
              fill={selected === z ? colors.text : colors.muted}
              fontSize={11.5}
              fontWeight={selected === z ? '700' : '400'}
              textAnchor={px < SIZE / 2 ? 'end' : 'start'}
            >
              {label}
            </SvgText>
          );
        })}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  graph: { width: '100%', aspectRatio: (SIZE + 2 * MARGIN) / HEIGHT },
});
