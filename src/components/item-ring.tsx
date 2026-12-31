import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedProps, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { ITEM_IDS, type ItemId } from '@/lib/checklist';
import { colors, tintOf } from '@/theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const GAP = 0.018;

type Props = { done: ItemId[]; size: number; width: number; children?: ReactNode };

// One piece of the ring for each item.
export function ItemRing({ done, size, width, children }: Props) {
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} style={styles.fromTop}>
        {ITEM_IDS.map((item, index) => (
          <Piece key={item} on={done.includes(item)} index={index} color={tintOf(item)} size={size} width={width} />
        ))}
      </Svg>
      <View style={styles.middle}>{children}</View>
    </View>
  );
}

type PieceProps = { on: boolean; index: number; color: string; size: number; width: number };

function Piece({ on, index, color, size, width }: PieceProps) {
  const radius = (size - width) / 2;
  const around = 2 * Math.PI * radius;
  const start = (index / ITEM_IDS.length + GAP / 2) * around;
  const length = (1 / ITEM_IDS.length - GAP) * around;
  const filled = useSharedValue(0);

  useEffect(() => {
    filled.set(
      withDelay(on ? index * 60 : 0, withSpring(on ? 1 : 0, { damping: 16, stiffness: 110, overshootClamping: true })),
    );
  }, [filled, index, on]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDasharray: [length * filled.get(), around],
    opacity: filled.get() > 0.01 ? 1 : 0,
  }));
  const circle = { cx: size / 2, cy: size / 2, r: radius, strokeWidth: width, fill: 'none', strokeDashoffset: -start };
  return (
    <>
      <Circle {...circle} stroke={colors.empty} strokeDasharray={[length, around]} />
      <AnimatedCircle {...circle} stroke={color} animatedProps={animatedProps} />
    </>
  );
}

const styles = StyleSheet.create({
  fromTop: { transform: [{ rotate: '-90deg' }] },
  middle: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});
