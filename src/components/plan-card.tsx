import { StyleSheet, Text, View } from 'react-native';

import { ExerciseRow } from './exercise-row';
import { GlassCard } from './glass-card';
import { MainButton } from './main-button';
import { Rise } from './motion';
import { Zoom } from './zoom';
import { toDate } from '@/lib/days';
import { nextStart, PLAN_WEEKS, planState, workoutOf, workoutOn } from '@/lib/plan';
import { usePlan } from '@/lib/use-plan';
import { type } from '@/theme';

const dateText = (day: string) =>
  toDate(day).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

// The workout of one day, with a tick for each exercise. A tap on the card opens the whole plan.
export function PlanCard({ day, today }: { day: string; today: string }) {
  const { plan, toggle, setWeek } = usePlan();
  const state = planState(plan, day);
  if (state.is !== 'on' && day !== today) return null;

  const body = () => {
    if (state.is === 'on') {
      const workout = workoutOn(plan, day);
      const done = plan.done[day] ?? [];
      return (
        <>
          <View style={styles.head}>
            <Text style={type.small}>
              Week {state.week} of {PLAN_WEEKS}
            </Text>
            <Text style={type.title}>{workout?.title ?? 'Rest day'}</Text>
            <Text style={type.small}>
              {workout
                ? 'First a 10 minute warm-up, at the end 5 minutes of stretching.'
                : 'No training. A light walk is enough.'}
            </Text>
          </View>
          {workout && (
            <View>
              {workout.exercises.map((exercise) => (
                <ExerciseRow
                  key={exercise.id}
                  exercise={exercise}
                  done={done.includes(exercise.id)}
                  onToggle={() => toggle(day, exercise.id)}
                />
              ))}
            </View>
          )}
        </>
      );
    }
    if (state.is === 'waiting') {
      return (
        <View style={styles.head}>
          <Text style={type.small}>Workout plan</Text>
          <Text style={type.title}>Starts {dateText(state.start)}</Text>
          <Text style={type.small}>
            First workout: {workoutOf(plan.weeks[state.start], state.start)?.title}. Tap to see every day.
          </Text>
        </View>
      );
    }
    const start = nextStart(today);
    return (
      <>
        <View style={styles.head}>
          <Text style={type.title}>{state.is === 'over' ? 'Plan finished' : `${PLAN_WEEKS} week workout plan`}</Text>
          <Text style={type.body}>
            {state.is === 'over'
              ? 'Strong work. You can start it again while you think about the next one.'
              : 'Running, sprints, strength and stretching, Monday to Saturday. Tap to see every day.'}
          </Text>
        </View>
        <MainButton
          label={start === today ? 'Start today' : `Start on ${dateText(start)}`}
          onPress={() => setWeek(start, 1)}
        />
      </>
    );
  };

  return (
    <Rise order={1}>
      <Zoom href="/plan" label="The whole workout plan">
        <GlassCard style={styles.card}>{body()}</GlassCard>
      </Zoom>
    </Rise>
  );
}

const styles = StyleSheet.create({
  card: { gap: 14 },
  head: { gap: 4, paddingRight: 16 },
});
