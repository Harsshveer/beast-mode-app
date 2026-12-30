import Constants from 'expo-constants';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Alert, StyleSheet, Text } from 'react-native';

import { GlassCard } from '@/components/glass-card';
import { GoalCard } from '@/components/goal-card';
import { MainButton } from '@/components/main-button';
import { Screen } from '@/components/screen';
import { makeBackup, readBackup } from '@/lib/backup';
import { toDay } from '@/lib/days';
import { loadAllRuns, type FullData } from '@/lib/db';
import { openDb } from '@/lib/open-db';
import { STEP_GOAL } from '@/lib/steps';
import { useStore } from '@/lib/store';
import { litres, WATER_GOAL } from '@/lib/water';
import { colors, type } from '@/theme';

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));
const countDays = ({
  checks,
  steps,
  health,
  water,
  feels,
}: Pick<FullData, 'checks'> & Partial<Omit<FullData, 'runs'>>) => {
  const days = new Set([checks, steps, health, water, feels].flatMap((part) => Object.keys(part ?? {}))).size;
  return `${days} ${days === 1 ? 'day' : 'days'}`;
};

export default function Settings() {
  const { data, setStepGoal, setWaterGoal, restore: restoreData } = useStore();
  const [busy, setBusy] = useState(false);

  const run = async (title: string, task: () => Promise<void>) => {
    setBusy(true);
    try {
      await task();
    } catch (error) {
      Alert.alert(title, message(error));
    } finally {
      setBusy(false);
    }
  };

  const changeGoal = (save: (goal: number) => void) => (goal: number) => {
    try {
      save(goal);
    } catch (error) {
      Alert.alert('Could not save', message(error));
    }
  };

  const backUp = () =>
    run('Backup failed', async () => {
      const now = new Date();
      const file = new File(Paths.cache, `beast-mode-backup-${toDay(now)}.json`);
      file.create({ overwrite: true });
      file.writeSync(makeBackup({ ...data, runs: loadAllRuns(openDb()) }, now));
      await Sharing.shareAsync(file.uri, {
        UTI: 'public.json',
        mimeType: 'application/json',
      });
    });

  const restore = () =>
    run('Restore failed', async () => {
      const picked = await DocumentPicker.getDocumentAsync({
        copyToCacheDirectory: true,
      });
      if (picked.canceled) return;
      const backup = readBackup(new File(picked.assets[0].uri).textSync());
      const replace = () =>
        run('Restore failed', async () => {
          restoreData(backup);
          Alert.alert('Restored', `${countDays(backup)} loaded from the backup.`);
        });
      Alert.alert(
        'Replace the data on this iPhone?',
        `Backup from ${toDay(new Date(backup.createdAt))} with ${countDays(backup)}. It replaces the ${countDays(data)} on this iPhone.${backup.runs ? '' : ' This is an older backup: what it does not have stays as it is.'} This cannot be undone.`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Replace', style: 'destructive', onPress: replace },
        ],
      );
    });

  return (
    <Screen>
      <Text accessibilityRole="header" style={[type.hero, styles.hero]}>
        Settings
      </Text>

      <GoalCard
        title="Daily step goal"
        note="Starts today. Past days keep the goal they had."
        goal={data.stepGoal}
        limits={STEP_GOAL}
        show={(goal) => goal.toLocaleString('en-IN')}
        onChange={changeGoal(setStepGoal)}
      />
      <GoalCard
        title="Daily water goal"
        note="Drink more on hot days and when you train. Spread it over the day."
        goal={data.waterGoal}
        limits={WATER_GOAL}
        show={litres}
        onChange={changeGoal(setWaterGoal)}
      />

      <GlassCard style={styles.card}>
        <Text style={type.title}>Backup</Text>
        <Text style={type.body}>
          {countDays(data)} saved, only on this iPhone. Deleting the app deletes them, so save a backup to the Files app
          now and then. The file also holds the maps of your runs, so do not share it.
        </Text>
        <MainButton label="Save a backup" onPress={backUp} disabled={busy} />
        <MainButton label="Restore a backup" outline onPress={restore} disabled={busy} />
      </GlassCard>

      <GlassCard style={styles.card}>
        <Text style={type.title}>Widgets</Text>
        <Text style={type.body}>
          Home Screen: hold an empty spot, then Edit, Add Widget, Beast Mode. Swipe there to choose Today, Water or Run,
          and the size.
        </Text>
        <Text style={type.body}>
          Lock Screen: hold it, then Customise, and tap the place for widgets. The water and tick buttons work on the
          widget itself.
        </Text>
      </GlassCard>

      <Text style={styles.version}>
        Version {Constants.expoConfig?.version}, build {Constants.expoConfig?.ios?.buildNumber}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12 },
  hero: { marginTop: 12 },
  version: { color: colors.muted, fontSize: 14, textAlign: 'center' },
});
