import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View, type ImageSourcePropType } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const HEIGHT_FOR_WIDTH = 1500 / 1300;
const EXTRA_WIDTH = 1.5;

type LayerProps = {
  source: ImageSourcePropType;
  width: number;
  follow: number;
  offset: SharedValue<number>;
  drift?: number;
  time?: number;
};

// One picture. It drifts and breathes if asked, and moves slower than the page, so the scene looks deep.
function Layer({ source, width, follow, offset, drift = 0, time = 0 }: LayerProps) {
  const wave = useSharedValue(0);
  useEffect(() => {
    if (time) wave.set(withRepeat(withTiming(1, { duration: time, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [time, wave]);
  const style = useAnimatedStyle(() => {
    const w = wave.get();
    return {
      opacity: time ? 0.55 + 0.4 * w : 1,
      transform: [
        { translateX: (w - 0.5) * drift },
        { translateY: Math.max(offset.get(), 0) * follow },
        { scaleX: 1 + w * (drift ? 0.12 : 0) },
      ],
    };
  });
  const size = { width: width * EXTRA_WIDTH, height: width * EXTRA_WIDTH * HEIGHT_FOR_WIDTH };
  return <Animated.Image source={source} style={[styles.layer, size, { left: (width - size.width) / 2 }, style]} />;
}

// Night sky, two moving northern lights and mountains, behind the top of every screen.
export function Scene({ offset, above }: { offset: SharedValue<number>; above: number }) {
  const { width } = useWindowDimensions();
  const top = useSafeAreaInsets().top + above;
  // Stays at the top edge when the page is pulled down.
  const pull = useAnimatedStyle(() => ({ transform: [{ translateY: Math.min(offset.get() + top, 0) }] }));
  const layer = { width, offset };
  return (
    <Animated.View
      pointerEvents="none"
      accessible={false}
      style={[styles.scene, { top: -top, height: width * EXTRA_WIDTH * HEIGHT_FOR_WIDTH }, pull]}
    >
      <Layer {...layer} source={require('../../assets/scene/sky.webp')} follow={0.5} />
      <Layer {...layer} source={require('../../assets/scene/aurora-a.webp')} follow={0.45} drift={70} time={9000} />
      <Layer {...layer} source={require('../../assets/scene/aurora-b.webp')} follow={0.4} drift={-90} time={13000} />
      <Layer {...layer} source={require('../../assets/scene/ridge.webp')} follow={0} />
      <View style={styles.shade} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  scene: { position: 'absolute', left: 0, right: 0, overflow: 'hidden' },
  layer: { position: 'absolute', top: 0 },
  // Keeps white text easy to read over the brightest green.
  shade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,10,4,0.28)' },
});
