import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';

import { colors } from '@/theme';

// Black screen with a soft gold light behind the cards, so the glass has something to reflect.
// The ScrollView must stay the outermost view: the native tab bar looks for it.
export function Screen({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
      <Svg width="100%" height={900} style={styles.glow} pointerEvents="none">
        <Defs>
          <RadialGradient id="glow">
            <Stop offset="0" stopColor={colors.gold} stopOpacity={0.42} />
            <Stop offset="1" stopColor={colors.gold} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx="82%" cy="150" rx="250" ry="210" fill="url(#glow)" />
        <Ellipse cx="8%" cy="560" rx="220" ry="230" fill="url(#glow)" opacity={0.5} />
      </Svg>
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

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 32, gap: 16 },
  glow: { position: 'absolute', top: -80, left: 0 },
  title: { color: colors.text, fontSize: 36, fontWeight: '800', letterSpacing: -0.5 },
  subtitle: { color: colors.gold, fontSize: 17, fontWeight: '600', marginTop: 2 },
});
