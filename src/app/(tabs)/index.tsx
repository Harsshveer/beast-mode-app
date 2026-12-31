import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { ChecklistRow } from '@/components/checklist-row';
import { Confetti } from '@/components/confetti';
import { Dots } from '@/components/dots';
import { Gauge } from '@/components/gauge';
import { GlassCard } from '@/components/glass-card';
import { ItemRing } from '@/components/item-ring';
import { MainButton } from '@/components/main-button';
import { MonthCard } from '@/components/month-card';
import { Pulse, Rise } from '@/components/motion';
import { PlanCard } from '@/components/plan-card';
import { RunCard } from '@/components/run-card';
import { Screen } from '@/components/screen';
import { StatTile } from '@/components/stat-tile';
import { WaterCard } from '@/components/water-card';
import { Zoom } from '@/components/zoom';
import { currentStreak, doneItems, ITEM_IDS, ITEMS_NEEDED } from '@/lib/checklist';
import { toDate } from '@/lib/days';
import { hoursText, SLEEP_GOAL_HOURS } from '@/lib/health';
import { monthOf, nextMonth } from '@/lib/history';
import { APP_NAME } from '@/lib/app';
import { useStore, useToday } from '@/lib/store';
import { useStepCounter } from '@/lib/use-step-counter';
import { useTick } from '@/lib/use-tick';
import { colors, GAP, type } from '@/theme';

const longDate = (day: string) =>
  toDate(day).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
const withCommas = (value: number) => value.toLocaleString('en-IN');

function greeting(hour = new Date().getHours()) {
  if (hour < 5) return 'Late night.';
  if (hour < 12) return 'Good morning.';
  return hour < 17 ? 'Good afternoon.' : 'Good evening.';
}

export default function Today() {
  const { data, addSteps } = useStore();
  const { checks, steps, stepGoal, health } = data;
  const { autoTick, toggle } = useTick();
  const today = useToday();
  const counter = useStepCounter(today, addSteps);
  const [pastDay, setPastDay] = useState<string | null>(null);
  const [shownMonth, setShownMonth] = useState<string | null>(null);
  const day = pastDay ?? today;
  const month = shownMonth ?? day;

  const done = doneItems(checks, day);
  const left = ITEMS_NEEDED - done.length;
  const streak = currentStreak(checks, today);
  const sleep = health[day]?.sleepHours;

  const walked = steps[day];
  // Never shows 0 for a day that was not measured.
  const count = walked?.steps ?? (!pastDay && counter.access === 'on' && !counter.error ? 0 : null);
  const goal = walked?.goal ?? stepGoal;
  const distance = walked?.meters != null ? `  ·  ${(walked.meters / 1000).toFixed(1)} km` : '';

  return (
    <Screen>
      <View style={styles.pills}>
        <View style={styles.pill}>
          <Text style={styles.pillText}>{longDate(today)}</Text>
        </View>
        <View accessible accessibilityLabel={`${streak} day streak`} style={styles.pill}>
          <Pulse on={streak > 0}>
            <SymbolView name="flame.fill" size={18} tintColor={streak > 0 ? colors.green : colors.muted} />
          </Pulse>
          <Text style={styles.pillText}>{streak}</Text>
        </View>
      </View>

      <Text accessibilityRole="header" style={type.hero}>
        {pastDay ? `${longDate(pastDay)}.` : greeting()}
        {'\n'}
        <Text style={type.heroStrong}>{left > 0 ? `${left} more and it counts.` : 'This day counts.'}</Text>
      </Text>

      <Zoom href="/detail/steps" arrow={false}>
        <Gauge
          label="Steps"
          value={count ?? 0}
          goal={goal}
          format={count === null ? () => '–' : withCommas}
          note={
            count === null ? 'Not counted' : `${Math.round((count / goal) * 100)}% of ${withCommas(goal)}${distance}`
          }
        />
      </Zoom>

      {counter.access === 'ask' && (
        <GlassCard style={styles.card}>
          <Text style={type.body}>Your iPhone already counts your steps. Allow {APP_NAME} to read them.</Text>
          <MainButton label="Count my steps" onPress={counter.ask} />
        </GlassCard>
      )}
      {counter.access === 'blocked' && (
        <GlassCard style={styles.card}>
          <Text style={type.body}>
            Step counting is off. In the iPhone's Settings, turn on Motion & Fitness for {APP_NAME}.
          </Text>
          <MainButton label="Open Settings" outline onPress={() => Linking.openSettings()} />
        </GlassCard>
      )}
      {counter.access === 'unavailable' && <Text style={type.body}>This phone cannot count steps.</Text>}
      {counter.error && <Text style={styles.error}>Could not read the steps: {counter.error}</Text>}

      <Rise order={0}>
        <Confetti day={day} on={left <= 0} />
        <View style={styles.tiles}>
          <StatTile
            href="/detail/checklist"
            label="Checklist"
            value={`${done.length}/${ITEM_IDS.length}`}
            note={`${ITEMS_NEEDED} needed`}
          >
            <ItemRing done={done} size={56} width={8} />
          </StatTile>
          <StatTile
            href="/detail/sleep"
            label="Sleep"
            value={sleep ? hoursText(sleep) : '–'}
            note={`Goal ${SLEEP_GOAL_HOURS}h`}
          >
            <Dots
              filled={Math.floor(sleep ?? 0)}
              columns={2}
              rows={SLEEP_GOAL_HOURS / 2}
              size={10}
              color={colors.green}
              empty={colors.empty}
            />
          </StatTile>
        </View>
      </Rise>

      <PlanCard day={day} today={today} />

      <Rise order={2}>
        <RunCard today={today} />
      </Rise>

      <Rise order={3}>
        <Zoom href="/detail/water" label="More about water">
          <WaterCard key={day} day={day} />
        </Zoom>
      </Rise>

      <Rise order={4}>
        <MonthCard
          data={data}
          month={monthOf(data, month, today)}
          today={today}
          selected={day}
          onSelect={(next) => setPastDay(next === today ? null : next)}
          onMove={(months) => setShownMonth(nextMonth(month, months))}
        />
      </Rise>

      <Rise order={5}>
        <GlassCard>
          <Text accessibilityRole="header" style={[type.title, styles.listTitle]}>
            {pastDay ? longDate(pastDay) : 'Today'}
          </Text>
          {ITEM_IDS.map((item) => (
            <ChecklistRow
              key={item}
              day={day}
              item={item}
              done={done.includes(item)}
              auto={autoTick(day, item)}
              onToggle={() => toggle(day, item)}
            />
          ))}
          {pastDay && (
            <MainButton
              label="Back to today"
              outline
              onPress={() => {
                setPastDay(null);
                setShownMonth(null);
              }}
            />
          )}
        </GlassCard>
      </Rise>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pills: { flexDirection: 'row', justifyContent: 'space-between' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: 'rgba(0,20,9,0.55)',
  },
  pillText: { color: colors.text, fontSize: 15, fontWeight: '500', fontVariant: ['tabular-nums'] },
  card: { gap: 14 },
  tiles: { flexDirection: 'row', gap: GAP / 2 },
  listTitle: { marginBottom: 6 },
  error: { color: colors.error, fontSize: 15 },
});
