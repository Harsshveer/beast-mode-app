import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { openBrowserAsync } from 'expo-web-browser';
import { Alert, StyleSheet, Text } from 'react-native';

import { GlassCard } from './glass-card';
import { MainButton } from './main-button';
import { runDay, toGpx, type Run } from '@/lib/run';
import { type } from '@/theme';

const failed = (error: unknown) => Alert.alert('That did not work', String(error));

// Strava's own link for apps costs money, but its website takes run files from every free account.
export function StravaCard({ run }: { run: Run }) {
  const share = async () => {
    try {
      const file = new File(Paths.cache, `beast-mode-${run.sport}-${runDay(run.parts[0])}.gpx`);
      file.create({ overwrite: true });
      file.writeSync(toGpx(run));
      await Sharing.shareAsync(file.uri, { UTI: 'com.topografix.gpx', mimeType: 'application/gpx+xml' });
    } catch (error) {
      failed(error);
    }
  };
  // Opens inside this app, because the Strava app itself has no page for files.
  const upload = () => openBrowserAsync('https://www.strava.com/upload/select').catch(failed);
  return (
    <GlassCard style={styles.card}>
      <Text style={type.title}>Put it on Strava</Text>
      <Text style={type.body}>1. Save the run file, and choose Save to Files.</Text>
      <MainButton label="Save the run file" outline onPress={share} />
      <Text style={type.body}>2. Log in on Strava's page and choose that file.</Text>
      <MainButton label="Open Strava's upload page" outline onPress={upload} />
      <Text style={type.small}>
        The file shows where you started and finished. On Strava you can hide that under Map Visibility.
      </Text>
    </GlassCard>
  );
}

const styles = StyleSheet.create({ card: { gap: 12 } });
