import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useRef, useState } from 'react';
import { Alert, Linking, StyleSheet, Text, View } from 'react-native';
import type MapView from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Choice } from '@/components/choice';
import { GlassCard } from '@/components/glass-card';
import { MainButton } from '@/components/main-button';
import { Squish } from '@/components/motion';
import { RouteMap } from '@/components/route-map';
import { lastWeight } from '@/lib/db';
import { clockText, kcalOf, kmText, metersOf, movingMsOf, paceText, sprintsOf, type Sport } from '@/lib/run';
import {
  discardTracking,
  pauseTracking,
  resumeTracking,
  startTracking,
  useLiveRun,
  useNow,
  usePlaceAccess,
  whereAmI,
} from '@/lib/run-tracker';
import { APP_NAME } from '@/lib/app';
import { useStore } from '@/lib/store';
import { colors, type } from '@/theme';

const SPORTS = [
  { value: 'run', label: 'Run' },
  { value: 'walk', label: 'Walk' },
] as const;
const TOO_SHORT = 50;

const failed = (error: unknown) =>
  Alert.alert('That did not work', error instanceof Error ? error.message : String(error));

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View accessible style={styles.stat}>
      <Text adjustsFontSizeToFit numberOfLines={1} style={type.number}>
        {value}
      </Text>
      <Text style={type.small}>{label}</Text>
    </View>
  );
}

export default function RunPage() {
  const { data, finishRun } = useStore();
  const live = useLiveRun();
  const now = useNow(live !== null && !live.paused);
  const { access, ask } = usePlaceAccess();
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const map = useRef<MapView>(null);
  const [sport, setSport] = useState<Sport>('run');
  const [count, setCount] = useState<number | null>(null);
  const [follow, setFollow] = useState(true);
  const [busy, setBusy] = useState(false);

  const last = live?.parts.at(-1)?.points.at(-1);
  const [latitude, longitude] = last ? [last[1], last[2]] : [null, null];

  const goTo = (center: { latitude: number; longitude: number }) =>
    map.current?.animateCamera({ center, altitude: 900, pitch: 0, heading: 0 });

  useEffect(() => {
    if (access === 'on') whereAmI().then(goTo, () => undefined);
  }, [access]);

  useEffect(() => {
    if (follow && latitude !== null && longitude !== null) goTo({ latitude, longitude });
  }, [follow, latitude, longitude]);

  useEffect(() => {
    if (count === null) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    const timer = setTimeout(() => {
      if (count > 1) {
        setCount(count - 1);
        return;
      }
      setCount(null);
      startTracking(sport).catch(failed);
    }, 1000);
    return () => clearTimeout(timer);
  }, [count, sport]);

  const run = async (task: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await task();
    } catch (error) {
      failed(error);
    } finally {
      setBusy(false);
    }
  };

  const meters = live ? metersOf(live.parts) : 0;
  const ms = live ? movingMsOf(live.parts, now) : 0;
  const sprints = live ? sprintsOf(live.parts).length : 0;
  const kg = live ? (live.weightKg ?? lastWeight(data.health)) : null;

  // A buzz for each new sprint, so nobody has to look at the screen.
  const counted = useRef(sprints);
  useEffect(() => {
    if (sprints > counted.current) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    counted.current = sprints;
  }, [sprints]);

  const save = () =>
    run(async () => {
      const id = await finishRun();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace({ pathname: '/runs/[id]', params: { id: String(id) } });
    });
  const remove = () => run(discardTracking);
  const finish = () => {
    if (meters >= TOO_SHORT) {
      save();
      return;
    }
    Alert.alert('Very short', `Only ${Math.round(meters)} metres were measured.`, [
      { text: 'Keep going', style: 'cancel' },
      { text: 'Save it', onPress: save },
      { text: 'Delete it', style: 'destructive', onPress: remove },
    ]);
  };

  return (
    <View style={styles.page}>
      <RouteMap
        ref={map}
        live
        parts={live?.parts ?? []}
        showsUserLocation={access === 'on'}
        showsCompass={false}
        onPanDrag={() => follow && setFollow(false)}
        style={StyleSheet.absoluteFill}
      />

      <View pointerEvents="box-none" style={[styles.bottom, { paddingBottom: bottom + 8 }]}>
        {live && !follow && (
          <Squish
            accessibilityRole="button"
            accessibilityLabel="Show where I am"
            onPress={() => setFollow(true)}
            style={styles.locate}
          >
            <SymbolView name="location.fill" size={20} tintColor={colors.green} />
          </Squish>
        )}
        <GlassCard style={styles.panel}>
          {live || busy ? (
            <>
              <View accessible style={styles.main}>
                <Text adjustsFontSizeToFit numberOfLines={1} style={styles.km}>
                  {kmText(meters)}
                </Text>
                <Text style={type.title}>km{live?.paused ? ', paused' : ''}</Text>
              </View>
              <View style={styles.stats}>
                <Stat label="Time" value={clockText(ms)} />
                <Stat label="Per km" value={paceText(meters, ms)} />
                {live?.sport === 'run' && <Stat label="Sprints" value={String(sprints)} />}
                <Stat
                  label="kcal"
                  value={live && kg !== null ? String(kcalOf({ sport: live.sport, meters, movingMs: ms }, kg)) : '–'}
                />
              </View>
              {kg === null && <Text style={type.small}>For calories, save your weight on the Body page.</Text>}
              {live && !live.paused ? (
                <MainButton label="Pause" outline disabled={busy} onPress={() => run(pauseTracking)} />
              ) : (
                <View style={styles.buttons}>
                  <View style={styles.button}>
                    <MainButton label="Go on" outline disabled={busy} onPress={() => run(resumeTracking)} />
                  </View>
                  <View style={styles.button}>
                    <MainButton label="Finish" disabled={busy} onPress={finish} />
                  </View>
                </View>
              )}
            </>
          ) : access === 'on' ? (
            <>
              <Choice options={SPORTS} value={sport} onChange={setSport} />
              <Text style={type.body}>
                You can lock the screen, it keeps recording. Do not swipe the app away. Choose a safe, lit way and watch
                the traffic.
              </Text>
              <MainButton
                label={count === null ? 'Start' : 'Cancel'}
                outline={count !== null}
                onPress={() => setCount(count === null ? 3 : null)}
              />
            </>
          ) : access === 'ask' ? (
            <>
              <Text style={type.body}>
                To draw your way and measure it, {APP_NAME} needs your location during a run. It stays on this iPhone.
              </Text>
              <MainButton label="Allow location" onPress={() => ask().catch(failed)} />
            </>
          ) : access === 'checking' ? null : (
            <>
              <Text style={type.body}>
                {access === 'rough'
                  ? "Precise Location is off, so the map would be wrong. Turn it on in the iPhone's Settings, under Location."
                  : `Location is off for ${APP_NAME}. In the iPhone's Settings, set Location to While Using the App.`}
              </Text>
              <MainButton label="Open Settings" outline onPress={() => Linking.openSettings()} />
            </>
          )}
        </GlassCard>
      </View>

      {count !== null && (
        <View pointerEvents="none" accessibilityLiveRegion="assertive" style={styles.count}>
          <Text style={styles.countText}>{count}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  bottom: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 12, gap: 12 },
  locate: {
    alignSelf: 'flex-end',
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
    backgroundColor: 'rgba(0,20,9,0.85)',
  },
  panel: { gap: 16, backgroundColor: 'rgba(0,20,9,0.72)' },
  main: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  km: { ...type.number, fontSize: 68, lineHeight: 76, fontWeight: '200', letterSpacing: -3 },
  stats: { flexDirection: 'row', gap: 12 },
  stat: { flex: 1, gap: 2 },
  buttons: { flexDirection: 'row', gap: 12 },
  button: { flex: 1 },
  count: { ...StyleSheet.absoluteFill, bottom: 220, alignItems: 'center', justifyContent: 'center' },
  countText: { color: colors.green, fontSize: 190, fontWeight: '200' },
});
