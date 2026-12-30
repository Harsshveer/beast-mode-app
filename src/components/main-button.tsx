import { StyleSheet, Text } from 'react-native';

import { Squish } from './motion';
import { colors } from '@/theme';

type Props = { label: string; onPress: () => void; outline?: boolean; disabled?: boolean };

export function MainButton({ label, onPress, outline = false, disabled = false }: Props) {
  return (
    <Squish
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, outline && styles.outline, disabled && styles.dim]}
    >
      <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.label, outline && styles.outlineLabel]}>
        {label}
      </Text>
    </Squish>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    borderRadius: 27,
    borderCurve: 'continuous',
    backgroundColor: colors.green,
  },
  outline: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: colors.green },
  dim: { opacity: 0.6 },
  label: { color: colors.background, fontSize: 18, fontWeight: '700' },
  outlineLabel: { color: colors.green },
});
