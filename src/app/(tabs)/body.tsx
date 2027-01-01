import { useRouter } from 'expo-router';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { GlassCard } from '@/components/glass-card';
import { MainButton } from '@/components/main-button';
import { Rise } from '@/components/motion';
import { RecoveryCard } from '@/components/recovery-card';
import { Screen } from '@/components/screen';
import { SleepCard } from '@/components/sleep-card';
import { StatTile } from '@/components/stat-tile';
import { StressCard } from '@/components/stress-card';
import { Trend } from '@/components/trend';
import { Zoom } from '@/components/zoom';
import { addDays, toDate, toDay } from '@/lib/days';
import type { MeasureId } from '@/lib/details';
import { hoursText, latestWith, UNREADABLE, type HealthDay, type HealthKind } from '@/lib/health';
import {
  getHealthShortcut,
  getRingShortcut,
  RING_SHORTCUT_NAME,
  SHORTCUT_NAME,
  syncHealth,
  syncRing,
} from '@/lib/health-shortcut';
import { useStore, useToday } from '@/lib/store';
import { colors, GAP, type } from '@/theme';

type Tile = {
  kind: HealthKind;
  page: MeasureId;
  label: string;
  unit: string;
  show?: (entry: HealthDay) => string | null;
};

const TILES: Tile[] = [
  { kind: 'activeKcal', page: 'burned', label: 'Burned', unit: 'kcal' },
  { kind: 'heartRate', page: 'heart', label: 'Heart rate', unit: 'bpm' },
  { kind: 'restingHeartRate', page: 'resting', label: 'Resting', unit: 'bpm' },
  { kind: 'hrvMs', page: 'hrv', label: 'HRV', unit: 'ms' },
  {
    kind: 'systolic',
    page: 'pressure',
    label: 'Blood pressure',
    unit: 'mmHg',
    show: ({ systolic, diastolic }) => (diastolic ? `${systolic}/${diastolic}` : null),
  },
  { kind: 'oxygen', page: 'oxygen', label: 'Blood oxygen', unit: '%' },
  { kind: 'breathing', page: 'breathing', label: 'Breathing', unit: 'a minute' },
  { kind: 'temperatureC', page: 'temperature', label: 'Temperature', unit: '°C' },
  { kind: 'vo2max', page: 'vo2', label: 'VO2 max', unit: 'ml/kg/min' },
  { kind: 'weightKg', page: 'weight', label: 'Weight', unit: 'kg' },
];

const ARRIVED: Record<string, string> = {
  steps: 'steps',
  distance: 'distance',
  energy: 'burned',
  sleep: 'sleep',
  heart: 'heart rate',
  hrv: 'HRV',
  resting: 'resting heart rate',
  oxygen: 'oxygen',
  breathing: 'breathing',
  temperature: 'temperature',
  vo2: 'VO2 max',
  weight: 'weight',
  systolic: 'blood pressure',
  diastolic: 'lower blood pressure',
};

export default function Body() {
  const { data, sync, setSync } = useStore();
  const { health } = data;
  const today = useToday();
  const router = useRouter();
  const openWeight = () => router.push('/detail/weight');
  const week = [-6, -5, -4, -3, -2, -1, 0].map((offset) => addDays(today, offset));

  const dayName = (day: string) => {
    if (day === today) return 'Today';
    if (day === addDays(today, -1)) return 'Yesterday';
    return toDate(day).toLocaleDateString('en-GB', { weekday: 'long' });
  };
  const sleep = latestWith(health, 'sleepHours', today);
  // Only what really arrived gets a tile, with the day it is from.
  const tiles = TILES.flatMap(({ kind, page, label, unit, show }) => {
    const found = latestWith(health, kind, today);
    const value = found && (show ? show(found.entry) : found.entry[kind]?.toLocaleString('en-IN'));
    if (!found || !value) return [];
    const { heartRateMin: low, heartRateMax: high } = found.entry;
    const range = kind === 'heartRate' && low && high ? `, ${low}–${high}` : '';
    return [
      {
        kind,
        page,
        label,
        value,
        note: `${unit}${range}\n${dayName(found.day)}`,
      },
    ];
  });
  const rows = tiles.flatMap((_, index) => (index % 2 ? [] : [tiles.slice(index, index + 2)]));
  const empty = !sleep && tiles.length === 0;

  // Says where the sleep got lost, because it passes the ring, its app, Apple Health and the shortcut.
  const slept = sync.arrived.sleep?.[0];
  const noSleep =
    slept === undefined
      ? `The newest shortcut has not brought anything yet. Get it here, open ${SHORTCUT_NAME} in Files, Downloads, and press Add Shortcut. In Settings, Apps, Shortcuts, Advanced, turn on Allow Sharing Large Amounts of Data. Then press Sync now.`
      : slept === 0
        ? "The shortcut found no sleep in Apple Health. Check that your ring's app shares sleep with Apple Health, and that the shortcut may read it. Then press Sync now."
        : slept === UNREADABLE
          ? 'Sleep arrived, but in a form this app cannot read yet.'
          : sync.ring === null
            ? "Apple Health only has older nights. Open your ring's app so that the ring syncs, then press Sync now."
            : 'Gabit has not given Apple Health last night yet. Keep the ring near your iPhone and press Sync now.';
  const came = Object.entries(sync.arrived).map(([kind, [count]]) => {
    const name = ARRIVED[kind] ?? kind;
    return `${name}: ${count === UNREADABLE ? 'not readable' : count === 0 ? 'nothing' : count}`;
  });

  const lastSync = sync.last === null ? null : new Date(sync.last);
  const lastText = lastSync
    ? `Last sync: ${dayName(toDay(lastSync))}, ${lastSync.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
    : 'Not synced yet';

  return (
    <Screen>
      <Text accessibilityRole="header" style={[type.hero, styles.hero]}>
        {sleep?.day === today ? (
          <>
            You slept <Text style={type.heroStrong}>{hoursText(sleep.entry.sleepHours ?? 0)}</Text>.
          </>
        ) : (
          'Your body, in numbers.'
        )}
      </Text>

      {empty && (
        <GlassCard style={styles.card}>
          <Text style={type.title}>Connect your ring</Text>
          <Text style={type.body}>1. In your ring's app, turn on Apple Health.</Text>
          <Text style={type.body}>
            2. Get the shortcut, open {SHORTCUT_NAME} in Files, Downloads, and press Add Shortcut.
          </Text>
          <Text style={type.body}>
            3. In Settings, Apps, Shortcuts, Advanced, turn on Allow Sharing Large Amounts of Data.
          </Text>
          <Text style={type.body}>4. Press Sync now.</Text>
          <MainButton label="Get the shortcut" outline onPress={getHealthShortcut} />
        </GlassCard>
      )}

      {sleep && (
        <Rise order={0}>
          <Zoom href="/detail/sleep">
            <SleepCard when={dayName(sleep.day)} entry={sleep.entry} night={data.nights[sleep.day]} />
          </Zoom>
        </Rise>
      )}
      {sync.last !== null && sleep?.day !== today && (
        <GlassCard style={styles.card}>
          <Text style={type.title}>Last night is missing</Text>
          <Text style={type.body}>{noSleep}</Text>
          {slept === undefined && <MainButton label="Get the shortcut" outline onPress={getHealthShortcut} />}
        </GlassCard>
      )}

      {sync.last !== null && sync.ring === null && (
        <GlassCard style={styles.card}>
          <Text style={type.title}>Make sleep automatic</Text>
          <Text style={type.body}>
            Gabit gives Apple Health your night only while Gabit is open. This shortcut opens it for you, waits 20
            seconds and comes back with your sleep.
          </Text>
          <Text style={type.body}>
            1. Get the shortcut, open {RING_SHORTCUT_NAME} in Files, Downloads, and press Add Shortcut.
          </Text>
          <Text style={type.body}>2. Press Try it, and allow what it asks.</Text>
          <MainButton label="Get the ring shortcut" outline onPress={getRingShortcut} />
          <MainButton label="Try it" onPress={syncRing} />
        </GlassCard>
      )}

      <Zoom href="/detail/recovery">
        <RecoveryCard data={data} day={today} />
      </Zoom>

      <Rise order={1}>
        <Zoom href="/detail/stress" label="More about stress">
          <StressCard today={today} />
        </Zoom>
      </Rise>

      {rows.map((row, index) => (
        <Rise key={row[0].kind} order={index + 2}>
          <View style={styles.tiles}>
            {row.map(({ kind, page, label, value, note }) => (
              <StatTile key={kind} href={`/detail/${page}`} label={label} value={value} note={note}>
                <Trend values={week.map((day) => health[day]?.[kind])} />
              </StatTile>
            ))}
            {row.length === 1 && <View style={styles.gap} />}
          </View>
        </Rise>
      ))}

      {!latestWith(health, 'weightKg', today) && <MainButton label="Add your weight" outline onPress={openWeight} />}
      {!latestWith(health, 'systolic', today) && (
        <MainButton label="Add blood pressure" outline onPress={() => router.push('/detail/pressure')} />
      )}

      <GlassCard style={styles.card}>
        <View style={styles.switch}>
          <View style={styles.words}>
            <Text style={type.title}>Auto sync</Text>
            <Text style={type.small}>
              {sync.ring === null
                ? 'When you open the app, once an hour'
                : 'When you open the app. Opens Gabit first if last night is missing.'}
            </Text>
          </View>
          <Switch
            accessibilityLabel="Auto sync"
            value={sync.auto}
            onValueChange={(on) => setSync({ auto: on ? 1 : 0 })}
            trackColor={{ true: colors.greenDark, false: colors.empty }}
          />
        </View>
        <MainButton label="Sync now" onPress={sync.ring === null ? syncHealth : syncRing} />
        <Text style={type.small}>{lastText}</Text>
        {came.length > 0 && <Text style={type.small}>Values that came: {came.join(', ')}</Text>}
        {!empty && <MainButton label="Get the shortcut again" outline onPress={getHealthShortcut} />}
      </GlassCard>

      <Text style={[type.small, styles.footer]}>
        Ring numbers are good for seeing changes, not for a diagnosis. If something worries you, ask a doctor.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { marginTop: 12 },
  card: { gap: 14 },
  tiles: { flexDirection: 'row', gap: GAP / 2 },
  gap: { flex: 1 },
  switch: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  words: { flex: 1, gap: 2 },
  footer: { textAlign: 'center' },
});
