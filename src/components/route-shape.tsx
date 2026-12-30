import Svg, { Polyline } from 'react-native-svg';

import { SHAPE_SIZE, type RunSummary } from '@/lib/run';
import { colors } from '@/theme';

// The way as a small drawing, without a map.
export function RouteShape({ shape, size }: { shape: RunSummary['shape']; size: number }) {
  const edge = 8;
  return (
    <Svg
      pointerEvents="none"
      width={size}
      height={size}
      viewBox={`${-edge} ${-edge} ${SHAPE_SIZE + edge * 2} ${SHAPE_SIZE + edge * 2}`}
    >
      {shape.map((line, i) => (
        <Polyline
          key={i}
          points={line.map((place) => place.join(',')).join(' ')}
          stroke={colors.green}
          strokeWidth={6}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      ))}
    </Svg>
  );
}
