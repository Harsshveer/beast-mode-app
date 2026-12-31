import { useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Choice } from '@/components/choice';
import { Facts } from '@/components/facts';
import { GlassCard } from '@/components/glass-card';
import { HistoryChart } from '@/components/history-chart';
import { MainButton } from '@/components/main-button';
import { Rise } from '@/components/motion';
import { PressureForm } from '@/components/pressure-form';
import { Screen } from '@/components/screen';
import { RecoveryCard } from '@/components/recovery-card';
import { NightCard, SleepHabitsCard, SleepTimelineCard } from '@/components/night-card';
import { StressCard } from '@/components/stress-card';
import { WaterCard } from '@/components/water-card';
import { WeightForm } from '@/components/weight-form';
import { doneItems, isRestItem } from '@/lib/checklist';
import { addDays, toDate } from '@/lib/days';
import {
  factsOf,
  habitStreak,
  HABITS,
  isHabit,
  isMeasure,
  MEASURES,
  RANGES,
  spotsOf,
  type HabitId,
  type Measure,
  type MeasureId,
  type Range,
} from '@/lib/details';
import { firstDay } from '@/lib/history';
import { lookOf } from '@/lib/looks';
import { useStore, useToday } from '@/lib/store';
import { useTick } from '@/lib/use-tick';
import { colors, tintOf, type } from '@/theme';

const longDate = (day: string) =>
  toDate(day).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

function About({ text }: { text: string[] }) {
  return (
    <GlassCard style={styles.about}>
      <Text style={type.title}>Good to know</Text>
      {text.map((line) => (
        <Text key={line} style={type.body}>
          {line}
        </Text>
      ))}
    </GlassCard>
  );
}

function MeasurePage({ id }: { id: MeasureId }) {
  const measure: Measure = MEASURES[id];
  const { data } = useStore();
  const today = useToday();
  const [range, setRange] = useState<Range>(7);
  const [picked, setPicked] = useState<string | null>(null);

  const spots = spotsOf(measure, data, today, range);
  const known = spots.filter(({ value }) => value !== null);
  // Opens on the newest day that has a number.
  const spot = spots.find(({ key }) => key === picked) ?? known.at(-1) ?? spots.at(-1)!;
  const more = spot.days.length === 1 ? measure.more?.(data, spot.days[0]) : null;
  const goal = measure.goal?.(data);
  // One night or one day is picked in the chart. A week has no single night.
  const day = spot.days.length === 1 && spot.value !== null ? spot.days[0] : null;

  return (
    <Screen header>
      <View accessible style={styles.head}>
        <View style={styles.name}>
          <SymbolView name={measure.icon} size={22} tintColor={tintOf(id)} />
          <Text accessibilityRole="header" style={type.title}>
            {measure.title}
          </Text>
        </View>
        <Text adjustsFontSizeToFit numberOfLines={1} style={styles.big}>
          {spot.value === null ? '–' : measure.show(spot.value)}
        </Text>
        <Text style={[type.body, styles.when]}>{spot.title}</Text>
        {more && <Text style={[type.body, styles.when]}>{more}</Text>}
      </View>

      {id === 'sleep' && day && (
        <>
          <Rise order={0}>
            <NightCard key={day} night={data.nights[day]} />
          </Rise>
          <Rise order={1}>
            <RecoveryCard data={data} day={day} />
          </Rise>
        </>
      )}
      {id === 'recovery' && (
        <Rise order={0}>
          <RecoveryCard data={data} day={day ?? today} />
        </Rise>
      )}

      <Rise order={0}>
        <GlassCard style={styles.card}>
          <Choice
            options={RANGES}
            value={range}
            onChange={(next) => {
              setRange(next);
              setPicked(null);
            }}
          />
          {known.length === 0 ? (
            <Text style={type.body}>Nothing saved in this time yet.</Text>
          ) : (
            <>
              <HistoryChart
                key={range}
                spots={spots}
                total={measure.total}
                goal={goal}
                blue={id === 'water'}
                show={measure.show}
                selected={spot.key}
                onSelect={setPicked}
              />
              {goal !== undefined && <Text style={type.small}>Dashed line: goal, {measure.show(goal)}</Text>}
              <Facts facts={factsOf(measure, data, today, range)} />
            </>
          )}
        </GlassCard>
      </Rise>

      {id === 'sleep' && (
        <>
          {day && data.nights[day] && <SleepTimelineCard key={day} night={data.nights[day]} />}
          <SleepHabitsCard nights={data.nights} today={today} />
        </>
      )}
      {id === 'water' && (
        <Rise order={1}>
          <WaterCard day={today} />
        </Rise>
      )}
      {id === 'stress' && (
        <Rise order={1}>
          <StressCard today={today} />
        </Rise>
      )}
      {id === 'pressure' && (
        <Rise order={1}>
          <PressureForm today={today} />
        </Rise>
      )}
      {id === 'weight' && (
        <Rise order={1}>
          <WeightForm today={today} />
        </Rise>
      )}

      <Rise order={2}>
        <About text={measure.about} />
      </Rise>

      {known.length > 0 && (
        <Rise order={3}>
          <GlassCard>
            <Text style={[type.title, styles.listTitle]}>{range === 84 ? 'Every week' : 'Every day'}</Text>
            {known.toReversed().map(({ key, days, title, value }) => {
              const extra = days.length === 1 ? measure.more?.(data, key) : null;
              return (
                <View key={key} accessible style={styles.row}>
                  <View style={styles.words}>
                    <Text style={[type.body, styles.day]}>{title.replace(', average', '')}</Text>
                    {extra && <Text style={type.small}>{extra}</Text>}
                  </View>
                  <Text style={[type.title, styles.value]}>{measure.show(value!)}</Text>
                </View>
              );
            })}
          </GlassCard>
        </Rise>
      )}
    </Screen>
  );
}

const WEEKS = 5;

function HabitPage({ id }: { id: HabitId }) {
  const { data } = useStore();
  const { toggle } = useTick();
  const today = useToday();
  const { title, icon } = lookOf(today, id);
  const first = firstDay(data);
  const isDone = (day: string) => doneItems(data.checks, day).includes(id);

  const monday = addDays(today, -((toDate(today).getDay() + 6) % 7) - (WEEKS - 1) * 7);
  const weeks = Array.from({ length: WEEKS }, (_, week) =>
    Array.from({ length: 7 }, (_, i) => addDays(monday, week * 7 + i)),
  );
  const last = (days: number) => {
    const tracked = Array.from({ length: days }, (_, i) => addDays(today, -i)).filter((day) => first && day >= first);
    return `${tracked.filter(isDone).length} of ${tracked.length} days`;
  };
  const streak = habitStreak(data, id, today);

  return (
    <Screen header>
      <View accessible style={styles.head}>
        <View style={styles.name}>
          <SymbolView name={icon} size={22} tintColor={colors.green} />
          <Text accessibilityRole="header" style={type.title}>
            {title}
          </Text>
        </View>
        <Text style={styles.big}>
          {streak} {streak === 1 ? 'day' : 'days'}
        </Text>
        <Text style={[type.body, styles.when]}>in a row</Text>
      </View>

      {!isRestItem(today, id) && (
        <MainButton
          label={isDone(today) ? 'Done today. Tap to undo' : 'Mark as done today'}
          outline={isDone(today)}
          onPress={() => toggle(today, id)}
        />
      )}

      <Rise order={0}>
        <GlassCard style={styles.card}>
          <Text style={type.title}>Last {WEEKS} weeks</Text>
          <View style={styles.weeks}>
            <View style={styles.week}>
              {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((letter, i) => (
                <Text key={i} style={[type.small, styles.letter]}>
                  {letter}
                </Text>
              ))}
            </View>
            {weeks.map((week) => (
              <View key={week[0]} style={styles.week}>
                {week.map((day) => {
                  const out = day > today || !first || day < first;
                  const done = !out && isDone(day);
                  return (
                    <View
                      key={day}
                      accessible
                      accessibilityLabel={`${longDate(day)}: ${out ? 'not tracked' : done ? 'done' : 'not done'}`}
                      style={[styles.dot, done && styles.done, out && styles.out, day === today && styles.today]}
                    >
                      <Text maxFontSizeMultiplier={1.1} style={[styles.date, done && styles.dateDone]}>
                        {toDate(day).getDate()}
                      </Text>
                    </View>
                  );
                })}
              </View>
            ))}
          </View>
          <Facts
            facts={[
              { label: 'Last 7 days', value: last(7) },
              { label: 'Last 30 days', value: last(30) },
            ]}
          />
        </GlassCard>
      </Rise>

      <Rise order={1}>
        <About text={HABITS[id]} />
      </Rise>
    </Screen>
  );
}

export default function Detail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  if (isMeasure(id)) return <MeasurePage id={id} />;
  if (isHabit(id)) return <HabitPage id={id} />;
  return (
    <Screen header>
      <Text style={type.title}>This page does not exist.</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { gap: 4 },
  name: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  big: { ...type.number, fontSize: 54, lineHeight: 62, fontWeight: '200', letterSpacing: -2 },
  when: { color: colors.text },
  card: { gap: 20 },
  about: { gap: 10 },
  listTitle: { marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingVertical: 6 },
  words: { flex: 1 },
  day: { color: colors.text },
  value: { fontVariant: ['tabular-nums'] },
  weeks: { gap: 8 },
  week: { flexDirection: 'row', gap: 6 },
  letter: { flex: 1, textAlign: 'center' },
  dot: {
    flex: 1,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    borderCurve: 'continuous',
    backgroundColor: colors.empty,
  },
  done: { backgroundColor: colors.green },
  out: { backgroundColor: 'transparent' },
  today: { borderWidth: 2, borderColor: colors.text },
  date: { color: colors.muted, fontSize: 15, fontWeight: '500', fontVariant: ['tabular-nums'] },
  dateDone: { color: colors.background, fontWeight: '700' },
});
