import { useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, View } from 'react-native';

import { GlassCard } from './glass-card';
import { MainButton } from './main-button';
import { isHealthValue } from '@/lib/health';
import { useStore } from '@/lib/store';
import { colors, type } from '@/theme';

export function PressureForm({ today }: { today: string }) {
  const { setPressure } = useStore();
  const [high, setHigh] = useState('');
  const [low, setLow] = useState('');

  const save = () => {
    const [top, bottom] = [Number(high), Number(low)];
    const whole = Number.isInteger(top) && Number.isInteger(bottom);
    if (!whole || !isHealthValue('systolic', top) || !isHealthValue('diastolic', bottom) || top <= bottom) {
      Alert.alert('Check the numbers', 'Copy both from the device. The upper number is the bigger one.');
      return;
    }
    try {
      setPressure(today, top, bottom);
      setHigh('');
      setLow('');
    } catch (error) {
      Alert.alert('Could not save', String(error));
    }
  };

  return (
    <GlassCard style={styles.card}>
      <Text style={type.title}>Blood pressure today</Text>
      <Text style={type.body}>Copy both numbers from the device that measured it. The widget shows them too.</Text>
      <View style={styles.row}>
        <TextInput
          accessibilityLabel="Upper number"
          placeholder="Upper"
          placeholderTextColor={colors.muted}
          keyboardType="number-pad"
          maxLength={3}
          value={high}
          onChangeText={setHigh}
          style={styles.input}
        />
        <TextInput
          accessibilityLabel="Lower number"
          placeholder="Lower"
          placeholderTextColor={colors.muted}
          keyboardType="number-pad"
          maxLength={3}
          value={low}
          onChangeText={setLow}
          style={styles.input}
        />
      </View>
      <MainButton label="Save" disabled={!high || !low} onPress={save} />
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: 14 },
  row: { flexDirection: 'row', gap: 12 },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 50,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderCurve: 'continuous',
    color: colors.text,
    fontSize: 17,
    backgroundColor: colors.empty,
  },
});
