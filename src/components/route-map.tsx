import type { Ref } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Marker, Polyline, type MapViewProps } from 'react-native-maps';

import type { Part } from '@/lib/run';
import { colors } from '@/theme';

export const MAP_MODES = [
  { value: 'flat', label: 'Map' },
  { value: 'tilted', label: '3D' },
  { value: 'satellite', label: 'Satellite 3D' },
] as const;
export type MapMode = (typeof MAP_MODES)[number]['value'];
export const pitchOf = (mode: MapMode) => (mode === 'flat' ? 0 : 60);

type Props = Omit<MapViewProps, 'ref' | 'mapType'> & {
  ref?: Ref<MapView>;
  parts: Part[];
  mode?: MapMode;
  // During a run there is no end yet, only the blue dot.
  live?: boolean;
};

// Apple's map with the way on it. A break leaves a gap in the line.
export function RouteMap({ parts, mode = 'flat', live = false, ...props }: Props) {
  const lines = parts
    .filter(({ points }) => points.length > 1)
    .map(({ started, points }) => ({
      key: started,
      places: points.map(([, latitude, longitude]) => ({ latitude, longitude })),
    }));
  const first = lines[0]?.places[0];
  const last = lines.at(-1)?.places.at(-1);
  return (
    <MapView
      userInterfaceStyle="dark"
      showsPointsOfInterests={false}
      {...props}
      mapType={mode === 'satellite' ? 'hybridFlyover' : 'standard'}
    >
      {lines.map(({ key, places }) => (
        <Polyline key={`${key}edge`} coordinates={places} strokeColor="rgba(0,0,0,0.55)" strokeWidth={9} />
      ))}
      {lines.map(({ key, places }) => (
        <Polyline key={key} coordinates={places} strokeColor={colors.green} strokeWidth={5} />
      ))}
      {first && (
        <Marker key="start" coordinate={first} title="Start" tracksViewChanges={false}>
          <View style={[styles.dot, styles.start]} />
        </Marker>
      )}
      {last && !live && (
        <Marker key="finish" coordinate={last} title="Finish" tracksViewChanges={false}>
          <View style={[styles.dot, styles.finish]} />
        </Marker>
      )}
    </MapView>
  );
}

const styles = StyleSheet.create({
  dot: { width: 18, height: 18, borderRadius: 9, borderWidth: 3 },
  start: { backgroundColor: colors.background, borderColor: colors.green },
  finish: { backgroundColor: colors.green, borderColor: colors.text },
});
