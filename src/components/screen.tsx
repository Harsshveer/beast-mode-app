import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedRef, useScrollOffset } from 'react-native-reanimated';

import { Scene } from './scene';
import { colors, GAP } from '@/theme';

// The ScrollView must stay the outermost view: the native tab bar looks for it.
export function Screen({ children }: { children: ReactNode }) {
  const ref = useAnimatedRef<Animated.ScrollView>();
  const offset = useScrollOffset(ref);
  return (
    <Animated.ScrollView
      ref={ref}
      style={styles.screen}
      contentContainerStyle={styles.content}
      contentInsetAdjustmentBehavior="automatic"
      showsVerticalScrollIndicator={false}
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
    >
      <Scene offset={offset} />
      <View style={styles.items}>{children}</View>
    </Animated.ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingBottom: 48 },
  items: { paddingHorizontal: 20, paddingTop: 12, gap: GAP },
});
