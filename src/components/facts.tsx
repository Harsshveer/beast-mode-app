import { StyleSheet, Text, View } from 'react-native';

import type { Fact } from '@/lib/details';
import { type } from '@/theme';

// Small numbers side by side, two in a row.
export function Facts({ facts }: { facts: Fact[] }) {
  return (
    <View style={styles.facts}>
      {facts.map(({ label, value }) => (
        <View key={label} accessible style={styles.fact}>
          <Text style={type.small}>{label}</Text>
          <Text adjustsFontSizeToFit numberOfLines={1} style={[type.title, styles.value]}>
            {value}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  facts: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 18 },
  fact: { width: '50%', gap: 2, paddingRight: 10 },
  value: { fontVariant: ['tabular-nums'] },
});
