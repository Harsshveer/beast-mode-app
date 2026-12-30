import * as Haptics from 'expo-haptics';
import { Alert } from 'react-native';

import { workoutOn } from './plan';
import { useStore } from './store';

export function usePlan() {
  const { data, setExercise, setPlanWeek } = useStore();
  const { plan } = data;

  const save = (action: () => void) => {
    try {
      action();
      return true;
    } catch (error) {
      Alert.alert('Could not save', String(error));
      return false;
    }
  };

  const toggle = (day: string, id: string) => {
    const done = plan.done[day] ?? [];
    const ticking = !done.includes(id);
    if (!save(() => setExercise(day, id, ticking))) return;
    const left = workoutOn(plan, day)?.exercises.filter(
      (exercise) => exercise.id !== id && !done.includes(exercise.id),
    );
    if (ticking && left?.length === 0) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const setWeek = (monday: string, week: number) => {
    if (save(() => setPlanWeek(monday, week))) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  return { plan, toggle, setWeek };
}
