import { SymbolView } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';

import { Squish } from './motion';
import { doneItems, ITEM_IDS } from '@/lib/checklist';
import { lookOf } from '@/lib/looks';
import { useStore, useToday } from '@/lib/store';
import { useTick } from '@/lib/use-tick';
import { colors, type } from '@/theme';

// The main button, just above the tabs where the thumb rests: the next open item of today.
export function NextUp() {
  const { data } = useStore();
  const { toggle } = useTick();
  const today = useToday();
  const done = doneItems(data.checks, today);
  const next = ITEM_IDS.find((item) => !done.includes(item));
  if (!next) {
    return (
      <View style={styles.bar}>
        <SymbolView name="checkmark.seal.fill" size={22} tintColor={colors.green} />
        <Text numberOfLines={1} style={[type.title, styles.name]}>
          Everything done today
        </Text>
      </View>
    );
  }
  const { title, icon } = lookOf(today, next);
  return (
    <View style={styles.bar}>
      <SymbolView name={icon} size={22} tintColor={colors.green} />
      <Text numberOfLines={1} style={[type.title, styles.name]}>
        {title}
      </Text>
      <Squish
        accessibilityRole="button"
        accessibilityLabel={`${title} done`}
        hitSlop={8}
        onPress={() => toggle(today, next)}
        style={styles.button}
      >
        <Text maxFontSizeMultiplier={1.1} style={styles.label}>
          Done
        </Text>
      </Squish>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 18, paddingRight: 7 },
  name: { flex: 1 },
  button: {
    height: 34,
    justifyContent: 'center',
    paddingHorizontal: 20,
    borderRadius: 17,
    backgroundColor: colors.green,
  },
  label: { color: colors.background, fontSize: 16, fontWeight: '700' },
});
