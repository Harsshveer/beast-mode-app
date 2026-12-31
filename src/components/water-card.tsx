import * as Haptics from 'expo-haptics';
import { SymbolView } from 'expo-symbols';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { GlassCard } from './glass-card';
import { Squish } from './motion';
import { WaterGlass } from './water-glass';
import { useStore } from '@/lib/store';
import { DRINKS, litres, waterOf } from '@/lib/water';
import { colors, type } from '@/theme';

// A tap for each drink. A ring cannot measure water, so it is only ever what was tapped or logged.
export function WaterCard({ day }: { day: string }) {
  const { data, drink, undoDrink } = useStore();
  const total = waterOf(data, day);
  const fromHealth = data.health[day]?.waterMl ?? 0;
  const goal = data.waterGoal;

  const change = (action: () => void) => {
    try {
      action();
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (error) {
      Alert.alert('Could not save', String(error));
    }
  };

  return (
    <GlassCard style={styles.card}>
      <WaterGlass part={Math.min(total / goal, 1)} size={112} />
      <View style={styles.side}>
        <View accessible style={styles.words}>
          <Text style={type.title}>Water</Text>
          <Text style={type.hero}>{litres(total)}</Text>
          <Text style={type.small}>
            {total >= goal ? 'Goal reached' : `${litres(goal - total)} left of ${litres(goal)}`}
          </Text>
          {fromHealth > 0 && <Text style={type.small}>{litres(fromHealth)} from Apple Health</Text>}
        </View>
        <View style={styles.buttons}>
          {DRINKS.map((ml) => (
            <Squish
              key={ml}
              accessibilityRole="button"
              accessibilityLabel={`Add ${ml} millilitres`}
              onPress={() => change(() => drink(day, ml))}
              style={styles.button}
            >
              <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.label}>
                +{ml}
              </Text>
            </Squish>
          ))}
          <Squish
            accessibilityRole="button"
            accessibilityLabel="Undo the last drink"
            disabled={!data.water[day]}
            onPress={() => change(() => undoDrink(day))}
            style={[styles.undo, !data.water[day] && styles.dim]}
          >
            <SymbolView name="arrow.uturn.backward" size={18} tintColor={colors.text} />
          </Squish>
        </View>
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  side: { flex: 1, gap: 16 },
  words: { gap: 2 },
  buttons: { flexDirection: 'row', gap: 8 },
  button: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
    backgroundColor: colors.water,
  },
  label: { color: colors.background, fontSize: 16, fontWeight: '700' },
  undo: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
    backgroundColor: colors.empty,
  },
  dim: { opacity: 0.4 },
});
