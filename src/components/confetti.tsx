import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { colors, itemColors } from '@/theme';

const PALETTE = [...Object.values(itemColors), colors.gold];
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

// One burst each time `burst` goes up. It only decorates, so it never takes touches.
export function Confetti({ burst }: { burst: number }) {
  const progress = useSharedValue(1);
  useEffect(() => {
    if (burst === 0) return;
    progress.set(0);
    progress.set(withTiming(1, { duration: 1500, easing: Easing.out(Easing.cubic) }));
  }, [burst, progress]);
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
