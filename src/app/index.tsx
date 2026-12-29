import * as Haptics from 'expo-haptics';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { ChecklistRow } from '@/components/checklist-row';
import { GlassCard } from '@/components/glass-card';
import { GoldButton } from '@/components/gold-button';
import { ProgressRing } from '@/components/progress-ring';
import { Screen } from '@/components/screen';
import { StepsCard } from '@/components/steps-card';
import { WeekStrip } from '@/components/week-strip';
import { currentStreak, doneItems, isRestItem, ITEM_IDS, ITEMS_NEEDED, type ItemId } from '@/lib/checklist';
import { toDate } from '@/lib/days';
import { reachedStepGoal } from '@/lib/steps';
import { useStore, useToday } from '@/lib/store';
import { useStepCounter } from '@/lib/use-step-counter';
import { colors } from '@/theme';

const longDate = (day: string) =>
  toDate(day).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

export default function Today() {
  const { data, setCheck, addSteps } = useStore();
  const { checks, steps, stepGoal } = data;
  const today = useToday();
  const counter = useStepCounter(today, addSteps);
  const [pastDay, setPastDay] = useState<string | null>(null);
  const day = pastDay ?? today;

  const done = doneItems(checks, day);
  const left = ITEMS_NEEDED - done.length;
  const streak = currentStreak(checks, today);

  const toggle = (item: ItemId) => {
    const ticking = !done.includes(item);
    try {
      setCheck(day, item, ticking);
    } catch (error) {
      Alert.alert('Could not save', String(error));
      return;
    }
    if (ticking && left === 1) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  return (
    <Screen title="Beast Mode" subtitle={longDate(today)}>
      <GlassCard style={styles.hero}>
        <ProgressRing progress={done.length / ITEM_IDS.length} size={128} width={12}>
          <Text maxFontSizeMultiplier={1.2} style={styles.count}>
            {done.length}
            <Text style={styles.total}>/{ITEM_IDS.length}</Text>
          </Text>
        </ProgressRing>
        <View style={styles.heroWords}>
          <View style={styles.streak}>
            <SymbolView name="flame.fill" size={30} tintColor={streak > 0 ? colors.gold : colors.muted} />
            <Text style={styles.streakCount}>{streak}</Text>
          </View>
          <Text style={styles.streakLabel}>day streak</Text>
          <Text style={styles.message}>
            {left > 0 ? `${left} more and this day counts` : 'This day counts. Well done!'}
          </Text>
        </View>
      </GlassCard>

      <GlassCard style={styles.week}>
        <WeekStrip checks={checks} today={today} selected={day} onSelect={(next) => setPastDay(next === today ? null : next)} />
      </GlassCard>

      <StepsCard
        entry={steps[day]}
        goal={stepGoal}
        isToday={day === today}
        access={counter.access}
        error={counter.error}
        onAsk={counter.ask}
      />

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
            auto={item === 'steps' && reachedStepGoal(steps[day]) ? 'Goal reached, ticked by your iPhone' : undefined}
            onToggle={() => toggle(item)}
          />
        ))}
        {pastDay && <GoldButton label="Back to today" outline onPress={() => setPastDay(null)} />}
      </GlassCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  count: { color: colors.text, fontSize: 40, fontWeight: '800', fontVariant: ['tabular-nums'] },
  total: { color: colors.muted, fontSize: 22, fontWeight: '700' },
  heroWords: { flex: 1 },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  streakCount: { color: colors.text, fontSize: 40, fontWeight: '800', fontVariant: ['tabular-nums'] },
  streakLabel: { color: colors.gold, fontSize: 18, fontWeight: '700' },
  message: { color: colors.muted, fontSize: 16, lineHeight: 21, marginTop: 6 },
  week: { paddingHorizontal: 8, paddingVertical: 10 },
  list: { paddingVertical: 16 },
  listTitle: { color: colors.text, fontSize: 22, fontWeight: '800', marginBottom: 4 },
});
