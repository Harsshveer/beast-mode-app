import { Pressable, StyleSheet, Text } from 'react-native';

import { colors } from '@/theme';

type Props = { label: string; onPress: () => void; outline?: boolean; disabled?: boolean };

export function GoldButton({ label, onPress, outline = false, disabled = false }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, outline && styles.outline, (pressed || disabled) && styles.dim]}
    >
      <Text style={[styles.label, outline && styles.outlineLabel]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    borderRadius: 18,
    borderCurve: 'continuous',
    backgroundColor: colors.gold,
  },
  outline: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: colors.gold },
  dim: { opacity: 0.6 },
  label: { color: colors.background, fontSize: 18, fontWeight: '700' },
  outlineLabel: { color: colors.gold },
});
