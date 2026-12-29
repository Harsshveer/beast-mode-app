import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, Text, type PressableProps, type StyleProp, type TextProps, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

// Slides a card up when the screen opens. It never fades: Apple's glass disappears inside a see-through view.
export function Rise({ order, children }: { order: number; children: ReactNode }) {
  const away = useSharedValue(1);
  useEffect(() => {
    away.set(withDelay(order * 70, withSpring(0, { damping: 15, stiffness: 110 })));
  }, [away, order]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: away.get() * 90 }, { scale: 1 - away.get() * 0.08 }],
  }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type SquishProps = Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle> };

// A button that sinks in under the finger and springs back.
export function Squish({ style, ...props }: SquishProps) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <AnimatedPressable
      {...props}
      onPressIn={() => scale.set(withSpring(0.95, { damping: 20, stiffness: 400 }))}
      onPressOut={() => scale.set(withSpring(1, { damping: 9, stiffness: 260 }))}
      style={[style, animated]}
    />
  );
}

// Jumps once each time `on` becomes true.
export function Pop({ on, children }: { on: boolean; children: ReactNode }) {
  const scale = useSharedValue(1);
  const before = useRef(on);
  useEffect(() => {
    if (on && !before.current) {
      scale.set(withSequence(withTiming(1.4, { duration: 110 }), withSpring(1, { damping: 7, stiffness: 220 })));
    }
    before.current = on;
  }, [on, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

// Keeps growing and shrinking a little, like a flame.
export function Pulse({ on, children }: { on: boolean; children: ReactNode }) {
  const scale = useSharedValue(1);
  useEffect(() => {
    const beat = { duration: 650, easing: Easing.inOut(Easing.quad) };
    scale.set(on ? withRepeat(withSequence(withTiming(1.18, beat), withTiming(1, beat)), -1) : withTiming(1));
  }, [on, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

type CountProps = Omit<TextProps, 'children'> & { value: number; format?: (value: number) => string };

// Runs up or down to a new number. A screen reader always hears the real one.
export function CountUp({ value, format = String, ...props }: CountProps) {
  const still = useReducedMotion();
  const [shown, setShown] = useState(still ? value : 0);
  const from = useRef(shown);
  useEffect(() => {
    if (still) {
      setShown(value);
      return;
    }
    const start = from.current;
    const began = Date.now();
    let frame = requestAnimationFrame(function step() {
      const part = Math.min((Date.now() - began) / 700, 1);
      from.current = start + (value - start) * (1 - (1 - part) ** 3);
      setShown(from.current);
      if (part < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value, still]);
  return (
    <Text {...props} accessibilityLabel={format(value)}>
      {format(Math.round(shown))}
    </Text>
  );
}
