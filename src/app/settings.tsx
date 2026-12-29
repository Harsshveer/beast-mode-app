import Constants from 'expo-constants';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Alert, StyleSheet, Text } from 'react-native';

import { GlassCard } from '@/components/glass-card';
import { GoldButton } from '@/components/gold-button';
import { Screen } from '@/components/screen';
import { WidgetTestCard } from '@/components/widget-test-card';
import { makeBackup, readBackup } from '@/lib/backup';
import type { Checks } from '@/lib/checklist';
import { toDay } from '@/lib/days';
import { useStore } from '@/lib/store';
import { colors } from '@/theme';

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));
const countDays = (checks: Checks) => {
  const days = Object.keys(checks).length;
  return `${days} ${days === 1 ? 'day' : 'days'}`;
};

export default function Settings() {
  const { checks, replaceAll } = useStore();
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

  const backUp = () =>
    run('Backup failed', async () => {
      const now = new Date();
      const file = new File(Paths.cache, `beast-mode-backup-${toDay(now)}.json`);
      file.create({ overwrite: true });
      file.writeSync(makeBackup(checks, now));
      await Sharing.shareAsync(file.uri, { UTI: 'public.json', mimeType: 'application/json' });
    });

  const restore = () =>
    run('Restore failed', async () => {
      const picked = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
      if (picked.canceled) return;
      const backup = readBackup(new File(picked.assets[0].uri).textSync());
      const replace = () =>
        run('Restore failed', async () => {
          replaceAll(backup.checks);
          Alert.alert('Restored', `${countDays(backup.checks)} loaded from the backup.`);
        });
      Alert.alert(
        'Replace the data on this iPhone?',
        `Backup from ${toDay(new Date(backup.createdAt))} with ${countDays(backup.checks)}. It replaces the ${countDays(checks)} on this iPhone. This cannot be undone.`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Replace', style: 'destructive', onPress: replace },
        ],
      );
    });

  return (
    <Screen title="Settings">
      <GlassCard style={styles.card}>
        <Text style={styles.title}>Backup</Text>
        <Text style={styles.body}>
          {countDays(checks)} saved, only on this iPhone. Deleting the app deletes them, so save a backup to the Files
          app now and then.
        </Text>
        <GoldButton label="Save a backup" onPress={backUp} disabled={busy} />
        <GoldButton label="Restore a backup" outline onPress={restore} disabled={busy} />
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
