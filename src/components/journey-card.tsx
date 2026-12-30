import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, View } from 'react-native';

import { GlassCard } from './glass-card';
import { MainButton } from './main-button';
import { useRunning } from './motion';
import { Zoom } from './zoom';
import { addDays } from '@/lib/days';
import type { Data } from '@/lib/db';
import { isPlace, journeyOf } from '@/lib/journey';
import { useStore } from '@/lib/store';
import { colors, type } from '@/theme';

const DOT = 24;

function Road({ part }: { part: number }) {
  const along = useRunning(part);
  return (
    <View style={styles.road}>
      <View style={styles.track}>
        <View style={[styles.walked, { width: `${along * 100}%` }]} />
      </View>
      <View style={styles.walker}>
        <View style={{ left: `${along * 100}%` }}>
          <View style={styles.dot}>
            <SymbolView name="figure.walk" size={15} tintColor={colors.background} />
          </View>
        </View>
      </View>
    </View>
  );
}

// The kilometres of the last 7 days, told as a walk to a place the user knows.
export function JourneyCard({ data, today }: { data: Data; today: string }) {
  const { setPlace } = useStore();
  const [form, setForm] = useState<{ name: string; km: string } | null>(null);
  const { place, steps } = data;
  const kmOf = (days: number) =>
    Array.from({ length: days }, (_, back) => steps[addDays(today, -back)]?.meters ?? 0).reduce((a, b) => a + b, 0) /
    1000;
  const rows = [
    { label: 'Today', km: kmOf(1) },
    { label: 'Last 7 days', km: kmOf(7) },
  ].map((row) => ({ ...row, ...journeyOf(row.km, place) }));

  const save = () => {
    const next = { name: form!.name.trim(), km: Number(form!.km.replace(',', '.')) };
    if (!isPlace(next)) {
      Alert.alert('Check the place', 'Write a name, and the distance from home in km, like 4.5.');
      return;
    }
    try {
      setPlace(next);
      setForm(null);
    } catch (error) {
      Alert.alert('Could not save', String(error));
    }
  };

  return (
    <GlassCard style={styles.card}>
      <Zoom href="/detail/distance" style={styles.trips}>
        <Text style={type.title}>How far is that?</Text>
        {rows.map(({ label, km, part, text }) => (
          <View key={label} accessible style={styles.trip}>
            <View style={styles.header}>
              <Text style={type.small}>{label}</Text>
              <Text style={type.small}>{km.toFixed(1)} km</Text>
            </View>
            <Road part={part} />
            <Text style={[type.body, styles.text]}>{km > 0 ? `${text}.` : 'No distance measured yet.'}</Text>
          </View>
        ))}
      </Zoom>

      {form ? (
        <View style={styles.form}>
          <TextInput
            accessibilityLabel="Name of the place"
            placeholder="Place, like my school"
            placeholderTextColor={colors.muted}
            maxLength={40}
            value={form.name}
            onChangeText={(name) => setForm({ ...form, name })}
            style={styles.input}
          />
          <TextInput
            accessibilityLabel="Distance from home in kilometres"
            placeholder="Kilometres from home"
            placeholderTextColor={colors.muted}
            keyboardType="decimal-pad"
            maxLength={6}
            value={form.km}
            onChangeText={(km) => setForm({ ...form, km })}
            style={styles.input}
          />
          <MainButton label="Save the place" onPress={save} />
          <MainButton label="Cancel" outline onPress={() => setForm(null)} />
        </View>
      ) : (
        <MainButton
          label={place ? 'Change the place' : 'Add a place you know'}
          outline
          onPress={() => setForm({ name: place?.name ?? '', km: place ? String(place.km) : '' })}
        />
      )}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: 20 },
  trips: { gap: 20 },
  trip: { gap: 8 },
  header: { flexDirection: 'row', justifyContent: 'space-between' },
  text: { color: colors.text },
  road: { height: DOT, justifyContent: 'center' },
  track: { height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: colors.empty },
  walked: { height: 6, borderRadius: 3, backgroundColor: colors.green },
  // Shorter by one dot, so that the walker stays on the road at both ends.
  walker: { position: 'absolute', left: 0, right: DOT },
  dot: {
    width: DOT,
    height: DOT,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: DOT / 2,
    backgroundColor: colors.green,
  },
  form: { gap: 12 },
  input: {
    minHeight: 50,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderCurve: 'continuous',
    color: colors.text,
    fontSize: 17,
    backgroundColor: colors.empty,
  },
});
