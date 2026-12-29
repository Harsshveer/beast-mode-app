import { useEffect, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { colors, itemColors } from '@/theme';

// Black screen with coloured lights moving slowly behind the cards, so the glass has something to reflect.
// The ScrollView must stay the outermost view: the native tab bar looks for it.
export function Screen({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
      <View style={styles.lights} pointerEvents="none">
        <Light color={itemColors.workout} size={520} left={120} top={-150} move={-90} time={7000} />
        <Light color={itemColors.water} size={480} left={-240} top={230} move={120} time={9000} />
        <Light color={itemColors.sleep} size={520} left={130} top={600} move={-110} time={8000} />
        <Light color={itemColors.protein} size={460} left={-200} top={980} move={100} time={10000} />
      </View>
      <View>
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      </View>
      {children}
    </ScrollView>
  );
}

type LightProps = { color: string; size: number; left: number; top: number; move: number; time: number };

function Light({ color, size, left, top, move, time }: LightProps) {
  const drift = useSharedValue(0);
  useEffect(() => {
    drift.set(withRepeat(withTiming(1, { duration: time, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [drift, time]);
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: drift.get() * move },
      { translateY: drift.get() * 50 },
      { scale: 1 + drift.get() * 0.15 },
    ],
  }));
  const id = `light${color.slice(1)}`;
  return (
    <Animated.View style={[{ position: 'absolute', left, top }, style]}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id={id}>
            <Stop offset="0" stopColor={color} stopOpacity={0.5} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 32, gap: 16 },
  lights: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  title: { color: colors.text, fontSize: 38, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.5 },
  subtitle: { color: colors.volt, fontSize: 17, fontWeight: '700', marginTop: 2 },
});
