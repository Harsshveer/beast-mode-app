import Constants from 'expo-constants';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Alert, StyleSheet, Text } from 'react-native';

import { GlassCard } from '@/components/glass-card';
import { MainButton } from '@/components/main-button';
import { Screen } from '@/components/screen';
import { StepGoalCard } from '@/components/step-goal-card';
import { WidgetTestCard } from '@/components/widget-test-card';
import { makeBackup, readBackup } from '@/lib/backup';
import { toDay } from '@/lib/days';
import type { Data } from '@/lib/db';
import { getHealthShortcut } from '@/lib/health-shortcut';
import { useStore } from '@/lib/store';
import { colors } from '@/theme';

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));
const countDays = ({ checks, steps, health }: Pick<Data, 'checks'> & Partial<Data>) => {
  const days = new Set([...Object.keys(checks), ...Object.keys(steps ?? {}), ...Object.keys(health ?? {})]).size;
  return `${days} ${days === 1 ? 'day' : 'days'}`;
};

export default function Settings() {
  const { data, setStepGoal, restore: restoreData } = useStore();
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

  const changeGoal = (goal: number) => {
    try {
      setStepGoal(goal);
    } catch (error) {
      Alert.alert('Could not save', message(error));
    }
  };

  const backUp = () =>
    run('Backup failed', async () => {
      const now = new Date();
      const file = new File(Paths.cache, `beast-mode-backup-${toDay(now)}.json`);
      file.create({ overwrite: true });
      file.writeSync(makeBackup(data, now));
      await Sharing.shareAsync(file.uri, { UTI: 'public.json', mimeType: 'application/json' });
    });

  const restore = () =>
    run('Restore failed', async () => {
      const picked = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
      if (picked.canceled) return;
      const backup = readBackup(new File(picked.assets[0].uri).textSync());
      const replace = () =>
        run('Restore failed', async () => {
          restoreData(backup);
          Alert.alert('Restored', `${countDays(backup)} loaded from the backup.`);
        });
      Alert.alert(
        'Replace the data on this iPhone?',
        `Backup from ${toDay(new Date(backup.createdAt))} with ${countDays(backup)}. It replaces the ${countDays(data)} on this iPhone.${backup.health ? '' : ' This is an older backup: steps or Health data it does not have stay as they are.'} This cannot be undone.`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Replace', style: 'destructive', onPress: replace },
        ],
      );
    });

  return (
    <Screen title="Settings">
      <StepGoalCard goal={data.stepGoal} onChange={changeGoal} />

      <GlassCard style={styles.card}>
        <Text style={styles.title}>Backup</Text>
        <Text style={styles.body}>
          {countDays(data)} saved, only on this iPhone. Deleting the app deletes them, so save a backup to the Files app
          now and then.
        </Text>
        <MainButton label="Save a backup" onPress={backUp} disabled={busy} />
        <MainButton label="Restore a backup" outline onPress={restore} disabled={busy} />
      </GlassCard>

      <GlassCard style={styles.card}>
        <Text style={styles.title}>Apple Health</Text>
        <Text style={styles.body}>
          A small Apple Shortcut reads steps, distance, calories, sleep and weight from Health and gives them to this
          app. Add it once, then use Sync Health on the Today screen.
        </Text>
        <MainButton label="Get the shortcut" outline onPress={getHealthShortcut} />
      </GlassCard>

      <WidgetTestCard />

      <Text style={styles.version}>
        Version {Constants.expoConfig?.version}, build {Constants.expoConfig?.ios?.buildNumber}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12 },
  title: { color: colors.text, fontSize: 20, fontWeight: '700' },
  body: { color: colors.muted, fontSize: 16, lineHeight: 22 },
  version: { color: colors.muted, fontSize: 14, textAlign: 'center' },
});
