import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ChartsCard } from '@/components/charts-card';
import { Choice } from '@/components/choice';
import { GlassCard } from '@/components/glass-card';
import { Graph3D } from '@/components/graph-3d';
import { JourneyCard } from '@/components/journey-card';
import { MonthCard } from '@/components/month-card';
import { Rise } from '@/components/motion';
import { Screen } from '@/components/screen';
import { Zoom } from '@/components/zoom';
import { doneItems, ITEM_IDS } from '@/lib/checklist';
import { addDays, toDate } from '@/lib/days';
import { average, didText, lastDays, lastWeeks, monthOf, progressGrid } from '@/lib/history';
import { itemTitle, lookOf } from '@/lib/looks';
import { useStore, useToday } from '@/lib/store';
import { litres } from '@/lib/water';
import { colors, type } from '@/theme';

const RANGES = [
  { value: 'days', label: '7 days' },
  { value: 'weeks', label: '7 weeks' },
] as const;
const ITEMS = [{ value: null, label: 'All' }, ...ITEM_IDS.map((item, row) => ({ value: row, label: itemTitle(item) }))];

export default function Progress() {
  const { data } = useStore();
  const today = useToday();
  const [pickedDay, setPickedDay] = useState<string | null>(null);
  const [shownMonth, setShownMonth] = useState<string | null>(null);
  const [range, setRange] = useState<(typeof RANGES)[number]['value']>('days');
  const [row, setRow] = useState<number | null>(null);

  const day = pickedDay ?? today;
  const month = monthOf(data, shownMonth ?? today, today);
  const done = doneItems(data.checks, day);

  const columns = range === 'days' ? lastDays(today) : lastWeeks(today);
  const grid = progressGrid(data, columns);
  const overall = average(row === null ? grid.flat() : grid[row]);
  const percent = overall === null ? 'Nothing tracked yet' : `${Math.round(overall * 100)}% of the plan done`;
  const name = row === null ? 'Everything' : itemTitle(ITEM_IDS[row]);

  const moveMonth = (months: -1 | 1) => {
    const first = `${(shownMonth ?? today).slice(0, 7)}-01`;
    setShownMonth(addDays(first, months < 0 ? -1 : 31).slice(0, 7) + '-01');
  };

  return (
    <Screen>
      <Text accessibilityRole="header" style={[type.hero, styles.hero]}>
        {month.tracked === 0 ? (
          `Nothing saved in ${month.name}.`
        ) : (
          <>
            <Text style={type.heroStrong}>
              {month.counted} of {month.tracked}
            </Text>{' '}
            {month.tracked === 1 ? 'day' : 'days'} counted in {month.name}
            {month.km > 0 && (
              <>
                , and you walked <Text style={type.heroStrong}>{month.km.toFixed(1)} km</Text>
              </>
            )}
            .
          </>
        )}
      </Text>

      <Rise order={0}>
        <ChartsCard data={data} today={today} />
      </Rise>

      <Rise order={1}>
        <JourneyCard data={data} today={today} />
      </Rise>

      <Rise order={2}>
        <MonthCard data={data} month={month} today={today} selected={day} onSelect={setPickedDay} onMove={moveMonth} />
      </Rise>

      <Rise order={3}>
        <GlassCard>
          <View style={styles.header}>
            <Text style={type.title}>
              {toDate(day).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
            </Text>
            <Text style={type.small}>
              {done.length} of {ITEM_IDS.length} done
            </Text>
          </View>
          {ITEM_IDS.map((item) => {
            const { title, hint, icon } = lookOf(day, item);
            const isDone = done.includes(item);
            const goal = data.steps[day]?.goal ?? data.stepGoal;
            const plan =
              item === 'steps'
                ? `${goal.toLocaleString('en-IN')} steps`
                : item === 'water'
                  ? litres(data.waterGoal)
                  : hint;
            return (
              <Zoom key={item} href={`/detail/${item}`} arrow={false} style={styles.row}>
                <SymbolView name={icon} size={22} tintColor={isDone ? colors.green : colors.muted} />
                <View style={styles.words}>
                  <Text style={type.title}>{title}</Text>
                  <Text style={type.small}>Plan: {plan}</Text>
                  <Text style={[type.small, styles.did]}>You: {didText(data, day, item)}</Text>
                </View>
                <SymbolView
                  name={isDone ? 'checkmark.circle.fill' : 'circle.dashed'}
                  size={26}
                  tintColor={isDone ? colors.green : colors.muted}
                />
              </Zoom>
            );
          })}
        </GlassCard>
      </Rise>

      <Rise order={4}>
        <GlassCard style={styles.graph}>
          <Text style={type.title}>Overall in 3D</Text>
          <Choice options={RANGES} value={range} onChange={setRange} />
          <View>
            <Text style={type.number}>{percent}</Text>
            <Text style={type.small}>
              {name}, last {range === 'days' ? '7 days' : '7 weeks'}
            </Text>
          </View>
          <Graph3D
            key={range}
            rows={ITEM_IDS.map(itemTitle)}
            columns={columns.map(({ label }) => label)}
            values={grid}
            selected={row}
            spoken={`${name}: ${percent}`}
          />
          <Text style={type.small}>Swipe the graph sideways to turn it. A full bar means the goal was reached.</Text>
          <Choice options={ITEMS} value={row} onChange={setRow} />
        </GlassCard>
      </Rise>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { marginTop: 12 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 10 },
  words: { flex: 1, gap: 1 },
  did: { color: colors.text },
  graph: { gap: 16 },
});
