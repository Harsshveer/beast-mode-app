import { SymbolView } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';

import { Pop, Squish } from './motion';
import type { Exercise } from '@/lib/plan';
import { colors, type } from '@/theme';

// Without `onToggle` it only shows the exercise, for days that are not here yet.
type Props = { exercise: Exercise; done: boolean; how?: boolean; onToggle?: () => void };

export function ExerciseRow({ exercise, done, how = false, onToggle }: Props) {
  return (
    <View style={styles.row}>
      <View accessible style={styles.words}>
        <Text style={[type.body, styles.name, done && styles.done]}>{exercise.name}</Text>
        <Text style={styles.dose}>{exercise.dose}</Text>
        {how && <Text style={type.small}>{exercise.how}</Text>}
      </View>
      {onToggle && (
        <Squish
          accessibilityRole="checkbox"
          accessibilityState={{ checked: done }}
          accessibilityLabel={`${exercise.name} done`}
          onPress={onToggle}
          style={styles.tick}
        >
          <Pop on={done}>
            <SymbolView
              name={done ? 'checkmark.circle.fill' : 'circle'}
              size={30}
              tintColor={done ? colors.green : colors.muted}
            />
          </Pop>
        </Squish>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingVertical: 6 },
  words: { flex: 1, gap: 2 },
  name: { color: colors.text, fontWeight: '500' },
  done: { color: colors.muted, textDecorationLine: 'line-through' },
  dose: { color: colors.green, fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
  tick: { width: 52, height: 52, marginRight: -11, alignItems: 'center', justifyContent: 'center' },
});
