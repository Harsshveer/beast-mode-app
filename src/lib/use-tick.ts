import * as Haptics from 'expo-haptics';
import { Alert } from 'react-native';

import { doneItems, ITEMS_NEEDED, type ItemId } from './checklist';
import { sleptEnough } from './health';
import { itemsOfPlan, workoutDone } from './plan';
import { reachedStepGoal } from './steps';
import { useStore } from './store';
import { waterOf } from './water';

export function useTick() {
  const { data, setCheck } = useStore();

  // Why the app ticked this item by itself, if it did.
  const autoTick = (day: string, item: ItemId) => {
    if (item === 'steps' && reachedStepGoal(data.steps[day])) return 'Goal reached, ticked by your iPhone';
    if (item === 'sleep' && sleptEnough(data.health[day])) return '8 hours reached, ticked from Apple Health';
    if (item === 'water' && waterOf(data, day) >= data.waterGoal) return 'Goal reached, ticked by your drinks';
    if (itemsOfPlan(day).includes(item) && data.checks[day]?.includes(item) && workoutDone(data.plan, day)) {
      return 'All exercises done, ticked by your plan';
    }
  };

  const toggle = (day: string, item: ItemId) => {
    const done = doneItems(data.checks, day);
    const ticking = !done.includes(item);
    try {
      setCheck(day, item, ticking);
    } catch (error) {
      Alert.alert('Could not save', String(error));
      return;
    }
    if (ticking && done.length === ITEMS_NEEDED - 1) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  return { autoTick, toggle };
}
