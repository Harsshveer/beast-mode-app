import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { soft } from '@/theme';

export function ProgressBar({ progress, color }: { progress: number; color: string }) {
  const shown = useSharedValue(0);
  useEffect(() => {
    shown.set(withSpring(Math.min(progress, 1), { damping: 17, stiffness: 70, overshootClamping: true }));
  }, [progress, shown]);
  const style = useAnimatedStyle(() => ({ width: `${shown.get() * 100}%` }));
  return (
    <View style={[styles.track, { backgroundColor: soft(color, 0.2) }]}>
      <Animated.View
        style={[styles.fill, { backgroundColor: color, boxShadow: `0 0 14px ${soft(color, 0.8)}` }, style]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 14, borderRadius: 7 },
  fill: { height: '100%', borderRadius: 7 },
});
