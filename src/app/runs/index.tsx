import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { useRouter } from 'expo-router';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { Facts } from '@/components/facts';
import { GlassCard } from '@/components/glass-card';
import { MainButton } from '@/components/main-button';
import { Rise } from '@/components/motion';
import { RouteShape } from '@/components/route-shape';
import { Screen } from '@/components/screen';
import { Zoom } from '@/components/zoom';
import { addDays } from '@/lib/days';
import { clockText, kmText, paceText, readGpx, runDay, sprintText, type RunSummary } from '@/lib/run';
import { useLiveRun } from '@/lib/run-tracker';
import { useStore, useToday } from '@/lib/store';
import { type } from '@/theme';

const sprintSum = (runs: RunSummary[]) => String(runs.reduce((sum, { sprints }) => sum + sprints, 0));
const kmSum = (runs: RunSummary[]) => `${kmText(runs.reduce((sum, { meters }) => sum + meters, 0))} km`;

export default function Runs() {
  const { data, importRun } = useStore();
  const { runs } = data;
  const live = useLiveRun();
  const today = useToday();
  const router = useRouter();
  const since = (days: number) => runs.filter((run) => runDay(run) > addDays(today, -days));

  const bring = async () => {
    try {
      const picked = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
      if (picked.canceled) return;
      const id = importRun(readGpx(new File(picked.assets[0].uri).textSync()));
      router.push({ pathname: '/runs/[id]', params: { id: String(id) } });
    } catch (error) {
      Alert.alert('Could not add this run', error instanceof Error ? error.message : String(error));
    }
  };

  return (
    <Screen header>
      <Text accessibilityRole="header" style={type.hero}>
        {runs.length === 0 ? (
          'Your first run starts here.'
        ) : (
          <>
            <Text style={type.heroStrong}>{kmSum(since(7))}</Text> in the last 7 days.
          </>
        )}
      </Text>
      <MainButton label={live ? 'Back to your run' : 'Start a run'} onPress={() => router.push('/run')} />

      {runs.length > 0 && (
        <GlassCard>
          <Facts
            facts={[
              { label: 'Last 30 days', value: kmSum(since(30)) },
              { label: 'All together', value: kmSum(runs) },
              { label: 'Sprints, last 7 days', value: sprintSum(since(7)) },
              { label: 'Sprints, all together', value: sprintSum(runs) },
              { label: 'Longest', value: `${kmText(Math.max(...runs.map(({ meters }) => meters)))} km` },
              { label: 'Saved', value: `${runs.length} ${runs.length === 1 ? 'run or walk' : 'runs and walks'}` },
            ]}
          />
        </GlassCard>
      )}

      {runs.map((run, i) => (
        <Rise key={run.id} order={Math.min(i, 6)}>
          <Zoom href={{ pathname: '/runs/[id]', params: { id: String(run.id) } }}>
            <GlassCard style={styles.run}>
              <RouteShape shape={run.shape} size={72} />
              <View style={styles.words}>
                <Text style={type.small}>
                  {run.sport === 'run' ? 'Run' : 'Walk'},{' '}
                  {new Date(run.started).toLocaleDateString('en-GB', {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                  })}
                </Text>
                <Text style={type.number}>{kmText(run.meters)} km</Text>
                <Text style={type.small}>
                  {clockText(run.movingMs)}, {paceText(run.meters, run.movingMs)} /km
                  {run.sprints > 0 && `, ${sprintText(run.sprints)}`}
                </Text>
              </View>
            </GlassCard>
          </Zoom>
        </Rise>
      ))}

      <GlassCard style={styles.card}>
        <Text style={type.title}>Runs from Strava</Text>
        <Text style={type.body}>
          On Strava's website open one of your runs, tap the three dots and choose Export GPX. Then pick that file here.
        </Text>
        <MainButton label="Pick a run file" outline onPress={bring} />
      </GlassCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  run: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  words: { flex: 1, gap: 2 },
  card: { gap: 12 },
});
