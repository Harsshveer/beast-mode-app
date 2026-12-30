import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { Facts } from '@/components/facts';
import { GlassCard } from '@/components/glass-card';
import { MainButton } from '@/components/main-button';
import { Rise } from '@/components/motion';
import { RouteMap } from '@/components/route-map';
import { Screen } from '@/components/screen';
import { StravaCard } from '@/components/strava-card';
import { Zoom } from '@/components/zoom';
import { lastWeight, loadRun } from '@/lib/db';
import { openDb } from '@/lib/open-db';
import {
  boxOf,
  cameraOver,
  clockText,
  kcalOf,
  kmText,
  paceText,
  speedText,
  splitsOf,
  sprintsOf,
  sprintText,
  topSpeedOf,
} from '@/lib/run';
import { useStore } from '@/lib/store';
import { colors, type } from '@/theme';

const MAP_HEIGHT = 300;
const time = (t: number) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

export default function RunDetail() {
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const { data, removeRun } = useStore();
  const router = useRouter();
  const [width, setWidth] = useState(0);
  const summary = data.runs.find((run) => run.id === id);
  const run = useMemo(() => loadRun(openDb(), id), [id]);
  if (!summary || !run) {
    return (
      <Screen header>
        <Text style={type.title}>This run is not saved any more.</Text>
      </Screen>
    );
  }

  const { sport, meters, movingMs, climb, started } = summary;
  const box = boxOf(run.parts);
  const splits = splitsOf(run.parts);
  const sprints = sprintsOf(run.parts);
  const topSpeed = topSpeedOf(run.parts);
  const bestSprint = Math.max(...sprints.map(({ top }) => top));
  const whole = splits.filter((split) => split.meters === 1000);
  const speedOf = (split: (typeof splits)[number]) => split.meters / Math.max(split.ms, 1);
  const fastest = Math.max(...splits.map(speedOf));
  const kg = summary.weightKg ?? lastWeight(data.health);
  const ended = run.parts.at(-1)!.ended ?? started;
  const breaks = ended - started - movingMs;

  const remove = () =>
    Alert.alert('Delete this run?', 'Its map and numbers are deleted from this iPhone. This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          try {
            removeRun(id);
            router.back();
          } catch (error) {
            Alert.alert('Could not delete', String(error));
          }
        },
      },
    ]);

  return (
    <Screen header>
      <View accessible style={styles.head}>
        <Text style={type.title}>
          {sport === 'run' ? 'Run' : 'Walk'},{' '}
          {new Date(started).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
        </Text>
        <Text style={styles.big}>{kmText(meters)} km</Text>
        <Text style={[type.body, styles.when]}>
          {time(started)} to {time(ended)}
          {summary.source === 'file' && ', from a file'}
        </Text>
      </View>

      {box && (
        <Rise order={0}>
          <Zoom href={{ pathname: '/map/[id]', params: { id: String(id) } }} label="Open the big 3D map" arrow={false}>
            <View
              pointerEvents="none"
              onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
              style={styles.map}
            >
              {width > 0 && (
                <RouteMap
                  parts={run.parts}
                  mode="tilted"
                  initialCamera={cameraOver(box, width / MAP_HEIGHT, 45)}
                  style={StyleSheet.absoluteFill}
                />
              )}
              <View style={styles.open}>
                <Text style={styles.openText}>Tap for the big 3D map</Text>
              </View>
            </View>
          </Zoom>
        </Rise>
      )}

      <Rise order={1}>
        <GlassCard style={styles.card}>
          <Facts
            facts={[
              { label: 'Time moving', value: clockText(movingMs) },
              { label: 'Per km', value: `${paceText(meters, movingMs)} min` },
              { label: 'Burned, about', value: kg === null ? '–' : `${kcalOf(summary, kg)} kcal` },
              { label: 'Speed', value: `${movingMs ? ((meters / movingMs) * 3600).toFixed(1) : '0.0'} km/h` },
              { label: 'Climbed', value: `${climb} m` },
              whole.length
                ? { label: 'Fastest km', value: `${clockText(Math.min(...whole.map(({ ms }) => ms)))} min` }
                : { label: 'Breaks', value: clockText(Math.max(breaks, 0)) },
            ]}
          />
          <Text style={type.small}>
            {kg === null
              ? 'For calories, save your weight on the Body page.'
              : 'The calories are an estimate from your weight, distance and time. Your ring can say something else.'}
          </Text>
        </GlassCard>
      </Rise>

      {(sport === 'run' || sprints.length > 0) && (
        <Rise order={2}>
          <GlassCard style={styles.splits}>
            <Text style={type.title}>{sprints.length ? sprintText(sprints.length) : 'No sprints this time'}</Text>
            {sprints.map((sprint, i) => (
              <View key={sprint.started} accessible style={styles.split}>
                <Text style={[type.body, styles.km]}>{i + 1}</Text>
                <View style={styles.track}>
                  <View
                    style={[
                      styles.bar,
                      { width: `${(sprint.top / bestSprint) * 100}%` },
                      sprint.top === bestSprint && styles.best,
                    ]}
                  />
                  <Text style={type.small}>
                    {Math.round(sprint.meters)} m in {Math.round(sprint.ms / 1000)} s
                  </Text>
                </View>
                <Text style={[type.title, styles.pace]}>{speedText(sprint.top)}</Text>
              </View>
            ))}
            <Text style={type.small}>
              {sprints.length === 0 && topSpeed > 0 && `Your top speed was ${speedText(topSpeed)}. `}A sprint counts
              from 16 km/h, held for 3 seconds. GPS needs open sky, and very short sprints can be missed. Warm up first,
              and walk until you breathe calmly before the next one.
            </Text>
          </GlassCard>
        </Rise>
      )}

      {splits.length > 0 && (
        <Rise order={3}>
          <GlassCard style={styles.splits}>
            <Text style={type.title}>Each kilometre</Text>
            {splits.map((split) => (
              <View key={split.km} accessible style={styles.split}>
                <Text style={[type.body, styles.km]}>
                  {split.meters === 1000 ? split.km : (split.meters / 1000).toFixed(2)}
                </Text>
                <View style={styles.track}>
                  <View
                    style={[
                      styles.bar,
                      { width: `${(speedOf(split) / fastest) * 100}%` },
                      speedOf(split) === fastest && styles.best,
                    ]}
                  />
                </View>
                <Text style={[type.title, styles.pace]}>{paceText(split.meters, split.ms)}</Text>
              </View>
            ))}
            <Text style={type.small}>Minutes for a kilometre. A longer bar is faster.</Text>
          </GlassCard>
        </Rise>
      )}

      <Rise order={4}>
        <StravaCard run={run} />
      </Rise>
      <MainButton label="Delete this run" outline onPress={remove} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { gap: 4 },
  big: { ...type.number, fontSize: 54, lineHeight: 62, fontWeight: '200', letterSpacing: -2 },
  when: { color: colors.text },
  map: {
    height: MAP_HEIGHT,
    borderRadius: 28,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: colors.empty,
  },
  open: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: 'rgba(0,20,9,0.8)',
  },
  openText: { color: colors.text, fontSize: 15, fontWeight: '600' },
  card: { gap: 18 },
  splits: { gap: 12 },
  split: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  km: { width: 40, color: colors.text, fontVariant: ['tabular-nums'] },
  track: { flex: 1 },
  bar: { height: 16, borderRadius: 4, backgroundColor: colors.greenDark },
  best: { backgroundColor: colors.green },
  pace: { minWidth: 52, textAlign: 'right', fontVariant: ['tabular-nums'] },
});
