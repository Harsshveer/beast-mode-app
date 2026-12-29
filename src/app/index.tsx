import * as Haptics from 'expo-haptics';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { ChecklistRow } from '@/components/checklist-row';
import { Confetti } from '@/components/confetti';
import { GlassCard } from '@/components/glass-card';
import { HealthCard } from '@/components/health-card';
import { ItemRing } from '@/components/item-ring';
import { MainButton } from '@/components/main-button';
import { CountUp, Pulse, Rise } from '@/components/motion';
import { Screen } from '@/components/screen';
import { StepsCard } from '@/components/steps-card';
import { WeekStrip } from '@/components/week-strip';
import { currentStreak, doneItems, isRestItem, ITEM_IDS, ITEMS_NEEDED, type ItemId } from '@/lib/checklist';
import { toDate } from '@/lib/days';
import { sleptEnough } from '@/lib/health';
import { syncHealth } from '@/lib/health-shortcut';
import { reachedStepGoal } from '@/lib/steps';
import { useStore, useToday } from '@/lib/store';
import { useHealthLinks } from '@/lib/use-health-links';
import { useStepCounter } from '@/lib/use-step-counter';
import { colors, itemColors } from '@/theme';

const longDate = (day: string) =>
  toDate(day).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

export default function Today() {
  const { data, setCheck, addSteps, addHealth } = useStore();
  const { checks, steps, stepGoal, health } = data;
  const today = useToday();
  const counter = useStepCounter(today, addSteps);
  useHealthLinks(addHealth);
  const [burst, setBurst] = useState(0);
  const [pastDay, setPastDay] = useState<string | null>(null);
  const day = pastDay ?? today;

  const done = doneItems(checks, day);
  const left = ITEMS_NEEDED - done.length;
  const streak = currentStreak(checks, today);

  const autoTick = (item: ItemId) => {
    if (item === 'steps' && reachedStepGoal(steps[day])) return 'Goal reached, ticked by your iPhone';
    if (item === 'sleep' && sleptEnough(health[day])) return '8 hours reached, ticked from Apple Health';
  };

  const toggle = (item: ItemId) => {
    const ticking = !done.includes(item);
    try {
      setCheck(day, item, ticking);
    } catch (error) {
      Alert.alert('Could not save', String(error));
      return;
    }
    if (ticking && left === 1) {
      setBurst((count) => count + 1);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  return (
    <Screen title="Beast Mode" subtitle={longDate(today)}>
      <Rise order={0}>
        <Confetti burst={burst} />
        <GlassCard style={styles.hero}>
          <ItemRing done={done} size={136} width={16}>
            <Text maxFontSizeMultiplier={1.2} style={styles.count}>
              {done.length}
              <Text style={styles.total}>/{ITEM_IDS.length}</Text>
            </Text>
          </ItemRing>
          <View style={styles.heroWords}>
            <View style={styles.streak}>
              <Pulse on={streak > 0}>
                <SymbolView name="flame.fill" size={32} tintColor={streak > 0 ? itemColors.meals : colors.muted} />
              </Pulse>
              <CountUp value={streak} style={styles.streakCount} />
            </View>
            <Text style={styles.streakLabel}>day streak</Text>
            <Text style={styles.message}>
              {left > 0 ? `${left} more and this day counts` : 'This day counts. Well done!'}
            </Text>
          </View>
        </GlassCard>
      </Rise>

      <Rise order={1}>
        <GlassCard style={styles.week}>
          <WeekStrip
            checks={checks}
            today={today}
            selected={day}
            onSelect={(next) => setPastDay(next === today ? null : next)}
          />
        </GlassCard>
      </Rise>

      <Rise order={2}>
        <StepsCard
          entry={steps[day]}
          goal={stepGoal}
          isToday={day === today}
          access={counter.access}
          error={counter.error}
          onAsk={counter.ask}
        />
      </Rise>

      <Rise order={3}>
        <GlassCard style={styles.list}>
          <Text accessibilityRole="header" style={styles.listTitle}>
            {pastDay ? longDate(pastDay) : "Today's checklist"}
          </Text>
          {ITEM_IDS.map((item) => (
            <ChecklistRow
              key={item}
              item={item}
              done={done.includes(item)}
              rest={isRestItem(day, item)}
              auto={autoTick(item)}
              onToggle={() => toggle(item)}
            />
          ))}
          {pastDay && <MainButton label="Back to today" outline onPress={() => setPastDay(null)} />}
        </GlassCard>
      </Rise>

      <Rise order={4}>
        <HealthCard entry={health[day]} onSync={syncHealth} />
      </Rise>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  count: { color: colors.text, fontSize: 42, fontWeight: '900', fontStyle: 'italic', fontVariant: ['tabular-nums'] },
  total: { color: colors.muted, fontSize: 22, fontWeight: '700' },
  heroWords: { flex: 1 },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  streakCount: {
    color: colors.text,
    fontSize: 42,
    fontWeight: '900',
    fontStyle: 'italic',
    fontVariant: ['tabular-nums'],
  },
  streakLabel: { color: itemColors.meals, fontSize: 18, fontWeight: '700' },
  message: { color: colors.muted, fontSize: 16, lineHeight: 21, marginTop: 6 },
  week: { paddingHorizontal: 8, paddingVertical: 10 },
  list: { paddingVertical: 16 },
  listTitle: { color: colors.text, fontSize: 22, fontWeight: '800', marginBottom: 4 },
});
