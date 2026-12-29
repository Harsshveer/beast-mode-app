import { StyleSheet, Text, View } from 'react-native';

import { Squish } from './motion';
import { colors } from '@/theme';

type Props<T> = { options: readonly { value: T; label: string }[]; value: T; onChange: (value: T) => void };

export function Choice<T extends string | number | null>({ options, value, onChange }: Props<T>) {
  return (
    <View style={styles.row}>
      {options.map((option) => {
        const on = option.value === value;
        return (
          <Squish
            key={String(option.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            hitSlop={4}
            onPress={() => onChange(option.value)}
            style={[styles.option, on && styles.on]}
          >
            <Text style={[styles.label, on && styles.onLabel]}>{option.label}</Text>
          </Squish>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: {
    minHeight: 38,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 19,
    backgroundColor: colors.empty,
  },
  on: { backgroundColor: colors.paper },
  label: { color: colors.text, fontSize: 15, fontWeight: '500' },
  onLabel: { color: colors.ink },
});
