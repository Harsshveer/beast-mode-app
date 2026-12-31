import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BarChart } from './bar-chart';
import { Choice } from './choice';
import { GlassCard } from './glass-card';
import { Zoom } from './zoom';
import { addDays, toDate } from '@/lib/days';
import type { Data } from '@/lib/db';
import type { MeasureId } from '@/lib/details';
import { litres, waterOf } from '@/lib/water';
import { colors, type } from '@/theme';

const count = (value: number) => Math.round(value).toLocaleString('en-IN');

type Metric = {
  value: MeasureId;
  label: string;
  of: (data: Data, day: string) => number | undefined;
  goal?: (data: Data) => number;
  show: (value: number) => string;
  empty: string;
};

const METRICS: Metric[] = [
  {
    value: 'steps',
    label: 'Steps',
    of: ({ steps }, day) => steps[day]?.steps,
    goal: ({ stepGoal }) => stepGoal,
    show: (value) => `${count(value)} steps`,
    empty: 'No steps counted yet.',
  },
  {
    value: 'burned',
    label: 'Burned',
    of: ({ health }, day) => health[day]?.activeKcal,
    show: (value) => `${count(value)} kcal`,
    empty: 'No burned calories yet. They come from your ring with Sync now on the Body page.',
  },
  {
    value: 'water',
    label: 'Water',
    of: (data, day) => waterOf(data, day),
    goal: ({ waterGoal }) => waterGoal,
    show: litres,
    empty: 'No water yet. Tap + on the Today page after each drink.',
  },
  {
    value: 'food',
    label: 'Food',
    of: ({ health }, day) => health[day]?.foodKcal,
    show: (value) => `${count(value)} kcal`,
    empty: 'No food yet. A ring cannot see what you eat, so this fills once food is logged.',
  },
];

// The last 7 days of one thing at a time, so two different units never share one chart.
export function ChartsCard({ data, today }: { data: Data; today: string }) {
  const [shown, setShown] = useState<MeasureId>('steps');
  const [picked, setPicked] = useState<string | null>(null);
  const metric = METRICS.find(({ value }) => value === shown)!;
  const days = [-6, -5, -4, -3, -2, -1, 0].map((offset) => addDays(today, offset));
  const day = picked && days.includes(picked) ? picked : today;

  const bars = days.map((key) => {
    const value = metric.of(data, key) || null;
    const date = toDate(key);
    return {
      key,
      value,
      label: date.toLocaleDateString('en-GB', { weekday: 'short' }),
      spoken: `${date.toLocaleDateString('en-GB', { weekday: 'long' })}: ${value ? metric.show(value) : 'nothing saved'}`,
    };
  });
  const known = bars.flatMap(({ value }) => (value === null ? [] : [value]));
  const value = bars.find(({ key }) => key === day)?.value;
  const goal = metric.goal?.(data);
  const dayName = day === today ? 'Today' : toDate(day).toLocaleDateString('en-GB', { weekday: 'long' });

  return (
    <Zoom href={`/detail/${shown}`} label={`More about ${metric.label.toLowerCase()}`}>
      <GlassCard style={styles.card}>
        <Text style={type.title}>Last 7 days</Text>
        <Choice options={METRICS} value={shown} onChange={setShown} />
        {known.length === 0 ? (
          <Text style={type.body}>{metric.empty}</Text>
        ) : (
          <>
            <View>
              <Text style={type.number}>{value ? metric.show(value) : '–'}</Text>
              <Text style={type.small}>{dayName}</Text>
            </View>
            <BarChart
              key={shown}
              bars={bars}
              goal={goal}
              blue={shown === 'water'}
              selected={day}
              onSelect={setPicked}
            />
            <View style={styles.facts}>
              <Text style={type.small}>
                Average {metric.show(known.reduce((sum, one) => sum + one, 0) / known.length)}
                {known.length < 7 && ` over ${known.length} ${known.length === 1 ? 'day' : 'days'}`}
              </Text>
              {goal !== undefined && (
                <View style={styles.goal}>
                  <View style={styles.line} />
                  <Text style={type.small}>Goal {metric.show(goal)}</Text>
                </View>
              )}
            </View>
          </>
        )}
      </GlassCard>
    </Zoom>
  );
}

const styles = StyleSheet.create({
  card: { gap: 16 },
  facts: { gap: 4 },
  goal: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  line: { width: 18, borderTopWidth: 1, borderColor: colors.muted, borderStyle: 'dashed' },
});
