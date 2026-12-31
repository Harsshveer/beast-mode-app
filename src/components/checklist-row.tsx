import { SymbolView } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';

import { Pop, Squish } from './motion';
import { Zoom } from './zoom';
import { isRestItem, type ItemId } from '@/lib/checklist';
import { lookOf } from '@/lib/looks';
import { colors, tintOf, type } from '@/theme';

// `auto` says why the app ticked this item by itself. It then cannot be unticked.
type Props = { day: string; item: ItemId; done: boolean; auto?: string; onToggle: () => void };

export function ChecklistRow({ day, item, done, auto, onToggle }: Props) {
  const { title, icon, ...look } = lookOf(day, item);
  const hint = auto ?? look.hint;
  const locked = isRestItem(day, item) || auto !== undefined;
  return (
    <View style={styles.row}>
      <Zoom href={`/detail/${item}`} arrow={false} style={styles.open}>
        <SymbolView name={icon} size={24} tintColor={done ? tintOf(item) : colors.muted} />
        <View style={styles.words}>
          <Text style={[type.title, done && styles.done]}>{title}</Text>
          <Text style={type.small}>{hint}</Text>
        </View>
      </Zoom>
      <Squish
        accessibilityRole="checkbox"
        accessibilityState={{ checked: done, disabled: locked }}
        accessibilityLabel={`${title} done`}
        disabled={locked}
        onPress={onToggle}
        style={styles.tick}
      >
        <Pop on={done}>
          <SymbolView
            name={done ? 'checkmark.circle.fill' : 'circle'}
            size={30}
            tintColor={done ? tintOf(item) : colors.muted}
          />
        </Pop>
      </Squish>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  open: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 64, paddingVertical: 8 },
  tick: { width: 52, height: 52, marginRight: -11, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1, gap: 2 },
  done: { color: colors.muted, textDecorationLine: 'line-through' },
});
