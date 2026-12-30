import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { useStore, useToday } from './store';
import { widgetProps } from './widget-data';
import BeastLock from '@/widgets/BeastLock';
import BeastRun from '@/widgets/BeastRun';
import BeastToday from '@/widgets/BeastToday';
import BeastWater from '@/widgets/BeastWater';

const WIDGETS = [BeastToday, BeastWater, BeastRun, BeastLock];

// Reads what was tapped on the widgets, then shows them the newest data. All widgets hold the same data.
export function useWidgets() {
  const { data, addWidgetTaps } = useStore();
  const today = useToday();
  const latest = useRef({ data, today });

  useEffect(() => {
    latest.current = { data, today };
    // Steps change many times a minute while walking, so wait until it is calm.
    const timer = setTimeout(async () => {
      // New taps change the data, and that starts this effect again.
      if (await readTaps(addWidgetTaps)) return;
      show(latest.current);
    }, 500);
    return () => clearTimeout(timer);
  }, [data, today, addWidgetTaps]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', async (state) => {
      if (state === 'active') await readTaps(addWidgetTaps);
      // Leaving the app may stop the timer above, so do it now.
      else if (state === 'background' && !(await readTaps(addWidgetTaps))) show(latest.current);
    });
    return () => subscription.remove();
  }, [addWidgetTaps]);
}

async function readTaps(save: ReturnType<typeof useStore>['addWidgetTaps']): Promise<boolean> {
  try {
    const entry = (await BeastToday.getTimeline()).at(-1);
    return save(entry?.props.taps ?? []);
  } catch (error) {
    console.warn('Could not read the widgets', error);
    return false;
  }
}

function show({ data, today }: { data: Parameters<typeof widgetProps>[0]; today: string }) {
  try {
    const props = widgetProps(data, today, Date.now());
    for (const widget of WIDGETS) widget.updateSnapshot(props);
  } catch (error) {
    console.warn('Could not update the widgets', error);
  }
}
