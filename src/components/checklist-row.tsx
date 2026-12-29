import { SymbolView } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';

import { Pop, Squish } from './motion';
import { isRestItem, type ItemId } from '@/lib/checklist';
import { lookOf } from '@/lib/looks';
import { colors, type } from '@/theme';

// `auto` says why the app ticked this item by itself. It then cannot be unticked.
type Props = { day: string; item: ItemId; done: boolean; auto?: string; onToggle: () => void };

export function ChecklistRow({ day, item, done, auto, onToggle }: Props) {
  const { title, icon, ...look } = lookOf(day, item);
  const hint = auto ?? look.hint;
  const locked = isRestItem(day, item) || auto !== undefined;
  return (
    <Squish
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done, disabled: locked }}
      accessibilityLabel={`${title}. ${hint}`}
      disabled={locked}
      onPress={onToggle}
      style={styles.row}
    >
      <SymbolView name={icon} size={24} tintColor={done ? colors.green : colors.muted} />
      <View style={styles.words}>
        <Text style={[type.title, done && styles.done]}>{title}</Text>
        <Text style={type.small}>{hint}</Text>
      </View>
      <Pop on={done}>
        <SymbolView
          name={done ? 'checkmark.circle.fill' : 'circle'}
          size={30}
          tintColor={done ? colors.green : colors.muted}
        />
      </Pop>
    </Squish>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 64, paddingVertical: 8 },
  words: { flex: 1, gap: 2 },
  done: { color: colors.muted, textDecorationLine: 'line-through' },
});
