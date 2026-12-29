import { SymbolView, type SFSymbol } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';

import { Pop, Squish } from './motion';
import type { ItemId } from '@/lib/checklist';
import { colors, itemColors, soft } from '@/theme';

type Look = { title: string; hint: string; icon: SFSymbol };

const LOOKS: Record<ItemId, Look> = {
  workout: { title: 'Workout', hint: 'Warm-up, training, cool-down', icon: 'figure.run' },
  steps: { title: 'Steps', hint: 'Daily step goal reached', icon: 'shoeprints.fill' },
  water: { title: 'Water', hint: '2 to 3 litres', icon: 'drop.fill' },
  protein: { title: 'Protein', hint: 'Daily protein goal reached', icon: 'bolt.fill' },
  meals: { title: 'Meals', hint: 'Ate all planned meals', icon: 'fork.knife' },
  stretching: { title: 'Stretching', hint: '5 to 10 minutes', icon: 'figure.flexibility' },
  sleep: { title: 'Sleep', hint: '8 hours or more last night', icon: 'moon.fill' },
};
const REST: Look = { title: 'Rest day', hint: 'Sunday rest counts. A light walk is enough.', icon: 'leaf.fill' };

// `auto` says why the app ticked this item by itself. It then cannot be unticked.
type Props = { item: ItemId; done: boolean; rest: boolean; auto?: string; onToggle: () => void };

export function ChecklistRow({ item, done, rest, auto, onToggle }: Props) {
  const { title, icon, ...look } = rest ? REST : LOOKS[item];
  const hint = auto ?? look.hint;
  const locked = rest || auto !== undefined;
  const color = itemColors[item];
  return (
    <Squish
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done, disabled: locked }}
      accessibilityLabel={`${title}. ${hint}`}
      disabled={locked}
      onPress={onToggle}
      style={styles.row}
    >
      <View style={[styles.icon, { backgroundColor: soft(color, done ? 0.32 : 0.14) }]}>
        <SymbolView name={icon} size={22} tintColor={color} />
      </View>
      <View style={styles.words}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.hint}>{hint}</Text>
      </View>
      <Pop on={done}>
        <SymbolView
          name={done ? 'checkmark.circle.fill' : 'circle'}
          size={32}
          tintColor={done ? color : colors.muted}
        />
      </Pop>
    </Squish>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 68, paddingVertical: 10 },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  words: { flex: 1 },
  title: { color: colors.text, fontSize: 19, fontWeight: '700' },
  hint: { color: colors.muted, fontSize: 15, marginTop: 1 },
});
