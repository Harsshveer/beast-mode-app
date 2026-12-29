import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedProps, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { colors } from '@/theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

type Props = { color: string; progress: number; size: number; width: number; children?: ReactNode };

export function ProgressRing({ color, progress, size, width, children }: Props) {
  const radius = (size - width) / 2;
  const length = 2 * Math.PI * radius;
  const shown = useSharedValue(progress);

  useEffect(() => {
    shown.set(withSpring(progress, { damping: 18, stiffness: 120, overshootClamping: true }));
  }, [progress, shown]);

  // A round line end would still draw a dot at zero, so an empty ring is hidden.
  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: length * (1 - shown.get()),
    opacity: shown.get() > 0.001 ? 1 : 0,
  }));

  const circle = { cx: size / 2, cy: size / 2, r: radius, strokeWidth: width, fill: 'none' };
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} style={styles.fromTop}>
        <Circle {...circle} stroke={colors.line} />
        <AnimatedCircle
          {...circle}
          animatedProps={animatedProps}
          stroke={color}
          strokeDasharray={length}
          strokeLinecap="round"
        />
      </Svg>
      <View style={styles.middle}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  fromTop: { transform: [{ rotate: '-90deg' }] },
  middle: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});
