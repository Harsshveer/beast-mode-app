import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';

import { GlassCard } from './glass-card';
import { MainButton } from './main-button';
import { RouteShape } from './route-shape';
import { Zoom } from './zoom';
import { addDays } from '@/lib/days';
import { clockText, kmText, paceText, runDay } from '@/lib/run';
import { useLiveRun } from '@/lib/run-tracker';
import { useStore } from '@/lib/store';
import { colors, type } from '@/theme';

// The last run and the way into the next one.
export function RunCard({ today }: { today: string }) {
  const { runs } = useStore().data;
  const live = useLiveRun();
  const router = useRouter();
  const last = runs[0];
  const week = runs.filter((run) => runDay(run) > addDays(today, -7)).reduce((sum, { meters }) => sum + meters, 0);
  return (
    <Zoom href="/runs" label="All runs">
      <GlassCard style={styles.card}>
        <View style={styles.row}>
          <View style={styles.words}>
            <Text style={type.title}>Run</Text>
            {last ? (
              <>
                <Text style={type.hero}>{kmText(last.meters)} km</Text>
                <Text style={type.small}>
                  Last run, {clockText(last.movingMs)}, {paceText(last.meters, last.movingMs)} /km
                </Text>
                <Text style={type.small}>{kmText(week)} km in the last 7 days</Text>
              </>
            ) : (
              <Text style={type.body}>Distance, pace and calories, with your way on a 3D map.</Text>
            )}
          </View>
          {last?.shape.length ? (
            <RouteShape shape={last.shape} size={92} />
          ) : (
            <SymbolView name="figure.run" size={54} tintColor={colors.green} />
          )}
        </View>
        <MainButton label={live ? 'Back to your run' : 'Start a run'} onPress={() => router.push('/run')} />
      </GlassCard>
    </Zoom>
  );
}

const styles = StyleSheet.create({
  card: { gap: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingRight: 12 },
  words: { flex: 1, gap: 3 },
});
