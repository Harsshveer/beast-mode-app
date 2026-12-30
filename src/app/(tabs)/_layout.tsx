import { NativeTabs } from 'expo-router/native-tabs';

import { NextUp } from '@/components/next-up';
import { colors } from '@/theme';

const black = { backgroundColor: colors.background };

export default function TabsLayout() {
  return (
    <NativeTabs tintColor={colors.green}>
      <NativeTabs.Trigger name="index" contentStyle={black}>
        <NativeTabs.Trigger.Label>Today</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="checklist" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="body" contentStyle={black}>
        <NativeTabs.Trigger.Label>Body</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="heart.fill" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="progress" contentStyle={black}>
        <NativeTabs.Trigger.Label>Progress</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="chart.bar.fill" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="settings" contentStyle={black}>
        <NativeTabs.Trigger.Label>Settings</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="gearshape.fill" />
      </NativeTabs.Trigger>
      <NativeTabs.BottomAccessory>
        <NextUp />
      </NativeTabs.BottomAccessory>
    </NativeTabs>
  );
}
