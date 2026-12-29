import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { colors } from '@/theme';

const PALETTE = [colors.green, colors.greenDark, colors.paper, '#8DFFB0'];
const PIECES = Array.from({ length: 42 }, (_, i) => {
  const angle = (i * 137.5 * Math.PI) / 180;
  const speed = 110 + ((i * 53) % 130);
  return {
    x: Math.cos(angle) * speed,
    y: Math.sin(angle) * speed,
    turn: (i % 2 ? 1 : -1) * (360 + i * 20),
    color: PALETTE[i % PALETTE.length],
  };
});

// One burst when the day starts to count. It only decorates, so it never takes touches.
export function Confetti({ day, on }: { day: string; on: boolean }) {
  const progress = useSharedValue(1);
  const before = useRef({ day, on });
  useEffect(() => {
    if (on && !before.current.on && before.current.day === day) {
      progress.set(0);
      progress.set(withTiming(1, { duration: 1500, easing: Easing.out(Easing.cubic) }));
    }
    before.current = { day, on };
  }, [day, on, progress]);
  return (
    <View pointerEvents="none" style={styles.middle}>
      {PIECES.map((piece, i) => (
        <Piece key={i} {...piece} progress={progress} />
      ))}
    </View>
  );
}

type PieceProps = (typeof PIECES)[number] & { progress: SharedValue<number> };

function Piece({ x, y, turn, color, progress }: PieceProps) {
  const style = useAnimatedStyle(() => {
    const p = progress.get();
    return {
      opacity: p === 1 ? 0 : 1 - p ** 3,
      transform: [{ translateX: x * p }, { translateY: y * p + 190 * p * p }, { rotate: `${turn * p}deg` }],
    };
  });
  return <Animated.View style={[styles.piece, { backgroundColor: color }, style]} />;
}

const styles = StyleSheet.create({
  middle: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  piece: { position: 'absolute', width: 8, height: 14, borderRadius: 2 },
});
