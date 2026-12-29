import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { StyleSheet, View, type ViewProps } from 'react-native';

import { colors } from '@/theme';

const hasGlass = isLiquidGlassAvailable() && isGlassEffectAPIAvailable();

// Apple's own glass where the iPhone has it, a see-through card everywhere else.
export function GlassCard({ style, ...props }: ViewProps) {
  if (hasGlass) return <GlassView colorScheme="dark" style={[styles.card, style]} {...props} />;
  return <View style={[styles.card, styles.fallback, style]} {...props} />;
}

const styles = StyleSheet.create({
  card: { borderRadius: 28, borderCurve: 'continuous', padding: 20 },
  fallback: { backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: colors.line },
});
