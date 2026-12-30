import { useEffect, useRef } from 'react';
import Animated, {
  Easing,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, Ellipse, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { colors } from '@/theme';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedRect = Animated.createAnimatedComponent(Rect);

const WIDTH = 120;
const HEIGHT = 176;
// The glass is a little wider at the top.
const RIM = 24;
const FLOOR = 160;
const HALF_RIM = 52;
const HALF_FLOOR = 40;
const FULL = 38;
const POINTS = 16;

// The water from its waving top down to the round floor. `level` goes from 0 to 1.
function waterPath(level: number, phase: number, lift: number) {
  'worklet';
  if (level < 0.005) return 'M0 0';
  const top = FLOOR - level * (FLOOR - FULL);
  const half = HALF_FLOOR + ((FLOOR - top) / (FLOOR - RIM)) * (HALF_RIM - HALF_FLOOR) - 3;
  const middle = WIDTH / 2;
  let path = '';
  for (let i = 0; i <= POINTS; i += 1) {
    const x = middle - half + (2 * half * i) / POINTS;
    const y = top + Math.sin((i / POINTS) * Math.PI * 2 + phase) * lift;
    path += `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  const floor = HALF_FLOOR - 3;
  return `${path}L${middle + floor} ${FLOOR}Q${middle} ${FLOOR + 14} ${middle - floor} ${FLOOR}Z`;
}

export function WaterGlass({ part, size }: { part: number; size: number }) {
  const still = useReducedMotion();
  const level = useSharedValue(still ? part : 0);
  const phase = useSharedValue(0);
  const splash = useSharedValue(0);
  const stream = useSharedValue(0);
  const before = useRef(part);

  useEffect(() => {
    if (still) level.set(part);
    else {
      level.set(withSpring(part, { damping: 18, stiffness: 60, overshootClamping: true }));
      if (part > before.current) {
        stream.set(withSequence(withTiming(1, { duration: 120 }), withDelay(450, withTiming(0, { duration: 200 }))));
        splash.set(withSequence(withTiming(1, { duration: 200 }), withTiming(0, { duration: 1800 })));
      }
    }
    before.current = part;
  }, [level, part, splash, still, stream]);

  useEffect(() => {
    if (!still) phase.set(withRepeat(withTiming(Math.PI * 2, { duration: 2600, easing: Easing.linear }), -1));
  }, [phase, still]);

  const water = useAnimatedProps(() => ({
    d: waterPath(level.get(), phase.get(), still ? 0 : 1.6 + splash.get() * 4),
  }));
  const pour = useAnimatedProps(() => ({
    height: FLOOR - level.get() * (FLOOR - FULL),
    opacity: stream.get() * 0.9,
  }));

  const middle = WIDTH / 2;
  const sides = `M${middle - HALF_RIM} ${RIM}L${middle - HALF_FLOOR} ${FLOOR}Q${middle} ${FLOOR + 16} ${middle + HALF_FLOOR} ${FLOOR}L${middle + HALF_RIM} ${RIM}`;
  return (
    <Svg width={size} height={(size * HEIGHT) / WIDTH} viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
      <Defs>
        <LinearGradient id="water" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={colors.green} stopOpacity={0.95} />
          <Stop offset="0.45" stopColor={colors.green} stopOpacity={0.62} />
          <Stop offset="1" stopColor={colors.greenDark} stopOpacity={0.9} />
        </LinearGradient>
      </Defs>
      <Path d={`${sides}Z`} fill="rgba(210,255,225,0.06)" />
      <AnimatedRect animatedProps={pour} x={middle - 3} y={0} width={6} rx={3} fill={colors.green} />
      <AnimatedPath animatedProps={water} fill="url(#water)" />
      <Path d={sides} fill="none" stroke="rgba(228,255,238,0.55)" strokeWidth={2} strokeLinecap="round" />
      <Ellipse cx={middle} cy={RIM} rx={HALF_RIM} ry={6} fill="none" stroke="rgba(228,255,238,0.55)" strokeWidth={2} />
      <Path
        d={`M${middle - HALF_RIM + 11} ${RIM + 16}L${middle - HALF_FLOOR + 9} ${FLOOR - 14}`}
        stroke="rgba(255,255,255,0.28)"
        strokeWidth={4}
        strokeLinecap="round"
      />
    </Svg>
  );
}
