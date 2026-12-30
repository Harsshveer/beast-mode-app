import { useState } from 'react';
import { Alert, StyleSheet, Text, TextInput } from 'react-native';

import { GlassCard } from './glass-card';
import { MainButton } from './main-button';
import { isHealthValue } from '@/lib/health';
import { useStore } from '@/lib/store';
import { colors, type } from '@/theme';

export function WeightForm({ today }: { today: string }) {
  const { setWeight } = useStore();
  const [text, setText] = useState('');

  const save = () => {
    const kg = Number(text.replace(',', '.'));
    if (!isHealthValue('weightKg', kg) || kg < 20) {
      Alert.alert('Check the weight', 'Write it in kilograms, like 62.5.');
      return;
    }
    try {
      setWeight(today, Number(kg.toFixed(1)));
      setText('');
    } catch (error) {
      Alert.alert('Could not save', String(error));
    }
  };

  return (
    <GlassCard style={styles.card}>
      <Text style={type.title}>Weight today</Text>
      <TextInput
        accessibilityLabel="Weight in kilograms"
        placeholder="Kilograms"
        placeholderTextColor={colors.muted}
        keyboardType="decimal-pad"
        maxLength={5}
        value={text}
        onChangeText={setText}
        style={styles.input}
      />
      <MainButton label="Save" disabled={!text} onPress={save} />
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: 14 },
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
