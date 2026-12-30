import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import type MapView from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Choice } from '@/components/choice';
import { GlassCard } from '@/components/glass-card';
import { MainButton } from '@/components/main-button';
import { MAP_MODES, pitchOf, RouteMap, type MapMode } from '@/components/route-map';
import { loadRun } from '@/lib/db';
import { openDb } from '@/lib/open-db';
import { boxOf, cameraOver, clockText, flightAt, flightOf, kmText, metersOf, movingMsOf } from '@/lib/run';
import { colors, type } from '@/theme';

const MS_PER_STOP = 900;
const FRAME_MS = 33;

export default function BigMap() {
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const run = useMemo(() => loadRun(openDb(), id), [id]);
  const parts = run?.parts ?? [];
  const box = useMemo(() => boxOf(run?.parts ?? []), [run]);
  const stops = useMemo(() => flightOf(run?.parts ?? []), [run]);
  const map = useRef<MapView>(null);
  const { width, height } = useWindowDimensions();
  const { bottom } = useSafeAreaInsets();
  const [mode, setMode] = useState<MapMode>('satellite');
  const [flying, setFlying] = useState(false);

  // The buttons cover the lower part, so the way is fitted into what stays free.
  const over = (next: MapMode) => cameraOver(box!, width / (height * 0.7), pitchOf(next));

  useEffect(() => {
    if (!flying) return;
    const began = Date.now();
    let drawn = 0;
    let frame = requestAnimationFrame(function step() {
      const now = Date.now();
      const at = (now - began) / MS_PER_STOP;
      if (at >= stops.length - 1) {
        setFlying(false);
        return;
      }
      if (now - drawn >= FRAME_MS) {
        drawn = now;
        map.current?.setCamera({ ...flightAt(stops, at), pitch: 60, altitude: 260 });
      }
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [flying, stops]);

  if (!box) {
    return (
      <View style={[styles.page, styles.empty]}>
        <Text style={type.title}>This run has no map.</Text>
      </View>
    );
  }

  const change = (next: MapMode) => {
    setFlying(false);
    setMode(next);
    map.current?.animateCamera(over(next));
  };
  const fly = () => {
    if (flying) {
      setFlying(false);
      return;
    }
    if (mode === 'flat') setMode('tilted');
    setFlying(true);
  };

  return (
    <View style={styles.page}>
      <RouteMap
        ref={map}
        parts={parts}
        mode={mode}
        initialCamera={over(mode)}
        pitchEnabled
        rotateEnabled
        showsCompass={false}
        onPanDrag={() => flying && setFlying(false)}
        style={StyleSheet.absoluteFill}
      />
      <View pointerEvents="box-none" style={[styles.bottom, { paddingBottom: bottom + 8 }]}>
        <GlassCard style={styles.panel}>
          <Text style={[type.title, styles.numbers]}>
            {kmText(metersOf(parts))} km in {clockText(movingMsOf(parts, parts.at(-1)!.started))}
          </Text>
          <Choice options={MAP_MODES} value={mode} onChange={change} />
          {stops.length > 1 && (
            <MainButton label={flying ? 'Stop' : 'Fly along the way'} outline={flying} onPress={fly} />
          )}
          <Text style={type.small}>Two fingers up or down tilt the map, turning them rotates it.</Text>
        </GlassCard>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  empty: { alignItems: 'center', justifyContent: 'center' },
  bottom: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 12 },
  panel: { gap: 14, backgroundColor: 'rgba(0,20,9,0.72)' },
  numbers: { fontVariant: ['tabular-nums'] },
});
