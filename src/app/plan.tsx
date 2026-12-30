import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Choice } from '@/components/choice';
import { ExerciseRow } from '@/components/exercise-row';
import { GlassCard } from '@/components/glass-card';
import { MainButton } from '@/components/main-button';
import { Rise } from '@/components/motion';
import { Screen } from '@/components/screen';
import { addDays, toDate } from '@/lib/days';
import {
  adviceAfter,
  daysOfWeek,
  mondayOf,
  nextStart,
  PLAN_WEEKS,
  planState,
  weekOf,
  workoutDone,
  workoutOf,
} from '@/lib/plan';
import { useToday } from '@/lib/store';
import { usePlan } from '@/lib/use-plan';
import { colors, type } from '@/theme';

const dateText = (day: string, weekday: 'long' | 'short' = 'long') =>
  toDate(day).toLocaleDateString('en-GB', { weekday, day: 'numeric', month: 'long' });
const WEEKS = Array.from({ length: PLAN_WEEKS }, (_, i) => ({ value: i + 1, label: `Week ${i + 1}` }));

const EVERY_TIME = [
  'Warm-up, 10 minutes: fast walk, easy jog, leg swings, arm circles, 10 squats and high knees.',
  '3 x 12 means 12 repeats, then a rest, and that 3 times. Stop each set while you could still do 2 more.',
  'Cool-down, 5 minutes: walk and stretch.',
];
const SAFETY = [
  'Light muscle soreness is normal. For sharp pain, or pain in a joint, stop that exercise and see a doctor if it stays longer than 3 days.',
  'Dizzy, chest pain or trouble breathing: stop at once and tell someone near you.',
  'If you are under 18, show this plan to a parent, and to a coach or doctor if you can.',
];

function Lines({ title, lines }: { title: string; lines: string[] }) {
  return (
    <GlassCard style={styles.card}>
      <Text style={type.title}>{title}</Text>
      {lines.map((line) => (
        <Text key={line} style={type.body}>
          {line}
        </Text>
      ))}
    </GlassCard>
  );
}

export default function PlanPage() {
  const { plan, toggle, setWeek } = usePlan();
  const today = useToday();
  const state = planState(plan, today);
  const current = state.is === 'on' ? state.week : null;
  const [picked, setPicked] = useState<number | null>(null);
  const week = picked ?? current ?? 1;

  // The dates of the chosen week, if it is this one. Other weeks can still move, so they show no dates.
  const dates = daysOfWeek(today);
  const isNow = week === current;
  const finished = dates.filter((day) => workoutDone(plan, day)).length;
  const nextMonday = addDays(mondayOf(today), 7);
  const start = nextStart(today);

  return (
    <Screen header>
      <Text accessibilityRole="header" style={type.hero}>
        {current ? (
          <>
            <Text style={type.heroStrong}>Week {current}</Text> of {PLAN_WEEKS}.
          </>
        ) : state.is === 'waiting' ? (
          <>
            Starts <Text style={type.heroStrong}>{dateText(state.start)}.</Text>
          </>
        ) : state.is === 'over' ? (
          'Plan finished.'
        ) : (
          `${PLAN_WEEKS} weeks, Monday to Saturday.`
        )}
      </Text>

      {(state.is === 'none' || state.is === 'over') && (
        <MainButton
          label={start === today ? 'Start today' : `Start on ${dateText(start)}`}
          onPress={() => setWeek(start, 1)}
        />
      )}

      <Choice options={WEEKS} value={week} onChange={setPicked} />

      {dates.map((day, i) => {
        const workout = workoutOf(week, day);
        const done = isNow ? (plan.done[day] ?? []) : [];
        return (
          <Rise key={day} order={Math.min(i, 5)}>
            <GlassCard style={[styles.card, isNow && day === today && styles.today]}>
              <View style={styles.head}>
                <Text style={type.small}>
                  {isNow ? dateText(day) : toDate(day).toLocaleDateString('en-GB', { weekday: 'long' })}
                  {isNow && day === today && ', today'}
                </Text>
                <Text style={type.title}>{workout?.title ?? 'Rest day'}</Text>
                <Text style={type.small}>{workout?.about ?? 'No training. A light walk is enough.'}</Text>
              </View>
              {workout?.exercises.map((exercise) => (
                <ExerciseRow
                  key={exercise.id}
                  exercise={exercise}
                  how
                  done={done.includes(exercise.id)}
                  onToggle={isNow && day <= today ? () => toggle(day, exercise.id) : undefined}
                />
              ))}
            </GlassCard>
          </Rise>
        );
      })}

      {current !== null && current < PLAN_WEEKS && (
        <GlassCard style={styles.card}>
          <Text style={type.title}>Next week</Text>
          <Text style={type.body}>
            {finished} of 6 days finished this week. 5 or 6: go on. 3 or 4: the same week again. Fewer, or you sleep
            badly: one week back.
          </Text>
          <Text style={type.small}>Right now that means week {adviceAfter(current, finished)}. You decide.</Text>
          <Choice
            options={WEEKS.filter(({ value }) => Math.abs(value - current) <= 1)}
            value={weekOf(plan, nextMonday)}
            onChange={(next) => next && setWeek(nextMonday, next)}
          />
        </GlassCard>
      )}

      <Lines title="Every time" lines={EVERY_TIME} />
      <Lines title="Stay safe" lines={SAFETY} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12 },
  head: { gap: 4 },
  today: { borderWidth: 1.5, borderColor: colors.green },
});
